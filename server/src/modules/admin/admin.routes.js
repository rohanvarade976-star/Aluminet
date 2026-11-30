const router = require('express').Router();
const { protect, authorize } = require('../../middleware/auth.middleware');
const validate = require('../../middleware/validate');
const { updateUserRules, fraudLogIdParam } = require('./admin.validator');
const admin = require('./admin.controller');

// Everything here is for admins only
router.use(protect, authorize('admin'));

router.get('/stats', admin.getDashboardStats);
router.get('/users', admin.getAllUsers);
router.put('/users/:id', updateUserRules, validate, admin.updateUser);
router.get('/fraud', admin.getFraudLogs);
router.put('/fraud/:id/resolve', fraudLogIdParam, validate, admin.resolveFraudLog);

module.exports = router;
