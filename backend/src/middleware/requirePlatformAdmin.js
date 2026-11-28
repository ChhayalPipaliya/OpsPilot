const { AuthorizationError } = require('../utils/errors');

const requirePlatformAdmin = (req, res, next) => {
    if (!req.user) {
        return next(new AuthorizationError('Authentication required before authorization.'));
    }

    if (req.user.role !== 'PLATFORM_ADMIN') {
        return next(
            new AuthorizationError(
                'Access denied. This area is restricted to OpsPilot platform administrators only.'
            )
        );
    }

    next();
};

module.exports = requirePlatformAdmin;