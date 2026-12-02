/**
 * routes/me.js — 用户态、联系电话、角色切换、认证、发布记录（挂载于 /api）
 * GET /api/me ｜ GET /api/me/jobs ｜ PUT /api/me/contact ｜ PUT /api/me/role ｜ POST /api/verify
 */
const express = require('express');
const { db } = require('../db');
const { badRequest } = require('../middleware/errors');
const { requireLogin } = require('../middleware/user');
const svc = require('../jobsService');

const router = express.Router();

const ROLES = ['student', 'merchant', 'parent', 'venue'];
const ROLE_LABEL = { student: '学生', merchant: '商家', parent: '家长', venue: '场地方' };
const IDENTITY_LABEL = { none: '未认证', student_verified: '学生认证', realname_verified: '实名认证' };
const PHONE_RE = /^1\d{10}$/;

/** 各角色发布所需的认证状态 */
function requiredIdentity(role) {
  return role === 'student' ? 'student_verified' : 'realname_verified';
}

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
  return myJobRows(userId).map((row) => svc.toListItem(row, svc.getOrComputeRisk(row), null, userId));
}

/** GET /api/me — 角色、脱敏电话、身份状态、收藏/投递/举报/发布记录 */
router.get('/me', (req, res) => {
  const user = getUser(req.userId);

  const favoriteItems = [];
  for (const row of db.prepare('SELECT j.* FROM favorites f JOIN jobs j ON j.id = f.job_id WHERE f.user_id = ? ORDER BY f.created_at DESC').all(req.userId)) {
    favoriteItems.push(svc.toListItem(row, svc.getOrComputeRisk(row), null, req.userId));
  }

  const applications = [];
  for (const app of db.prepare('SELECT * FROM applications WHERE user_id = ? ORDER BY updated_at DESC').all(req.userId)) {
    const row = svc.getJobRow(app.job_id);
    if (!row) continue;
    applications.push({
      id: app.id,
      status: app.status,
      applied: app.status === 'applied',
      job: svc.toListItem(row, svc.getOrComputeRisk(row), null, req.userId),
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
      loggedIn: Boolean(user.account),
      nickname: user.nickname || '校园用户',
      accountMasked: svc.maskPhone(user.account),
      verified: Boolean(user.verified),
      role: user.role,
      roleLabel: ROLE_LABEL[user.role],
      phoneMasked: svc.maskPhone(user.phone),
      identityStatus: user.identity_status,
      identityLabel: IDENTITY_LABEL[user.identity_status],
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
router.put('/me/contact', requireLogin, (req, res) => {
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  if (!PHONE_RE.test(phone)) throw badRequest('请输入正确的 11 位手机号');
  db.prepare('UPDATE users SET phone = ?, updated_at = ? WHERE id = ?').run(phone, new Date().toISOString(), req.userId);
  res.json({ phoneMasked: svc.maskPhone(phone) });
});

/** PUT /api/me/role — 切换学生/商家/家长/场地方；新身份所需认证不匹配时重置认证状态 */
router.put('/me/role', requireLogin, (req, res) => {
  const role = req.body?.role;
  if (!ROLES.includes(role)) throw badRequest('不支持的角色');

  const user = getUser(req.userId);
  const required = requiredIdentity(role);
  const identityStatus = user.identity_status === required ? user.identity_status : 'none';
  const verified = identityStatus === 'none' ? 0 : 1;

  db.prepare('UPDATE users SET role = ?, identity_status = ?, verified = ?, updated_at = ? WHERE id = ?').run(
    role,
    identityStatus,
    verified,
    new Date().toISOString(),
    req.userId
  );
  res.json({
    role,
    roleLabel: ROLE_LABEL[role],
    identityStatus,
    identityLabel: IDENTITY_LABEL[identityStatus],
    verified: Boolean(verified)
  });
});

/** POST /api/verify — 模拟认证：student 学生认证 / realname 校外实名认证（须与当前角色匹配） */
router.post('/verify', requireLogin, (req, res) => {
  const type = req.body?.type;
  if (!['student', 'realname'].includes(type)) throw badRequest('认证类型不正确');

  const user = getUser(req.userId);
  const required = requiredIdentity(user.role);
  const requiredType = user.role === 'student' ? 'student' : 'realname';
  if (type !== requiredType) {
    throw badRequest(`当前身份（${ROLE_LABEL[user.role]}）需完成${IDENTITY_LABEL[required]}`);
  }

  const identityStatus = requiredType === 'student' ? 'student_verified' : 'realname_verified';
  db.prepare('UPDATE users SET identity_status = ?, verified = 1, updated_at = ? WHERE id = ?').run(
    identityStatus,
    new Date().toISOString(),
    req.userId
  );
  res.json({ verified: true, identityStatus, identityLabel: IDENTITY_LABEL[identityStatus] });
});

module.exports = router;
