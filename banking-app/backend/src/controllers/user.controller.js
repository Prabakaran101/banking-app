const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const { auditLog } = require('../utils/audit');

exports.getAllUsers = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.role, u.phone, u.is_active, u.created_at,
              COUNT(a.id) AS account_count
       FROM users u LEFT JOIN accounts a ON a.user_id = u.id
       GROUP BY u.id ORDER BY u.created_at DESC`
    );
    res.json(rows);
  } catch (err) { next(err); }
};

exports.getUser = async (req, res, next) => {
  try {
    const id = req.user.role === 'customer' ? req.user.id : req.params.id;
    const [rows] = await pool.query(
      `SELECT id, full_name, email, role, phone, address, is_active, created_at FROM users WHERE id = ?`, [id]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (err) { next(err); }
};

exports.updateUser = async (req, res, next) => {
  try {
    const id = req.user.role === 'customer' ? req.user.id : req.params.id;
    const { full_name, phone, address } = req.body;
    await pool.query('UPDATE users SET full_name=?, phone=?, address=? WHERE id=?', [full_name, phone, address, id]);
    await auditLog(req.user.id, 'USER_UPDATED', { id }, req.ip);
    res.json({ message: 'Profile updated' });
  } catch (err) { next(err); }
};

exports.toggleUserStatus = async (req, res, next) => {
  try {
    const { is_active } = req.body;
    await pool.query('UPDATE users SET is_active = ? WHERE id = ?', [is_active, req.params.id]);
    await auditLog(req.user.id, 'USER_STATUS_CHANGED', { userId: req.params.id, is_active }, req.ip);
    res.json({ message: `User ${is_active ? 'activated' : 'deactivated'}` });
  } catch (err) { next(err); }
};
