const mongoose = require('mongoose');
const { sendSuccess } = require('../utils/apiResponse');

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

function getHealth(_req, res) {
  const dbState = READY_STATES[mongoose.connection.readyState] || 'unknown';

  return sendSuccess(res, {
    message: 'DevTrack API is running',
    data: {
      status: 'ok',
      database: dbState,
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
}

module.exports = {
  getHealth,
};
