const { body } = require('express-validator');

const ALLOWED_BUSINESS_TYPES = [
    'ac_hvac',
    'solar',
    'ro_water_purifier',
    'ro_purifier',
    'cctv_security',
    'appliance_repair',
    'plumbing',
    'electrical',
    'cleaning',
];

const registerValidator = [
    body('ownerName')
        .trim()
        .notEmpty()
        .withMessage('Owner name is required')
        .isLength({ min: 2, max: 100 })
        .withMessage('Owner name must be between 2 and 100 characters'),

    body('businessName')
        .trim()
        .notEmpty()
        .withMessage('Business name is required')
        .isLength({ min: 2, max: 120 })
        .withMessage('Business name must be between 2 and 120 characters'),

    body('email')
        .trim()
        .notEmpty()
        .withMessage('Work email is required')
        .isEmail()
        .withMessage('Please provide a valid email address')
        .normalizeEmail(),

    body('phone')
        .trim()
        .notEmpty()
        .withMessage('Phone number is required')
        .matches(/^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]{7,15}$/)
        .withMessage('Please provide a valid phone number'),

    body('businessType')
        .trim()
        .notEmpty()
        .withMessage('Business type is required')
        .isIn(ALLOWED_BUSINESS_TYPES)
        .withMessage('Invalid business type selected'),

    body('password')
        .notEmpty()
        .withMessage('Password is required')
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters long')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/)
        .withMessage('Password must include uppercase, lowercase, a number, and a special character'),

    body('confirmPassword')
        .notEmpty()
        .withMessage('Please confirm your password')
        .custom((value, { req }) => {
            if (value !== req.body.password) {
                throw new Error('Passwords do not match');
            }
            return true;
        }),
];

const loginValidator = [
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

const forgotPasswordValidator = [
    body('email')
        .trim()
        .notEmpty()
        .withMessage('Email address is required')
        .isEmail()
        .withMessage('Please provide a valid email address')
        .normalizeEmail(),
];

const resetPasswordValidator = [
    body('email')
        .trim()
        .notEmpty()
        .withMessage('Email is required')
        .isEmail()
        .withMessage('Valid email is required'),

    body('otp')
        .trim()
        .notEmpty()
        .withMessage('6-digit OTP is required')
        .isLength({ min: 6, max: 6 })
        .withMessage('OTP must be exactly 6 digits'),

    body('newPassword')
        .notEmpty()
        .withMessage('New password is required')
        .isLength({ min: 8 })
        .withMessage('Password must be at least 8 characters long')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/)
        .withMessage('Password must include uppercase, lowercase, a number, and a special character'),

    body('confirmPassword')
        .notEmpty()
        .withMessage('Please confirm your password')
        .custom((value, { req }) => {
            if (value !== req.body.newPassword) {
                throw new Error('Passwords do not match');
            }
            return true;
        }),
];

const ALLOWED_DEMO_KEYS = [
    'ac_hvac',
    'solar',
    'ro_water_purifier',
    'cctv_security',
    'appliance_repair',
    'plumbing',
    'electrical',
    'cleaning',
    'platform_admin',
    'customer_ac_hvac',
    'customer_solar',
    'customer_ro_water_purifier',
    'customer_cctv_security',
    'customer_appliance_repair',
    'customer_plumbing',
    'customer_electrical',
    'customer_cleaning',
    'role_owner',
    'role_admin',
    'role_dispatcher',
    'role_technician',
    'role_platform_admin',
    'role_customer',
    'role_global_customer',
    'owner',
    'admin',
    'dispatcher',
    'technician',
    'customer',
    'global_customer',
];

const demoLoginValidator = [
    body('demoKey')
        .optional()
        .trim()
        .custom((val) => {
            const norm = val === 'ro_purifier' ? 'ro_water_purifier' : (val === 'customer_ro_purifier' ? 'customer_ro_water_purifier' : val);
            if (!ALLOWED_DEMO_KEYS.includes(norm)) {
                throw new Error('Invalid or unsupported demo key selected');
            }
            return true;
        }),
    body('businessType')
        .optional()
        .trim()
        .isIn([...ALLOWED_BUSINESS_TYPES, 'platform_admin'])
        .withMessage('Invalid or unsupported demo business type selected'),
    body('role')
        .optional()
        .trim(),
    body().custom((_, { req }) => {
        const rawKey = req.body.demoKey || req.body.role || req.body.businessType;
        if (!rawKey || typeof rawKey !== 'string' || !rawKey.trim()) {
            throw new Error('Demo key is required for demo login');
        }
        let normalizedKey = rawKey.trim().toLowerCase();
        if (normalizedKey === 'ro_purifier') normalizedKey = 'ro_water_purifier';
        if (normalizedKey === 'customer_ro_purifier') normalizedKey = 'customer_ro_water_purifier';
        if (!ALLOWED_DEMO_KEYS.includes(normalizedKey)) {
            throw new Error('Invalid or unsupported demo key selected');
        }
        req.body.demoKey = normalizedKey;
        return true;
    }),
];

module.exports = { ALLOWED_BUSINESS_TYPES, ALLOWED_DEMO_KEYS, registerValidator, loginValidator, forgotPasswordValidator, resetPasswordValidator, demoLoginValidator };