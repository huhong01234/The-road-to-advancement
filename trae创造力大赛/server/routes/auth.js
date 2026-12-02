/**
 * routes/auth.js — 账号注册、登录、退出（挂载于 /api/auth）
 * 零新增依赖：密码使用 Node 内置 crypto.scrypt 加盐哈希，永不返回明文或哈希。
 */
const express = require('express');
const crypto = require('crypto');
const { db } = require('../db');
const { HttpError, badRequest, conflict } = require('../middleware/errors');
const { setUserCookie } = require('../middleware/user');
const svc = require('../jobsService');

const router = express.Router();

const PHONE_RE = /^1\d{10}$/;
const PASSWORD_MIN = 6;
const PASSWORD_MAX = 32;
const NICKNAME_MAX = 12;

/** scrypt 加盐哈希（64 字节） */
function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function makePassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: hashPassword(password, salt) };
}

function verifyPassword(password, salt, hash) {
  if (!salt || !hash) return false;
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(hash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function publicUser(row) {
  return {
    id: row.id,
    loggedIn: true,
    nickname: row.nickname || '校园用户',
    accountMasked: svc.maskPhone(row.account),
    role: row.role
  };
}

function validate(input) {
  const account = typeof input?.account === 'string' ? input.account.trim() : '';
  const password = typeof input?.password === 'string' ? input.password : '';
  if (!PHONE_RE.test(account)) throw badRequest('请输入正确的 11 位手机号作为账号');
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    throw badRequest(`密码长度需为 ${PASSWORD_MIN}–${PASSWORD_MAX} 位`);
  }
  return { account, password };
}

/**
 * 游客数据并入账号：收藏/投递复制，举报/评价/发布改归属，随后删除游客。
 * 仅在当前 Cookie 指向游客（无 account）时执行。
 */
const mergeGuestData = db.transaction((guestId, targetId) => {
  if (!guestId || guestId === targetId) return;
  const guest = db.prepare('SELECT id, account FROM users WHERE id = ?').get(guestId);
  if (!guest || guest.account) return;

  db.prepare(
    'INSERT OR IGNORE INTO favorites (user_id, job_id, created_at) SELECT ?, job_id, created_at FROM favorites WHERE user_id = ?'
  ).run(targetId, guestId);
  db.prepare(
    'INSERT OR IGNORE INTO applications (id, user_id, job_id, status, created_at, updated_at) SELECT id, ?, job_id, status, created_at, updated_at FROM applications WHERE user_id = ?'
  ).run(targetId, guestId);
  db.prepare('UPDATE reports SET user_id = ? WHERE user_id = ?').run(targetId, guestId);
  db.prepare('UPDATE reviews SET user_id = ? WHERE user_id = ?').run(targetId, guestId);
  db.prepare('UPDATE jobs SET publisher_user_id = ? WHERE publisher_user_id = ?').run(targetId, guestId);

  db.prepare('DELETE FROM favorites WHERE user_id = ?').run(guestId);
  db.prepare('DELETE FROM applications WHERE user_id = ?').run(guestId);
  db.prepare('DELETE FROM users WHERE id = ?').run(guestId);
});

/** POST /api/auth/register — 创建账号并自动登录 */
router.post('/register', (req, res) => {
  const { account, password } = validate(req.body);
  const nickname = typeof req.body?.nickname === 'string' && req.body.nickname.trim()
    ? req.body.nickname.trim()
    : '校园用户';
  if (nickname.length > NICKNAME_MAX) throw badRequest(`昵称不能超过 ${NICKNAME_MAX} 字`);

  if (db.prepare('SELECT id FROM users WHERE account = ?').get(account)) {
    throw conflict('该手机号已注册，请直接登录', 'ACCOUNT_EXISTS');
  }

  const { salt, hash } = makePassword(password);
  const id = 'u_' + crypto.randomBytes(8).toString('hex');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO users (id, account, password_hash, password_salt, nickname, phone, role, identity_status, verified, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'student', 'none', 0, ?, ?)`
  ).run(id, account, hash, salt, nickname, account, now, now);

  mergeGuestData(req.userId, id);
  setUserCookie(req, res, id);
  res.status(201).json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)) });
});

/** POST /api/auth/login — 登录并切换当前会话 */
router.post('/login', (req, res) => {
  const { account, password } = validate(req.body);
  const row = db.prepare('SELECT * FROM users WHERE account = ?').get(account);
  if (!row || !verifyPassword(password, row.password_salt, row.password_hash)) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', '账号或密码错误');
  }

  mergeGuestData(req.userId, row.id);
  setUserCookie(req, res, row.id);
  res.json({ user: publicUser(row) });
});

/** POST /api/auth/logout — 退出并清除 Cookie（下次请求回到游客态） */
router.post('/logout', (req, res) => {
  res.clearCookie('uid', { path: '/' });
  res.json({ ok: true });
});

module.exports = router;
