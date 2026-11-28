const { body, query } = require('express-validator');

const createCustomerValidator = [
    body('name')
        .trim()
        .notEmpty()
        .withMessage('Customer name is required')
        .isLength({ min: 2, max: 150 })
        .withMessage('Name must be between 2 and 150 characters'),

    body('phone')
        .trim()
        .notEmpty()
        .withMessage('Phone number is required')
        .matches(/^[+]?[0-9\s\-()]{7,20}$/)
        .withMessage('Please provide a valid phone number'),

    body('email')
        .optional({ checkFalsy: true })
        .trim()
        .isEmail()
        .withMessage('Please provide a valid email address')
        .normalizeEmail(),

    body('customerType')
        .optional()
        .trim()
        .isIn(['residential', 'commercial', 'RESIDENTIAL', 'COMMERCIAL'])
        .withMessage('Customer type must be residential or commercial'),

    body('addressLine1')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 255 }),

    body('city')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 100 }),

    body('state')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 100 }),

    body('postalCode')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 30 }),

    body('notes')
        .optional({ checkFalsy: true })
        .trim(),
];

const updateCustomerValidator = [
    body('name')
        .optional()
        .trim()
        .notEmpty()
        .withMessage('Customer name cannot be empty')
        .isLength({ min: 2, max: 150 }),

    body('phone')
        .optional()
        .trim()
        .matches(/^[+]?[0-9\s\-()]{7,20}$/)
        .withMessage('Please provide a valid phone number'),

    body('email')
        .optional({ checkFalsy: true })
        .trim()
        .isEmail()
        .withMessage('Please provide a valid email address')
        .normalizeEmail(),

    body('customerType')
        .optional()
        .trim()
        .isIn(['residential', 'commercial', 'RESIDENTIAL', 'COMMERCIAL'])
        .withMessage('Customer type must be residential or commercial'),

    body('addressLine1')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 255 }),

    body('city')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 100 }),

    body('state')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 100 }),

    body('postalCode')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 30 }),

    body('notes')
        .optional({ checkFalsy: true })
        .trim(),
];

module.exports = { createCustomerValidator, updateCustomerValidator };