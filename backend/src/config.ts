export const config = {
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/smallweb',
  // where the browser UI is served from, for CORS
  webOrigin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
};
