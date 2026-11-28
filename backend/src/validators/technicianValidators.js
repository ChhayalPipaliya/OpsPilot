const { body } = require('express-validator');

const locationEventValidator = [
    body('latitude')
        .notEmpty()
        .withMessage('Latitude is required.')
        .isFloat({ min: -90, max: 90 })
        .withMessage('Latitude must be a valid number between -90 and 90.'),
    body('longitude')
        .notEmpty()
        .withMessage('Longitude is required.')
        .isFloat({ min: -180, max: 180 })
        .withMessage('Longitude must be a valid number between -180 and 180.'),
    body('eventType')
        .optional()
        .isIn(['EN_ROUTE', 'ARRIVAL', 'DEPARTURE', 'ON_SITE'])
        .withMessage('Invalid event type.'),
    body('accuracyMeters')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Accuracy meters must be a positive number.'),
];

const executionValidator = [
    body('diagnosis')
        .optional({ nullable: true })
        .isString()
        .withMessage('Diagnosis must be text.'),
    body('workPerformed')
        .optional({ nullable: true })
        .isString()
        .withMessage('Work performed must be text.'),
    body('recommendedAction')
        .optional({ nullable: true })
        .isString()
        .withMessage('Recommended action must be text.'),
    body('customerNotes')
        .optional({ nullable: true })
        .isString()
        .withMessage('Customer notes must be text.'),
    body('internalNotes')
        .optional({ nullable: true })
        .isString()
        .withMessage('Internal notes must be text.'),
];

const partsUsedValidator = [
    body('partId')
        .optional({ checkFalsy: true, nullable: true })
        .isUUID()
        .withMessage('Part ID must be a valid UUID.'),
    body('partName')
        .custom((value, { req }) => {
            if (!req.body.partId && (!value || !value.trim())) {
                throw new Error('Part name is required when part is not selected from catalog.');
            }
            return true;
        })
        .optional({ nullable: true })
        .isLength({ max: 200 })
        .withMessage('Part name must not exceed 200 characters.'),
    body('partCode')
        .optional({ nullable: true })
        .trim()
        .isLength({ max: 100 })
        .withMessage('Part code must not exceed 100 characters.'),
    body('quantity')
        .optional()
        .isFloat({ gt: 0 })
        .withMessage('Quantity must be a positive number.'),
    body('unitCost')
        .optional({ nullable: true })
        .isFloat({ min: 0 })
        .withMessage('Unit cost must be a non-negative number.'),
    body('notes')
        .optional({ nullable: true })
        .isString()
        .withMessage('Notes must be text.'),
];

const otpVerificationValidator = [
    body('otp')
        .trim()
        .notEmpty()
        .withMessage('OTP verification code is required.')
        .isLength({ min: 6, max: 6 })
        .withMessage('OTP must be exactly 6 digits.')
        .isNumeric()
        .withMessage('OTP must contain digits only.'),
    body('notes')
        .optional({ nullable: true })
        .isString()
        .withMessage('Notes must be text.'),
];

module.exports = { locationEventValidator, executionValidator, partsUsedValidator, otpVerificationValidator };