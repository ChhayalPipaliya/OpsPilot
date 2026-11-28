const { body, param, query } = require('express-validator');

const createExpenseValidator = [
    body('categoryId')
        .trim()
        .notEmpty()
        .withMessage('Expense category is required')
        .isUUID()
        .withMessage('Category ID must be a valid UUID'),
    body('amount')
        .notEmpty()
        .withMessage('Expense amount is required')
        .isFloat({ gt: 0 })
        .withMessage('Expense amount must be greater than zero'),
    body('expenseDate')
        .notEmpty()
        .withMessage('Expense date is required'),
    body('description')
        .optional()
        .trim(),
    body('receiptMediaId')
        .optional({ checkFalsy: true })
        .isUUID()
        .withMessage('Receipt media ID must be a valid UUID'),
    body('receiptUrl')
        .optional({ checkFalsy: true })
        .trim(),
    body('noReceiptReason')
        .optional({ checkFalsy: true })
        .trim(),
    body('jobId')
        .optional({ checkFalsy: true })
        .isUUID()
        .withMessage('Job ID must be a valid UUID'),
];

const approveExpenseValidator = [
    param('id')
        .isUUID()
        .withMessage('Invalid expense ID'),
];

const rejectExpenseValidator = [
    param('id')
        .isUUID()
        .withMessage('Invalid expense ID'),
    body('rejectionReason')
        .trim()
        .notEmpty()
        .withMessage('Rejection reason is mandatory'),
];

const createCategoryValidator = [
    body('name')
        .trim()
        .notEmpty()
        .withMessage('Category name is required')
        .isLength({ min: 2, max: 100 })
        .withMessage('Category name must be between 2 and 100 characters'),
];

module.exports = {createExpenseValidator, approveExpenseValidator, rejectExpenseValidator, createCategoryValidator};