const { pool }  = require('../config/database');
const { auditLog } = require('../utils/audit');
const { v4: uuidv4 } = require('uuid');

// GET /api/accounts  (customer sees own; manager/admin see all)
exports.getAccounts = async (req, res, next) => {
  try {
    let query, params;
    if (req.user.role === 'customer') {
      query  = `SELECT a.*, u.full_name, u.email FROM accounts a
                JOIN users u ON u.id = a.user_id WHERE a.user_id = ? ORDER BY a.created_at DESC`;
      params = [req.user.id];
    } else {
      query  = `SELECT a.*, u.full_name, u.email FROM accounts a
                JOIN users u ON u.id = a.user_id ORDER BY a.created_at DESC`;
      params = [];
    }
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) { next(err); }
};

// GET /api/accounts/:id
exports.getAccount = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.*, u.full_name, u.email FROM accounts a
       JOIN users u ON u.id = a.user_id WHERE a.id = ?`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Account not found' });

    const account = rows[0];
    if (req.user.role === 'customer' && account.user_id !== req.user.id)
      return res.status(403).json({ error: 'Forbidden' });

    res.json(account);
  } catch (err) { next(err); }
};

// POST /api/accounts  (manager / admin only)
exports.createAccount = async (req, res, next) => {
  try {
    const { user_id, account_type, initial_balance = 0, currency = 'USD' } = req.body;
    const [users] = await pool.query('SELECT id FROM users WHERE id = ?', [user_id]);
    if (!users.length) return res.status(404).json({ error: 'User not found' });

    const accNum = `SCBK${String(user_id).padStart(4,'0')}${uuidv4().replace(/-/g,'').slice(0,6).toUpperCase()}`;
    const [result] = await pool.query(
      'INSERT INTO accounts (account_number, user_id, account_type, balance, currency) VALUES (?,?,?,?,?)',
      [accNum, user_id, account_type, initial_balance, currency]
    );

    if (initial_balance > 0) {
      await pool.query(
        `INSERT INTO transactions (transaction_ref, to_account_id, amount, transaction_type, status, description)
         VALUES (?,?,?,?,?,?)`,
        [uuidv4(), result.insertId, initial_balance, 'deposit', 'completed', 'Initial deposit']
      );
    }

    await auditLog(req.user.id, 'ACCOUNT_CREATED', { user_id, account_type, accNum }, req.ip);
    const [acc] = await pool.query('SELECT * FROM accounts WHERE id = ?', [result.insertId]);
    res.status(201).json(acc[0]);
  } catch (err) { next(err); }
};

// PATCH /api/accounts/:id/status
exports.updateStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    await pool.query('UPDATE accounts SET status = ? WHERE id = ?', [status, req.params.id]);
    await auditLog(req.user.id, 'ACCOUNT_STATUS_CHANGED', { accountId: req.params.id, status }, req.ip);
    res.json({ message: `Account status updated to ${status}` });
  } catch (err) { next(err); }
};
