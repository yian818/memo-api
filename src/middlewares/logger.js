const morgan = require('morgan');

morgan.token('requestId', (req) => {
  return req.requestId || 'unknown';
});

morgan.token('timestamp', () => {
  return new Date().toISOString();
});

morgan.token('body', (req) => {
  try {
    const body = { ...req.body };
    if (body.password) body.password = '***';
    if (body.token) body.token = '***';
    if (body.apiKey) body.apiKey = '***';
    return JSON.stringify(body);
  } catch (e) {
    return '{}';
  }
});

morgan.token('query', (req) => {
  try {
    return JSON.stringify(req.query) || '{}';
  } catch (e) {
    return '{}';
  }
});

morgan.token('userId', (req) => {
  return req.user?.id || 'anonymous';
});

morgan.token('userRole', (req) => {
  return req.user?.role || 'guest';
});

morgan.token('responseTimeMs', (req, res) => {
  if (!req._startTime) return '-';
  const diff = process.hrtime(req._startTime);
  const ms = diff[0] * 1e3 + diff[1] * 1e-6;
  return ms.toFixed(3);
});

const requestLogger = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  
  const format = isProduction
    ? '[:timestamp] [Request: :requestId] [User: :userId - :userRole] :remote-addr :method :url HTTP/:http-version :status :res[content-length] :responseTimeMs ms ":referrer" ":user-agent"'
    : '[:timestamp] [Request: :requestId] [User: :userId - :userRole] :method :url :status :responseTimeMs ms - :res[content-length] bytes';

  return morgan(format, {
    stream: {
      write: (message) => {
        console.log(message.trim());
      }
    }
  });
};

const customLogger = (req, res, next) => {
  const requestId = req.requestId || 'unknown';
  const startTime = process.hrtime();
  const timestamp = new Date().toISOString();
  const userId = req.user?.id || 'anonymous';
  const userRole = req.user?.role || 'guest';

  const logPrefix = `[${timestamp}] [Request: ${requestId}]`;

  console.log(`${logPrefix} 🔹 [User: ${userId} - ${userRole}] INCOMING: ${req.method} ${req.path}`);
  
  const importantHeaders = {};
  if (req.headers['content-type']) importantHeaders['content-type'] = req.headers['content-type'];
  if (req.headers['content-length']) importantHeaders['content-length'] = req.headers['content-length'];
  if (req.headers['x-request-id']) importantHeaders['x-request-id'] = req.headers['x-request-id'];
  if (req.headers['user-agent']) importantHeaders['user-agent'] = req.headers['user-agent'];
  if (req.headers['authorization']) importantHeaders['authorization'] = '*** (Bearer token)';
  if (req.headers['x-api-key']) importantHeaders['x-api-key'] = '***';
  
  console.log(`${logPrefix}    Headers: ${JSON.stringify(importantHeaders, null, 2)}`);
  
  if (Object.keys(req.query).length > 0) {
    console.log(`${logPrefix}    Query: ${JSON.stringify(req.query, null, 2)}`);
  }
  
  if (Object.keys(req.body).length > 0) {
    const safeBody = { ...req.body };
    if (safeBody.password) safeBody.password = '***';
    if (safeBody.token) safeBody.token = '***';
    if (safeBody.apiKey) safeBody.apiKey = '***';
    if (safeBody.secret) safeBody.secret = '***';
    console.log(`${logPrefix}    Body: ${JSON.stringify(safeBody, null, 2)}`);
  }

  const originalJson = res.json;
  const originalSend = res.send;
  
  let responseBody = null;

  res.json = function (body) {
    responseBody = body;
    return originalJson.call(this, body);
  };

  res.send = function (body) {
    if (!responseBody && typeof body === 'string') {
      try {
        responseBody = JSON.parse(body);
      } catch (e) {
        responseBody = body;
      }
    }
    return originalSend.call(this, body);
  };

  const logResponse = () => {
    const diff = process.hrtime(startTime);
    const responseTimeMs = (diff[0] * 1e3 + diff[1] * 1e-6).toFixed(3);

    console.log(`${logPrefix} 🔸 [User: ${userId} - ${userRole}] OUTGOING: ${req.method} ${req.path} - Status: ${res.statusCode} - Time: ${responseTimeMs}ms`);
    
    if (responseBody) {
      if (typeof responseBody === 'object') {
        const safeResponse = { ...responseBody };
        if (safeResponse.token) safeResponse.token = '***';
        if (safeResponse.data?.token) safeResponse.data.token = '***';
        
        const responsePreview = JSON.stringify(safeResponse, null, 2);
        const previewLines = responsePreview.split('\n');
        
        if (previewLines.length > 20) {
          console.log(`${logPrefix}    Response Preview (first 20 lines):`);
          console.log(previewLines.slice(0, 20).join('\n'));
          console.log(`${logPrefix}    ... (truncated, total ${previewLines.length} lines)`);
        } else {
          console.log(`${logPrefix}    Response:`);
          console.log(responsePreview);
        }
      } else {
        console.log(`${logPrefix}    Response: ${responseBody}`);
      }
    }
  };

  res.on('finish', logResponse);
  res.on('close', logResponse);

  next();
};

const performanceLogger = (thresholdMs = 1000) => {
  return (req, res, next) => {
    const startTime = process.hrtime();
    const requestId = req.requestId || 'unknown';
    
    const originalEnd = res.end;
    res.end = function (...args) {
      const diff = process.hrtime(startTime);
      const responseTimeMs = diff[0] * 1e3 + diff[1] * 1e-6;
      
      if (responseTimeMs > thresholdMs) {
        const timestamp = new Date().toISOString();
        console.warn(`[${timestamp}] ⚠️ [Request: ${requestId}] SLOW REQUEST: ${req.method} ${req.path} took ${responseTimeMs.toFixed(2)}ms (threshold: ${thresholdMs}ms)`);
        console.warn(`[${timestamp}] ⚠️ [Request: ${requestId}]    User-Agent: ${req.headers['user-agent']?.substring(0, 100)}`);
        console.warn(`[${timestamp}] ⚠️ [Request: ${requestId}]    Status Code: ${res.statusCode}`);
      }
      
      return originalEnd.apply(this, args);
    };
    
    next();
  };
};

const requestMetrics = () => {
  const metrics = {
    totalRequests: 0,
    statusCounts: {},
    methodCounts: {},
    startTime: Date.now()
  };

  return (req, res, next) => {
    metrics.totalRequests++;
    metrics.methodCounts[req.method] = (metrics.methodCounts[req.method] || 0) + 1;

    const originalEnd = res.end;
    res.end = function (...args) {
      metrics.statusCounts[res.statusCode] = (metrics.statusCounts[res.statusCode] || 0) + 1;
      return originalEnd.apply(this, args);
    };

    req.getMetrics = () => ({
      ...metrics,
      uptimeSeconds: Math.floor((Date.now() - metrics.startTime) / 1000)
    });

    next();
  };
};

module.exports = {
  requestLogger,
  customLogger,
  performanceLogger,
  requestMetrics
};
