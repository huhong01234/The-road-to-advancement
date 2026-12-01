/**
 * app.js — Express 入口
 * 路由挂载、frontend/dist 静态托管、统一错误处理。
 * 直接运行时监听 PORT（默认 3000）；被 require 时不监听（供 supertest 使用）。
 */
const express = require('express');
const path = require('path');
const fs = require('fs');

require('./loadEnv').loadEnv(); // 加载本地 .env（LLM API key 等敏感配置，不入 Git）

const { db } = require('./db');
const { attachUser } = require('./middleware/user');
const { errorHandler } = require('./middleware/errors');

const jobsRouter = require('./routes/jobs');
const inspectRouter = require('./routes/inspect');
const reportsRouter = require('./routes/reports');
const reviewsRouter = require('./routes/reviews');
const matchRouter = require('./routes/match');
const meRouter = require('./routes/me');
const knowledgeRouter = require('./routes/knowledge');

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) {
  app.set('trust proxy', 1);
}

app.use(express.json({ limit: '20kb' }));
app.use(attachUser);

// ---- 健康检查 ----
app.get('/api/health', (req, res) => {
  try {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok', db: 'ok', time: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ status: 'error', db: 'error' });
  }
});

// ---- 业务路由 ----
app.use('/api/jobs', jobsRouter);
app.use('/api', inspectRouter); // POST /api/jobs/:id/inspect、POST /api/inspect
app.use('/api', reportsRouter); // POST /api/jobs/:id/report
app.use('/api/reviews', reviewsRouter);
app.use('/api/match', matchRouter);
app.use('/api', meRouter); // GET /api/me、POST /api/verify
app.use('/api/knowledge', knowledgeRouter);

// 未匹配的 API 路由 → 404
app.use('/api', (req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: '接口不存在' } });
});

// ---- 静态托管前端产物（hash 路由，只需 / 返回 index.html） ----
const distDir = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
}

// ---- 兜底错误处理 ----
app.use(errorHandler);

if (require.main === module) {
  // 空库自动播种：部署实例（DB_PATH 指向临时目录）首次启动或重建后自动恢复演示数据
  const jobCount = db.prepare('SELECT COUNT(*) AS c FROM jobs').get();
  if (jobCount.c === 0) {
    const { seed } = require('./seed');
    seed();
  }

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[兼职避雷针] 服务已启动: http://localhost:${PORT}`);
  });
}

module.exports = app;
