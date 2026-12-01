/**
 * llmClient.js — 可选的 LLM 理由润色客户端（DeepSeek，OpenAI 兼容协议）
 * 设计纪律（与 AGENTS.md 硬约束 5 对齐）：
 * - 定级（red/yellow/green）与风险标签永远由确定性规则引擎产出，LLM 无权更改；
 * - LLM 只把规则理由改写成「说人话」的展示文案；
 * - 未配置 LLM_API_KEY、请求失败或超时 → 一律回退规则引擎预置文案；
 * - 同一输入通过落库缓存保证结果恒定，不重复调用。
 *
 * API key 等配置保存在项目根 .env（不入 Git，模板见 .env.example）：
 *   LLM_API_KEY=sk-...        # 必填才启用
 *   LLM_BASE_URL=...           # 默认 https://api.deepseek.com（OpenAI 兼容均可）
 *   LLM_MODEL=deepseek-chat
 *   LLM_TIMEOUT_MS=6000
 */

const DEFAULT_BASE_URL = 'https://api.deepseek.com';
const DEFAULT_MODEL = 'deepseek-chat';

function llmEnabled() {
  return Boolean(process.env.LLM_API_KEY);
}

/** 调用 chat completions；任何失败返回 null（调用方回退预置文案） */
async function chat(messages) {
  if (!llmEnabled()) return null;
  const base = (process.env.LLM_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const model = process.env.LLM_MODEL || DEFAULT_MODEL;
  const timeout = Number(process.env.LLM_TIMEOUT_MS) || 6000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${process.env.LLM_API_KEY}`
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.5,
        max_tokens: 120,
        stream: false
      }),
      signal: controller.signal
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : null;
    return typeof text === 'string' && text.trim() ? text.trim() : null;
  } catch (err) {
    return null; // 网络失败 / 超时 / DNS 等，全部静默回退
  } finally {
    clearTimeout(timer);
  }
}

const LEVEL_DESC = { red: '红色（高危）', yellow: '黄色（存疑）', green: '绿色（可信）' };

/**
 * 把规则引擎的判定理由改写成一句学生能看懂的话。
 * 只改 reason 文案；level/tags/advice 由调用方保持规则引擎结果不动。
 * @returns {Promise<string|null>} 润色后的 reason；失败返回 null
 */
async function polishReason(inputText, risk) {
  const system = [
    '你是「兼职避雷针」校园兼职平台的防骗助手。',
    '规则引擎已对兼职信息做出判定，请你把判定理由改写成一句大学生能看懂的大白话，15-60 字，直接点出最关键的疑点或可信点。',
    '只输出这一句话本身：不要列表、不要引号、不要前缀（如「理由：」）、不要编造判定之外的新信息、不要改变判定。'
  ].join('');
  const user = [
    `兼职信息：${inputText}`,
    `判定等级：${LEVEL_DESC[risk.level] || risk.level}`,
    `命中风险标签：${risk.tags.length ? risk.tags.join('、') : '无'}`,
    `规则引擎原始理由：${risk.reason}`
  ].join('\n');

  const out = await chat([
    { role: 'system', content: system },
    { role: 'user', content: user }
  ]);
  if (!out) return null;
  return out.replace(/\s+/g, ' ').trim().slice(0, 120);
}

module.exports = { llmEnabled, chat, polishReason };
