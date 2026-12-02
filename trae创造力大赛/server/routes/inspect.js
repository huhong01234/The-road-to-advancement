/**
 * routes/inspect.js — 岗位体检与自由文本体检（挂载于 /api）
 * POST /api/jobs/:id/inspect ｜ POST /api/inspect
 * 定级与标签由规则引擎确定；reason 可由 LLM 润色（失败回退预置文案）。
 * 自由文本按 input_hash 命中体检日志缓存，保证同一输入恒定且不重复调用 LLM。
 */
const express = require('express');
const { db } = require('../db');
const { inspectText } = require('../riskEngine');
const { badRequest, notFound, asyncWrap } = require('../middleware/errors');
const { requireLogin } = require('../middleware/user');
const svc = require('../jobsService');

const router = express.Router();

const FREE_TEXT_MAX = 2000;

/** 岗位体检的待检文本（与引擎判定口径一致） */
function jobText(job) {
  return [job.title, job.description, job.salary, job.publisher].filter(Boolean).join(' ');
}

/** POST /api/jobs/:id/inspect — 实时体检并更新缓存 */
router.post('/jobs/:id/inspect', requireLogin, asyncWrap(async (req, res) => {
  const row = svc.getJobRow(req.params.id);
  if (!row) throw notFound('岗位不存在');

  const job = svc.rowToJob(row);
  const text = jobText(job);
  const base = svc.computeJobRisk(job); // 规则引擎定级（+举报信号合并）
  const cached = svc.getCachedRisk(job.id);
  const risk = await svc.polishRisk(text, base, cached); // LLM 只润色 reason
  svc.saveRisk(job.id, risk);
  svc.logInspection(req.userId, 'job', text, risk);
  res.json(risk);
}));

/** POST /api/inspect — 自由文本体检（同文本命中缓存恒定返回） */
router.post('/inspect', requireLogin, asyncWrap(async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) throw badRequest('请输入要体检的兼职文本');
  if (text.length > FREE_TEXT_MAX) throw badRequest('文本长度不能超过 2000 字');

  // 命中历史体检日志 → 直接返回（同一输入恒定）
  const hash = svc.hashText(text);
  const cachedLog = db.prepare(
    "SELECT result_json FROM inspection_logs WHERE input_hash = ? AND source = 'free_text' ORDER BY created_at DESC LIMIT 1"
  ).get(hash);
  if (cachedLog) {
    return res.json(JSON.parse(cachedLog.result_json));
  }

  const base = inspectText(text); // 规则引擎定级
  const risk = await svc.polishRisk(text, base); // LLM 只润色 reason
  svc.logInspection(req.userId, 'free_text', text, risk);
  res.json(risk);
}));

module.exports = router;
