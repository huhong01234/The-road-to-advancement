/**
 * chat.test.js — 站内聊天回归（独立测试库 chat-test.db）
 * 覆盖：投递自动建会话、双方可读写、越权 403、游客 401、长度校验。
 */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');

const TEST_DB = path.join(__dirname, '..', 'server', 'data', 'chat-test.db');
process.env.DB_PATH = TEST_DB;
for (const suffix of ['', '-wal', '-shm']) {
  const f = TEST_DB + suffix;
  if (fs.existsSync(f)) fs.unlinkSync(f);
}

const { db } = require('../server/db');
const { seed } = require('../server/seed');
const request = require('supertest');
const app = require('../server/app');

seed();

function cookieOf(res) {
  return (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ');
}

async function register(account, nickname) {
  const res = await request(app).post('/api/auth/register').send({ account, password: 'abc12345', nickname });
  assert.strictEqual(res.status, 201, `注册失败：${res.status} ${JSON.stringify(res.body)}`);
  return cookieOf(res);
}

let publisherCookie = '';
let applicantCookie = '';
let outsiderCookie = '';
let jobId = '';
let conversationId = '';

test('发布者注册、完善电话与认证后发布岗位', async () => {
  publisherCookie = await register('13800000002', '发布者小B');
  await request(app).put('/api/me/contact').set('Cookie', publisherCookie).send({ phone: '13800000002' }).expect(200);
  await request(app).post('/api/verify').set('Cookie', publisherCookie).send({ type: 'student' }).expect(200);

  const res = await request(app).post('/api/jobs').set('Cookie', publisherCookie).send({
    title: '周末图书馆整理',
    category: '校园大使',
    salary: '100 元/次',
    location: '校内图书馆',
    schedule: '周六 09:00-12:00',
    description: '整理图书上架，有老师现场指导。',
    skills: ['整理']
  }).expect(201);
  jobId = res.body.id;
  assert.ok(jobId);
});

test('发布者不能投递自己发布的岗位', async () => {
  const res = await request(app).post(`/api/jobs/${jobId}/apply`).set('Cookie', publisherCookie);
  assert.strictEqual(res.status, 409);
  assert.strictEqual(res.body.error.code, 'CANNOT_APPLY_OWN_JOB');

  // 列表与详情都应标记 isOwner，供前端隐藏接单入口
  const list = await request(app).get('/api/jobs').set('Cookie', publisherCookie).expect(200);
  assert.strictEqual(list.body.items.find((i) => i.id === jobId).isOwner, true);
  const detail = await request(app).get(`/api/jobs/${jobId}`).set('Cookie', publisherCookie).expect(200);
  assert.strictEqual(detail.body.isOwner, true);
});

test('投递者投递后自动建立会话', async () => {
  applicantCookie = await register('13800000003', '投递者小A');
  await request(app).post(`/api/jobs/${jobId}/apply`).set('Cookie', applicantCookie).expect(201);

  const res = await request(app).get('/api/conversations').set('Cookie', applicantCookie).expect(200);
  assert.strictEqual(res.body.items.length, 1);
  assert.strictEqual(res.body.items[0].jobTitle, '周末图书馆整理');
  assert.strictEqual(res.body.items[0].peerNickname, '发布者小B');
  conversationId = res.body.items[0].id;
});

test('投递者发消息，发布者能读到并产生未读数', async () => {
  const sent = await request(app)
    .post(`/api/conversations/${conversationId}/messages`)
    .set('Cookie', applicantCookie)
    .send({ content: '你好，周六我可以到岗，需要提前准备什么吗？' })
    .expect(201);
  assert.strictEqual(sent.body.mine, true);

  const list = await request(app).get('/api/conversations').set('Cookie', publisherCookie).expect(200);
  assert.strictEqual(list.body.items.length, 1);
  assert.strictEqual(list.body.items[0].unreadCount, 1);
  assert.ok(list.body.unreadTotal >= 1);

  const msgs = await request(app)
    .get(`/api/conversations/${conversationId}/messages`)
    .set('Cookie', publisherCookie)
    .expect(200);
  assert.strictEqual(msgs.body.items.length, 1);
  assert.strictEqual(msgs.body.items[0].mine, false);
  assert.strictEqual(msgs.body.conversation.peerNickname, '投递者小A');
});

test('标记已读后未读数归零；发布者回复双方可见', async () => {
  await request(app).post(`/api/conversations/${conversationId}/read`).set('Cookie', publisherCookie).expect(200);
  let list = await request(app).get('/api/conversations').set('Cookie', publisherCookie).expect(200);
  assert.strictEqual(list.body.items[0].unreadCount, 0);

  await request(app)
    .post(`/api/conversations/${conversationId}/messages`)
    .set('Cookie', publisherCookie)
    .send({ content: '不用准备，提前十分钟到图书馆门口即可。' })
    .expect(201);

  const msgs = await request(app)
    .get(`/api/conversations/${conversationId}/messages`)
    .set('Cookie', applicantCookie)
    .expect(200);
  assert.strictEqual(msgs.body.items.length, 2);
  assert.strictEqual(msgs.body.items[1].mine, false);

  list = await request(app).get('/api/conversations').set('Cookie', applicantCookie).expect(200);
  assert.strictEqual(list.body.items[0].unreadCount, 1);
});

test('第三方账号不能读取会话（403）', async () => {
  outsiderCookie = await register('13800000004', '路人小C');
  const res = await request(app)
    .get(`/api/conversations/${conversationId}/messages`)
    .set('Cookie', outsiderCookie);
  assert.strictEqual(res.status, 403);
  assert.strictEqual(res.body.error.code, 'FORBIDDEN');
});

test('未投递者不能发起会话（403 APPLY_REQUIRED）', async () => {
  const res = await request(app).post(`/api/jobs/${jobId}/conversations`).set('Cookie', outsiderCookie);
  assert.strictEqual(res.status, 403);
  assert.strictEqual(res.body.error.code, 'APPLY_REQUIRED');
});

test('游客访问会话接口返回 401 LOGIN_REQUIRED', async () => {
  const res = await request(app).get('/api/conversations');
  assert.strictEqual(res.status, 401);
  assert.strictEqual(res.body.error.code, 'LOGIN_REQUIRED');
});

test('空消息与超长消息返回 400', async () => {
  await request(app)
    .post(`/api/conversations/${conversationId}/messages`)
    .set('Cookie', applicantCookie)
    .send({ content: '   ' })
    .expect(400);
  await request(app)
    .post(`/api/conversations/${conversationId}/messages`)
    .set('Cookie', applicantCookie)
    .send({ content: '长'.repeat(501) })
    .expect(400);
});

test.after?.(() => {
  db.close();
});

process.on('exit', () => {
  try { db.close(); } catch (e) { /* noop */ }
});
