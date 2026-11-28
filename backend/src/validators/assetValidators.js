const { body } = require('express-validator');

const createAssetValidator = [
    body('name')
        .trim()
        .notEmpty()
        .withMessage('Asset name is required')
        .isLength({ min: 2, max: 150 })
        .withMessage('Asset name must be between 2 and 150 characters'),

    body('assetType')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 80 }),

    body('brand')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 100 }),

    body('model')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 100 }),

    body('serialNumber')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 100 }),

    body('specifications')
        .optional()
        .isObject()
        .withMessage('Specifications must be an object'),

    body('installationDate')
        .optional({ checkFalsy: true })
        .isISO8601()
        .withMessage('Installation date must be a valid date format (YYYY-MM-DD)'),
];

const updateAssetValidator = [
    body('name')
        .optional()
        .trim()
        .notEmpty()
        .withMessage('Asset name cannot be empty')
        .isLength({ min: 2, max: 150 }),

    body('assetType')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 80 }),

    body('brand')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 100 }),

    body('model')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 100 }),

    body('serialNumber')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 100 }),

    body('specifications')
        .optional()
        .isObject()
        .withMessage('Specifications must be an object'),

    body('installationDate')
        .optional({ checkFalsy: true })
        .isISO8601()
        .withMessage('Installation date must be a valid date format (YYYY-MM-DD)'),
];

module.exports = { createAssetValidator, updateAssetValidator };