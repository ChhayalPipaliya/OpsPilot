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

const updateBusinessValidator = [
    body('businessName')
        .optional()
        .trim()
        .notEmpty()
        .withMessage('Business name cannot be empty')
        .isLength({ min: 2, max: 120 })
        .withMessage('Business name must be between 2 and 120 characters'),

    body('ownerName')
        .optional()
        .trim()
        .notEmpty()
        .withMessage('Owner name cannot be empty')
        .isLength({ min: 2, max: 100 }),

    body('phone')
        .optional()
        .trim()
        .notEmpty()
        .withMessage('Phone cannot be empty'),

    body('address')
        .optional()
        .trim(),
];

const updateBusinessTypeValidator = [
    body('businessType')
        .trim()
        .notEmpty()
        .withMessage('Business type is required')
        .isIn(ALLOWED_BUSINESS_TYPES)
        .withMessage('Invalid business type selected'),
];

const updateServicesValidator = [
    body('services')
        .isArray({ min: 1 })
        .withMessage('Services list must be an array with at least one service'),

    body('services.*.serviceId')
        .notEmpty()
        .isUUID()
        .withMessage('Valid serviceId (UUID) is required for each item'),

    body('services.*.isEnabled')
        .isBoolean()
        .withMessage('isEnabled must be a boolean'),

    body('services.*.customPrice')
        .optional({ nullable: true })
        .isNumeric()
        .withMessage('customPrice must be a valid number'),

    body('services.*.customName')
        .optional({ nullable: true })
        .trim()
        .isLength({ max: 150 })
        .withMessage('customName cannot exceed 150 characters'),
];

const updateSettingsValidator = [
    body('timezone')
        .optional()
        .trim()
        .notEmpty()
        .withMessage('Timezone cannot be empty'),

    body('currency')
        .optional()
        .trim()
        .isLength({ min: 2, max: 10 })
        .withMessage('Currency code must be 2-10 characters'),

    body('dateFormat')
        .optional()
        .trim(),

    body('businessEmail')
        .optional({ nullable: true })
        .trim()
        .isEmail()
        .withMessage('Valid business email is required'),

    body('businessPhone')
        .optional({ nullable: true })
        .trim(),

    body('addressLine1')
        .optional({ nullable: true })
        .trim(),

    body('city')
        .optional({ nullable: true })
        .trim(),

    body('state')
        .optional({ nullable: true })
        .trim(),

    body('postalCode')
        .optional({ nullable: true })
        .trim(),
];

module.exports = { updateBusinessValidator, updateBusinessTypeValidator, updateServicesValidator, updateSettingsValidator };