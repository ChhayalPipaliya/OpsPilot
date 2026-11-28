const { body } = require('express-validator');

const registerGlobalCustomerValidator = [
    body('fullName')
        .trim()
        .notEmpty()
        .withMessage('Full name is required')
        .isLength({ min: 2, max: 150 })
        .withMessage('Full name must be between 2 and 150 characters'),

    body('email')
        .trim()
        .notEmpty()
        .withMessage('Email address is required')
        .isEmail()
        .withMessage('Please provide a valid email address')
        .normalizeEmail(),

    body('phone')
        .optional({ nullable: true, checkFalsy: true })
        .trim()
        .matches(/^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]{7,15}$/)
        .withMessage('Please provide a valid phone number'),

    body('password')
        .notEmpty()
        .withMessage('Password is required')
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters long')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/)
        .withMessage('Password must include uppercase, lowercase, a number, and a special character'),

    body('confirmPassword')
        .optional()
        .custom((value, { req }) => {
            if (value !== undefined && value !== req.body.password) {
                throw new Error('Passwords do not match');
            }
            return true;
        }),
];

const loginGlobalCustomerValidator = [
    body('email')
        .trim()
        .notEmpty()
        .withMessage('Email address is required')
        .isEmail()
        .withMessage('Please provide a valid email address')
        .normalizeEmail(),

    body('password')
        .notEmpty()
        .withMessage('Password is required'),
];

const linkAccountValidator = [
    body('organizationId')
        .trim()
        .notEmpty()
        .withMessage('Organization ID is required')
        .isUUID()
        .withMessage('Invalid organization ID format'),

    body('email')
        .trim()
        .notEmpty()
        .withMessage('Organization account email is required')
        .isEmail()
        .withMessage('Please provide a valid email address')
        .normalizeEmail(),

    body('password')
        .notEmpty()
        .withMessage('Organization account password is required'),
];

const switchTenantValidator = [
    body('organizationId')
        .trim()
        .notEmpty()
        .withMessage('Organization ID is required')
        .isUUID()
        .withMessage('Invalid organization ID format'),
];

module.exports = {
    registerGlobalCustomerValidator,
    loginGlobalCustomerValidator,
    linkAccountValidator,
    switchTenantValidator,
};
