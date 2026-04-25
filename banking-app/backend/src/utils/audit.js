const { pool } = require('../config/database');

const auditLog = async (userId, action, details = {}, ip = null) => {
  try {
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, details, ip_address) VALUES (?,?,?,?)',
      [userId, action, JSON.stringify(details), ip]
    );
  } catch (_) { /* non-blocking */ }
};

module.exports = { auditLog };
