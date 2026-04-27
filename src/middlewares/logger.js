const morgan = require('morgan');

morgan.token('timestamp', () => {
  return new Date().toISOString();
});

morgan.token('body', (req) => {
  return JSON.stringify(req.body) || '{}';
});

morgan.token('query', (req) => {
  return JSON.stringify(req.query) || '{}';
});

const requestLogger = () => {
  const format = process.env.NODE_ENV === 'production'
    ? ':remote-addr - :remote-user [:timestamp] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent"'
    : '[:timestamp] :method :url :status :response-time ms - :res[content-length] bytes - Query: :query - Body: :body';

  return morgan(format, {
    stream: {
      write: (message) => {
        console.log(message.trim());
      }
    }
  });
};

const customLogger = (req, res, next) => {
  const start = Date.now();
  const timestamp = new Date().toISOString();

  console.log(`[${timestamp}] 🔹 INCOMING: ${req.method} ${req.path}`);
  console.log(`[${timestamp}]    Headers: ${JSON.stringify(req.headers, null, 2)}`);
  if (Object.keys(req.query).length > 0) {
    console.log(`[${timestamp}]    Query: ${JSON.stringify(req.query, null, 2)}`);
  }
  if (Object.keys(req.body).length > 0) {
    console.log(`[${timestamp}]    Body: ${JSON.stringify(req.body, null, 2)}`);
  }

  const originalSend = res.send;
  res.send = function (body) {
    const responseTime = Date.now() - start;
    console.log(`[${timestamp}] 🔸 OUTGOING: ${req.method} ${req.path} - Status: ${res.statusCode} - Time: ${responseTime}ms`);
    
    try {
      const parsedBody = typeof body === 'string' ? JSON.parse(body) : body;
      console.log(`[${timestamp}]    Response: ${JSON.stringify(parsedBody, null, 2)}`);
    } catch (e) {
      console.log(`[${timestamp}]    Response: ${body}`);
    }

    return originalSend.call(this, body);
  };

  next();
};

module.exports = {
  requestLogger,
  customLogger
};
