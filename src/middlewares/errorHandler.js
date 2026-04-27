const { ApiResponse, HTTP_STATUS } = require('../utils/response');

const errorHandler = (err, req, res, next) => {
  const requestId = req.requestId || 'unknown';
  const timestamp = new Date().toISOString();

  console.error(`[${timestamp}] ❌ [Request: ${requestId}] Error:`, {
    name: err.name,
    message: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    path: req.path,
    method: req.method
  });

  let httpStatus;
  let response;

  switch (err.name) {
    case 'ValidationError':
    case 'JoiValidationError':
      httpStatus = HTTP_STATUS.UNPROCESSABLE_ENTITY;
      response = ApiResponse.validationError(
        err.message || '参数验证失败',
        err.details || err.errors || null
      );
      break;

    case 'UnauthorizedError':
      httpStatus = HTTP_STATUS.UNAUTHORIZED;
      response = ApiResponse.unauthorized(err.message || '未授权访问');
      break;

    case 'ForbiddenError':
    case 'PermissionDeniedError':
      httpStatus = HTTP_STATUS.FORBIDDEN;
      response = ApiResponse.forbidden(err.message || '权限不足');
      break;

    case 'NotFoundError':
      httpStatus = HTTP_STATUS.NOT_FOUND;
      response = ApiResponse.notFound(err.message || '资源不存在');
      break;

    case 'ConflictError':
    case 'DuplicateError':
      httpStatus = HTTP_STATUS.CONFLICT;
      response = ApiResponse.conflict(err.message || '资源冲突');
      break;

    case 'RateLimitError':
      httpStatus = HTTP_STATUS.TOO_MANY_REQUESTS;
      response = ApiResponse.tooManyRequests(err.message || '请求过于频繁');
      break;

    case 'BadRequestError':
      httpStatus = HTTP_STATUS.BAD_REQUEST;
      response = ApiResponse.badRequest(err.message || '请求参数错误');
      break;

    default:
      httpStatus = HTTP_STATUS.INTERNAL_SERVER_ERROR;
      response = ApiResponse.serverError(
        process.env.NODE_ENV === 'development' 
          ? err.message 
          : '服务器内部错误，请稍后重试'
      );
  }

  if (response) {
    response.requestId = requestId;
  }

  res.status(httpStatus).json(response);
};

const notFoundHandler = (req, res) => {
  const requestId = req.requestId || 'unknown';
  const response = ApiResponse.notFound(
    `请求的路径 ${req.method} ${req.path} 不存在`
  );
  response.requestId = requestId;
  res.status(HTTP_STATUS.NOT_FOUND).json(response);
};

const methodNotAllowedHandler = (allowedMethods) => {
  return (req, res) => {
    const requestId = req.requestId || 'unknown';
    res.set('Allow', allowedMethods.join(', '));
    const response = ApiResponse.badRequest(
      `方法 ${req.method} 不被允许，允许的方法: ${allowedMethods.join(', ')}`
    );
    response.requestId = requestId;
    res.status(HTTP_STATUS.METHOD_NOT_ALLOWED).json(response);
  };
};

class AppError extends Error {
  constructor(message, statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

class NotFoundError extends AppError {
  constructor(message = '资源不存在') {
    super(message, HTTP_STATUS.NOT_FOUND);
    this.name = 'NotFoundError';
  }
}

class ValidationError extends AppError {
  constructor(message = '数据验证失败', errors = null) {
    super(message, HTTP_STATUS.UNPROCESSABLE_ENTITY);
    this.name = 'ValidationError';
    this.errors = errors;
  }
}

class UnauthorizedError extends AppError {
  constructor(message = '未授权访问') {
    super(message, HTTP_STATUS.UNAUTHORIZED);
    this.name = 'UnauthorizedError';
  }
}

class ForbiddenError extends AppError {
  constructor(message = '权限不足') {
    super(message, HTTP_STATUS.FORBIDDEN);
    this.name = 'ForbiddenError';
  }
}

class ConflictError extends AppError {
  constructor(message = '资源冲突') {
    super(message, HTTP_STATUS.CONFLICT);
    this.name = 'ConflictError';
  }
}

class BadRequestError extends AppError {
  constructor(message = '请求参数错误') {
    super(message, HTTP_STATUS.BAD_REQUEST);
    this.name = 'BadRequestError';
  }
}

class RateLimitError extends AppError {
  constructor(message = '请求过于频繁') {
    super(message, HTTP_STATUS.TOO_MANY_REQUESTS);
    this.name = 'RateLimitError';
  }
}

const handleAsync = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

const wrapController = (controllerMethods) => {
  const wrapped = {};
  for (const [key, method] of Object.entries(controllerMethods)) {
    if (typeof method === 'function') {
      wrapped[key] = handleAsync(method);
    }
  }
  return wrapped;
};

process.on('unhandledRejection', (reason, promise) => {
  console.error('🚨 未处理的 Promise 拒绝:', {
    reason: reason instanceof Error ? reason.message : reason,
    stack: reason instanceof Error ? reason.stack : undefined
  });
});

process.on('uncaughtException', (err) => {
  console.error('🚨 未捕获的异常:', {
    name: err.name,
    message: err.message,
    stack: err.stack
  });
  process.exit(1);
});

module.exports = {
  errorHandler,
  notFoundHandler,
  methodNotAllowedHandler,
  AppError,
  NotFoundError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  ConflictError,
  BadRequestError,
  RateLimitError,
  handleAsync,
  wrapController
};
