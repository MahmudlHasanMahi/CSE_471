require('@babel/register');
require('./src/main');
const { createProxyMiddleware } = require('http-proxy-middleware');

if (process.env.AUTH_SERVICE_URL) {
  app.use(
    createProxyMiddleware({
      target: process.env.AUTH_SERVICE_URL,
      changeOrigin: true,
      pathFilter: '/auth',
    }),
  );
}
