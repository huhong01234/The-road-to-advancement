/**
 * user.js — 用户身份解析与登录门槛
 * 浏览器仅保存 HttpOnly Cookie 中的用户 ID；用户态全部落库。
 * 游客可浏览全部页面；操作类接口由 requireLogin 强制登录。
 */
const crypto = require('crypto');
const { db } = require('../db');
const { HttpError } = require('./errors');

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

function getUserRow(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

function createUser() {
  const id = 'u_' + crypto.randomBytes(8).toString('hex');
  const now = new Date().toISOString();
  db.prepare('INSERT INTO users (id, verified, created_at, updated_at) VALUES (?, 0, ?, ?)').run(id, now, now);
  return id;
}

/** Cookie 选项：HttpOnly + SameSite=Lax，HTTPS 时加 Secure */
function cookieOptions(req) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(req.secure || process.env.HTTPS === '1'),
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 天，仅存 ID 不含敏感信息
    path: '/'
  };
}

/** 登录/注册成功后把 Cookie 切换为目标用户 */
function setUserCookie(req, res, userId) {
  res.cookie('uid', userId, cookieOptions(req));
}

/** 请求级中间件：确保 req.userId / req.user 存在，必要时签发新匿名用户 */
function attachUser(req, res, next) {
  const cookies = parseCookies(req);
  const row = cookies.uid ? getUserRow(cookies.uid) : null;

  if (row) {
    req.userId = row.id;
    req.user = row;
    return next();
  }

  const newId = createUser();
  req.userId = newId;
  req.user = getUserRow(newId);
  setUserCookie(req, res, newId);
  next();
}

/** 登录门槛：账号用户（account 非空）才可操作；游客只读 */
function requireLogin(req, res, next) {
  if (!req.user || !req.user.account) {
    next(new HttpError(401, 'LOGIN_REQUIRED', '请先登录后再使用该功能'));
    return;
  }
  next();
}

module.exports = { attachUser, requireLogin, parseCookies, setUserCookie, cookieOptions };
