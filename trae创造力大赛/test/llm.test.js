/**
 * llm.test.js — LLM 润色层回退与恒定性测试（不依赖真实 key / 外网）
 * 场景：
 * 1. 未配置 key → polishRisk 原样返回规则结果（预置文案）；
 * 2. 配置了 key 但端点不可达 → 网络失败静默回退预置文案，定级不受影响；
 * 3. 自由文本体检同一文本两次 → 命中缓存，结果 deepEqual 恒定。
 */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');

const TEST_DB = path.join(__dirname, '..', 'server', 'data', 'llm-test.db');
process.env.DB_PATH = TEST_DB;
// 模拟「有 key 但网络不可达」：指向本机黑洞端口，快速失败
process.env.LLM_API_KEY = 'sk-test-unreachable';
process.env.LLM_BASE_URL = 'http://127.0.0.1:9';
process.env.LLM_TIMEOUT_MS = 1500;

for (const suffix of ['', '-wal', '-shm']) {
  const f = TEST_DB + suffix;
  if (fs.existsSync(f)) fs.unlinkSync(f);
}

const { seed } = require('../server/seed');
const { polishRisk } = require('../server/jobsService');
const { llmEnabled } = require('../server/llmClient');
const request = require('supertest');
const app = require('../server/app');

seed();

test('llmEnabled 由 LLM_API_KEY 决定', () => {
  assert.strictEqual(llmEnabled(), true); // 本用例内已注入测试 key
});

test('网络不可达时 polishRisk 回退规则预置文案（LLM 失败不影响定级）', async () => {
  const base = {
    level: 'red',
    tags: ['要求先交费'],
    reason: '该岗位要求入职前缴纳费用，正规兼职不应向求职者收取任何费用。',
    advice: '建议不投递，并一键举报。'
  };
  const out = await polishRisk('缴纳 288 元押金即可上岗', base);
  assert.strictEqual(out.level, 'red');
  assert.strictEqual(out.reason, base.reason); // 回退预置文案
});

test('polishRisk 定级未变时复用缓存 reason（不依赖 LLM）', async () => {
  const base = {
    level: 'yellow',
    tags: ['信息含糊'],
    reason: '预置文案A',
    advice: '建议核实后再决定。'
  };
  const cached = { level: 'yellow', tags: ['信息含糊'], reason: '已润色的文案B' };
  const out = await polishRisk('待遇面议详情私聊', base, cached);
  assert.strictEqual(out.reason, '已润色的文案B'); // 复用缓存，恒定
});

let cookie = '';

// 操作类接口需登录：先注册账号并取 Cookie
test('注册测试账号（后续体检调用以账号身份执行）', async () => {
  const res = await request(app).post('/api/auth/register').send({
    account: '13800009999',
    password: 'abc12345'
  });
  cookie = (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ') || cookie;
  assert.strictEqual(res.status, 201);
});

test('自由文本体检：网络失败回退预置文案且返回 red', async () => {
  const res = await request(app).post('/api/inspect').set('Cookie', cookie).send({ text: '足不出户，日赚百元，先垫付刷单' });
  cookie = (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ') || cookie;
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.level, 'red');
  assert.ok(res.body.tags.includes('刷单返利'));
});

test('自由文本体检：同一文本重复提交命中缓存，结果恒定', async () => {
  const text = '足不出户，日赚百元，先垫付刷单';
  const first = await request(app).post('/api/inspect').set('Cookie', cookie).send({ text });
  const second = await request(app).post('/api/inspect').set('Cookie', cookie).send({ text });
  assert.strictEqual(first.status, 200);
  assert.strictEqual(second.status, 200);
  assert.deepStrictEqual(first.body, second.body);
});

test('无 key 环境下 polishRisk 原样返回（模拟删 key）', async () => {
  const saved = process.env.LLM_API_KEY;
  delete process.env.LLM_API_KEY;
  const { llmEnabled } = require('../server/llmClient');
  assert.strictEqual(llmEnabled(), false);
  const base = { level: 'green', tags: [], reason: '预置文案C', advice: '可以正常投递。' };
  const out = await polishRisk('星火教育家教', base, null);
  assert.strictEqual(out.reason, '预置文案C');
  process.env.LLM_API_KEY = saved;
});

test.after(() => {
  const { db } = require('../server/db');
  db.close();
});
