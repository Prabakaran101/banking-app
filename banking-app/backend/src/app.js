const express      = require('express');
const helmet       = require('helmet');
const cors         = require('cors');
const morgan       = require('morgan');
const compression  = require('compression');
const rateLimit    = require('express-rate-limit');

const authRoutes        = require('./routes/auth.routes');
const accountRoutes     = require('./routes/account.routes');
const transactionRoutes = require('./routes/transaction.routes');
const userRoutes        = require('./routes/user.routes');
const loanRoutes        = require('./routes/loan.routes');
const dashboardRoutes   = require('./routes/dashboard.routes');
const errorHandler      = require('./middleware/errorHandler');
const logger            = require('./utils/logger');

const app = express();

// ── Security ───────────────────────────────
app.use(helmet());
app.use(cors({
  origin:      process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true,
  methods:     ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
}));

// ── Rate limiting ──────────────────────────
app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  max:      20,
  message:  { error: 'Too many requests, please try again later.' }
}));
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  max:      300,
}));

// ── Parsing & compression ──────────────────
app.use(compression());
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));

// ── Logging ────────────────────────────────
app.use(morgan('combined', {
  stream: { write: msg => logger.http(msg.trim()) }
}));

// ── Routes ─────────────────────────────────
app.use('/api/auth',         authRoutes);
app.use('/api/accounts',     accountRoutes);
app.use('/api/transactions',  transactionRoutes);
app.use('/api/users',        userRoutes);
app.use('/api/loans',        loanRoutes);
app.use('/api/dashboard',    dashboardRoutes);

// ── Health ─────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({
    status:    'ok',
    timestamp: new Date().toISOString(),
    env:       process.env.NODE_ENV,
    db:        process.env.DB_SSL === 'true' ? 'rds' : 'local',
  });
});

// ── 404 ────────────────────────────────────
app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));

// ── Error handler ──────────────────────────
app.use(errorHandler);

module.exports = app;
