/**
 * db.js — SQLite 连接、建表、初始化
 * 表结构与 docs/技术文档.md §3 数据模型保持一致。
 */
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'jianzhi.db');

// 确保数据目录存在（DB_PATH 可被环境变量覆盖到任意位置）
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const DDL = `
CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  salary TEXT NOT NULL,
  location TEXT NOT NULL,
  distance INTEGER NOT NULL,
  schedule TEXT NOT NULL,
  description TEXT NOT NULL,
  publisher TEXT NOT NULL,
  publisher_user_id TEXT,
  publisher_identity TEXT,
  skills_json TEXT NOT NULL,
  time_slots_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS risk_results (
  job_id TEXT PRIMARY KEY,
  level TEXT NOT NULL,
  tags_json TEXT NOT NULL,
  reason TEXT NOT NULL,
  advice TEXT NOT NULL,
  computed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  account TEXT,
  password_hash TEXT,
  password_salt TEXT,
  nickname TEXT,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'student' CHECK(role IN ('student','merchant','parent','venue')),
  identity_status TEXT NOT NULL DEFAULT 'none' CHECK(identity_status IN ('none','student_verified','realname_verified')),
  verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('applied','cancelled')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(user_id, job_id)
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(user_id, job_id)
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  job_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  author TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS inspection_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  source TEXT NOT NULL CHECK(source IN ('job','free_text')),
  input_hash TEXT NOT NULL,
  result_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS knowledge (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  tip TEXT NOT NULL
);

-- 站内聊天：一个岗位 + 一个投递者 = 一个会话；仅投递双方可见
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  applicant_id TEXT NOT NULL,
  publisher_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_message_at TEXT,
  UNIQUE(job_id, applicant_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_jobs_category ON jobs(category);
CREATE INDEX IF NOT EXISTS idx_jobs_distance ON jobs(distance);
CREATE INDEX IF NOT EXISTS idx_risk_level ON risk_results(level);
CREATE INDEX IF NOT EXISTS idx_applications_user ON applications(user_id);
CREATE INDEX IF NOT EXISTS idx_reports_job ON reports(job_id);
CREATE INDEX IF NOT EXISTS idx_reviews_job ON reviews(job_id);
CREATE INDEX IF NOT EXISTS idx_inspection_hash ON inspection_logs(input_hash);
CREATE INDEX IF NOT EXISTS idx_conversations_applicant ON conversations(applicant_id);
CREATE INDEX IF NOT EXISTS idx_conversations_publisher ON conversations(publisher_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at);
`;

function initSchema() {
  db.exec(DDL);
  migrate();
}

/** 轻量迁移：老库补齐 v7 新增列（幂等） */
function migrate() {
  const jobCols = db.prepare('PRAGMA table_info(jobs)').all().map((c) => c.name);
  if (!jobCols.includes('publisher_user_id')) {
    db.exec('ALTER TABLE jobs ADD COLUMN publisher_user_id TEXT');
  }
  if (!jobCols.includes('publisher_identity')) {
    db.exec('ALTER TABLE jobs ADD COLUMN publisher_identity TEXT');
  }
  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!userCols.includes('phone')) {
    db.exec('ALTER TABLE users ADD COLUMN phone TEXT');
  }
  if (!userCols.includes('role')) {
    db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'student'");
  }
  if (!userCols.includes('identity_status')) {
    db.exec("ALTER TABLE users ADD COLUMN identity_status TEXT NOT NULL DEFAULT 'none'");
  }
  if (!userCols.includes('account')) {
    db.exec('ALTER TABLE users ADD COLUMN account TEXT');
  }
  if (!userCols.includes('password_hash')) {
    db.exec('ALTER TABLE users ADD COLUMN password_hash TEXT');
  }
  if (!userCols.includes('password_salt')) {
    db.exec('ALTER TABLE users ADD COLUMN password_salt TEXT');
  }
  if (!userCols.includes('nickname')) {
    db.exec('ALTER TABLE users ADD COLUMN nickname TEXT');
  }
  // 账号（手机号）唯一；游客的 account 为 NULL，不参与唯一约束
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_account ON users(account) WHERE account IS NOT NULL');
}

initSchema();

module.exports = { db, DB_PATH, initSchema };
