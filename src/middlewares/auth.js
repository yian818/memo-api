const { v4: uuidv4 } = require('uuid');
const { ApiResponse, HTTP_STATUS } = require('../utils/response');
const { ForbiddenError, UnauthorizedError } = require('./errorHandler');

const ROLES = {
  ADMIN: 'admin',
  USER: 'user',
  GUEST: 'guest'
};

const PERMISSIONS = {
  CREATE_MEMO: 'create:memo',
  READ_MEMO: 'read:memo',
  UPDATE_MEMO: 'update:memo',
  DELETE_MEMO: 'delete:memo',
  ADMIN_MEMO: 'admin:memo'
};

const ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: [
    PERMISSIONS.CREATE_MEMO,
    PERMISSIONS.READ_MEMO,
    PERMISSIONS.UPDATE_MEMO,
    PERMISSIONS.DELETE_MEMO,
    PERMISSIONS.ADMIN_MEMO
  ],
  [ROLES.USER]: [
    PERMISSIONS.CREATE_MEMO,
    PERMISSIONS.READ_MEMO,
    PERMISSIONS.UPDATE_MEMO,
    PERMISSIONS.DELETE_MEMO
  ],
  [ROLES.GUEST]: [
    PERMISSIONS.READ_MEMO
  ]
};

const requestIdMiddleware = (req, res, next) => {
  const headerRequestId = req.headers['x-request-id'];
  req.requestId = headerRequestId || uuidv4();
  
  res.setHeader('X-Request-Id', req.requestId);
  
  next();
};

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const apiKey = req.headers['x-api-key'];
  
  let user = null;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    user = parseToken(token);
  } else if (apiKey) {
    user = validateApiKey(apiKey);
  }
  
  if (!user) {
    user = {
      id: 'anonymous',
      role: ROLES.GUEST,
      permissions: ROLE_PERMISSIONS[ROLES.GUEST]
    };
  }
  
  req.user = user;
  
  next();
};

const parseToken = (token) => {
  try {
    const payload = JSON.parse(Buffer.from(token, 'base64').toString());
    const permissions = ROLE_PERMISSIONS[payload.role] || ROLE_PERMISSIONS[ROLES.GUEST];
    
    return {
      id: payload.id || 'unknown',
      role: payload.role || ROLES.GUEST,
      permissions,
      ...payload
    };
  } catch (error) {
    return null;
  }
};

const validateApiKey = (apiKey) => {
  const apiKeys = {
    'admin-key-123': {
      id: 'admin-user',
      role: ROLES.ADMIN,
      permissions: ROLE_PERMISSIONS[ROLES.ADMIN]
    },
    'user-key-456': {
      id: 'regular-user',
      role: ROLES.USER,
      permissions: ROLE_PERMISSIONS[ROLES.USER]
    }
  };
  
  return apiKeys[apiKey] || null;
};

const requirePermission = (requiredPermission) => {
  return (req, res, next) => {
    const user = req.user || { permissions: [] };
    const requestId = req.requestId || 'unknown';
    
    if (!user.permissions || !user.permissions.includes(requiredPermission)) {
      const error = new ForbiddenError(
        `权限不足，需要 ${requiredPermission} 权限`
      );
      
      console.warn(`[${new Date().toISOString}] ⚠️ [Request: ${requestId}] 权限拒绝:`, {
        userId: user.id,
        userRole: user.role,
        userPermissions: user.permissions,
        requiredPermission,
        path: req.path,
        method: req.method
      });
      
      return next(error);
    }
    
    next();
  };
};

const requireRole = (requiredRoles) => {
  return (req, res, next) => {
    const user = req.user || { role: ROLES.GUEST };
    const requestId = req.requestId || 'unknown';
    
    const rolesArray = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
    
    if (!rolesArray.includes(user.role)) {
      const error = new ForbiddenError(
        `权限不足，需要以下角色之一: ${rolesArray.join(', ')}`
      );
      
      console.warn(`[${new Date().toISOString}] ⚠️ [Request: ${requestId}] 角色拒绝:`, {
        userId: user.id,
        userRole: user.role,
        requiredRoles: rolesArray,
        path: req.path,
        method: req.method
      });
      
      return next(error);
    }
    
    next();
  };
};

const requireAuth = (req, res, next) => {
  const user = req.user;
  const requestId = req.requestId || 'unknown';
  
  if (!user || user.id === 'anonymous' || user.role === ROLES.GUEST) {
    const error = new UnauthorizedError('需要登录才能执行此操作');
    
    console.warn(`[${new Date().toISOString}] ⚠️ [Request: ${requestId}] 未授权访问:`, {
      path: req.path,
      method: req.method
    });
    
    return next(error);
  }
  
  next();
};

const checkOwnership = (getOwnerIdFn) => {
  return async (req, res, next) => {
    const user = req.user;
    const requestId = req.requestId || 'unknown';
    
    if (!user) {
      const error = new UnauthorizedError('需要登录才能执行此操作');
      return next(error);
    }
    
    if (user.role === ROLES.ADMIN) {
      return next();
    }
    
    try {
      const ownerId = await getOwnerIdFn(req);
      
      if (ownerId && user.id !== ownerId) {
        const error = new ForbiddenError('您没有权限操作此资源');
        
        console.warn(`[${new Date().toISOString}] ⚠️ [Request: ${requestId}] 所有权检查失败:`, {
          userId: user.id,
          ownerId,
          path: req.path,
          method: req.method
        });
        
        return next(error);
      }
      
      next();
    } catch (error) {
      next(error);
    }
  };
};

const rateLimitMiddleware = (options = {}) => {
  const {
    windowMs = 60000,
    max = 100,
    message = '请求过于频繁，请稍后再试'
  } = options;

  const requestCounts = new Map();

  return (req, res, next) => {
    const clientId = req.ip || req.user?.id || 'anonymous';
    const now = Date.now();
    const windowStart = now - windowMs;

    if (!requestCounts.has(clientId)) {
      requestCounts.set(clientId, []);
    }

    const requestTimes = requestCounts.get(clientId);
    const validRequests = requestTimes.filter(time => time > windowStart);

    if (validRequests.length >= max) {
      const retryAfter = Math.ceil(windowMs / 1000);
      res.set('Retry-After', retryAfter);
      
      const requestId = req.requestId || 'unknown';
      const response = ApiResponse.tooManyRequests(message);
      response.requestId = requestId;
      response.meta = { retryAfter };
      
      return res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json(response);
    }

    validRequests.push(now);
    requestCounts.set(clientId, validRequests);

    next();
  };
};

module.exports = {
  requestIdMiddleware,
  authMiddleware,
  requirePermission,
  requireRole,
  requireAuth,
  checkOwnership,
  rateLimitMiddleware,
  ROLES,
  PERMISSIONS,
  ROLE_PERMISSIONS
};
