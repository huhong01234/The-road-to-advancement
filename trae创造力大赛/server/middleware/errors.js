/**
 * errors.js — 统一错误响应
 * 失败响应统一为 { error: { code, message } }，不暴露堆栈。
 */

/** 业务错误：路由中 throw new HttpError(status, code, message) */
class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function badRequest(message, code = 'VALIDATION_ERROR') {
  return new HttpError(400, code, message);
}

function notFound(message = '资源不存在', code = 'NOT_FOUND') {
  return new HttpError(404, code, message);
}

function conflict(message, code = 'CONFLICT') {
  return new HttpError(409, code, message);
}

/** 404：未匹配的 API 路由 */
function apiNotFound(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: '接口不存在' } });
}

/** 兜底错误处理：必须放在所有路由之后 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = err.status ? err.message : '服务暂时不可用，请稍后重试';
  if (!err.status) {
    console.error('[unhandled]', err);
  }
  res.status(status).json({ error: { code, message } });
}

/** async 路由包装：Express 4 不会自动捕获 async 错误，统一转给 errorHandler */
function asyncWrap(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

module.exports = { HttpError, badRequest, notFound, conflict, apiNotFound, errorHandler, asyncWrap };
