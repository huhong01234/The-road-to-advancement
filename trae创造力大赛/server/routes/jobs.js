/**
 * routes/jobs.js — 岗位列表、详情、发布、收藏、投递（挂载于 /api/jobs）
 */
const express = require('express');
const { db } = require('../db');
const { inspectJob } = require('../riskEngine');
const { HttpError, badRequest, notFound, conflict, asyncWrap } = require('../middleware/errors');
const { requireLogin } = require('../middleware/user');
const svc = require('../jobsService');

const router = express.Router();

// ---- 发布字段限制（AGENTS.md §9：前后端同校验） ----
const LIMITS = { title: 60, salary: 40, location: 80, schedule: 80, description: 1000, skill: 12 };
const CATEGORIES = ['家教', '校园大使', '餐饮', '促销', '客服', '线上'];
const ROLE_LABEL = { student: '学生', merchant: '商家', parent: '家长', venue: '场地方' };

function trimField(value, name, max, { required = true } = {}) {
  const v = typeof value === 'string' ? value.trim() : '';
  if (!v) {
    if (required) throw badRequest(`请填写${name}`);
    return '';
  }
  if (v.length > max) throw badRequest(`${name}不能超过 ${max} 字`);
  return v;
}

/** 发布前身份门槛：学生需学生认证；商家/家长/场地方需实名认证 */
function assertPublishable(user) {
  if (!user.phone) {
    throw new HttpError(403, 'PHONE_REQUIRED', '发布前请先保存联系电话');
  }
  if (user.role === 'student') {
    if (user.identity_status !== 'student_verified') {
      throw new HttpError(403, 'IDENTITY_REQUIRED', '学生发布需先完成学生认证');
    }
  } else if (user.identity_status !== 'realname_verified') {
    throw new HttpError(403, 'IDENTITY_REQUIRED', '校外发布需先完成实名认证');
  }
}

/** POST /api/jobs — 发布订单：电话/身份校验 + AI 预检（红拦截）+ 写库 */
router.post('/', requireLogin, asyncWrap(async (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  assertPublishable(user);

  const body = req.body || {};
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  if (category && !CATEGORIES.includes(category)) {
    throw badRequest('岗位类型不支持');
  }

  const job = {
    title: trimField(body.title, '岗位标题', LIMITS.title),
    category: category || '家教',
    salary: trimField(body.salary, '薪资', LIMITS.salary),
    location: trimField(body.location, '地点', LIMITS.location),
    distance: Number.isFinite(Number(body.distance)) && Number(body.distance) >= 0 ? Math.round(Number(body.distance)) : 1000,
    schedule: trimField(body.schedule, '时间安排', LIMITS.schedule),
    description: trimField(body.description, '岗位描述', LIMITS.description),
    // 发布者名称由后端按角色生成，不信任前端传入，避免冒用他人主体
    publisher: `${ROLE_LABEL[user.role] || '校园'}发布`
  };

  const skills = [...new Set(
    (Array.isArray(body.skills) ? body.skills : [])
      .map((s) => String(s).trim())
      .filter(Boolean)
  )];
  if (skills.length > 8) throw badRequest('技能标签最多 8 个');
  if (skills.some((s) => s.length > LIMITS.skill)) throw badRequest(`单个技能标签不能超过 ${LIMITS.skill} 字`);
  const timeSlots = (Array.isArray(body.timeSlots) ? body.timeSlots : []).map((s) => String(s).trim()).filter(Boolean);

  // AI 预检（确定性规则引擎）
  let risk = inspectJob(job);
  // 已完成实名认证的家长/场地方等个人发布者，不能仅因个人身份标黄（AGENTS.md §8）
  if (risk.level === 'yellow' && risk.tags.every((t) => t === '仅个人发布') && user.identity_status === 'realname_verified') {
    risk = {
      level: 'green',
      tags: ['实名发布'],
      reason: '发布者已完成实名认证，岗位信息可溯源，未命中兼职诈骗特征。',
      advice: '可以正常投递。'
    };
  }
  if (risk.level === 'red') {
    throw new HttpError(403, 'PRECHECK_BLOCKED', `AI 预检命中高危特征（${risk.tags.join('、')}），已拦截发布：${risk.advice}`);
  }

  const id = svc.shortId('job');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO jobs (id, title, category, salary, location, distance, schedule, description, publisher, publisher_user_id, publisher_identity, skills_json, time_slots_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, job.title, job.category, job.salary, job.location, job.distance, job.schedule,
    job.description, job.publisher, req.userId, user.identity_status,
    JSON.stringify(skills), JSON.stringify(timeSlots), now, now
  );
  svc.saveRisk(id, risk);

  const row = svc.getJobRow(id);
  const flags = svc.getUserFlags(req.userId);
  res.status(201).json(svc.toListItem(row, risk, flags, req.userId));
}));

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
    return svc.toListItem(row, risk, flags, req.userId);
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
  const item = svc.toListItem(row, risk, flags, req.userId);

  const reviewAgg = db
    .prepare(`
      SELECT COUNT(*) AS count,
             ROUND(AVG(rating), 1) AS average,
             SUM(CASE WHEN rating <= 2 THEN 1 ELSE 0 END) AS low_count
      FROM reviews WHERE job_id = ?
    `)
    .get(row.id);
  item.reviewSummary = { count: reviewAgg.count || 0, average: reviewAgg.average || 0 };
  // F7：评价计入岗位可信度（派生指标，不改风险等级）
  item.credibility = svc.computeCredibility({
    count: reviewAgg.count || 0,
    average: reviewAgg.average || 0,
    lowCount: reviewAgg.low_count || 0
  });
  // 站内沟通可用性：岗位有真实发布者且不是自己发布的
  item.canChat = Boolean(row.publisher_user_id && row.publisher_user_id !== req.userId);
  res.json(item);
});

/** POST /api/jobs/:id/favorite — 收藏（幂等） */
router.post('/:id/favorite', requireLogin, (req, res) => {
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
router.delete('/:id/favorite', requireLogin, (req, res) => {
  db.prepare('DELETE FROM favorites WHERE user_id = ? AND job_id = ?').run(req.userId, req.params.id);
  res.json({ favorite: false });
});

/** POST /api/jobs/:id/apply — 投递 */
router.post('/:id/apply', requireLogin, (req, res) => {
  const row = svc.getJobRow(req.params.id);
  if (!row) throw notFound('岗位不存在');
  if (row.publisher_user_id === req.userId) {
    throw conflict('不能投递自己发布的岗位', 'CANNOT_APPLY_OWN_JOB');
  }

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

  // 投递即开通站内会话（仅当岗位有真实发布者；种子岗位为平台发布，跳过）
  if (row.publisher_user_id) {
    db.prepare(
      'INSERT OR IGNORE INTO conversations (id, job_id, applicant_id, publisher_id, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(svc.shortId('conv'), row.id, req.userId, row.publisher_user_id, now);
  }

  res.status(201).json({ applied: true, status: 'applied' });
});

/** DELETE /api/jobs/:id/apply — 撤销投递 */
router.delete('/:id/apply', requireLogin, (req, res) => {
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
