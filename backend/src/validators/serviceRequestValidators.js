const { body } = require('express-validator');

const createServiceRequestValidator = [
    body('customerId')
        .trim()
        .notEmpty()
        .withMessage('Customer ID is required')
        .isUUID()
        .withMessage('Customer ID must be a valid UUID'),

    body('assetId')
        .optional({ checkFalsy: true })
        .trim()
        .isUUID()
        .withMessage('Asset ID must be a valid UUID'),

    body('serviceId')
        .trim()
        .notEmpty()
        .withMessage('Service ID is required')
        .isUUID()
        .withMessage('Service ID must be a valid UUID'),

    body('title')
        .trim()
        .notEmpty()
        .withMessage('Title is required')
        .isLength({ min: 3, max: 255 })
        .withMessage('Title must be between 3 and 255 characters'),

    body('description')
        .optional({ checkFalsy: true })
        .trim(),

    body('priority')
        .optional()
        .trim()
        .isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT', 'low', 'medium', 'high', 'urgent'])
        .withMessage('Priority must be LOW, MEDIUM, HIGH, or URGENT'),

    body('source')
        .optional()
        .trim()
        .isIn(['WEB', 'PHONE', 'EMAIL', 'WALK_IN', 'web', 'phone', 'email', 'walk_in'])
        .withMessage('Source must be WEB, PHONE, EMAIL, or WALK_IN'),

    body('customFieldsData')
        .optional()
        .isObject()
        .withMessage('customFieldsData must be an object'),

    body('preferredDate')
        .optional({ checkFalsy: true })
        .isISO8601()
        .withMessage('Preferred date must be a valid date'),

    body('latitude')
        .optional({ nullable: true })
        .isFloat({ min: -90, max: 90 })
        .withMessage('Latitude must be a valid coordinate between -90 and 90'),

    body('longitude')
        .optional({ nullable: true })
        .isFloat({ min: -180, max: 180 })
        .withMessage('Longitude must be a valid coordinate between -180 and 180'),
];

const updateServiceRequestValidator = [
    body('title')
        .optional()
        .trim()
        .notEmpty()
        .withMessage('Title cannot be empty')
        .isLength({ min: 3, max: 255 }),

    body('description')
        .optional({ checkFalsy: true })
        .trim(),

    body('priority')
        .optional()
        .trim()
        .isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT', 'low', 'medium', 'high', 'urgent'])
        .withMessage('Priority must be LOW, MEDIUM, HIGH, or URGENT'),

    body('status')
        .optional()
        .trim()
        .isIn([
            'NEW',
            'PENDING',
            'CONTACTED',
            'QUOTATION_REQUIRED',
            'APPROVED',
            'SCHEDULED',
            'CONVERTED',
            'CANCELLED',
            'CLOSED',
            'new',
            'pending',
            'contacted',
            'quotation_required',
            'approved',
            'scheduled',
            'converted',
            'cancelled',
            'closed',
        ])
        .withMessage('Invalid service request status'),

    body('preferredDate')
        .optional({ checkFalsy: true })
        .isISO8601()
        .withMessage('Preferred date must be a valid date'),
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
        .withMessage('Scheduled at must be a valid ISO 8601 date string'),

    body('internalNotes')
        .optional({ checkFalsy: true })
        .trim(),
];

module.exports = { createServiceRequestValidator, updateServiceRequestValidator, convertToJobValidator };