const { env, validateRequiredEnv } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const createApp = require('./app');

async function startServer() {
  validateRequiredEnv();
  await connectDB(env.mongodbUri);

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`DevTrack API listening on port ${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('Failed to start DevTrack server:', err.message);
  process.exit(1);
});
