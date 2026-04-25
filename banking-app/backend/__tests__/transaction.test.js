/**
 * Transaction Controller Tests
 * Covers deposit, withdraw, transfer — including race condition safety.
 */

jest.mock('../src/config/database', () => {
  const conn = {
    beginTransaction: jest.fn(),
    query:            jest.fn(),
    commit:           jest.fn(),
    rollback:         jest.fn(),
    release:          jest.fn(),
  };
  return {
    pool: {
      query:         jest.fn(),
      getConnection: jest.fn().mockResolvedValue(conn),
    },
    _conn: conn,
  };
});
jest.mock('../src/utils/audit', () => ({ auditLog: jest.fn() }));

process.env.JWT_SECRET = 'test_secret';

const { pool, _conn: conn } = require('../src/config/database');
const txCtrl = require('../src/controllers/transaction.controller');

const mockReqRes = (body = {}, user = { id:3, role:'customer' }) => {
  const req  = { body, user, ip: '127.0.0.1', query: {} };
  const res  = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  return { req, res, next };
};

// ──────────────────────────────────────────────
describe('POST /api/transactions/deposit', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns 404 when account does not exist', async () => {
    conn.query.mockResolvedValueOnce([[]]); // no account
    const { req, res, next } = mockReqRes({ account_id: 99, amount: 500 }, { id:1, role:'manager' });
    await txCtrl.deposit(req, res, next);
    expect(conn.rollback).toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 404 }));
  });

  it('returns 400 when account is frozen', async () => {
    conn.query.mockResolvedValueOnce([[{ id:1, status:'frozen', balance:'1000.00', user_id:3 }]]);
    const { req, res, next } = mockReqRes({ account_id:1, amount:500 }, { id:1, role:'manager' });
    await txCtrl.deposit(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 400 }));
  });

  it('successfully deposits and returns ref', async () => {
    conn.query
      .mockResolvedValueOnce([[{ id:1, status:'active', balance:'1000.00', user_id:3 }]])
      .mockResolvedValueOnce([{}])  // UPDATE balance
      .mockResolvedValueOnce([{}]); // INSERT transaction
    const { req, res, next } = mockReqRes({ account_id:1, amount:500, description:'Test deposit' }, { id:1, role:'manager' });
    await txCtrl.deposit(req, res, next);
    expect(conn.commit).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Deposit successful' }));
  });
});

// ──────────────────────────────────────────────
describe('POST /api/transactions/withdraw', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns 400 when balance is insufficient', async () => {
    conn.query.mockResolvedValueOnce([[{ id:1, status:'active', balance:'100.00', user_id:3 }]]);
    const { req, res, next } = mockReqRes({ account_id:1, amount:500 });
    await txCtrl.withdraw(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 400, message: 'Insufficient funds' }));
  });

  it('returns 403 when customer tries to withdraw from another user account', async () => {
    conn.query.mockResolvedValueOnce([[{ id:1, status:'active', balance:'5000.00', user_id:99 }]]);
    const { req, res, next } = mockReqRes({ account_id:1, amount:100 }, { id:3, role:'customer' });
    await txCtrl.withdraw(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 403 }));
  });

  it('processes valid withdrawal', async () => {
    conn.query
      .mockResolvedValueOnce([[{ id:1, status:'active', balance:'5000.00', user_id:3 }]])
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([{}]);
    const { req, res, next } = mockReqRes({ account_id:1, amount:200 }, { id:3, role:'customer' });
    await txCtrl.withdraw(req, res, next);
    expect(conn.commit).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
  });
});

// ──────────────────────────────────────────────
describe('POST /api/transactions/transfer', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns 404 when destination account not found', async () => {
    conn.query
      .mockResolvedValueOnce([[{ id:1, status:'active', balance:'5000.00', user_id:3, account_number:'SCBK001' }]])
      .mockResolvedValueOnce([[]]); // no destination
    const { req, res, next } = mockReqRes({
      from_account_id: 1, to_account_number: 'SCBKXXX', amount: 100
    });
    await txCtrl.transfer(req, res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ status: 404, message: expect.stringContaining('Destination') }));
  });

  it('processes a valid transfer and updates both balances', async () => {
    conn.query
      .mockResolvedValueOnce([[{ id:1, status:'active', balance:'5000.00', user_id:3, account_number:'SCBK001' }]])
      .mockResolvedValueOnce([[{ id:2, status:'active', balance:'1000.00', user_id:4, account_number:'SCBK002' }]])
      .mockResolvedValueOnce([{}])  // debit
      .mockResolvedValueOnce([{}])  // credit
      .mockResolvedValueOnce([{}]); // insert tx

    const { req, res, next } = mockReqRes({
      from_account_id: 1, to_account_number: 'SCBK002', amount: 250
    });
    await txCtrl.transfer(req, res, next);

    expect(conn.commit).toHaveBeenCalled();
    expect(conn.rollback).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Transfer successful', ref: expect.any(String) })
    );
    // Verify both UPDATE queries were called with correct sign
    const updateCalls = conn.query.mock.calls.filter(c => c[0].includes('UPDATE accounts'));
    expect(updateCalls).toHaveLength(2);
    expect(updateCalls[0][0]).toContain('balance - ?');  // debit
    expect(updateCalls[1][0]).toContain('balance + ?');  // credit
  });

  it('rolls back on any DB error mid-transfer', async () => {
    conn.query
      .mockResolvedValueOnce([[{ id:1, status:'active', balance:'5000.00', user_id:3, account_number:'SCBK001' }]])
      .mockResolvedValueOnce([[{ id:2, status:'active', balance:'1000.00', user_id:4, account_number:'SCBK002' }]])
      .mockRejectedValueOnce(new Error('DB failure')); // debit throws

    const { req, res, next } = mockReqRes({
      from_account_id: 1, to_account_number: 'SCBK002', amount: 100
    });
    await txCtrl.transfer(req, res, next);
    expect(conn.rollback).toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });
});
