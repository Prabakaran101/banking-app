const { pool }  = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const { auditLog }   = require('../utils/audit');

// GET /api/transactions
exports.getTransactions = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, type, account_id } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let where  = [];
    let params = [];

    if (req.user.role === 'customer') {
      const [accs] = await pool.query('SELECT id FROM accounts WHERE user_id = ?', [req.user.id]);
      const accIds = accs.map(a => a.id);
      if (!accIds.length) return res.json({ data: [], total: 0, page: 1 });
      where.push(`(t.from_account_id IN (${accIds.join(',')}) OR t.to_account_id IN (${accIds.join(',')}))`);
    }

    if (account_id) { where.push('(t.from_account_id = ? OR t.to_account_id = ?)'); params.push(account_id, account_id); }
    if (type)       { where.push('t.transaction_type = ?'); params.push(type); }

    const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const [rows]  = await pool.query(
      `SELECT t.*,
              fa.account_number AS from_account_number,
              ta.account_number AS to_account_number,
              fu.full_name      AS from_user_name,
              tu.full_name      AS to_user_name
       FROM transactions t
       LEFT JOIN accounts fa ON fa.id = t.from_account_id
       LEFT JOIN accounts ta ON ta.id = t.to_account_id
       LEFT JOIN users    fu ON fu.id = fa.user_id
       LEFT JOIN users    tu ON tu.id = ta.user_id
       ${whereClause}
       ORDER BY t.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM transactions t ${whereClause}`,
      params
    );

    res.json({ data: rows, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
  } catch (err) { next(err); }
};

// POST /api/transactions/deposit
exports.deposit = async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { account_id, amount, description } = req.body;

    const [[acc]] = await conn.query('SELECT * FROM accounts WHERE id = ? FOR UPDATE', [account_id]);
    if (!acc)              throw { status: 404, message: 'Account not found' };
    if (acc.status !== 'active') throw { status: 400, message: 'Account is not active' };

    await conn.query('UPDATE accounts SET balance = balance + ? WHERE id = ?', [amount, account_id]);
    const ref = uuidv4();
    await conn.query(
      `INSERT INTO transactions (transaction_ref, to_account_id, amount, transaction_type, status, description)
       VALUES (?,?,?,?,?,?)`,
      [ref, account_id, amount, 'deposit', 'completed', description || 'Deposit']
    );

    await conn.commit();
    await auditLog(req.user.id, 'DEPOSIT', { account_id, amount, ref }, req.ip);
    res.status(201).json({ message: 'Deposit successful', ref });
  } catch (err) { await conn.rollback(); next(err); }
  finally { conn.release(); }
};

// POST /api/transactions/withdraw
exports.withdraw = async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { account_id, amount, description } = req.body;

    const [[acc]] = await conn.query('SELECT * FROM accounts WHERE id = ? FOR UPDATE', [account_id]);
    if (!acc) throw { status: 404, message: 'Account not found' };
    if (acc.status !== 'active') throw { status: 400, message: 'Account is not active' };
    if (acc.user_id !== req.user.id && req.user.role === 'customer')
      throw { status: 403, message: 'Forbidden' };
    if (parseFloat(acc.balance) < amount) throw { status: 400, message: 'Insufficient funds' };

    await conn.query('UPDATE accounts SET balance = balance - ? WHERE id = ?', [amount, account_id]);
    const ref = uuidv4();
    await conn.query(
      `INSERT INTO transactions (transaction_ref, from_account_id, amount, transaction_type, status, description)
       VALUES (?,?,?,?,?,?)`,
      [ref, account_id, amount, 'withdrawal', 'completed', description || 'Withdrawal']
    );

    await conn.commit();
    await auditLog(req.user.id, 'WITHDRAWAL', { account_id, amount, ref }, req.ip);
    res.status(201).json({ message: 'Withdrawal successful', ref });
  } catch (err) { await conn.rollback(); next(err); }
  finally { conn.release(); }
};

// POST /api/transactions/transfer
exports.transfer = async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { from_account_id, to_account_number, amount, description } = req.body;

    const [[from]] = await conn.query('SELECT * FROM accounts WHERE id = ? FOR UPDATE', [from_account_id]);
    if (!from) throw { status: 404, message: 'Source account not found' };
    if (from.status !== 'active') throw { status: 400, message: 'Source account is not active' };
    if (req.user.role === 'customer' && from.user_id !== req.user.id)
      throw { status: 403, message: 'Forbidden' };
    if (parseFloat(from.balance) < amount) throw { status: 400, message: 'Insufficient funds' };

    const [[to]] = await conn.query('SELECT * FROM accounts WHERE account_number = ? FOR UPDATE', [to_account_number]);
    if (!to) throw { status: 404, message: 'Destination account not found' };
    if (to.status !== 'active') throw { status: 400, message: 'Destination account is not active' };

    await conn.query('UPDATE accounts SET balance = balance - ? WHERE id = ?', [amount, from.id]);
    await conn.query('UPDATE accounts SET balance = balance + ? WHERE id = ?', [amount, to.id]);

    const ref = uuidv4();
    await conn.query(
      `INSERT INTO transactions (transaction_ref, from_account_id, to_account_id, amount, transaction_type, status, description)
       VALUES (?,?,?,?,?,?,?)`,
      [ref, from.id, to.id, amount, 'transfer', 'completed', description || 'Transfer']
    );

    await conn.commit();
    await auditLog(req.user.id, 'TRANSFER', { from: from.account_number, to: to.account_number, amount, ref }, req.ip);
    res.status(201).json({ message: 'Transfer successful', ref, to_account: to.account_number });
  } catch (err) { await conn.rollback(); next(err); }
  finally { conn.release(); }
};
