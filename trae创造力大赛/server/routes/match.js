/**
 * routes/match.js — 智能匹配（挂载于 /api）
 * POST /api/match { skills: [], timeSlots: [], maxDistance?: number }
 * 加权：技能命中 x3 + 空闲时间重叠 x2 + 距离 + 风险等级（红岗不推荐）
 */
const express = require('express');
const { db } = require('../db');
const { badRequest } = require('../middleware/errors');
const { requireLogin } = require('../middleware/user');
const svc = require('../jobsService');

const router = express.Router();

const LEVEL_LABEL = { green: '绿色', yellow: '黄色', red: '红色' };

/** '周三16:00-18:00' → { day, start, end }（分钟数），无法解析返回 null */
function parseSlot(slot) {
  const m = String(slot).replace(/\s+/g, '').match(/^(周[一二三四五六日天])(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const day = m[1];
  const start = Number(m[2]) * 60 + Number(m[3]);
  const end = Number(m[4]) * 60 + Number(m[5]);
  if (start >= end) return null;
  return { day, start, end, label: `${day}${m[2]}:${m[3]}-${m[4]}:${m[5]}` };
}

function norm(s) {
  return String(s).trim().toLowerCase();
}

function skillMatch(userSkill, jobSkill) {
  const a = norm(userSkill);
  const b = norm(jobSkill);
  if (!a || !b) return false;
  return a === b || (a.length >= 2 && b.includes(a)) || (b.length >= 2 && a.includes(b));
}

function overlapCount(userSlots, jobSlots) {
  let count = 0;
  for (const u of userSlots) {
    for (const j of jobSlots) {
      if (u.day === j.day && u.start < j.end && j.start < u.end) count += 1;
    }
  }
  return count;
}

/** POST /api/match */
router.post('/', requireLogin, (req, res) => {
  const { skills, timeSlots } = req.body || {};
  const userSkills = Array.isArray(skills) ? skills.map(String).map(norm).filter(Boolean) : [];
  const rawSlots = Array.isArray(timeSlots) ? timeSlots : [];
  const userSlots = rawSlots.map(parseSlot).filter(Boolean);
  const maxDistance = Number(req.body?.maxDistance);

  if (userSkills.length === 0 && userSlots.length === 0) {
    throw badRequest('请至少填写一项技能或一段空闲时间');
  }

  const rows = db.prepare(`
    SELECT j.*, r.level AS risk_level, r.tags_json AS risk_tags, r.reason AS risk_reason, r.advice AS risk_advice
    FROM jobs j LEFT JOIN risk_results r ON r.job_id = j.id
  `).all();
  const flags = svc.getUserFlags(req.userId);

  const scored = [];
  for (const row of rows) {
    const risk = row.risk_level
      ? { level: row.risk_level, tags: JSON.parse(row.risk_tags), reason: row.risk_reason, advice: row.risk_advice }
      : svc.getOrComputeRisk(row);
    if (risk.level === 'red') continue; // 高危岗位不推荐

    const job = svc.rowToJob(row);
    if (Number.isFinite(maxDistance) && maxDistance > 0 && job.distance > maxDistance) continue;

    const matchedSkills = userSkills.filter((u) => job.skills.some((j) => skillMatch(u, j)));
    const jobSlotObjs = job.timeSlots.map(parseSlot).filter(Boolean);
    const overlap = overlapCount(userSlots, jobSlotObjs);
    const distScore = Math.max(0, 3 - Math.round(job.distance / 1000));
    const riskScore = risk.level === 'green' ? 2 : 1;
    const score = matchedSkills.length * 3 + overlap * 2 + distScore + riskScore;

    const parts = [];
    if (matchedSkills.length > 0) parts.push(`命中你的「${matchedSkills.join('、')}」技能`);
    if (overlap > 0) parts.push(`契合 ${userSlots[0].label} 的空闲时间`);
    parts.push(`距离 ${job.distance} 米`);
    parts.push(`风险评级为${LEVEL_LABEL[risk.level]}`);
    const reason = parts.join('，') + '。';

    scored.push({ score, distance: job.distance, id: job.id, item: svc.toListItem(row, risk, flags, req.userId), reason });
  }

  scored.sort((a, b) => b.score - a.score || a.distance - b.distance || (a.id < b.id ? -1 : 1));
  const items = scored.slice(0, 12).map((s) => ({ ...s.item, reason: s.reason }));

  res.json({
    items,
    summary: {
      matched: items.length,
      criteria: { skills: userSkills, timeSlots: rawSlots.filter((s) => parseSlot(s)) }
    }
  });
});

module.exports = router;
