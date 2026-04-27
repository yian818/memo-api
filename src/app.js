const express = require('express');
const { requestLogger, customLogger, performanceLogger, requestMetrics } = require('./middlewares/logger');
const { errorHandler, notFoundHandler } = require('./middlewares/errorHandler');
const { requestIdMiddleware, authMiddleware } = require('./middlewares/auth');
const memoRoutes = require('./routes/memoRoutes');
const { ApiResponse, HTTP_STATUS } = require('./utils/response');
const { cleanupExpiredCache } = require('./middlewares/idempotency');

const app = express();

app.set('trust proxy', true);

app.use(requestIdMiddleware);

app.use(authMiddleware);

app.use(express.json({
  limit: '10mb',
  verify: (req, res, buf) => {
    try {
      if (buf.length > 0) {
        JSON.parse(buf);
      }
    } catch (e) {
      const requestId = req.requestId || 'unknown';
      const response = ApiResponse.badRequest(
        '无效的JSON格式',
        {
          errorCode: 'VALIDATION_002',
          suggestion: '请检查请求体的JSON格式是否正确，确保使用双引号、逗号正确等'
        }
      );
      response.requestId = requestId;
      res.status(HTTP_STATUS.BAD_REQUEST).json(response);
      
      const jsonError = new Error('Invalid JSON');
      jsonError.name = 'SyntaxError';
      jsonError.statusCode = HTTP_STATUS.BAD_REQUEST;
      throw jsonError;
    }
  }
}));

app.use(express.urlencoded({ 
  extended: true, 
  limit: '10mb' 
}));

app.use(requestMetrics());
app.use(performanceLogger(1000));
app.use(requestLogger());

if (process.env.NODE_ENV !== 'production') {
  app.use(customLogger);
}

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  res.setHeader('X-Powered-By', 'Memo-API');
  
  next();
});

app.get('/health', (req, res) => {
  const requestId = req.requestId || 'unknown';
  const metrics = req.getMetrics ? req.getMetrics() : null;
  
  const response = ApiResponse.success({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    metrics,
    nodeVersion: process.version,
    memoryUsage: {
      rss: Math.round(process.memoryUsage().rss / 1024 / 1024) + ' MB',
      heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024) + ' MB',
      heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + ' MB'
    }
  }, '服务运行正常');
  response.requestId = requestId;
  
  res.status(HTTP_STATUS.OK).json(response);
});

app.get('/health/readiness', (req, res) => {
  const requestId = req.requestId || 'unknown';
  const response = ApiResponse.success(
    { ready: true },
    '服务已就绪'
  );
  response.requestId = requestId;
  res.status(HTTP_STATUS.OK).json(response);
});

app.get('/health/liveness', (req, res) => {
  const requestId = req.requestId || 'unknown';
  const response = ApiResponse.success(
    { alive: true },
    '服务存活'
  );
  response.requestId = requestId;
  res.status(HTTP_STATUS.OK).json(response);
});

app.use('/api/memos', memoRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

cleanupExpiredCache();

process.on('SIGTERM', () => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] 收到 SIGTERM 信号，正在进行优雅关闭...`);
  
  setTimeout(() => {
    console.log(`[${timestamp}] 服务已关闭`);
    process.exit(0);
  }, 5000);
});

process.on('SIGINT', () => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] 收到 SIGINT 信号，正在进行优雅关闭...`);
  
  setTimeout(() => {
    console.log(`[${timestamp}] 服务已关闭`);
    process.exit(0);
  }, 5000);
});

const MAX_MEMORY_THRESHOLD = 500 * 1024 * 1024;

setInterval(() => {
  const memoryUsage = process.memoryUsage();
  const timestamp = new Date().toISOString();
  
  if (memoryUsage.rss > MAX_MEMORY_THRESHOLD) {
    console.warn(`[${timestamp}] ⚠️ 内存使用超过阈值:`, {
      rss: Math.round(memoryUsage.rss / 1024 / 1024) + ' MB',
      heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024) + ' MB',
      heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024) + ' MB',
      threshold: Math.round(MAX_MEMORY_THRESHOLD / 1024 / 1024) + ' MB'
    });
  }
}, 60000);

module.exports = app;
