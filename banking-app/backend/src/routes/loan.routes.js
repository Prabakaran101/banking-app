// routes/loan.routes.js
const lRouter = require('express').Router();
const lCtrl   = require('../controllers/loan.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

lRouter.use(authenticate);
lRouter.get ('/',           lCtrl.getLoans);
lRouter.post('/',           lCtrl.applyLoan);
lRouter.patch('/:id/status',authorize('admin','manager'), lCtrl.updateLoanStatus);

module.exports = lRouter;
