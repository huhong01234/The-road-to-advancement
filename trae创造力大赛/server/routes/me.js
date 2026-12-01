/**
 * routes/me.js — 用户态与模拟认证（挂载于 /api）
 * GET /api/me ｜ POST /api/verify
 */
const express = require('express');
const { db } = require('../db');
const svc = require('../jobsService');

const router = express.Router();

/** GET /api/me — 用户态、收藏、投递、举报记录 */
router.get('/me', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);

  const favoriteItems = [];
  for (const row of db.prepare('SELECT j.* FROM favorites f JOIN jobs j ON j.id = f.job_id WHERE f.user_id = ? ORDER BY f.created_at DESC').all(req.userId)) {
    favoriteItems.push(svc.toListItem(row, svc.getOrComputeRisk(row), null));
  }

  const applications = [];
  for (const app of db.prepare('SELECT * FROM applications WHERE user_id = ? ORDER BY updated_at DESC').all(req.userId)) {
    const row = svc.getJobRow(app.job_id);
    if (!row) continue;
    applications.push({
      id: app.id,
      status: app.status,
      applied: app.status === 'applied',
      job: svc.toListItem(row, svc.getOrComputeRisk(row), null),
      updatedAt: app.updated_at
    });
  }

  const reports = [];
  for (const rep of db.prepare('SELECT * FROM reports WHERE user_id = ? ORDER BY created_at DESC').all(req.userId)) {
    const jobRow = svc.getJobRow(rep.job_id);
    reports.push({
      id: rep.id,
      jobId: rep.job_id,
      jobTitle: jobRow ? jobRow.title : null,
      reason: svc.REASON_MAP[rep.reason] ? svc.REASON_MAP[rep.reason].name : rep.reason,
      note: rep.note || '',
      createdAt: rep.created_at
    });
  }

  res.json({
    user: { id: user.id, verified: Boolean(user.verified), createdAt: user.created_at },
    favorites: favoriteItems,
    applications,
    reports
  });
});

/** POST /api/verify — 模拟学生认证 */
router.post('/verify', (req, res) => {
  const now = new Date().toISOString();
  db.prepare('UPDATE users SET verified = 1, updated_at = ? WHERE id = ?').run(now, req.userId);
  res.json({ verified: true });
});

module.exports = router;
