const { body } = require('express-validator');

const createJobValidator = [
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
        .optional({ checkFalsy: true })
        .trim()
        .isUUID()
        .withMessage('Service ID must be a valid UUID'),

    body('technicianId')
        .optional({ checkFalsy: true })
        .trim()
        .isUUID()
        .withMessage('Technician ID must be a valid UUID'),

    body('title')
        .optional({ checkFalsy: true })
        .trim()
        .isLength({ max: 255 }),

    body('description')
        .optional({ checkFalsy: true })
        .trim(),

    body('priority')
        .optional()
        .trim()
        .isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT', 'low', 'medium', 'high', 'urgent'])
        .withMessage('Priority must be LOW, MEDIUM, HIGH, or URGENT'),

    body('scheduledAt')
        .optional({ checkFalsy: true })
        .isISO8601()
        .withMessage('Scheduled at must be a valid ISO 8601 date string'),

    body('customFieldsData')
        .optional()
        .isObject()
        .withMessage('customFieldsData must be an object'),

    body('internalNotes')
        .optional({ checkFalsy: true })
        .trim(),
];

const assignTechnicianValidator = [
    body('technicianId')
        .optional({ nullable: true })
        .custom((val) => {
            if (val === null || val === '') return true;
            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
            if (!uuidRegex.test(val)) {
                throw new Error('Technician ID must be a valid UUID or null');
            }
            return true;
        }),
];

const scheduleJobValidator = [
    body('scheduledAt')
        .notEmpty()
        .withMessage('Scheduled at is required')
        .isISO8601()
        .withMessage('Scheduled at must be a valid ISO 8601 date string'),

    body('technicianId')
        .optional({ checkFalsy: true })
        .trim()
        .isUUID()
        .withMessage('Technician ID must be a valid UUID'),
];

const updateJobStatusValidator = [
    body('status')
        .trim()
        .notEmpty()
        .withMessage('Job status is required')
        .isIn([
            'NEW',
            'SCHEDULED',
            'ASSIGNED',
            'EN_ROUTE',
            'ON_SITE',
            'IN_PROGRESS',
            'AWAITING_CUSTOMER',
            'COMPLETED',
            'CANCELLED',
            'new',
            'scheduled',
            'assigned',
            'en_route',
            'on_site',
            'in_progress',
            'awaiting_customer',
            'completed',
            'cancelled',
        ])
        .withMessage('Invalid job status'),

    body('internalNotes')
        .optional({ checkFalsy: true })
        .trim(),
];

const updateCustomFieldsValidator = [
    body('customFieldsData')
        .notEmpty()
        .withMessage('customFieldsData is required')
        .isObject()
        .withMessage('customFieldsData must be an object'),
];

module.exports = { createJobValidator, assignTechnicianValidator, scheduleJobValidator, updateJobStatusValidator, updateCustomFieldsValidator };