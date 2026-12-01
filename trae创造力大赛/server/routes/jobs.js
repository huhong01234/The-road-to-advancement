/**
 * routes/jobs.js — 岗位列表、详情、收藏、投递（挂载于 /api/jobs）
 */
const express = require('express');
const { db } = require('../db');
const { badRequest, notFound, conflict } = require('../middleware/errors');
const svc = require('../jobsService');

const router = express.Router();

/** GET /api/jobs?query=&category=&risk=&distance= */
router.get('/', (req, res) => {
  const { query, category, risk, distance } = req.query;

  let sql = `
    SELECT j.*, r.level AS risk_level, r.tags_json AS risk_tags, r.reason AS risk_reason, r.advice AS risk_advice
    FROM jobs j LEFT JOIN risk_results r ON r.job_id = j.id
    WHERE 1 = 1`;
  const params = [];

  if (query) {
    sql += ' AND (j.title LIKE ? OR j.description LIKE ? OR j.publisher LIKE ?)';
    const like = `%${query}%`;
    params.push(like, like, like);
  }
  if (category) {
    sql += ' AND j.category = ?';
    params.push(category);
  }
  if (risk && ['red', 'yellow', 'green'].includes(risk)) {
    sql += ' AND r.level = ?';
    params.push(risk);
  }
  const maxDistance = Number(distance);
  if (Number.isFinite(maxDistance) && maxDistance > 0) {
    sql += ' AND j.distance < ?';
    params.push(maxDistance);
  }
  sql += ' ORDER BY j.created_at DESC';

  const rows = db.prepare(sql).all(...params);
  const flags = svc.getUserFlags(req.userId);
  const items = rows.map((row) => {
    const risk = row.risk_level
      ? { level: row.risk_level, tags: JSON.parse(row.risk_tags), reason: row.risk_reason, advice: row.risk_advice }
      : svc.getOrComputeRisk(row);
    return svc.toListItem(row, risk, flags);
  });

  const summary = {
    total: items.length,
    green: items.filter((i) => i.risk.level === 'green').length,
    yellow: items.filter((i) => i.risk.level === 'yellow').length,
    red: items.filter((i) => i.risk.level === 'red').length
  };
  res.json({ items, summary });
});

/** GET /api/jobs/:id — 详情 + 风险 + 当前用户收藏/投递状态 */
router.get('/:id', (req, res) => {
  const row = svc.getJobRow(req.params.id);
  if (!row) throw notFound('岗位不存在');

  const risk = svc.getOrComputeRisk(row);
  const flags = svc.getUserFlags(req.userId);
  const item = svc.toListItem(row, risk, flags);

  const reviewAgg = db
    .prepare('SELECT COUNT(*) AS count, ROUND(AVG(rating), 1) AS average FROM reviews WHERE job_id = ?')
    .get(row.id);
  item.reviewSummary = { count: reviewAgg.count || 0, average: reviewAgg.average || 0 };
  res.json(item);
});

/** POST /api/jobs/:id/favorite — 收藏（幂等） */
router.post('/:id/favorite', (req, res) => {
  const row = svc.getJobRow(req.params.id);
  if (!row) throw notFound('岗位不存在');
  db.prepare('INSERT OR IGNORE INTO favorites (user_id, job_id, created_at) VALUES (?, ?, ?)').run(
    req.userId,
    row.id,
    new Date().toISOString()
  );
  res.status(201).json({ favorite: true });
});

/** DELETE /api/jobs/:id/favorite — 取消收藏 */
router.delete('/:id/favorite', (req, res) => {
  db.prepare('DELETE FROM favorites WHERE user_id = ? AND job_id = ?').run(req.userId, req.params.id);
  res.json({ favorite: false });
});

/** POST /api/jobs/:id/apply — 投递 */
router.post('/:id/apply', (req, res) => {
  const row = svc.getJobRow(req.params.id);
  if (!row) throw notFound('岗位不存在');

  const existing = db
    .prepare('SELECT * FROM applications WHERE user_id = ? AND job_id = ?')
    .get(req.userId, row.id);
  const now = new Date().toISOString();

  if (existing && existing.status === 'applied') {
    throw conflict('已投递该岗位，请勿重复投递', 'ALREADY_APPLIED');
  }
  if (existing) {
    db.prepare('UPDATE applications SET status = ?, updated_at = ? WHERE id = ?').run('applied', now, existing.id);
  } else {
    db.prepare(
      'INSERT INTO applications (id, user_id, job_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(svc.shortId('app'), req.userId, row.id, 'applied', now, now);
  }
  res.status(201).json({ applied: true, status: 'applied' });
});

/** DELETE /api/jobs/:id/apply — 撤销投递 */
router.delete('/:id/apply', (req, res) => {
  const existing = db
    .prepare('SELECT * FROM applications WHERE user_id = ? AND job_id = ?')
    .get(req.userId, req.params.id);
  if (existing) {
    db.prepare('UPDATE applications SET status = ?, updated_at = ? WHERE id = ?').run(
      'cancelled',
      new Date().toISOString(),
      existing.id
    );
  }
  res.json({ applied: false, status: 'cancelled' });
});

// 路由均为同步处理，统一交给 app 的 errorHandler
module.exports = router;
