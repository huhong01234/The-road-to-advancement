/**
 * routes/reviews.js — 互助评价（挂载于 /api/reviews）
 * GET /api/reviews?jobId= ｜ POST /api/reviews
 */
const express = require('express');
const { db } = require('../db');
const { badRequest, notFound } = require('../middleware/errors');
const { requireLogin } = require('../middleware/user');
const svc = require('../jobsService');

const router = express.Router();

const TEXT_MAX = 300;
const AUTHOR_MAX = 20;

function rowToReview(row) {
  return {
    id: row.id,
    jobId: row.job_id,
    author: row.author,
    rating: row.rating,
    text: row.text,
    createdAt: row.created_at
  };
}

/** GET /api/reviews?jobId= */
router.get('/', (req, res) => {
  const { jobId } = req.query;
  if (!jobId) throw badRequest('缺少岗位 ID');

  const rows = db.prepare('SELECT * FROM reviews WHERE job_id = ? ORDER BY created_at DESC').all(jobId);
  const items = rows.map(rowToReview);
  const count = items.length;
  const average = count ? Math.round((items.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10 : 0;
  const lowCount = items.filter((r) => r.rating <= 2).length;
  // F7：评价计入岗位可信度（与详情接口同口径）
  res.json({
    items,
    summary: { count, average },
    credibility: svc.computeCredibility({ count, average, lowCount })
  });
});

/** POST /api/reviews */
router.post('/', requireLogin, (req, res) => {
  const { jobId, rating } = req.body || {};
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const author = typeof req.body?.author === 'string' && req.body.author.trim()
    ? req.body.author.trim()
    : '匿名同学';

  if (!jobId) throw badRequest('缺少岗位 ID');
  if (!svc.getJobRow(jobId)) throw notFound('岗位不存在');
  const r = Number(rating);
  if (!Number.isInteger(r) || r < 1 || r > 5) throw badRequest('评分需为 1–5 的整数');
  if (!text) throw badRequest('请填写评价内容');
  if (text.length > TEXT_MAX) throw badRequest('评价内容不能超过 300 字');
  if (author.length > AUTHOR_MAX) throw badRequest('昵称不能超过 20 字');

  const id = svc.shortId('rev');
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO reviews (id, job_id, user_id, author, rating, text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, jobId, req.userId, author, r, text, now);

  res.status(201).json(rowToReview({ id, job_id: jobId, author, rating: r, text, created_at: now }));
});

module.exports = router;
