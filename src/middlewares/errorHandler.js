const ApiResponse = require('../utils/response');

const errorHandler = (err, req, res, next) => {
  console.error('Error:', err);

  if (err.name === 'ValidationError') {
    return res.status(400).json(ApiResponse.badRequest('数据验证失败', err.message));
  }

  if (err.name === 'UnauthorizedError') {
    return res.status(401).json(ApiResponse.badRequest('未授权访问'));
  }

  if (err.name === 'NotFoundError') {
    return res.status(404).json(ApiResponse.notFound(err.message || '资源不存在'));
  }

  res.status(500).json(ApiResponse.serverError(err.message || '服务器内部错误'));
};

const notFoundHandler = (req, res) => {
  res.status(404).json(ApiResponse.notFound(`请求的路径 ${req.method} ${req.path} 不存在`));
};

class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

class NotFoundError extends AppError {
  constructor(message = '资源不存在') {
    super(message, 404);
    this.name = 'NotFoundError';
  }
}

class ValidationError extends AppError {
  constructor(message = '数据验证失败') {
    super(message, 400);
    this.name = 'ValidationError';
  }
}

module.exports = {
  errorHandler,
  notFoundHandler,
  AppError,
  NotFoundError,
  ValidationError
};
