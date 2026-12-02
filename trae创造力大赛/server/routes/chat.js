/**
 * routes/chat.js — 站内聊天（挂载于 /api）
 * 一个岗位 + 一个投递者 = 一个会话；仅投递双方可读写，禁止越权。
 * POST /api/jobs/:id/conversations   投递者发起会话（幂等）
 * GET  /api/conversations            我的会话列表（含未读数）
 * GET  /api/conversations/:id/messages
 * POST /api/conversations/:id/messages
 * POST /api/conversations/:id/read
 */
const express = require('express');
const { db } = require('../db');
const { HttpError, badRequest, notFound, conflict } = require('../middleware/errors');
const { requireLogin } = require('../middleware/user');
const svc = require('../jobsService');

const router = express.Router();

const CONTENT_MAX = 500;
const MESSAGE_LIMIT = 100;

function getJobRow(id) {
  return db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
}

function getConversation(id) {
  return db.prepare('SELECT * FROM conversations WHERE id = ?').get(id);
}

function assertParticipant(conv, userId) {
  if (conv.applicant_id !== userId && conv.publisher_id !== userId) {
    throw new HttpError(403, 'FORBIDDEN', '无权访问该会话');
  }
}

function nicknameOf(userId) {
  if (!userId) return '校园用户';
  const row = db.prepare('SELECT nickname FROM users WHERE id = ?').get(userId);
  return (row && row.nickname) || '校园用户';
}

function conversationView(conv) {
  const job = getJobRow(conv.job_id);
  return {
    id: conv.id,
    jobId: conv.job_id,
    jobTitle: job ? job.title : '已下架岗位',
    role: null,
    peerNickname: null,
    createdAt: conv.created_at,
    lastMessageAt: conv.last_message_at
  };
}

/** POST /api/jobs/:id/conversations — 投递者与发布者建立会话（幂等） */
router.post('/jobs/:id/conversations', requireLogin, (req, res) => {
  const job = getJobRow(req.params.id);
  if (!job) throw notFound('岗位不存在');
  if (!job.publisher_user_id) {
    throw conflict('该岗位由平台发布，暂未开通站内沟通', 'CHAT_UNAVAILABLE');
  }
  if (job.publisher_user_id === req.userId) {
    throw badRequest('不能与自己发布的岗位建立会话');
  }

  const applied = db
    .prepare("SELECT 1 FROM applications WHERE user_id = ? AND job_id = ? AND status = 'applied'")
    .get(req.userId, job.id);
  if (!applied) {
    throw new HttpError(403, 'APPLY_REQUIRED', '投递该岗位后即可与发布者沟通');
  }

  let conv = db
    .prepare('SELECT * FROM conversations WHERE job_id = ? AND applicant_id = ?')
    .get(job.id, req.userId);
  if (!conv) {
    const id = svc.shortId('conv');
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO conversations (id, job_id, applicant_id, publisher_id, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, job.id, req.userId, job.publisher_user_id, now);
    conv = getConversation(id);
  }

  res.status(201).json({
    id: conv.id,
    jobId: conv.job_id,
    jobTitle: job.title,
    peerNickname: nicknameOf(job.publisher_user_id)
  });
});

/** GET /api/conversations — 我的会话列表（按最后消息时间倒序） */
router.get('/conversations', requireLogin, (req, res) => {
  const rows = db
    .prepare(`
      SELECT * FROM conversations
      WHERE applicant_id = ? OR publisher_id = ?
      ORDER BY COALESCE(last_message_at, created_at) DESC
    `)
    .all(req.userId, req.userId);

  const items = rows.map((conv) => {
    const view = conversationView(conv);
    const isApplicant = conv.applicant_id === req.userId;
    view.role = isApplicant ? 'applicant' : 'publisher';
    view.peerNickname = nicknameOf(isApplicant ? conv.publisher_id : conv.applicant_id);

    const last = db
      .prepare('SELECT content, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1')
      .get(conv.id);
    view.lastMessage = last ? last.content : '';
    if (last) view.lastMessageAt = last.created_at;

    view.unreadCount = db
      .prepare('SELECT COUNT(*) AS n FROM messages WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL')
      .get(conv.id, req.userId).n;
    return view;
  });

  res.json({ items, unreadTotal: items.reduce((sum, i) => sum + i.unreadCount, 0) });
});

/** GET /api/conversations/:id/messages — 最近 100 条（升序） */
router.get('/conversations/:id/messages', requireLogin, (req, res) => {
  const conv = getConversation(req.params.id);
  if (!conv) throw notFound('会话不存在');
  assertParticipant(conv, req.userId);

  const rows = db
    .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT ?')
    .all(conv.id, MESSAGE_LIMIT)
    .reverse();

  const view = conversationView(conv);
  view.role = conv.applicant_id === req.userId ? 'applicant' : 'publisher';
  view.peerNickname = nicknameOf(conv.applicant_id === req.userId ? conv.publisher_id : conv.applicant_id);

  res.json({
    conversation: view,
    items: rows.map((m) => ({
      id: m.id,
      senderId: m.sender_id,
      mine: m.sender_id === req.userId,
      content: m.content,
      createdAt: m.created_at,
      readAt: m.read_at
    }))
  });
});

/** POST /api/conversations/:id/messages — 发送消息 */
router.post('/conversations/:id/messages', requireLogin, (req, res) => {
  const conv = getConversation(req.params.id);
  if (!conv) throw notFound('会话不存在');
  assertParticipant(conv, req.userId);

  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  if (!content) throw badRequest('消息不能为空');
  if (content.length > CONTENT_MAX) throw badRequest(`消息不能超过 ${CONTENT_MAX} 字`);

  const id = svc.shortId('msg');
  const now = new Date().toISOString();
  db.prepare('INSERT INTO messages (id, conversation_id, sender_id, content, created_at) VALUES (?, ?, ?, ?, ?)').run(
    id,
    conv.id,
    req.userId,
    content,
    now
  );
  db.prepare('UPDATE conversations SET last_message_at = ? WHERE id = ?').run(now, conv.id);

  res.status(201).json({ id, senderId: req.userId, mine: true, content, createdAt: now, readAt: null });
});

/** POST /api/conversations/:id/read — 把对方消息标记为已读 */
router.post('/conversations/:id/read', requireLogin, (req, res) => {
  const conv = getConversation(req.params.id);
  if (!conv) throw notFound('会话不存在');
  assertParticipant(conv, req.userId);

  db.prepare(
    'UPDATE messages SET read_at = ? WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL'
  ).run(new Date().toISOString(), conv.id, req.userId);

  res.json({ unread: 0 });
});

module.exports = router;
