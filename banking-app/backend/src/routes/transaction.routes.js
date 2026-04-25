const router = require('express').Router();
const ctrl   = require('../controllers/transaction.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

router.use(authenticate);
router.get ('/',          ctrl.getTransactions);
router.post('/deposit',   authorize('admin','manager'), ctrl.deposit);
router.post('/withdraw',  ctrl.withdraw);
router.post('/transfer',  ctrl.transfer);

module.exports = router;
