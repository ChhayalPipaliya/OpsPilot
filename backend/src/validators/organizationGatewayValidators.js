const { body } = require('express-validator');

const saveGatewayValidator = [
    body('keyId')
        .trim()
        .notEmpty()
        .withMessage('Razorpay Key ID is required')
        .isLength({ min: 8, max: 120 })
        .withMessage('Razorpay Key ID must be between 8 and 120 characters'),

    body('keySecret')
        .trim()
        .notEmpty()
        .withMessage('Razorpay Key Secret is required')
        .isLength({ min: 8, max: 255 })
        .withMessage('Razorpay Key Secret must be at least 8 characters'),

    body('webhookSecret')
        .optional({ nullable: true, checkFalsy: true })
        .trim()
        .isLength({ min: 8, max: 255 })
        .withMessage('Webhook Secret must be at least 8 characters if provided'),

    body('provider')
        .optional()
        .trim()
        .isIn(['RAZORPAY'])
        .withMessage('Only RAZORPAY is currently supported as a provider'),
];

const toggleGatewayValidator = [
    body('isActive')
        .notEmpty()
        .withMessage('isActive status boolean is required')
        .isBoolean()
        .withMessage('isActive must be a boolean value'),
];

module.exports = { saveGatewayValidator, toggleGatewayValidator};