export const ROLES = Object.freeze({
    PLATFORM_ADMIN: 'PLATFORM_ADMIN',
    OWNER: 'OWNER',
    ADMIN: 'ADMIN',
    DISPATCHER: 'DISPATCHER',
    ACCOUNTANT: 'ACCOUNTANT',
    TECHNICIAN: 'TECHNICIAN',
    CUSTOMER: 'CUSTOMER',
} as const);

export type Role = typeof ROLES[keyof typeof ROLES];

export const ROLE_GROUPS = Object.freeze({
    PLATFORM_ADMINS: Object.freeze([ROLES.PLATFORM_ADMIN]),
    TENANT_ADMINS: Object.freeze([ROLES.OWNER, ROLES.ADMIN]),
    DISPATCH_STAFF: Object.freeze([ROLES.OWNER, ROLES.ADMIN, ROLES.DISPATCHER]),
    FINANCE_STAFF: Object.freeze([ROLES.OWNER, ROLES.ADMIN, ROLES.ACCOUNTANT]),
    FINANCE_AND_DISPATCH: Object.freeze([ROLES.OWNER, ROLES.ADMIN, ROLES.DISPATCHER, ROLES.ACCOUNTANT]),
    FIELD_STAFF: Object.freeze([ROLES.TECHNICIAN]),
    ALL_ORG_STAFF: Object.freeze([ROLES.OWNER, ROLES.ADMIN, ROLES.DISPATCHER, ROLES.ACCOUNTANT, ROLES.TECHNICIAN]),
    CUSTOMERS: Object.freeze([ROLES.CUSTOMER]),
});

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ROLES, ROLE_GROUPS };
}
