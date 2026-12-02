/**
 * routes/reports.js — 一键举报（挂载于 /api）
 * POST /api/jobs/:id/report — 事务写入 reports + 重算 risk_results
 */
const express = require('express');
const { db } = require('../db');
const { badRequest, notFound, asyncWrap } = require('../middleware/errors');
const { requireLogin } = require('../middleware/user');
const svc = require('../jobsService');

const router = express.Router();

const NOTE_MAX = 200;

/** POST /api/jobs/:id/report — 事务写入举报 + 重算风险并更新缓存 */
router.post('/jobs/:id/report', requireLogin, asyncWrap(async (req, res) => {
  const row = svc.getJobRow(req.params.id);
  if (!row) throw notFound('岗位不存在');

  const { reason } = req.body || {};
  const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
  if (!reason || !svc.REASON_MAP[reason]) {
    throw badRequest('请选择举报原因');
  }
  if (note.length > NOTE_MAX) {
    throw badRequest('举报备注不能超过 200 字');
  }

  const job = svc.rowToJob(row);
  const text = [job.title, job.description, job.salary, job.publisher].filter(Boolean).join(' ');

  // 先算风险（把本次举报原因视作待写入信号；LLM 润色在事务外完成，避免长事务阻塞）
  const base = svc.computeJobRisk(job, reason);
  const cached = svc.getCachedRisk(job.id);
  const risk = await svc.polishRisk(text, base, cached);

  const reportId = svc.shortId('report');
  const now = new Date().toISOString();

  // 事务：写举报 + 更新风险缓存，保证无半写入状态
  const tx = db.transaction(() => {
    db.prepare('INSERT INTO reports (id, user_id, job_id, reason, note, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      reportId,
      req.userId,
      job.id,
      reason,
      note || null,
      now
    );
    svc.saveRisk(job.id, risk);
  });
  tx();

  res.status(201).json({
    reportId,
    jobId: job.id,
    status: 'submitted',
    risk
  });
}));

module.exports = router;
