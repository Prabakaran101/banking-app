/**
 * Auth Middleware Tests
 */
const jwt  = require('jsonwebtoken');
process.env.JWT_SECRET = 'test_secret';

const { authenticate, authorize } = require('../src/middleware/auth.middleware');

const mockReqRes = (authHeader) => {
  const req  = { headers: authHeader ? { authorization: authHeader } : {} };
  const res  = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  return { req, res, next };
};

describe('authenticate middleware', () => {
  it('calls next(401) with no Authorization header', () => {
    const { req, res, next } = mockReqRes(null);
    authenticate(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('calls next(401) with malformed header', () => {
    const { req, res, next } = mockReqRes('NotBearer token');
    authenticate(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('calls next(401) with an expired token', () => {
    const expired = jwt.sign({ id:1, role:'customer' }, 'test_secret', { expiresIn: -1 });
    const { req, res, next } = mockReqRes(`Bearer ${expired}`);
    authenticate(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('attaches user to req and calls next() with valid token', () => {
    const token = jwt.sign({ id:3, email:'j@j.com', role:'customer' }, 'test_secret', { expiresIn: '1h' });
    const { req, res, next } = mockReqRes(`Bearer ${token}`);
    authenticate(req, res, next);
    expect(next).toHaveBeenCalledWith(/* no args */);
    expect(req.user).toMatchObject({ id:3, role:'customer' });
  });
});

describe('authorize middleware', () => {
  it('calls next(403) when role not in allowed list', () => {
    const mw  = authorize('admin', 'manager');
    const req = { user: { role: 'customer' } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();
    mw(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it('calls next() when role is allowed', () => {
    const mw  = authorize('admin', 'manager');
    const req = { user: { role: 'manager' } };
    const res = { status: jest.fn(), json: jest.fn() };
    const next = jest.fn();
    mw(req, res, next);
    expect(next).toHaveBeenCalled();
  });
});
