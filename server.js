const app = require('./src/app');

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                             ║
║   🚀 备忘录 API 服务器已启动!                               ║
║                                                             ║
║   📡 服务地址: http://localhost:${PORT}                      ║
║                                                             ║
║   📋 API 端点:                                              ║
║      GET    /health                    - 健康检查           ║
║      GET    /api/memos                 - 获取备忘录列表      ║
║      POST   /api/memos                 - 创建备忘录          ║
║      GET    /api/memos/:id             - 获取单个备忘录      ║
║      PUT    /api/memos/:id             - 更新备忘录          ║
║      DELETE /api/memos/:id             - 删除备忘录          ║
║      DELETE /api/memos/batch           - 批量删除备忘录      ║
║                                                             ║
╚═══════════════════════════════════════════════════════════╝
  `);
});

process.on('SIGTERM', () => {
  console.log('收到 SIGTERM 信号，正在关闭服务器...');
  server.close(() => {
    console.log('服务器已关闭');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('收到 SIGINT 信号，正在关闭服务器...');
  server.close(() => {
    console.log('服务器已关闭');
    process.exit(0);
  });
});

process.on('unhandledRejection', (err) => {
  console.error('未处理的 Promise 拒绝:', err);
});

process.on('uncaughtException', (err) => {
  console.error('未捕获的异常:', err);
});
