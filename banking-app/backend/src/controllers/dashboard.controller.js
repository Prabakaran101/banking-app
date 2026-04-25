const { pool } = require('../config/database');

exports.getDashboard = async (req, res, next) => {
  try {
    if (req.user.role === 'customer') {
      const [accounts]    = await pool.query('SELECT * FROM accounts WHERE user_id = ?', [req.user.id]);
      const accIds        = accounts.map(a => a.id);
      const totalBalance  = accounts.reduce((s, a) => s + parseFloat(a.balance), 0);

      let recentTx = [];
      if (accIds.length) {
        const [txRows] = await pool.query(
          `SELECT t.*, fa.account_number AS from_acc, ta.account_number AS to_acc
           FROM transactions t
           LEFT JOIN accounts fa ON fa.id = t.from_account_id
           LEFT JOIN accounts ta ON ta.id = t.to_account_id
           WHERE t.from_account_id IN (${accIds.join(',')}) OR t.to_account_id IN (${accIds.join(',')})
           ORDER BY t.created_at DESC LIMIT 10`
        );
        recentTx = txRows;
      }

      const [loans] = await pool.query('SELECT * FROM loans WHERE user_id = ?', [req.user.id]);
      res.json({ accounts, totalBalance, recentTransactions: recentTx, loans });
    } else {
      // Manager / Admin dashboard
      const [[{ totalUsers }]]    = await pool.query('SELECT COUNT(*) AS totalUsers FROM users WHERE role = "customer"');
      const [[{ totalAccounts }]] = await pool.query('SELECT COUNT(*) AS totalAccounts FROM accounts');
      const [[{ totalDeposits }]] = await pool.query('SELECT COALESCE(SUM(balance),0) AS totalDeposits FROM accounts WHERE status="active"');
      const [[{ pendingLoans }]]  = await pool.query('SELECT COUNT(*) AS pendingLoans FROM loans WHERE status="pending"');

      const [monthlyTx] = await pool.query(
        `SELECT DATE_FORMAT(created_at,'%Y-%m') AS month, COUNT(*) AS count, SUM(amount) AS volume
         FROM transactions WHERE created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
         GROUP BY month ORDER BY month`
      );

      const [recentUsers] = await pool.query(
        `SELECT id, full_name, email, role, is_active, created_at FROM users ORDER BY created_at DESC LIMIT 5`
      );

      res.json({ totalUsers, totalAccounts, totalDeposits, pendingLoans, monthlyTx, recentUsers });
    }
  } catch (err) { next(err); }
};
