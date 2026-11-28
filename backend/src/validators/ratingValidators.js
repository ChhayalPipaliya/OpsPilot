const { body, param, query } = require('express-validator');

const createRatingValidator = [
    body('jobId')
        .trim()
        .notEmpty()
        .withMessage('Job ID is required')
        .isUUID()
        .withMessage('Job ID must be a valid UUID'),
    body('rating')
        .notEmpty()
        .withMessage('Rating score is required')
        .isInt({ min: 1, max: 5 })
        .withMessage('Rating must be an integer between 1 and 5'),
    body('reviewText')
        .optional()
        .trim()
        .isLength({ max: 2000 })
        .withMessage('Review cannot exceed 2000 characters'),
    body('tags')
        .optional()
        .isArray()
        .withMessage('Tags must be an array of strings'),
];

const replyRatingValidator = [
    param('id')
        .isUUID()
        .withMessage('Invalid rating ID'),
    body('replyText')
        .trim()
        .notEmpty()
        .withMessage('Reply text is mandatory')
        .isLength({ max: 2000 })
        .withMessage('Reply cannot exceed 2000 characters'),
];

module.exports = { createRatingValidator, replyRatingValidator};