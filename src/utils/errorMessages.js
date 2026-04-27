const ERROR_CODES = {
  VALIDATION: {
    MISSING_FIELD: 'VALIDATION_001',
    INVALID_FORMAT: 'VALIDATION_002',
    INVALID_VALUE: 'VALIDATION_003',
    TOO_SHORT: 'VALIDATION_004',
    TOO_LONG: 'VALIDATION_005',
    INVALID_TYPE: 'VALIDATION_006',
    EMPTY_VALUE: 'VALIDATION_007'
  },
  AUTH: {
    UNAUTHORIZED: 'AUTH_001',
    TOKEN_EXPIRED: 'AUTH_002',
    INVALID_TOKEN: 'AUTH_003',
    MISSING_CREDENTIALS: 'AUTH_004'
  },
  PERMISSION: {
    DENIED: 'PERMISSION_001',
    INSUFFICIENT_ROLE: 'PERMISSION_002',
    NOT_OWNER: 'PERMISSION_003',
    ADMIN_REQUIRED: 'PERMISSION_004'
  },
  RESOURCE: {
    NOT_FOUND: 'RESOURCE_001',
    ALREADY_EXISTS: 'RESOURCE_002',
    CONFLICT: 'RESOURCE_003',
    DELETED: 'RESOURCE_004'
  },
  RATE_LIMIT: {
    TOO_MANY_REQUESTS: 'RATE_LIMIT_001',
    CONCURRENT_REQUEST: 'RATE_LIMIT_002',
    DUPLICATE_SUBMISSION: 'RATE_LIMIT_003'
  },
  SYSTEM: {
    INTERNAL_ERROR: 'SYSTEM_001',
    DATABASE_ERROR: 'SYSTEM_002',
    EXTERNAL_SERVICE_ERROR: 'SYSTEM_003',
    TIMEOUT: 'SYSTEM_004'
  },
  IDEMPOTENCY: {
    KEY_INVALID: 'IDEMPOTENCY_001',
    KEY_MISSING: 'IDEMPOTENCY_002',
    REQUEST_PROCESSING: 'IDEMPOTENCY_003'
  }
};

const ERROR_MESSAGES = {
  [ERROR_CODES.VALIDATION.MISSING_FIELD]: {
    message: '缺少必填字段',
    suggestion: '请检查请求参数，确保所有必填字段都已提供',
    details: (field) => `字段 '${field}' 是必填项，但未提供`
  },
  [ERROR_CODES.VALIDATION.INVALID_FORMAT]: {
    message: '格式不正确',
    suggestion: '请检查字段格式是否符合要求',
    details: (field, expected) => `字段 '${field}' 格式不正确，期望格式: ${expected}`
  },
  [ERROR_CODES.VALIDATION.INVALID_VALUE]: {
    message: '无效的参数值',
    suggestion: '请检查参数值是否在允许的范围内',
    details: (field, value, allowed) => `字段 '${field}' 的值 '${value}' 无效。允许的值: ${allowed?.join(', ') || '查看API文档'}`
  },
  [ERROR_CODES.VALIDATION.TOO_SHORT]: {
    message: '内容过短',
    suggestion: '请增加内容长度',
    details: (field, min) => `字段 '${field}' 至少需要 ${min} 个字符`
  },
  [ERROR_CODES.VALIDATION.TOO_LONG]: {
    message: '内容过长',
    suggestion: '请缩短内容长度',
    details: (field, max) => `字段 '${field}' 最多只能有 ${max} 个字符`
  },
  [ERROR_CODES.AUTH.UNAUTHORIZED]: {
    message: '未授权访问',
    suggestion: '请先登录或提供有效的认证凭证',
    details: () => '需要有效的认证凭证才能访问此资源'
  },
  [ERROR_CODES.AUTH.TOKEN_EXPIRED]: {
    message: '令牌已过期',
    suggestion: '请重新登录获取新的令牌',
    details: () => '认证令牌已过期，请重新登录'
  },
  [ERROR_CODES.AUTH.INVALID_TOKEN]: {
    message: '无效的令牌',
    suggestion: '请检查令牌是否正确或重新登录',
    details: () => '提供的认证令牌无效'
  },
  [ERROR_CODES.PERMISSION.DENIED]: {
    message: '权限不足',
    suggestion: '请联系管理员获取所需权限',
    details: (permission) => `需要 '${permission}' 权限才能执行此操作`
  },
  [ERROR_CODES.PERMISSION.INSUFFICIENT_ROLE]: {
    message: '角色权限不足',
    suggestion: '请使用具有更高权限的账号',
    details: (currentRole, requiredRoles) => 
      `当前角色 '${currentRole}' 权限不足。需要以下角色之一: ${requiredRoles?.join(', ')}`
  },
  [ERROR_CODES.PERMISSION.NOT_OWNER]: {
    message: '无权操作此资源',
    suggestion: '请确认您是否拥有此资源的所有权',
    details: (resourceId) => `您不是资源 ID '${resourceId}' 的所有者`
  },
  [ERROR_CODES.PERMISSION.ADMIN_REQUIRED]: {
    message: '需要管理员权限',
    suggestion: '请使用管理员账号执行此操作',
    details: () => '此操作需要管理员权限'
  },
  [ERROR_CODES.RESOURCE.NOT_FOUND]: {
    message: '资源不存在',
    suggestion: '请检查资源ID是否正确',
    details: (resourceType, resourceId) => 
      `${resourceType || '资源'} ID '${resourceId}' 不存在`
  },
  [ERROR_CODES.RESOURCE.ALREADY_EXISTS]: {
    message: '资源已存在',
    suggestion: '请使用不同的标识或更新现有资源',
    details: (resourceType, identifier) => 
      `${resourceType || '资源'} '${identifier}' 已存在`
  },
  [ERROR_CODES.RATE_LIMIT.TOO_MANY_REQUESTS]: {
    message: '请求过于频繁',
    suggestion: '请稍后再试或减少请求频率',
    details: (limit, window) => 
      `超过请求频率限制。限制: ${limit} 次/${window}秒`
  },
  [ERROR_CODES.RATE_LIMIT.CONCURRENT_REQUEST]: {
    message: '相同请求正在处理中',
    suggestion: '请等待前一个请求完成或刷新页面重试',
    details: (activeRequestId) => 
      `相同的请求正在处理中 (请求ID: ${activeRequestId})`
  },
  [ERROR_CODES.RATE_LIMIT.DUPLICATE_SUBMISSION]: {
    message: '检测到重复提交',
    suggestion: '请检查是否重复点击了按钮，或等待几秒钟后重试',
    details: (waitTime) => 
      `操作过于频繁。建议等待 ${waitTime} 秒后再试`
  },
  [ERROR_CODES.SYSTEM.INTERNAL_ERROR]: {
    message: '服务器内部错误',
    suggestion: '请稍后重试或联系技术支持',
    details: () => '服务器遇到了意外错误，请稍后重试'
  },
  [ERROR_CODES.IDEMPOTENCY.KEY_INVALID]: {
    message: '幂等性Key无效',
    suggestion: '请提供有效的幂等性Key',
    details: (reason) => `幂等性Key无效: ${reason}`
  },
  [ERROR_CODES.IDEMPOTENCY.KEY_MISSING]: {
    message: '缺少幂等性Key',
    suggestion: '请在请求头中提供 X-Idempotency-Key',
    details: (method) => `对于 ${method} 操作，需要提供幂等性Key以防止重复提交`
  },
  [ERROR_CODES.IDEMPOTENCY.REQUEST_PROCESSING]: {
    message: '请求正在处理中',
    suggestion: '请等待前一个请求完成',
    details: () => '相同的幂等性Key对应的请求正在处理中'
  }
};

class DetailedError extends Error {
  constructor(errorCode, context = {}) {
    const errorInfo = ERROR_MESSAGES[errorCode] || ERROR_MESSAGES[ERROR_CODES.SYSTEM.INTERNAL_ERROR];
    
    let message = errorInfo.message;
    if (context.detailsArgs && errorInfo.details) {
      message = errorInfo.details(...context.detailsArgs);
    }

    super(message);
    
    this.name = 'DetailedError';
    this.errorCode = errorCode;
    this.suggestion = errorInfo.suggestion;
    this.context = context;
    this.timestamp = new Date().toISOString();
    
    Error.captureStackTrace(this, this.constructor);
  }

  toResponse() {
    return {
      code: this.errorCode,
      message: this.message,
      suggestion: this.suggestion,
      context: {
        ...this.context,
        timestamp: this.timestamp
      }
    };
  }
}

const createError = (errorCode, context = {}) => {
  return new DetailedError(errorCode, context);
};

const getErrorInfo = (errorCode, ...args) => {
  const errorInfo = ERROR_MESSAGES[errorCode];
  if (!errorInfo) return null;
  
  return {
    message: args.length > 0 && errorInfo.details 
      ? errorInfo.details(...args) 
      : errorInfo.message,
    suggestion: errorInfo.suggestion
  };
};

const formatValidationErrors = (joiErrors) => {
  if (!joiErrors || !Array.isArray(joiErrors)) {
    return [];
  }

  return joiErrors.map(error => {
    const field = error.field || error.path?.join('.') || 'unknown';
    const type = error.type || error.code || 'unknown';
    
    let errorCode;
    let detailsArgs = [field];

    switch (type) {
      case 'any.required':
      case 'any.missing':
        errorCode = ERROR_CODES.VALIDATION.MISSING_FIELD;
        break;
      case 'string.empty':
      case 'string.min':
        errorCode = ERROR_CODES.VALIDATION.TOO_SHORT;
        detailsArgs.push(error.context?.limit || 1);
        break;
      case 'string.max':
        errorCode = ERROR_CODES.VALIDATION.TOO_LONG;
        detailsArgs.push(error.context?.limit || 0);
        break;
      case 'string.guid':
      case 'string.email':
      case 'string.pattern.base':
        errorCode = ERROR_CODES.VALIDATION.INVALID_FORMAT;
        detailsArgs.push(type === 'string.guid' ? 'UUID' : type === 'string.email' ? '邮箱' : '指定格式');
        break;
      case 'any.only':
      case 'any.invalid':
        errorCode = ERROR_CODES.VALIDATION.INVALID_VALUE;
        detailsArgs.push(error.context?.value, error.context?.valids);
        break;
      default:
        errorCode = ERROR_CODES.VALIDATION.INVALID_FORMAT;
        detailsArgs.push(type);
    }

    const errorInfo = getErrorInfo(errorCode, ...detailsArgs);
    
    return {
      field,
      errorCode,
      message: errorInfo?.message || error.message,
      suggestion: errorInfo?.suggestion,
      originalError: error.message
    };
  });
};

module.exports = {
  ERROR_CODES,
  ERROR_MESSAGES,
  DetailedError,
  createError,
  getErrorInfo,
  formatValidationErrors
};
