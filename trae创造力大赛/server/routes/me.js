/**
 * routes/me.js — 用户态、联系电话、角色切换、认证、发布记录（挂载于 /api）
 * GET /api/me ｜ GET /api/me/jobs ｜ PUT /api/me/contact ｜ PUT /api/me/role ｜ POST /api/verify
 */
const express = require('express');
const { db } = require('../db');
const { badRequest } = require('../middleware/errors');
const svc = require('../jobsService');

const router = express.Router();

const ROLES = ['student', 'merchant', 'parent', 'venue'];
const ROLE_LABEL = { student: '学生', merchant: '商家', parent: '家长', venue: '场地方' };
const IDENTITY_LABEL = { none: '未认证', student_verified: '学生认证', realname_verified: '实名认证' };
const PHONE_RE = /^1\d{10}$/;

function getUser(userId) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
}

function myJobRows(userId) {
  return db
    .prepare('SELECT * FROM jobs WHERE publisher_user_id = ? ORDER BY created_at DESC')
    .all(userId);
}

/** 当前用户发布记录 → 列表条目 */
function myJobItems(userId) {
  return myJobRows(userId).map((row) => svc.toListItem(row, svc.getOrComputeRisk(row), null));
}

/** GET /api/me — 角色、脱敏电话、身份状态、收藏/投递/举报/发布记录 */
router.get('/me', (req, res) => {
  const user = getUser(req.userId);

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
    user: {
      id: user.id,
      verified: Boolean(user.verified),
      role,
      roleLabel: ROLE_LABEL[role],
      phoneMasked: svc.maskPhone(phone),
      identityStatus: identity_status,
      identityLabel: IDENTITY_LABEL[identity_status],
      createdAt: user.created_at
    },
    favorites: favoriteItems,
    applications,
    reports,
    myJobs: myJobItems(req.userId)
  });
});

/** GET /api/me/jobs — 当前用户的发布记录 */
router.get('/me/jobs', (req, res) => {
  res.json({ items: myJobItems(req.userId) });
});

/** PUT /api/me/contact — 保存联系电话（11 位手机号，对外脱敏） */
router.put('/me/contact', (req, res) => {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  if (!PHONE_RE.test(phone)) throw badRequest('请输入正确的 11 位手机号');
  db.prepare('UPDATE users SET phone = ?, updated_at = ? WHERE id = ?').run(phone, new Date().toISOString(), req.userId);
  res.json({ phoneMasked: svc.maskPhone(phone) });
});

/** PUT /api/me/role — 切换学生/商家/家长/场地方 */
router.put('/me/role', (req, res) => {
  const role = req.body?.role;
  if (!ROLES.includes(role)) throw badRequest('不支持的角色');
  db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(role, new Date().toISOString(), req.userId);
  res.json({ role, roleLabel: ROLE_LABEL[role] });
});

/** POST /api/verify — 模拟认证：student 学生认证 / realname 校外实名认证 */
router.post('/verify', (req, res) => {
  const type = req.body?.type;
  if (!['student', 'realname'].includes(type)) throw badRequest('认证类型不正确');
  const identityStatus = type === 'student' ? 'student_verified' : 'realname_verified';
  const now = new Date().toISOString();
  db.prepare('UPDATE users SET identity_status = ?, verified = 1, updated_at = ? WHERE id = ?').run(identityStatus, now, req.userId);
  res.json({ verified: true, identityStatus, identityLabel: IDENTITY_LABEL[identityStatus] });
});

module.exports = router;
