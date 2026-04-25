const { pool } = require('../config/database');
const { auditLog } = require('../utils/audit');

exports.getLoans = async (req, res, next) => {
  try {
    let query, params = [];
    if (req.user.role === 'customer') {
      query  = 'SELECT l.*, a.account_number FROM loans l JOIN accounts a ON a.id = l.account_id WHERE l.user_id = ? ORDER BY l.created_at DESC';
      params = [req.user.id];
    } else {
      query  = `SELECT l.*, a.account_number, u.full_name, u.email
                FROM loans l JOIN accounts a ON a.id = l.account_id JOIN users u ON u.id = l.user_id
                ORDER BY l.created_at DESC`;
    }
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) { next(err); }
};

exports.applyLoan = async (req, res, next) => {
  try {
    const { account_id, loan_type, principal, tenure_months } = req.body;
    const RATES = { personal: 9.5, home: 7.2, auto: 8.0, education: 6.5 };
    const rate  = RATES[loan_type];
    const mRate = rate / 1200;
    const emi   = (principal * mRate * Math.pow(1+mRate, tenure_months)) / (Math.pow(1+mRate, tenure_months) - 1);

    const [result] = await pool.query(
      `INSERT INTO loans (user_id, account_id, loan_type, principal, interest_rate, tenure_months, emi_amount, status)
       VALUES (?,?,?,?,?,?,?,?)`,
      [req.user.id, account_id, loan_type, principal, rate, tenure_months, emi.toFixed(2), 'pending']
    );
    await auditLog(req.user.id, 'LOAN_APPLIED', { loan_type, principal, account_id }, req.ip);
    res.status(201).json({ message: 'Loan application submitted', loanId: result.insertId, emi: emi.toFixed(2) });
  } catch (err) { next(err); }
};

exports.updateLoanStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const [[loan]] = await pool.query('SELECT * FROM loans WHERE id = ?', [req.params.id]);
    if (!loan) return res.status(404).json({ error: 'Loan not found' });

    await pool.query('UPDATE loans SET status=?, disbursed_on=? WHERE id=?',
      [status, status === 'approved' ? new Date() : loan.disbursed_on, req.params.id]);

    await auditLog(req.user.id, 'LOAN_STATUS_CHANGED', { loanId: req.params.id, status }, req.ip);
    res.json({ message: `Loan ${status}` });
  } catch (err) { next(err); }
};
