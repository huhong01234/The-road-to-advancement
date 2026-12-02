/**
 * api.test.js — API 回归测试（docs/技术文档.md §10.2）
 * 使用独立测试库 server/data/test.db，不污染演示库。
 */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');

const TEST_DB = path.join(__dirname, '..', 'server', 'data', 'test.db');
process.env.DB_PATH = TEST_DB;

// 先删旧测试库，再加载 app（db.js 在 require 时打开连接）
for (const suffix of ['', '-wal', '-shm']) {
  const f = TEST_DB + suffix;
  if (fs.existsSync(f)) fs.unlinkSync(f);
}

const { db } = require('../server/db');
const { seed } = require('../server/seed');
const request = require('supertest');
const app = require('../server/app');

seed();

// supertest 会话内维护匿名 Cookie
let cookie = '';

function withCookie(req) {
  return cookie ? req.set('Cookie', cookie) : req;
}

function captureCookie(res) {
  const set = res.headers['set-cookie'];
  if (set) {
    // 始终取最新 Cookie（注册/登录后 uid 会切换为账号用户）
    cookie = Array.isArray(set) ? set.map((c) => c.split(';')[0]).join('; ') : set.split(';')[0];
  }
}

test('GET /api/health 返回 200 且数据库正常', async () => {
  const res = await request(app).get('/api/health');
  captureCookie(res);
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.status, 'ok');
  assert.strictEqual(res.body.db, 'ok');
});

// 操作类接口需登录：先注册测试账号（后续测试均以账号身份执行）
test('POST /api/auth/register 创建账号并自动登录', async () => {
  const res = await request(app).post('/api/auth/register').send({
    account: '13800001234',
    password: 'abc12345',
    nickname: '测试账号'
  });
  captureCookie(res);
  assert.strictEqual(res.status, 201);
  assert.strictEqual(res.body.user.nickname, '测试账号');
  assert.strictEqual(res.body.user.accountMasked, '138****1234');
});

test('游客操作返回 401 LOGIN_REQUIRED（游客只读）', async () => {
  // 不带 Cookie 请求 = 新游客会话
  const fav = await request(app).post('/api/jobs/job_001/favorite');
  assert.strictEqual(fav.status, 401);
  assert.strictEqual(fav.body.error.code, 'LOGIN_REQUIRED');

  const inspect = await request(app).post('/api/inspect').send({ text: '测试文本' });
  assert.strictEqual(inspect.status, 401);
  assert.strictEqual(inspect.body.error.code, 'LOGIN_REQUIRED');

  const report = await request(app).post('/api/jobs/job_001/report').send({ reason: 'charge_fee', note: 'x' });
  assert.strictEqual(report.status, 401);
  assert.strictEqual(report.body.error.code, 'LOGIN_REQUIRED');
});

test('GET /api/jobs 返回 20+ 条岗位与 summary', async () => {
  const res = await withCookie(request(app).get('/api/jobs')).expect(200);
  captureCookie(res);
  assert.ok(res.body.items.length >= 20, `岗位数应 ≥20，实际 ${res.body.items.length}`);
  assert.deepStrictEqual(Object.keys(res.body.summary), ['total', 'green', 'yellow', 'red']);
  const red = res.body.items.filter((i) => i.risk.level === 'red');
  assert.ok(red.length >= 5, `红色诈骗样例应 ≥5，实际 ${red.length}`);
  const item = res.body.items[0];
  assert.ok(item.risk && ['red', 'yellow', 'green'].includes(item.risk.level));
  assert.ok(typeof item.favorite === 'boolean' && typeof item.applied === 'boolean');
});

test('GET /api/jobs 支持风险筛选', async () => {
  const res = await withCookie(request(app).get('/api/jobs?risk=red')).expect(200);
  assert.ok(res.body.items.length >= 5);
  assert.ok(res.body.items.every((i) => i.risk.level === 'red'));
});

test('GET /api/jobs/not_exists 返回 404', async () => {
  const res = await withCookie(request(app).get('/api/jobs/not_exists')).expect(404);
  assert.strictEqual(res.body.error.code, 'NOT_FOUND');
});

test('POST /api/inspect 空文本返回 400', async () => {
  const res = await withCookie(request(app).post('/api/inspect').send({ text: '' })).expect(400);
  assert.strictEqual(res.body.error.code, 'VALIDATION_ERROR');
});

test('POST /api/inspect 刷单样例返回 red', async () => {
  const res = await withCookie(request(app).post('/api/inspect').send({ text: '足不出户，日赚百元，先垫付刷单' })).expect(200);
  assert.strictEqual(res.body.level, 'red');
  assert.ok(res.body.tags.includes('刷单返利'));
});

test('POST /api/jobs/:id/apply 投递 201，撤销 200，刷新仍在（数据库为准）', async () => {
  const jobId = 'job_001';
  let res = await withCookie(request(app).post(`/api/jobs/${jobId}/apply`)).expect(201);
  captureCookie(res);
  assert.strictEqual(res.body.applied, true);

  // 数据库确有记录（刷新仍在）
  const row = db.prepare('SELECT * FROM applications WHERE job_id = ?').get(jobId);
  assert.ok(row && row.status === 'applied');

  // 详情接口反映已投递
  res = await withCookie(request(app).get(`/api/jobs/${jobId}`)).expect(200);
  assert.strictEqual(res.body.applied, true);

  // 撤销
  res = await withCookie(request(app).delete(`/api/jobs/${jobId}/apply`)).expect(200);
  assert.strictEqual(res.body.applied, false);
  res = await withCookie(request(app).get(`/api/jobs/${jobId}`)).expect(200);
  assert.strictEqual(res.body.applied, false);
});

test('重复投递返回 409', async () => {
  const jobId = 'job_002';
  await withCookie(request(app).post(`/api/jobs/${jobId}/apply`)).expect(201);
  await withCookie(request(app).post(`/api/jobs/${jobId}/apply`)).expect(409);
  await withCookie(request(app).delete(`/api/jobs/${jobId}/apply`)).expect(200);
});

test('POST /api/jobs/:id/report 举报 201 并返回重算风险', async () => {
  const jobId = 'job_001';
  const res = await withCookie(request(app).post(`/api/jobs/${jobId}/report`).send({
    reason: 'charge_fee',
    note: '岗位要求先交 100 元押金'
  })).expect(201);
  assert.ok(res.body.reportId);
  assert.strictEqual(res.body.status, 'submitted');
  assert.strictEqual(res.body.risk.level, 'red');
  assert.ok(res.body.risk.tags.includes('先交费/押金') || res.body.risk.tags.includes('要求先交费'));

  // 首页带「被举报」标识
  const list = await withCookie(request(app).get('/api/jobs')).expect(200);
  const item = list.body.items.find((i) => i.id === jobId);
  assert.strictEqual(item.reported, true);
});

test('举报非法原因返回 400', async () => {
  await withCookie(request(app).post('/api/jobs/job_003/report').send({ reason: '随便' })).expect(400);
});

test('POST /api/reviews 发布评价 201，超长文本 400', async () => {
  const res = await withCookie(request(app).post('/api/reviews').send({
    jobId: 'job_004',
    rating: 5,
    text: '正规岗位，推荐。',
    author: '测试同学'
  })).expect(201);
  assert.strictEqual(res.body.rating, 5);

  await withCookie(request(app).post('/api/reviews').send({
    jobId: 'job_004',
    rating: 5,
    text: '长'.repeat(301)
  })).expect(400);

  const list = await withCookie(request(app).get('/api/reviews?jobId=job_004')).expect(200);
  assert.strictEqual(list.body.items.length, 1);
  assert.strictEqual(list.body.summary.count, 1);
});

test('GET /api/me 返回用户态（含刚投递/举报记录）', async () => {
  await withCookie(request(app).post('/api/jobs/job_006/apply')).expect(201);
  const res = await withCookie(request(app).get('/api/me')).expect(200);
  assert.ok(res.body.user.id);
  assert.strictEqual(res.body.user.verified, false);
  assert.ok(res.body.applications.some((a) => a.job.id === 'job_006' && a.applied));
  assert.ok(res.body.reports.some((r) => r.jobId === 'job_001'));
});

test('POST /api/verify 模拟学生认证后 verified=true', async () => {
  const res = await withCookie(request(app).post('/api/verify')).send({ type: 'student' }).expect(200);
  assert.strictEqual(res.body.verified, true);
  const me = await withCookie(request(app).get('/api/me')).expect(200);
  assert.strictEqual(me.body.user.verified, true);
  assert.strictEqual(me.body.user.identityStatus, 'student_verified');
});

test('POST /api/jobs/:id/inspect 实时体检更新缓存', async () => {
  const res = await withCookie(request(app).post('/api/jobs/job_001/inspect')).expect(200);
  assert.ok(['red', 'yellow', 'green'].includes(res.body.level));
  // 举报后重算应保持 red
  assert.strictEqual(res.body.level, 'red');
});

test('POST /api/match 智能匹配返回带理由的推荐', async () => {
  const res = await withCookie(request(app).post('/api/match').send({
    skills: ['英语'],
    timeSlots: ['周三16:00-18:00'],
    maxDistance: 500
  })).expect(200);
  assert.ok(res.body.items.length > 0);
  assert.ok(res.body.items.every((i) => i.risk.level !== 'red'));
  assert.ok(res.body.items[0].reason.length > 0);
});

test('POST /api/match 空输入返回 400', async () => {
  await withCookie(request(app).post('/api/match').send({})).expect(400);
});

test('GET /api/knowledge 返回知识库', async () => {
  const res = await withCookie(request(app).get('/api/knowledge')).expect(200);
  assert.ok(res.body.items.length >= 6);
});

test('收藏与取消收藏', async () => {
  await withCookie(request(app).post('/api/jobs/job_007/favorite')).expect(201);
  let detail = await withCookie(request(app).get('/api/jobs/job_007')).expect(200);
  assert.strictEqual(detail.body.favorite, true);
  await withCookie(request(app).delete('/api/jobs/job_007/favorite')).expect(200);
  detail = await withCookie(request(app).get('/api/jobs/job_007')).expect(200);
  assert.strictEqual(detail.body.favorite, false);
});

test('未知 API 返回 404 统一错误结构', async () => {
  const res = await withCookie(request(app).get('/api/unknown')).expect(404);
  assert.deepStrictEqual(Object.keys(res.body.error), ['code', 'message']);
});

// 测试后清理
test.after?.(() => {
  db.close();
});

process.on('exit', () => {
  try { db.close(); } catch (e) { /* noop */ }
});
