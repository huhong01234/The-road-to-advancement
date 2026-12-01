/**
 * user.js — 匿名用户 ID 签发与解析
 * 浏览器仅保存 HttpOnly Cookie 中的匿名用户 ID；用户态全部落库。
 */
const crypto = require('crypto');
const { db } = require('../db');

/** 轻量 Cookie 解析（不引入 cookie-parser 依赖） */
function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function findById(id) {
  return db.prepare('SELECT id FROM users WHERE id = ?').get(id);
}

function createUser() {
  const id = 'u_' + crypto.randomBytes(8).toString('hex');
  const now = new Date().toISOString();
  db.prepare('INSERT INTO users (id, verified, created_at, updated_at) VALUES (?, 0, ?, ?)').run(id, now, now);
  return id;
}

/** 请求级中间件：确保 req.userId 存在，必要时签发新匿名用户 */
function attachUser(req, res, next) {
  const cookies = parseCookies(req);
  const uid = cookies.uid && findById(cookies.uid) ? cookies.uid : null;

  if (uid) {
    req.userId = uid;
    return next();
  }

  const newId = createUser();
  req.userId = newId;
  res.cookie('uid', newId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(req.secure || process.env.HTTPS === '1'),
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 天，仅存 ID 不含敏感信息
    path: '/'
  });
  next();
}

module.exports = { attachUser, parseCookies };
