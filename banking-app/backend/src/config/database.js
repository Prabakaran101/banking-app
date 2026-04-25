const mysql = require('mysql2/promise');

const isRDS = process.env.DB_SSL === 'true';

const poolConfig = {
  host:               process.env.DB_HOST     || 'localhost',
  port:               parseInt(process.env.DB_PORT || '3306'),
  database:           process.env.DB_NAME     || 'bankingdb',
  user:               process.env.DB_USER     || 'bankuser',
  password:           process.env.DB_PASSWORD || 'bankpassword',
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
  enableKeepAlive:    true,
  keepAliveInitialDelay: 0,

  // AWS RDS requires SSL; local Docker does not
  ...(isRDS && {
    ssl: {
      rejectUnauthorized: true,
    }
  })
};

const pool = mysql.createPool(poolConfig);

// Verify connectivity on startup
const connectDB = async () => {
  try {
    const conn = await pool.getConnection();
    console.log(`✅  MySQL connected → ${process.env.DB_HOST}:${process.env.DB_PORT || 3306}/${process.env.DB_NAME} ${isRDS ? '[RDS/SSL]' : '[local]'}`);
    conn.release();
  } catch (err) {
    console.error('❌  MySQL connection failed:', err.message);
    process.exit(1);
  }
};

module.exports = { pool, connectDB };
