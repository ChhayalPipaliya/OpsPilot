const { query, body, param } = require('express-validator');

const listProvidersValidator = [
    query('page')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Page must be a positive integer')
        .toInt(),

    query('limit')
        .optional()
        .isInt({ min: 1, max: 50 })
        .withMessage('Limit must be between 1 and 50')
        .toInt(),

    query('category')
        .optional()
        .trim()
        .isLength({ min: 1, max: 80 })
        .withMessage('Category filter must be a valid string (max 80 characters)'),

    query('city')
        .optional()
        .trim()
        .isLength({ min: 1, max: 100 })
        .withMessage('City filter must be a valid string (max 100 characters)'),

    query('search')
        .optional()
        .trim()
        .isLength({ min: 1, max: 100 })
        .withMessage('Search query must be between 1 and 100 characters'),

    query('sortBy')
        .optional()
        .trim()
        .isIn(['name', 'city', 'createdAt'])
        .withMessage('sortBy must be one of: name, city, createdAt'),

    query('sortOrder')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(['ASC', 'DESC'])
        .withMessage('sortOrder must be ASC or DESC'),
];

const saveProfileValidator = [
    body('publicSlug')
        .trim()
        .notEmpty()
        .withMessage('Public slug is required')
        .isLength({ min: 3, max: 100 })
        .withMessage('Public slug must be between 3 and 100 characters')
        .matches(/^[a-z0-9]+(-[a-z0-9]+)*$/i)
        .withMessage('Public slug must contain only alphanumeric characters separated by single hyphens'),

    body('tagline')
        .optional({ nullable: true })
        .trim()
        .isLength({ max: 255 })
        .withMessage('Tagline must not exceed 255 characters'),

    body('description')
        .optional({ nullable: true })
        .trim()
        .isLength({ max: 5000 })
        .withMessage('Description must not exceed 5000 characters'),

    body('serviceCity')
        .optional({ nullable: true })
        .trim()
        .isLength({ max: 100 })
        .withMessage('Service city must not exceed 100 characters'),

    body('serviceState')
        .optional({ nullable: true })
        .trim()
        .isLength({ max: 100 })
        .withMessage('Service state must not exceed 100 characters'),

    body('servicePostalCode')
        .optional({ nullable: true })
        .trim()
        .isLength({ max: 30 })
        .withMessage('Service postal code must not exceed 30 characters'),

    body('serviceRadiusKm')
        .optional({ nullable: true })
        .isFloat({ min: 0.1, max: 500 })
        .withMessage('Service radius must be between 0.1 and 500 km')
        .toFloat(),

    body('isEnabled')
        .optional()
        .isBoolean()
        .withMessage('isEnabled must be a boolean')
        .toBoolean(),
];

const approveProfileValidator = [
    param('id')
        .isUUID()
        .withMessage('Profile ID must be a valid UUID'),

    body('approvalStatus')
        .trim()
        .isIn(['APPROVED', 'REJECTED', 'PENDING'])
        .withMessage('approvalStatus must be APPROVED, REJECTED, or PENDING'),
];

const checkAreaValidator = [
    param('slug')
        .trim()
        .notEmpty()
        .withMessage('Provider slug is required'),
    body('latitude')
        .notEmpty()
        .withMessage('Latitude is required')
        .isFloat({ min: -90, max: 90 })
        .withMessage('Latitude must be a valid float between -90 and 90'),
    body('longitude')
        .notEmpty()
        .withMessage('Longitude is required')
        .isFloat({ min: -180, max: 180 })
        .withMessage('Longitude must be a valid float between -180 and 180'),
];

const createMarketplaceBookingValidator = [
    body('providerSlug')
        .trim()
        .notEmpty()
        .withMessage('Provider slug is required'),
    body('serviceId')
        .isUUID()
        .withMessage('Service ID must be a valid UUID'),
    body('address')
        .trim()
        .notEmpty()
        .withMessage('Service address is required'),
    body('latitude')
        .notEmpty()
        .withMessage('Latitude is required')
        .isFloat({ min: -90, max: 90 })
        .withMessage('Latitude must be a valid float between -90 and 90'),
    body('longitude')
        .notEmpty()
        .withMessage('Longitude is required')
        .isFloat({ min: -180, max: 180 })
        .withMessage('Longitude must be a valid float between -180 and 180'),
    body('preferredDate')
        .notEmpty()
        .withMessage('Preferred date is required')
        .isISO8601()
        .withMessage('Preferred date must be a valid ISO 8601 date (YYYY-MM-DD)'),
];

module.exports = {
    listProvidersValidator,
    saveProfileValidator,
    approveProfileValidator,
    checkAreaValidator,
    createMarketplaceBookingValidator,
};