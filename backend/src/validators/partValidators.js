const { body, query, param } = require('express-validator');

const createPartValidator = [
    body('partCode')
        .trim()
        .notEmpty()
        .withMessage('Part code is required')
        .isLength({ max: 100 })
        .withMessage('Part code cannot exceed 100 characters'),
    body('name')
        .trim()
        .notEmpty()
        .withMessage('Part name is required')
        .isLength({ max: 200 })
        .withMessage('Part name cannot exceed 200 characters'),
    body('category')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 100 })
        .withMessage('Category cannot exceed 100 characters'),
    body('description')
        .optional()
        .trim(),
    body('purchasePrice')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Purchase price must be a non-negative number'),
    body('sellingPrice')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Selling price must be a non-negative number'),
    body('unit')
        .optional()
        .trim()
        .isLength({ max: 20 })
        .withMessage('Unit cannot exceed 20 characters'),
    body('currentStock')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Stock cannot be negative'),
    body('initialStock')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Initial stock cannot be negative'),
    body('lowStockThreshold')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Low stock threshold must be a non-negative number'),
];

const updatePartValidator = [
    param('id')
        .isUUID()
        .withMessage('Invalid part ID'),
    body('name')
        .optional()
        .trim()
        .notEmpty()
        .withMessage('Part name cannot be empty')
        .isLength({ max: 200 })
        .withMessage('Part name cannot exceed 200 characters'),
    body('category')
        .optional()
        .trim(),
    body('description')
        .optional()
        .trim(),
    body('purchasePrice')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Purchase price must be a non-negative number'),
    body('sellingPrice')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Selling price must be a non-negative number'),
    body('unit')
        .optional()
        .trim()
        .isLength({ max: 20 }),
    body('lowStockThreshold')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Low stock threshold must be a non-negative number'),
    body('isActive')
        .optional()
        .isBoolean()
        .withMessage('isActive must be a boolean'),
];

const restockPartValidator = [
    param('id')
        .isUUID()
        .withMessage('Invalid part ID'),
    body('quantity')
        .notEmpty()
        .withMessage('Quantity is required')
        .isFloat({ gt: 0 })
        .withMessage('Restock quantity must be greater than zero'),
    body('notes')
        .optional()
        .trim(),
];

const adjustPartValidator = [
    param('id')
        .isUUID()
        .withMessage('Invalid part ID'),
    body('reason')
        .trim()
        .notEmpty()
        .withMessage('Adjustment reason is mandatory'),
    body('newStock')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('New stock cannot be negative'),
    body('quantity')
        .optional()
        .isFloat()
        .withMessage('Adjustment quantity must be a valid number'),
];

module.exports = {createPartValidator, updatePartValidator, restockPartValidator, adjustPartValidator};