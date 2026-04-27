const { ApiResponse, HTTP_STATUS } = require('../utils/response');
const { 
  ERROR_CODES, 
  DetailedError, 
  formatValidationErrors,
  getErrorInfo
} = require('../utils/errorMessages');

const errorHandler = (err, req, res, next) => {
  const requestId = req.requestId || 'unknown';
  const timestamp = new Date().toISOString();
  const userId = req.user?.id || 'anonymous';

  console.error(`[${timestamp}] ❌ [Request: ${requestId}] [User: ${userId}] Error:`, {
    name: err.name,
    message: err.message,
    errorCode: err.errorCode,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    path: req.path,
    method: req.method,
    query: req.query,
    userAgent: req.headers['user-agent']
  });

  let httpStatus;
  let response;

  if (err instanceof DetailedError) {
    httpStatus = getHttpStatusFromErrorCode(err.errorCode);
    response = ApiResponse.badRequest(err.message, {
      errorCode: err.errorCode,
      suggestion: err.suggestion,
      context: err.context,
      requestId
    });
  } else {
    switch (err.name) {
      case 'ValidationError':
      case 'JoiValidationError':
        httpStatus = HTTP_STATUS.UNPROCESSABLE_ENTITY;
        const formattedErrors = formatValidationErrors(err.details || err.errors);
        response = ApiResponse.validationError(
          '参数验证失败，请检查输入',
          formattedErrors
        );
        break;

      case 'UnauthorizedError':
        httpStatus = HTTP_STATUS.UNAUTHORIZED;
        const authInfo = getErrorInfo(ERROR_CODES.AUTH.UNAUTHORIZED);
        response = ApiResponse.unauthorized(err.message || authInfo?.message);
        if (authInfo?.suggestion) {
          response.suggestion = authInfo.suggestion;
        }
        break;

      case 'ForbiddenError':
      case 'PermissionDeniedError':
        httpStatus = HTTP_STATUS.FORBIDDEN;
        const permInfo = getErrorInfo(ERROR_CODES.PERMISSION.DENIED);
        response = ApiResponse.forbidden(err.message || permInfo?.message);
        if (err.permission) {
          response.details = permInfo?.details ? permInfo.details(err.permission) : `需要 ${err.permission} 权限`;
        }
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
        const rateInfo = getErrorInfo(ERROR_CODES.RATE_LIMIT.TOO_MANY_REQUESTS);
        response = ApiResponse.tooManyRequests(err.message || rateInfo?.message);
        if (err.retryAfter) {
          response.meta = { retryAfter: err.retryAfter };
          res.set('Retry-After', err.retryAfter);
        }
        break;

      case 'BadRequestError':
        httpStatus = HTTP_STATUS.BAD_REQUEST;
        response = ApiResponse.badRequest(err.message || '请求参数错误');
        break;

      case 'SyntaxError':
        httpStatus = HTTP_STATUS.BAD_REQUEST;
        const syntaxInfo = getErrorInfo(ERROR_CODES.VALIDATION.INVALID_FORMAT, 'JSON');
        response = ApiResponse.badRequest(
          err.message || syntaxInfo?.message,
          {
            errorCode: ERROR_CODES.VALIDATION.INVALID_FORMAT,
            suggestion: '请检查请求体的JSON格式是否正确'
          }
        );
        break;

      case 'MongoError':
      case 'MongoServerError':
        httpStatus = HTTP_STATUS.INTERNAL_SERVER_ERROR;
        response = ApiResponse.serverError(
          process.env.NODE_ENV === 'development' 
            ? err.message 
            : '数据库操作失败，请稍后重试'
        );
        break;

      default:
        httpStatus = HTTP_STATUS.INTERNAL_SERVER_ERROR;
        const systemInfo = getErrorInfo(ERROR_CODES.SYSTEM.INTERNAL_ERROR);
        response = ApiResponse.serverError(
          process.env.NODE_ENV === 'development' 
            ? err.message 
            : systemInfo?.message
        );
    }
  }

  if (response) {
    response.requestId = requestId;
    response.timestamp = timestamp;
    
    if (!response.suggestion && err.errorCode) {
      const info = getErrorInfo(err.errorCode);
      if (info?.suggestion) {
        response.suggestion = info.suggestion;
      }
    }
  }

  res.status(httpStatus).json(response);
};

const notFoundHandler = (req, res) => {
  const requestId = req.requestId || 'unknown';
  const timestamp = new Date().toISOString();
  const pathInfo = `${req.method} ${req.path}`;
  
  console.warn(`[${timestamp}] ⚠️ [Request: ${requestId}] 404 Not Found: ${pathInfo}`);
  
  const response = ApiResponse.notFound(
    `请求的路径 ${pathInfo} 不存在`
  );
  response.requestId = requestId;
  response.timestamp = timestamp;
  response.suggestion = '请检查URL是否正确，或参考API文档';
  
  res.status(HTTP_STATUS.NOT_FOUND).json(response);
};

const methodNotAllowedHandler = (allowedMethods) => {
  return (req, res) => {
    const requestId = req.requestId || 'unknown';
    const timestamp = new Date().toISOString();
    
    res.set('Allow', allowedMethods.join(', '));
    
    console.warn(`[${timestamp}] ⚠️ [Request: ${requestId}] 405 Method Not Allowed: ${req.method} ${req.path}`);
    
    const response = ApiResponse.badRequest(
      `方法 ${req.method} 不被允许，允许的方法: ${allowedMethods.join(', ')}`
    );
    response.requestId = requestId;
    response.timestamp = timestamp;
    response.suggestion = `请使用以下方法之一: ${allowedMethods.join(', ')}`;
    response.allowedMethods = allowedMethods;
    
    res.status(HTTP_STATUS.METHOD_NOT_ALLOWED).json(response);
  };
};

const getHttpStatusFromErrorCode = (errorCode) => {
  if (!errorCode) return HTTP_STATUS.INTERNAL_SERVER_ERROR;

  const codeMap = {
    'VALIDATION_': HTTP_STATUS.UNPROCESSABLE_ENTITY,
    'AUTH_': HTTP_STATUS.UNAUTHORIZED,
    'PERMISSION_': HTTP_STATUS.FORBIDDEN,
    'RESOURCE_': HTTP_STATUS.NOT_FOUND,
    'RATE_LIMIT_': HTTP_STATUS.TOO_MANY_REQUESTS,
    'IDEMPOTENCY_': HTTP_STATUS.CONFLICT,
    'SYSTEM_': HTTP_STATUS.INTERNAL_SERVER_ERROR
  };

  for (const [prefix, status] of Object.entries(codeMap)) {
    if (errorCode.startsWith(prefix)) {
      return status;
    }
  }

  return HTTP_STATUS.INTERNAL_SERVER_ERROR;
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
    this.details = errors;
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
  constructor(message = '请求过于频繁', retryAfter = 60) {
    super(message, HTTP_STATUS.TOO_MANY_REQUESTS);
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;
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
  const timestamp = new Date().toISOString();
  console.error(`[${timestamp}] 🚨 未处理的 Promise 拒绝:`, {
    reason: reason instanceof Error ? reason.message : reason,
    stack: reason instanceof Error ? reason.stack : undefined
  });
});

process.on('uncaughtException', (err) => {
  const timestamp = new Date().toISOString();
  console.error(`[${timestamp}] 🚨 未捕获的异常:`, {
    name: err.name,
    message: err.message,
    stack: err.stack
  });
  
  console.log(`[${timestamp}] 正在进行优雅关闭...`);
  
  setTimeout(() => {
    process.exit(1);
  }, 3000);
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
  wrapController,
  getHttpStatusFromErrorCode
};
