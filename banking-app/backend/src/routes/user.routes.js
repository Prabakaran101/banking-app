const router = require('express').Router();
const ctrl   = require('../controllers/user.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

router.use(authenticate);
router.get ('/',           authorize('admin','manager'), ctrl.getAllUsers);
router.get ('/profile',    ctrl.getUser);
router.put ('/profile',    ctrl.updateUser);
router.get ('/:id',        authorize('admin','manager'), ctrl.getUser);
router.put ('/:id',        authorize('admin','manager'), ctrl.updateUser);
router.patch('/:id/status',authorize('admin'),           ctrl.toggleUserStatus);

module.exports = router;
