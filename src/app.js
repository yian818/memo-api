const express = require('express');
const { requestLogger, customLogger, performanceLogger, requestMetrics } = require('./middlewares/logger');
const { errorHandler, notFoundHandler } = require('./middlewares/errorHandler');
const { requestIdMiddleware, authMiddleware } = require('./middlewares/auth');
const memoRoutes = require('./routes/memoRoutes');
const { ApiResponse, HTTP_STATUS } = require('./utils/response');

const app = express();

app.set('trust proxy', true);

app.use(requestIdMiddleware);

app.use(authMiddleware);

app.use(express.json({
  limit: '10mb',
  verify: (req, res, buf) => {
    try {
      JSON.parse(buf);
    } catch (e) {
      const requestId = req.requestId || 'unknown';
      const response = ApiResponse.badRequest('无效的JSON格式');
      response.requestId = requestId;
      res.status(HTTP_STATUS.BAD_REQUEST).json(response);
      throw new Error('Invalid JSON');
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
    nodeVersion: process.version
  }, '服务运行正常');
  response.requestId = requestId;
  
  res.status(HTTP_STATUS.OK).json(response);
});

app.use('/api/memos', memoRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
