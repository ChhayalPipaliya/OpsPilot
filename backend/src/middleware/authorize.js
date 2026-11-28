const { AuthorizationError } = require('../utils/errors');
const { ROLES, ROLE_GROUPS } = require('../config/roles');
const { PERMISSIONS, hasPermission } = require('../config/permissions');

const requireRole = (...allowedRoles) => {
    const roles = allowedRoles.flat();
    return (req, res, next) => {
        if (!req.user) {
            return next(new AuthorizationError('Authentication required before authorization.'));
        }

        if (roles.length > 0 && !roles.includes(req.user.role)) {
            return next(
                new AuthorizationError(`Access denied. Role '${req.user.role}' is not authorized to perform this operation.`)
            );
        }
        next();
    };
};

const requirePermission = (...requiredPermissions) => {
    const perms = requiredPermissions.flat();
    return (req, res, next) => {
        if (!req.user) {
            return next(new AuthorizationError('Authentication required before authorization.'));
        }

        const missing = perms.filter((p) => !hasPermission(req.user.role, p));
        if (missing.length > 0) {
            return next(
                new AuthorizationError(`Access denied. Missing required permission(s): ${missing.join(', ')}`)
            );
        }
        next();
    };
};

const requireTenantAdmin = requireRole(ROLE_GROUPS.TENANT_ADMINS);
const requireDispatch = requireRole(ROLE_GROUPS.DISPATCH_STAFF);
const requireFinance = requireRole(ROLE_GROUPS.FINANCE_STAFF);
const requireOrgStaff = requireRole(ROLE_GROUPS.ALL_ORG_STAFF);

module.exports = {
    requireRole,
    requirePermission,
    requireTenantAdmin,
    requireDispatch,
    requireFinance,
    requireOrgStaff,
    ROLES,
    ROLE_GROUPS,
    PERMISSIONS,
};
