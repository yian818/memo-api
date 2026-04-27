const { createHash } = require('crypto');
const { idempotencyCache } = require('../utils/concurrency');
const { ApiResponse, HTTP_STATUS, BUSINESS_CODE } = require('../utils/response');
const { RateLimitError, BadRequestError } = require('../middlewares/errorHandler');

const IDEMPOTENCY_KEY_HEADER = 'x-idempotency-key';
const IDEMPOTENCY_EXPIRY_MS = 60000;
const MAX_KEY_LENGTH = 64;

const generateRequestFingerprint = (req) => {
  const components = [
    req.method,
    req.path,
    JSON.stringify(req.body || {}),
    JSON.stringify(req.query || {}),
    req.user?.id || 'anonymous'
  ];

  return createHash('sha256')
    .update(components.join('|'))
    .digest('hex');
};

const validateIdempotencyKey = (key) => {
  if (!key || typeof key !== 'string') {
    return { valid: false, reason: '幂等性Key必须是字符串' };
  }

  if (key.length > MAX_KEY_LENGTH) {
    return { valid: false, reason: `幂等性Key长度不能超过${MAX_KEY_LENGTH}个字符` };
  }

  const keyPattern = /^[a-zA-Z0-9_-]+$/;
  if (!keyPattern.test(key)) {
    return { valid: false, reason: '幂等性Key只能包含字母、数字、下划线和连字符' };
  }

  return { valid: true };
};

const checkIdempotency = (options = {}) => {
  const {
    requireKey = false,
    expiryMs = IDEMPOTENCY_EXPIRY_MS,
    useFingerprint = true,
    methods = ['POST', 'PUT', 'PATCH', 'DELETE']
  } = options;

  return (req, res, next) => {
    const requestId = req.requestId || 'unknown';
    
    if (!methods.includes(req.method)) {
      return next();
    }

    let idempotencyKey = req.headers[IDEMPOTENCY_KEY_HEADER] || req.query.idempotencyKey;
    
    if (!idempotencyKey && requireKey) {
      const error = new BadRequestError(
        `缺少必需的请求头: ${IDEMPOTENCY_KEY_HEADER}。对于${req.method}操作，请提供幂等性Key以防止重复提交。`
      );
      return next(error);
    }

    let cacheKey;
    
    if (idempotencyKey) {
      const validation = validateIdempotencyKey(idempotencyKey);
      if (!validation.valid) {
        const error = new BadRequestError(validation.reason);
        return next(error);
      }
      cacheKey = `idempotent:${idempotencyKey}`;
    } else if (useFingerprint) {
      const fingerprint = generateRequestFingerprint(req);
      cacheKey = `idempotent:fingerprint:${fingerprint}`;
    } else {
      return next();
    }

    const cachedResponse = idempotencyCache.get(cacheKey);
    
    if (cachedResponse) {
      console.warn(`[${new Date().toISOString()}] ⚠️ [Request: ${requestId}] 检测到重复请求:`, {
        method: req.method,
        path: req.path,
        cacheKey,
        idempotencyKey: idempotencyKey || 'using-fingerprint'
      });

      if (cachedResponse.isProcessing) {
        const error = new RateLimitError(
          '请求正在处理中，请稍后重试。如果是重复提交，前一个请求正在处理。'
        );
        return next(error);
      }

      const response = {
        ...cachedResponse.data,
        requestId,
        meta: {
          fromCache: true,
          idempotencyKey: idempotencyKey || undefined,
          originalRequestId: cachedResponse.originalRequestId
        }
      };

      res.status(cachedResponse.statusCode || HTTP_STATUS.OK).json(response);
      return;
    }

    idempotencyCache.set(cacheKey, {
      isProcessing: true,
      createdAt: Date.now(),
      originalRequestId: requestId
    }, expiryMs);

    const originalJson = res.json;
    const originalStatus = res.status;
    let statusCode = HTTP_STATUS.OK;

    res.status = function (code) {
      statusCode = code;
      return originalStatus.call(this, code);
    };

    res.json = function (data) {
      idempotencyCache.set(cacheKey, {
        isProcessing: false,
        statusCode,
        data,
        originalRequestId: requestId,
        processedAt: Date.now()
      }, expiryMs);

      return originalJson.call(this, data);
    };

    next();
  };
};

const preventDuplicateSubmission = (windowMs = 5000) => {
  return (req, res, next) => {
    const requestId = req.requestId || 'unknown';
    const userId = req.user?.id || 'anonymous';
    const fingerprint = generateRequestFingerprint(req);
    
    const cacheKey = `duplicate:${userId}:${fingerprint}`;
    
    const existing = idempotencyCache.get(cacheKey);
    
    if (existing) {
      console.warn(`[${new Date().toISOString()}] ⚠️ [Request: ${requestId}] 检测到快速重复提交:`, {
        userId,
        method: req.method,
        path: req.path,
        windowMs,
        lastRequestTime: existing.time
      });

      const timeSinceLastRequest = Date.now() - existing.time;
      const waitTime = Math.ceil((windowMs - timeSinceLastRequest) / 1000);
      
      const response = ApiResponse.badRequest(
        `操作过于频繁，请稍后重试。建议等待 ${waitTime} 秒后再试。`,
        {
          suggestedAction: '请检查是否重复点击了按钮',
          technicalCode: 'DUPLICATE_SUBMISSION',
          waitTimeSeconds: waitTime
        }
      );
      response.requestId = requestId;
      
      return res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json(response);
    }

    idempotencyCache.set(cacheKey, { time: Date.now(), requestId }, windowMs);

    next();
  };
};

const requestDeduplicator = (options = {}) => {
  const {
    enabledMethods = ['POST', 'PUT', 'PATCH'],
    windowMs = 3000,
    includeQuery = true,
    includeBody = true
  } = options;

  return (req, res, next) => {
    if (!enabledMethods.includes(req.method)) {
      return next();
    }

    const requestId = req.requestId || 'unknown';
    const userId = req.user?.id || req.ip || 'anonymous';

    let signature = `${req.method}:${req.path}`;
    
    if (includeQuery && Object.keys(req.query).length > 0) {
      signature += `:query=${JSON.stringify(req.query)}`;
    }
    
    if (includeBody && Object.keys(req.body).length > 0) {
      const safeBody = { ...req.body };
      delete safeBody.password;
      delete safeBody.token;
      delete safeBody.secret;
      signature += `:body=${JSON.stringify(safeBody)}`;
    }

    const signatureHash = createHash('md5').update(signature).digest('hex');
    const cacheKey = `dedup:${userId}:${signatureHash}`;

    const activeRequest = idempotencyCache.get(cacheKey);
    
    if (activeRequest) {
      console.warn(`[${new Date().toISOString()}] ⚠️ [Request: ${requestId}] 请求去重拦截:`, {
        userId,
        method: req.method,
        path: req.path,
        activeRequestId: activeRequest.requestId
      });

      const response = ApiResponse.badRequest(
        '相同的请求正在处理中，请等待前一个请求完成。',
        {
          technicalCode: 'CONCURRENT_REQUEST',
          activeRequestId: activeRequest.requestId,
          suggestedAction: '请刷新页面重试或等待几秒钟'
        }
      );
      response.requestId = requestId;

      return res.status(HTTP_STATUS.CONFLICT).json(response);
    }

    idempotencyCache.set(cacheKey, { requestId, startTime: Date.now() }, 30000);

    const originalEnd = res.end;
    res.end = function (...args) {
      idempotencyCache.delete(cacheKey);
      return originalEnd.apply(this, args);
    };

    next();
  };
};

const cleanupExpiredCache = () => {
  setInterval(() => {
    idempotencyCache.cleanup();
  }, 10000);
};

module.exports = {
  checkIdempotency,
  preventDuplicateSubmission,
  requestDeduplicator,
  generateRequestFingerprint,
  validateIdempotencyKey,
  IDEMPOTENCY_KEY_HEADER,
  cleanupExpiredCache
};
