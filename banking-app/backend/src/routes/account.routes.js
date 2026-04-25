const router = require('express').Router();
const ctrl   = require('../controllers/account.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

router.use(authenticate);
router.get ('/',           ctrl.getAccounts);
router.get ('/:id',        ctrl.getAccount);
router.post('/',           authorize('admin','manager'), ctrl.createAccount);
router.patch('/:id/status',authorize('admin','manager'), ctrl.updateStatus);

module.exports = router;
