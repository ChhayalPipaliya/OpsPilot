const { validationResult } = require('express-validator');
const apiResponse = require('../utils/apiResponse');

const validate = (validations) => {
    return async (req, res, next) => {
        for (const validation of validations) {
            const result = await validation.run(req);
            if (result.errors.length) break;
        }

        const errors = validationResult(req);
        if (errors.isEmpty()) {
            return next();
        }

        const formattedErrors = errors.array().reduce((acc, err) => {
            const field = err.path || err.param;
            if (!acc[field]) {
                acc[field] = err.msg;
            }
            return acc;
        }, {});
        return apiResponse.badRequest(res, 'Validation failed. Please verify submitted fields.', formattedErrors);
    };
};

module.exports = validate;
