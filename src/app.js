const express = require('express');
const { requestLogger, customLogger } = require('./middlewares/logger');
const { errorHandler, notFoundHandler } = require('./middlewares/errorHandler');
const memoRoutes = require('./routes/memoRoutes');
const ApiResponse = require('./utils/response');

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(requestLogger());
app.use(customLogger);

app.get('/health', (req, res) => {
  res.status(200).json(ApiResponse.success({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  }, '服务运行正常'));
});

app.use('/api/memos', memoRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
