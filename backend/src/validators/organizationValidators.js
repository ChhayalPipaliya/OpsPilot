const { body } = require('express-validator');

const updateServiceAreaValidator = [
    body('serviceRadiusKm')
        .optional()
        .isFloat({ min: 5, max: 100 })
        .withMessage('Maximum service distance must be between 5 km and 100 km'),
    body('distanceMethod')
        .optional()
        .isIn(['STRAIGHT_LINE', 'ROAD'])
        .withMessage('Distance method must be STRAIGHT_LINE or ROAD'),
    body('allowApprovalZone')
        .optional()
        .isBoolean()
        .withMessage('allowApprovalZone must be a boolean'),
    body('baseAddress')
        .optional({ nullable: true })
        .isString()
        .withMessage('baseAddress must be a string'),
    body('baseLatitude')
        .optional({ nullable: true })
        .isFloat({ min: -90, max: 90 })
        .withMessage('baseLatitude must be between -90 and 90'),
    body('baseLongitude')
        .optional({ nullable: true })
        .isFloat({ min: -180, max: 180 })
        .withMessage('baseLongitude must be between -180 and 180'),
];

module.exports = { updateServiceAreaValidator };