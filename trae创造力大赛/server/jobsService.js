/**
 * jobsService.js — 岗位序列化与风险计算共享逻辑
 * 供 routes/jobs / inspect / reports / me / match 复用。
 */
const crypto = require('crypto');
const { db } = require('./db');
const { inspectJob } = require('./riskEngine');
const { llmEnabled, polishReason } = require('./llmClient');

/** 举报原因选项（举报页与举报接口共用） */
const REASON_OPTIONS = [
  { id: 'charge_fee', name: '先交费/押金' },
  { id: 'high_pay', name: '高薪异常' },
  { id: 'rebate_scam', name: '刷单返利' },
  { id: 'overseas_referral', name: '境外高薪' },
  { id: 'private_deal', name: '私下转账' },
  { id: 'other', name: '其他' }
];

const REASON_MAP = Object.fromEntries(REASON_OPTIONS.map((o) => [o.id, o]));

/** 行记录 → 岗位对象（解析 JSON 字段） */
function rowToJob(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    salary: row.salary,
    location: row.location,
    distance: row.distance,
    schedule: row.schedule,
    description: row.description,
    publisher: row.publisher,
    publisherIdentity: row.publisher_identity || null,
    skills: JSON.parse(row.skills_json),
    timeSlots: JSON.parse(row.time_slots_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/** risk_results 行 → 前端风险对象 */
function riskRowToRisk(row) {
  if (!row) return null;
  return {
    level: row.level,
    tags: JSON.parse(row.tags_json),
    reason: row.reason,
    advice: row.advice
  };
}

/** 读取岗位行 */
function getJobRow(id) {
  return db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
}

/**
 * 计算岗位风险（引擎结果 + 举报信号合并，确定性）：
 * - 无举报 → 引擎结果；
 * - 有诈骗类举报 → red，标签并入举报原因；
 * - 仅「其他」举报且引擎为绿 → yellow。
 * @param {object} job 岗位对象
 * @param {string|null} pendingReason 即将写入的举报原因（先算后写时使用）
 */
function computeJobRisk(job, pendingReason = null) {
  const base = inspectJob(job);
  const reasons = db.prepare('SELECT reason FROM reports WHERE job_id = ?').all(job.id).map((r) => r.reason);
  if (pendingReason) reasons.push(pendingReason);
  if (reasons.length === 0) return base;

  const scamReasons = [...new Set(reasons.filter((r) => r && REASON_MAP[r] && r !== 'other'))];
  if (scamReasons.length > 0) {
    const names = scamReasons.map((r) => REASON_MAP[r].name);
    const tags = [...new Set([...base.tags, ...names])];
    return {
      level: 'red',
      tags,
      reason: `该岗位已有学生举报（${names.join('、')}），并命中风险特征，请谨慎对待。`,
      advice: '建议不投递，并保持警惕。'
    };
  }

  if (base.level === 'green') {
    return {
      level: 'yellow',
      tags: ['被学生举报'],
      reason: '该岗位已有学生举报，建议核实发布主体后再决定。',
      advice: '建议核实后再投递。'
    };
  }
  return base;
}

/** 读取风险缓存；无缓存时计算并写入 */
function getOrComputeRisk(jobRow) {
  const cached = db.prepare('SELECT * FROM risk_results WHERE job_id = ?').get(jobRow.id);
  if (cached) return riskRowToRisk(cached);
  const job = rowToJob(jobRow);
  const risk = computeJobRisk(job);
  saveRisk(jobRow.id, risk);
  return risk;
}

/** 读取风险缓存（未命中返回 null） */
function getCachedRisk(jobId) {
  const row = db.prepare('SELECT * FROM risk_results WHERE job_id = ?').get(jobId);
  return row ? riskRowToRisk(row) : null;
}

function tagsEqual(a, b) {
  return a.length === b.length && a.every((t, i) => t === b[i]);
}

/**
 * LLM 理由润色（可选）：定级与标签保持规则引擎结果不变，只改 reason 文案。
 * 恒定策略：定级未变时复用已落库的 reason（不重复调用 LLM）；LLM 失败/未启用 → 预置文案。
 * @param {string} inputText 待检文本
 * @param {object} risk 规则引擎结果
 * @param {object|null} cached 该输入已有的缓存结果（可选）
 */
async function polishRisk(inputText, risk, cached = null) {
  if (cached && cached.level === risk.level && tagsEqual(cached.tags, risk.tags)) {
    return { ...risk, reason: cached.reason };
  }
  if (!llmEnabled()) return risk;
  const reason = await polishReason(inputText, risk);
  return reason ? { ...risk, reason } : risk;
}

/** 写入/更新风险缓存 */
function saveRisk(jobId, risk) {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO risk_results (job_id, level, tags_json, reason, advice, computed_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(job_id) DO UPDATE SET level = excluded.level, tags_json = excluded.tags_json,
       reason = excluded.reason, advice = excluded.advice, computed_at = excluded.computed_at`
  ).run(jobId, risk.level, JSON.stringify(risk.tags), risk.reason, risk.advice, now);
}

/** 当前用户对岗位的收藏/投递/举报标记 */
function getUserFlags(userId) {
  const favSet = new Set(
    (db.prepare('SELECT job_id FROM favorites WHERE user_id = ?').all(userId) || []).map((r) => r.job_id)
  );
  const appMap = new Map();
  for (const r of db.prepare('SELECT job_id, status FROM applications WHERE user_id = ?').all(userId) || []) {
    appMap.set(r.job_id, r.status);
  }
  const reportedSet = new Set(
    (db.prepare('SELECT DISTINCT job_id FROM reports').all() || []).map((r) => r.job_id)
  );
  return { favSet, appMap, reportedSet };
}

/** 岗位行 → 列表/详情条目（含风险与用户标记） */
function toListItem(jobRow, risk, flags, userId) {
  const job = rowToJob(jobRow);
  return {
    id: job.id,
    title: job.title,
    category: job.category,
    salary: job.salary,
    location: job.location,
    distance: job.distance,
    schedule: job.schedule,
    description: job.description,
    publisher: job.publisher,
    publisherIdentity: job.publisherIdentity,
    skills: job.skills,
    timeSlots: job.timeSlots,
    risk,
    reported: flags ? flags.reportedSet.has(job.id) : false,
    favorite: flags ? flags.favSet.has(job.id) : false,
    applied: flags ? flags.appMap.get(job.id) === 'applied' : false,
    // 是否是当前用户自己发布的岗位：前端据此隐藏接单入口，后端投递接口同样拦截
    isOwner: Boolean(userId && jobRow.publisher_user_id === userId)
  };
}

/** 生成短 ID */
function shortId(prefix) {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

/** 体检日志（岗位体检与自由文本体检共用） */
function logInspection(userId, source, inputText, risk) {
  db.prepare(
    'INSERT INTO inspection_logs (id, user_id, source, input_hash, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(shortId('insp'), userId, source, hashText(inputText), JSON.stringify(risk), new Date().toISOString());
}

function hashText(text) {
  return crypto.createHash('sha256').update(String(text)).digest('hex').slice(0, 16);
}

/** 联系电话对外脱敏：138****1234（公开接口不返回完整手机号） */
function maskPhone(phone) {
  const p = String(phone || '');
  if (!/^\d{11}$/.test(p)) return '';
  return `${p.slice(0, 3)}****${p.slice(-4)}`;
}

/**
 * 学生评价 → 岗位口碑可信度（确定性派生指标，不改变风险等级）
 * 评分 = 均分权重 60 + 评价数权重 40（10 条封顶）；差评占比 ≥30% 且 ≥3 条时降档。
 * @param {{count:number, average:number, lowCount:number}} agg
 * @returns {{score:number, level:'high'|'medium'|'low'|'none', label:string, reason:string, count:number, average:number}}
 */
function computeCredibility({ count = 0, average = 0, lowCount = 0 } = {}) {
  if (!count) {
    return {
      score: 0,
      level: 'none',
      label: '暂无口碑',
      reason: '还没有学生评价，暂无法评估岗位口碑。',
      count: 0,
      average: 0
    };
  }

  const avg = Number(average) || 0;
  let score = Math.round((avg / 5) * 60 + Math.min(count, 10) / 10 * 40);
  const lowRatio = lowCount / count;
  if (count >= 3 && lowRatio >= 0.3) score = Math.max(0, score - 10);

  let level = score >= 80 ? 'high' : score >= 60 ? 'medium' : 'low';
  if (count >= 3 && lowRatio >= 0.3) {
    level = level === 'high' ? 'medium' : 'low';
  }

  const reasonMap = {
    high: `${count} 位同学评价，均分 ${avg}，口碑可信度较高。`,
    medium: `${count} 位同学评价，均分 ${avg}，口碑可信度中等。`,
    low: `${count} 位同学评价，均分 ${avg}，负面反馈较多，建议谨慎。`
  };
  const labelMap = { high: '口碑较好', medium: '口碑中等', low: '口碑偏低' };

  return { score, level, label: labelMap[level], reason: reasonMap[level], count, average: avg };
}

module.exports = {
  REASON_OPTIONS,
  REASON_MAP,
  rowToJob,
  riskRowToRisk,
  getJobRow,
  computeJobRisk,
  getOrComputeRisk,
  getCachedRisk,
  polishRisk,
  saveRisk,
  getUserFlags,
  toListItem,
  shortId,
  logInspection,
  hashText,
  maskPhone,
  computeCredibility
};
