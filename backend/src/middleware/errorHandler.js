const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
    const statusCode = err.statusCode || 500;
    const message = err.message || 'Internal Server Error';
    const code = err.code || 'SERVER_ERROR';
    const details = err.details || null;

    if (statusCode >= 500) {
        logger.error(`[${req.method}] ${req.originalUrl} - Error:`, {
            message: err.message,
            stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
        });
    } else { }

    const response = {
        success: false,
        message,
        code,
    };

    if (err.feature !== undefined) response.feature = err.feature;
    if (err.current !== undefined) response.current = err.current;
    if (err.limit !== undefined) response.limit = err.limit;
    if (err.upgradeRequired !== undefined) response.upgradeRequired = err.upgradeRequired;

    if (details) {
        response.errors = details;
    }

    if (process.env.NODE_ENV === 'development' && statusCode >= 500) {
        response.stack = err.stack;
    }

    return res.status(statusCode).json(response);
};

module.exports = errorHandler;