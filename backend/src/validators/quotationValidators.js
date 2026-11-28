const { body } = require('express-validator');

const createQuotationValidator = [
    body('customerId')
        .trim()
        .notEmpty()
        .withMessage('Customer ID is required')
        .isUUID()
        .withMessage('Customer ID must be a valid UUID'),

    body('title')
        .trim()
        .notEmpty()
        .withMessage('Title is required')
        .isLength({ min: 3, max: 255 })
        .withMessage('Title must be between 3 and 255 characters'),

    body('requestId')
        .optional({ checkFalsy: true })
        .trim()
        .isUUID()
        .withMessage('Service Request ID must be a valid UUID'),

    body('jobId')
        .optional({ checkFalsy: true })
        .trim()
        .isUUID()
        .withMessage('Job ID must be a valid UUID'),

    body('expiryDate')
        .optional({ checkFalsy: true })
        .isISO8601()
        .withMessage('Expiry date must be a valid date'),

    body('discountType')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(['PERCENTAGE', 'FIXED'])
        .withMessage('Discount type must be PERCENTAGE or FIXED'),

    body('discountValue')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Discount value must be a non-negative number'),

    body('taxRate')
        .optional()
        .isFloat({ min: 0, max: 100 })
        .withMessage('Tax rate must be between 0 and 100%'),

    body('items')
        .optional()
        .isArray()
        .withMessage('Items must be an array'),

    body('items.*.description')
        .optional()
        .trim()
        .notEmpty()
        .withMessage('Item description is required'),

    body('items.*.quantity')
        .optional()
        .isFloat({ gt: 0 })
        .withMessage('Item quantity must be greater than 0'),

    body('items.*.unitPrice')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Item unit price must be non-negative'),

    body('items.*.itemType')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(['SERVICE', 'PART', 'LABOUR', 'OTHER'])
        .withMessage('Item type must be SERVICE, PART, LABOUR, or OTHER'),
];

const updateQuotationValidator = [
    body('title')
        .optional()
        .trim()
        .isLength({ min: 3, max: 255 })
        .withMessage('Title must be between 3 and 255 characters'),

    body('expiryDate')
        .optional({ checkFalsy: true })
        .isISO8601()
        .withMessage('Expiry date must be a valid date'),

    body('discountType')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(['PERCENTAGE', 'FIXED'])
        .withMessage('Discount type must be PERCENTAGE or FIXED'),

    body('discountValue')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Discount value must be a non-negative number'),

    body('taxRate')
        .optional()
        .isFloat({ min: 0, max: 100 })
        .withMessage('Tax rate must be between 0 and 100%'),

    body('items')
        .optional()
        .isArray()
        .withMessage('Items must be an array'),

    body('items.*.description')
        .optional()
        .trim()
        .notEmpty()
        .withMessage('Item description is required'),

    body('items.*.quantity')
        .optional()
        .isFloat({ gt: 0 })
        .withMessage('Item quantity must be greater than 0'),

    body('items.*.unitPrice')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Item unit price must be non-negative'),

    body('items.*.itemType')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(['SERVICE', 'PART', 'LABOUR', 'OTHER'])
        .withMessage('Item type must be SERVICE, PART, LABOUR, or OTHER'),
];

const acceptQuotationValidator = [
    body('notes')
        .optional()
        .trim(),
];

const rejectQuotationValidator = [
    body('reason')
        .optional()
        .trim(),
];

const convertToJobValidator = [
    body('technicianId')
        .optional({ checkFalsy: true })
        .trim()
        .isUUID()
        .withMessage('Technician ID must be a valid UUID'),

    body('scheduledAt')
        .optional({ checkFalsy: true })
        .isISO8601()
        .withMessage('Scheduled date/time must be valid ISO8601'),

    body('internalNotes')
        .optional()
        .trim(),
];

module.exports = { createQuotationValidator, updateQuotationValidator, acceptQuotationValidator, rejectQuotationValidator, convertToJobValidator};