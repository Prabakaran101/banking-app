require('dotenv').config();
const app        = require('./app');
const { connectDB } = require('./config/database');
const logger     = require('./utils/logger');

const PORT = process.env.PORT || 5000;

const start = async () => {
  await connectDB();
  app.listen(PORT, () => {
    logger.info(`🚀  Server running on port ${PORT} [${process.env.NODE_ENV}]`);
  });
};

start();

// Graceful shutdown
process.on('SIGTERM', () => { logger.info('SIGTERM received – shutting down'); process.exit(0); });
process.on('SIGINT',  () => { logger.info('SIGINT  received – shutting down'); process.exit(0); });
