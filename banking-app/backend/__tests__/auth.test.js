/**
 * Auth Controller Tests
 * These test the business logic in isolation using mocked DB and JWT.
 */

const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');

// ── Mock dependencies before requiring the controller ──
jest.mock('../src/config/database', () => ({
  pool: { query: jest.fn() }
}));
jest.mock('../src/utils/audit', () => ({ auditLog: jest.fn() }));

process.env.JWT_SECRET = 'test_secret_key_for_jest';

const { pool }  = require('../src/config/database');
const authCtrl  = require('../src/controllers/auth.controller');

// Helper — build a minimal Express req/res/next triple
const mockReqRes = (body = {}) => {
  const req  = { body, ip: '127.0.0.1' };
  const res  = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  return { req, res, next };
};

// ──────────────────────────────────────────────
describe('POST /api/auth/login', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns 401 when user not found', async () => {
    pool.query.mockResolvedValueOnce([[]]); // empty result
    const { req, res, next } = mockReqRes({ email: 'nobody@test.com', password: 'pass' });
    await authCtrl.login(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: 'Invalid credentials' });
  });

  it('returns 403 when user account is disabled', async () => {
    pool.query.mockResolvedValueOnce([[
      { id:1, full_name:'Test', email:'t@t.com', password_hash:'$2b$10$x', role:'customer', is_active: false }
    ]]);
    const { req, res, next } = mockReqRes({ email: 't@t.com', password: 'any' });
    await authCtrl.login(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it('returns 401 when password is wrong', async () => {
    const hash = await bcrypt.hash('correct_pass', 10);
    pool.query.mockResolvedValueOnce([[
      { id:1, full_name:'Test', email:'t@t.com', password_hash: hash, role:'customer', is_active: true }
    ]]);
    const { req, res, next } = mockReqRes({ email: 't@t.com', password: 'wrong_pass' });
    await authCtrl.login(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('returns accessToken + user on valid credentials', async () => {
    const hash = await bcrypt.hash('Admin@123', 10);
    pool.query
      .mockResolvedValueOnce([[
        { id:3, full_name:'James Carter', email:'james@example.com', password_hash: hash, role:'customer', is_active: true }
      ]])
      .mockResolvedValueOnce([{}]); // audit log insert

    const { req, res, next } = mockReqRes({ email: 'james@example.com', password: 'Admin@123' });
    await authCtrl.login(req, res, next);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        accessToken:  expect.any(String),
        refreshToken: expect.any(String),
        user:         expect.objectContaining({ role: 'customer' })
      })
    );
    // Verify the token is actually valid JWT
    const decoded = jwt.verify(res.json.mock.calls[0][0].accessToken, 'test_secret_key_for_jest');
    expect(decoded.id).toBe(3);
  });
});

// ──────────────────────────────────────────────
describe('POST /api/auth/register', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns 409 when email already exists', async () => {
    pool.query.mockResolvedValueOnce([[{ id: 1 }]]); // existing user found
    const { req, res, next } = mockReqRes({ full_name:'Test', email:'exists@test.com', password:'pass123' });
    await authCtrl.register(req, res, next);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ error: 'Email already registered' });
  });

  it('creates user and savings account on success', async () => {
    pool.query
      .mockResolvedValueOnce([[]])                      // no existing user
      .mockResolvedValueOnce([{ insertId: 10 }])        // INSERT user
      .mockResolvedValueOnce([{ insertId: 20 }])        // INSERT account
      .mockResolvedValueOnce([{}]);                     // audit log

    const { req, res, next } = mockReqRes({
      full_name: 'New User', email: 'new@test.com', password: 'Secure@123'
    });
    await authCtrl.register(req, res, next);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('Registration') })
    );
    // 4 DB calls: check existing, insert user, insert account, audit
    expect(pool.query).toHaveBeenCalledTimes(4);
  });
});

// ──────────────────────────────────────────────
describe('POST /api/auth/refresh', () => {
  it('returns 401 when no token provided', async () => {
    const { req, res, next } = mockReqRes({});
    await authCtrl.refresh(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('returns new tokens for a valid refresh token', async () => {
    const refreshToken = jwt.sign({ id: 3 }, 'test_secret_key_for_jest', { expiresIn: '7d' });
    pool.query.mockResolvedValueOnce([[{ id:3, email:'j@j.com', role:'customer' }]]);

    const { req, res, next } = mockReqRes({ refreshToken });
    await authCtrl.refresh(req, res, next);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ accessToken: expect.any(String) })
    );
  });

  it('returns 401 for expired token', async () => {
    const expired = jwt.sign({ id:3 }, 'test_secret_key_for_jest', { expiresIn: -1 });
    const { req, res, next } = mockReqRes({ refreshToken: expired });
    await authCtrl.refresh(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
  });
});
