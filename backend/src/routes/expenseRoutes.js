const express = require('express');
const router = express.Router();
const expenseController = require('../controllers/expenseController');
const authenticate = require('../middleware/authenticate');
const { requireRole } = require('../middleware/authorize');
const { requireActiveSubscription, requireFeature } = require('../middleware/subscriptionAccessMiddleware');
const validate = require('../middleware/validate');
const { createExpenseValidator, approveExpenseValidator, rejectExpenseValidator, createCategoryValidator} = require('../validators/expenseValidators');

router.use(authenticate);

const checkExpenseSubscription = [requireActiveSubscription, requireFeature('expenses_enabled')];

router.get('/categories', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT', 'TECHNICIAN'), ...checkExpenseSubscription, expenseController.getCategories);
router.post('/categories', requireRole('OWNER', 'ADMIN', 'ACCOUNTANT'), ...checkExpenseSubscription, validate(createCategoryValidator), expenseController.createCategory);
router.get('/summary', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT'), ...checkExpenseSubscription, expenseController.getSummary);
router.post('/', requireRole('TECHNICIAN'), ...checkExpenseSubscription, validate(createExpenseValidator), expenseController.create);
router.get('/', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT', 'TECHNICIAN'), ...checkExpenseSubscription, expenseController.list);
router.get('/:id', requireRole('OWNER', 'ADMIN', 'DISPATCHER', 'ACCOUNTANT', 'TECHNICIAN'), ...checkExpenseSubscription, expenseController.getById);
router.post('/:id/approve', requireRole('OWNER', 'ADMIN', 'ACCOUNTANT'), ...checkExpenseSubscription, validate(approveExpenseValidator), expenseController.approve);
router.post('/:id/reject', requireRole('OWNER', 'ADMIN', 'ACCOUNTANT'), ...checkExpenseSubscription, validate(rejectExpenseValidator), expenseController.reject);

module.exports = router;