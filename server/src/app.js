const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { env } = require('./config/env');
const apiRoutes = require('./routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

function parseAllowedOrigins(originConfig, nodeEnv = env.nodeEnv) {
  const parsed = String(originConfig || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin && origin !== '*');

  if (nodeEnv === 'development') {
    const devOrigins = ['http://localhost:5173', 'http://localhost:5174'];
    for (const devOrigin of devOrigins) {
      if (!parsed.includes(devOrigin)) {
        parsed.push(devOrigin);
      }
    }
  }

  return parsed;
}

function createApp() {
  const app = express();
  const runtimeNodeEnv = process.env.NODE_ENV || env.nodeEnv;
  const runtimeOriginConfig =
    process.env.CLIENT_URL || process.env.CLIENT_ORIGIN || env.clientOrigin;
  const allowedOrigins = parseAllowedOrigins(runtimeOriginConfig, runtimeNodeEnv);

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          return callback(null, true);
        }
        const normalizedOrigin = origin.replace(/\/+$/, '');
        if (allowedOrigins.includes(normalizedOrigin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/api', apiRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
