const subscriptionAccessService = require('../services/subscriptionAccessService');
const planLimitService = require('../services/planLimitService');
const { SubscriptionRequiredError } = require('../utils/errors');

const requireActiveSubscription = async (req, res, next) => {
    try {
        if (!req.user || !req.user.organizationId) {
            return next();
        }

        if (req.user.role === 'PLATFORM_ADMIN') {
            return next();
        }

        if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
            return next();
        }

        const access = await subscriptionAccessService.getAccessState(req.user.organizationId);
        if (!access.isOperationalAllowed) {
            throw new SubscriptionRequiredError(
                access.reason || 'Operational write actions require an active subscription or valid trial.'
            );
        }

        req.subscriptionAccess = access;
        next();

    } catch (err) {
        next(err);
    }
};

const requireFeature = (featureKey) => {
    return async (req, res, next) => {
        try {
            if (!req.user || !req.user.organizationId) {
                return next();
            }

            if (req.user.role === 'PLATFORM_ADMIN') {
                return next();
            }

            await planLimitService.enforceFeature(req.user.organizationId, featureKey);
            next();
        } catch (err) {
            next(err);
        }
    };
};

const enforcePlanLimit = (featureKey, delta = 1) => {
    return async (req, res, next) => {
        try {
            if (!req.user || !req.user.organizationId) {
                return next();
            }

            if (req.user.role === 'PLATFORM_ADMIN') {
                return next();
            }

            await planLimitService.enforceLimit(req.user.organizationId, featureKey, delta);
            next();
        } catch (err) {
            next(err);
        }
    };
};

module.exports = { requireActiveSubscription, requireFeature, enforcePlanLimit };