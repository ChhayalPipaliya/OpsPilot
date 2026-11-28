const { body } = require('express-validator');

const connectAccountValidator = [
    body('wabaId').trim().notEmpty().withMessage('wabaId is required'),
    body('phoneNumberId').trim().notEmpty().withMessage('phoneNumberId is required'),
    body('accessToken').trim().notEmpty().withMessage('accessToken is required'),
    body('displayPhoneNumber').optional({ nullable: true }).trim().isLength({ max: 30 }),
    body('verifiedName').optional({ nullable: true }).trim().isLength({ max: 255 }),
    body('botConfig').optional().isObject(),
];

const embeddedSignupValidator = [
    body('code').trim().notEmpty().withMessage('Authorization code is required'),
    body('wabaId').trim().notEmpty().withMessage('wabaId is required'),
    body('phoneNumberId').trim().notEmpty().withMessage('phoneNumberId is required'),
    body('redirectUri').optional({ nullable: true }).trim(),
    body('displayPhoneNumber').optional({ nullable: true }).trim().isLength({ max: 30 }),
    body('verifiedName').optional({ nullable: true }).trim().isLength({ max: 255 }),
];

const updateSettingsValidator = [
    body('botEnabled').optional().isBoolean().withMessage('botEnabled must be a boolean'),
    body('aiEnabled').optional().isBoolean().withMessage('aiEnabled must be a boolean'),
    body('botConfig').optional().isObject().withMessage('botConfig must be an object'),
];

const replyValidator = [
    body('message').trim().notEmpty().withMessage('message is required').isLength({ max: 4096 }),
];

const testMessageValidator = [
    body('to').trim().notEmpty().withMessage('Recipient phone number (to) is required').isLength({ max: 30 }),
    body('message').optional({ nullable: true }).trim().isLength({ max: 1000 }),
];

module.exports = {
    connectAccountValidator,
    embeddedSignupValidator,
    updateSettingsValidator,
    replyValidator,
    testMessageValidator,
};
