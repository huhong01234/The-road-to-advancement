/**
 * loadEnv.js — 零依赖 .env 加载器（API key 等敏感配置只存本地，不入 Git）
 * - 读取项目根目录 .env（若存在），KEY=VALUE 逐行解析；
 * - 不覆盖已存在的环境变量（进程环境优先）；
 * - .env 模板见 .env.example，真实 key 只写在 .env。
 */
const fs = require('fs');
const path = require('path');

function loadEnv() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return false;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx <= 0) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
  return true;
}

module.exports = { loadEnv };
