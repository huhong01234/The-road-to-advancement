/**
 * api/index.js — fetch 封装与全部后端接口（数据不写死在前端）
 * 错误归一化：非 2xx 抛 ApiError（后端 message 可直接展示）
 * 游客触发操作类接口（401 LOGIN_REQUIRED）时统一提示并跳登录页
 */
import { useToast } from '../composables/useToast';

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });
  } catch (err) {
    throw new ApiError('网络异常，请检查网络后重试', 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const code = data?.error?.code;
    if (res.status === 401 && code === 'LOGIN_REQUIRED') {
      useToast().showToast('请先登录后再使用该功能');
      window.location.hash = '#/login';
    }
    throw new ApiError(data?.error?.message || '请求失败，请稍后重试', res.status, code);
  }
  return data;
}

function qs(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  }
  const s = search.toString();
  return s ? `?${s}` : '';
}

// ---- 岗位 ----
export const getJobs = (filters) => request(`/api/jobs${qs(filters)}`);
export const getJob = (id) => request(`/api/jobs/${encodeURIComponent(id)}`);
export const publishJob = (payload) => request('/api/jobs', { method: 'POST', body: payload });
export const inspectJob = (id) => request(`/api/jobs/${encodeURIComponent(id)}/inspect`, { method: 'POST' });
export const favoriteJob = (id) => request(`/api/jobs/${encodeURIComponent(id)}/favorite`, { method: 'POST' });
export const unfavoriteJob = (id) => request(`/api/jobs/${encodeURIComponent(id)}/favorite`, { method: 'DELETE' });
export const applyJob = (id) => request(`/api/jobs/${encodeURIComponent(id)}/apply`, { method: 'POST' });
export const unapplyJob = (id) => request(`/api/jobs/${encodeURIComponent(id)}/apply`, { method: 'DELETE' });
export const reportJob = (id, reason, note) =>
  request(`/api/jobs/${encodeURIComponent(id)}/report`, { method: 'POST', body: { reason, note } });

// ---- 体检 ----
export const inspectText = (text) => request('/api/inspect', { method: 'POST', body: { text } });

// ---- 评价 ----
export const getReviews = (jobId) => request(`/api/reviews${qs({ jobId })}`);
export const postReview = ({ jobId, rating, text, author }) =>
  request('/api/reviews', { method: 'POST', body: { jobId, rating, text, author } });

// ---- 智能匹配 ----
export const matchJobs = (criteria) => request('/api/match', { method: 'POST', body: criteria });

// ---- 用户态 ----
export const getMe = () => request('/api/me');
export const getMyJobs = () => request('/api/me/jobs');
export const saveContact = (phone) => request('/api/me/contact', { method: 'PUT', body: { phone } });
export const updateRole = (role) => request('/api/me/role', { method: 'PUT', body: { role } });
export const verifyIdentity = (type) => request('/api/verify', { method: 'POST', body: { type } });

// ---- 账号 ----
export const registerAccount = ({ account, password, nickname }) =>
  request('/api/auth/register', { method: 'POST', body: { account, password, nickname } });
export const loginAccount = ({ account, password }) =>
  request('/api/auth/login', { method: 'POST', body: { account, password } });
export const logoutAccount = () => request('/api/auth/logout', { method: 'POST' });

// ---- 站内聊天 ----
export const openConversation = (jobId) =>
  request(`/api/jobs/${encodeURIComponent(jobId)}/conversations`, { method: 'POST' });
export const getConversations = () => request('/api/conversations');
export const getMessages = (id) => request(`/api/conversations/${encodeURIComponent(id)}/messages`);
export const sendMessage = (id, content) =>
  request(`/api/conversations/${encodeURIComponent(id)}/messages`, { method: 'POST', body: { content } });
export const markConversationRead = (id) =>
  request(`/api/conversations/${encodeURIComponent(id)}/read`, { method: 'POST' });

// ---- 知识库 ----
export const getKnowledge = () => request('/api/knowledge');
