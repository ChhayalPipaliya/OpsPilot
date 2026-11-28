export const PERMISSIONS = {
    DASHBOARD_VIEW: 'dashboard.view',
    DASHBOARD_FINANCIALS_VIEW: 'dashboard.financials.view',
    CUSTOMERS_VIEW: 'customers.view',
    CUSTOMERS_MANAGE: 'customers.manage',
    JOBS_VIEW: 'jobs.view',
    JOBS_CREATE: 'jobs.create',
    JOBS_ASSIGN: 'jobs.assign',
    JOBS_UPDATE: 'jobs.update',
    INVOICES_VIEW: 'invoices.view',
    INVOICES_MANAGE: 'invoices.manage',
    PAYMENTS_VIEW: 'payments.view',
    PAYMENTS_MANAGE: 'payments.manage',
    REPORTS_OPERATIONAL_VIEW: 'reports.operational.view',
    REPORTS_FINANCIAL_VIEW: 'reports.financial.view',
    SUBSCRIPTION_MANAGE: 'subscription.manage',
    WORKSPACE_MANAGE: 'workspace.manage',
    OPERATIONAL_SETTINGS_MANAGE: 'operational_settings.manage',
    PLATFORM_ORGANIZATIONS_MANAGE: 'platform.organizations.manage',
    PLATFORM_SUBSCRIPTIONS_MANAGE: 'platform.subscriptions.manage',
} as const;

export type Permission = typeof PERMISSIONS[keyof typeof PERMISSIONS];

const ROLE_PERMISSIONS: Record<string, Permission[]> = {
    OWNER: [
        PERMISSIONS.DASHBOARD_VIEW,
        PERMISSIONS.DASHBOARD_FINANCIALS_VIEW,
        PERMISSIONS.CUSTOMERS_VIEW,
        PERMISSIONS.CUSTOMERS_MANAGE,
        PERMISSIONS.JOBS_VIEW,
        PERMISSIONS.JOBS_CREATE,
        PERMISSIONS.JOBS_ASSIGN,
        PERMISSIONS.JOBS_UPDATE,
        PERMISSIONS.INVOICES_VIEW,
        PERMISSIONS.INVOICES_MANAGE,
        PERMISSIONS.PAYMENTS_VIEW,
        PERMISSIONS.PAYMENTS_MANAGE,
        PERMISSIONS.REPORTS_OPERATIONAL_VIEW,
        PERMISSIONS.REPORTS_FINANCIAL_VIEW,
        PERMISSIONS.SUBSCRIPTION_MANAGE,
        PERMISSIONS.WORKSPACE_MANAGE,
        PERMISSIONS.OPERATIONAL_SETTINGS_MANAGE,
    ],
    ADMIN: [
        PERMISSIONS.DASHBOARD_VIEW,
        PERMISSIONS.CUSTOMERS_VIEW,
        PERMISSIONS.CUSTOMERS_MANAGE,
        PERMISSIONS.JOBS_VIEW,
        PERMISSIONS.JOBS_CREATE,
        PERMISSIONS.JOBS_ASSIGN,
        PERMISSIONS.JOBS_UPDATE,
        PERMISSIONS.INVOICES_VIEW,
        PERMISSIONS.INVOICES_MANAGE,
        PERMISSIONS.PAYMENTS_VIEW,
        PERMISSIONS.PAYMENTS_MANAGE,
        PERMISSIONS.REPORTS_OPERATIONAL_VIEW,
        PERMISSIONS.REPORTS_FINANCIAL_VIEW,
        PERMISSIONS.OPERATIONAL_SETTINGS_MANAGE,
    ],
    DISPATCHER: [
        PERMISSIONS.DASHBOARD_VIEW,
        PERMISSIONS.CUSTOMERS_VIEW,
        PERMISSIONS.CUSTOMERS_MANAGE,
        PERMISSIONS.JOBS_VIEW,
        PERMISSIONS.JOBS_CREATE,
        PERMISSIONS.JOBS_ASSIGN,
        PERMISSIONS.JOBS_UPDATE,
        PERMISSIONS.REPORTS_OPERATIONAL_VIEW,
    ],
    ACCOUNTANT: [
        PERMISSIONS.DASHBOARD_VIEW,
        PERMISSIONS.DASHBOARD_FINANCIALS_VIEW,
        PERMISSIONS.CUSTOMERS_VIEW,
        PERMISSIONS.INVOICES_VIEW,
        PERMISSIONS.INVOICES_MANAGE,
        PERMISSIONS.PAYMENTS_VIEW,
        PERMISSIONS.PAYMENTS_MANAGE,
        PERMISSIONS.REPORTS_OPERATIONAL_VIEW,
        PERMISSIONS.REPORTS_FINANCIAL_VIEW,
    ],
    TECHNICIAN: [
        PERMISSIONS.DASHBOARD_VIEW,
        PERMISSIONS.JOBS_VIEW,
        PERMISSIONS.JOBS_UPDATE,
        PERMISSIONS.INVOICES_VIEW,
        PERMISSIONS.PAYMENTS_MANAGE,
    ],
    CUSTOMER: [
        PERMISSIONS.DASHBOARD_VIEW,
    ],
    PLATFORM_ADMIN: [
        PERMISSIONS.DASHBOARD_VIEW,
        PERMISSIONS.PLATFORM_ORGANIZATIONS_MANAGE,
        PERMISSIONS.PLATFORM_SUBSCRIPTIONS_MANAGE,
    ],
};

export const getPermissionsForRole = (role?: string | null): Permission[] => {
    const normalized = (role || '').toUpperCase();
    return ROLE_PERMISSIONS[normalized] || [];
};

export const hasPermission = (role: string | null | undefined, permission: Permission): boolean => {
    return getPermissionsForRole(role).includes(permission);
};

export const resolveDashboardPath = (role?: string | null): string => {
    switch ((role || '').toUpperCase()) {
        case 'TECHNICIAN':
            return '/technician';
        case 'CUSTOMER':
            return '/customer';
        case 'PLATFORM_ADMIN':
            return '/platform';
        default:
            return '/dashboard';
    }
};
