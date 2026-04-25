/**
 * Loan Controller Tests — EMI calculation and status transitions
 */
jest.mock('../src/config/database', () => ({ pool: { query: jest.fn() } }));
jest.mock('../src/utils/audit', () => ({ auditLog: jest.fn() }));

const { pool } = require('../src/config/database');
const loanCtrl = require('../src/controllers/loan.controller');

const mockReqRes = (body={}, user={ id:3, role:'customer' }, params={}) => ({
  req:  { body, user, ip:'127.0.0.1', params },
  res:  { status: jest.fn().mockReturnThis(), json: jest.fn() },
  next: jest.fn(),
});

describe('POST /api/loans (apply)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('calculates correct EMI for personal loan', async () => {
    pool.query.mockResolvedValueOnce([{ insertId: 5 }]);
    const { req, res, next } = mockReqRes({
      account_id: 1, loan_type: 'personal', principal: 60000, tenure_months: 36
    });
    await loanCtrl.applyLoan(req, res, next);
    expect(res.status).toHaveBeenCalledWith(201);
    const call = res.json.mock.calls[0][0];
    // Personal rate 9.5% → EMI for 60k over 36 months ≈ 1913.54
    expect(parseFloat(call.emi)).toBeCloseTo(1913.54, 0);
  });

  it('calculates correct EMI for home loan', async () => {
    pool.query.mockResolvedValueOnce([{ insertId: 6 }]);
    const { req, res, next } = mockReqRes({
      account_id: 1, loan_type: 'home', principal: 300000, tenure_months: 240
    });
    await loanCtrl.applyLoan(req, res, next);
    const call = res.json.mock.calls[0][0];
    // Home rate 7.2% → 300k over 240 months ≈ 2356.88
    expect(parseFloat(call.emi)).toBeCloseTo(2356.88, 0);
  });
});

describe('PATCH /api/loans/:id/status', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns 404 when loan not found', async () => {
    pool.query.mockResolvedValueOnce([[]]); // empty
    const { req, res, next } = mockReqRes({ status:'approved' }, { id:1, role:'manager' }, { id:'99' });
    await loanCtrl.updateLoanStatus(req, res, next);
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('approves a pending loan and sets disbursed_on', async () => {
    pool.query
      .mockResolvedValueOnce([[{ id:1, status:'pending', disbursed_on: null }]])
      .mockResolvedValueOnce([{}]); // UPDATE
    const { req, res, next } = mockReqRes({ status:'approved' }, { id:1, role:'manager' }, { id:'1' });
    await loanCtrl.updateLoanStatus(req, res, next);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Loan approved' }));
    // The UPDATE call should have a non-null disbursed_on date
    const updateCall = pool.query.mock.calls[1];
    expect(updateCall[1][1]).toBeInstanceOf(Date); // disbursed_on set
  });

  it('rejects a loan without setting disbursed_on', async () => {
    pool.query
      .mockResolvedValueOnce([[{ id:2, status:'pending', disbursed_on: null }]])
      .mockResolvedValueOnce([{}]);
    const { req, res, next } = mockReqRes({ status:'rejected' }, { id:1, role:'manager' }, { id:'2' });
    await loanCtrl.updateLoanStatus(req, res, next);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Loan rejected' }));
    const updateCall = pool.query.mock.calls[1];
    expect(updateCall[1][1]).toBeNull(); // disbursed_on stays null
  });
});
