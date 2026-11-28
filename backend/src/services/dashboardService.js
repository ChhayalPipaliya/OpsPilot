const { query } = require('../db');
const { getRedisClient } = require('../config/redis');
const { PERMISSIONS, getPermissionsForRole, hasPermission } = require('../config/permissions');

const CACHE_TTL_SECONDS = 300;

const BUSINESS_AVAILABLE_MODULES = {
    ac_hvac: ['dashboard', 'jobs', 'service_requests', 'customers', 'quotations', 'invoices', 'inventory', 'amc_contracts', 'warranties', 'automations'],
    solar: ['dashboard', 'jobs', 'service_requests', 'customers', 'quotations', 'invoices', 'assets', 'automations'],
    ro_water_purifier: ['dashboard', 'jobs', 'service_requests', 'customers', 'quotations', 'invoices', 'inventory', 'amc_contracts', 'automations'],
    cctv_security: ['dashboard', 'jobs', 'service_requests', 'customers', 'quotations', 'invoices', 'inventory', 'warranties'],
    appliance_repair: ['dashboard', 'jobs', 'service_requests', 'customers', 'quotations', 'invoices', 'inventory', 'warranties'],
    plumbing: ['dashboard', 'jobs', 'service_requests', 'customers', 'quotations', 'invoices', 'inventory', 'service_coverage'],
    electrical: ['dashboard', 'jobs', 'service_requests', 'customers', 'quotations', 'invoices', 'inventory', 'service_coverage'],
    cleaning: ['dashboard', 'jobs', 'service_requests', 'customers', 'quotations', 'invoices', 'automations', 'reviews'],
};

const VALID_RANGES = new Set(['7d', '30d', '90d', 'all']);

const getSummaryMetrics = async (organizationId, options = {}) => {
    if (!organizationId) {
        return null;
    }

    const range = VALID_RANGES.has(options.range) ? options.range : '30d';
    const role = (options.role || 'OWNER').toUpperCase();
    const canViewFinancials = hasPermission(role, PERMISSIONS.DASHBOARD_FINANCIALS_VIEW) || role === 'ADMIN';
    const canViewRevenueTotals = hasPermission(role, PERMISSIONS.DASHBOARD_FINANCIALS_VIEW);
    const todayStr = new Date().toISOString().split('T')[0];
    const cacheKey = `opspilot:dashboard:${organizationId}:${todayStr}:${range}:${role}`;

    const redis = getRedisClient();
    if (redis) {
        try {
            const cached = await redis.get(cacheKey);
            if (cached) {
                return JSON.parse(cached);
            }
        } catch (err) { }
    }

    const orgRes = await query(
        `SELECT o.id, o.name, bt.key AS business_type, bt.name AS business_type_name
         FROM organizations o
         JOIN business_types bt ON bt.id = o.business_type_id
         WHERE o.id = $1
         LIMIT 1`,
        [organizationId]
    );
    const orgRow = orgRes.rows[0] || {
        id: organizationId,
        name: 'Organization',
        business_type: 'ac_hvac',
        business_type_name: 'AC / HVAC',
    };

    const rangeDays = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : null;
    const dateFilterClause = rangeDays ? `AND created_at >= NOW() - INTERVAL '${rangeDays} days'` : '';

    const [
        metricsRes,
        revenueRes,
        extraStatsRes,
        jobsByServiceRes,
        monthlyRevenueRes,
        jobStatusRes,
        techPerfRes,
        recentActivitiesRes,
    ] = await Promise.all([
        query(
            `SELECT
            (SELECT COUNT(*) FROM jobs
                WHERE organization_id = $1
                AND ((scheduled_at >= CURRENT_DATE AND scheduled_at < CURRENT_DATE + INTERVAL '1 day')
                    OR (scheduled_at IS NULL AND created_at >= CURRENT_DATE))) AS today_jobs,
            (SELECT COUNT(*) FROM service_requests
                WHERE organization_id = $1
                AND status NOT IN ('CONVERTED', 'CANCELLED', 'CLOSED')) AS open_requests,
            (SELECT COUNT(*) FROM jobs
                WHERE organization_id = $1
                AND status IN ('NEW', 'SCHEDULED', 'ASSIGNED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS', 'AWAITING_CUSTOMER')) AS active_jobs,
            (SELECT COUNT(*) FROM jobs
                WHERE organization_id = $1
                AND status = 'COMPLETED'
                AND (completed_at >= CURRENT_DATE OR (completed_at IS NULL AND updated_at >= CURRENT_DATE))) AS completed_today,
            (SELECT COUNT(*) FROM technicians
                WHERE organization_id = $1
                AND status != 'inactive') AS active_technicians,
            (SELECT COUNT(*) FROM customers
                WHERE organization_id = $1 AND is_archived = FALSE) AS total_customers,
            (SELECT COUNT(*) FROM assets
                WHERE organization_id = $1 AND is_archived = FALSE) AS total_assets,
            (SELECT COUNT(*) FROM jobs WHERE organization_id = $1 ${dateFilterClause}) AS total_jobs,
            (SELECT COUNT(*) FROM jobs WHERE organization_id = $1 AND status = 'COMPLETED' ${dateFilterClause}) AS completed_jobs,
            (SELECT COUNT(*) FROM jobs
                WHERE organization_id = $1
                AND priority IN ('URGENT', 'EMERGENCY')
                AND status NOT IN ('COMPLETED', 'CANCELLED')) AS emergency_jobs,
            (SELECT COUNT(*) FROM service_requests
                WHERE organization_id = $1
                AND priority IN ('URGENT', 'EMERGENCY')
                AND status NOT IN ('CONVERTED', 'CANCELLED', 'CLOSED')) AS emergency_requests,
            (SELECT COUNT(*) FROM jobs
                WHERE organization_id = $1
                AND technician_id IS NULL
                AND status NOT IN ('COMPLETED', 'CANCELLED')) AS unassigned_jobs,
            (SELECT COUNT(*) FROM jobs
                WHERE organization_id = $1
                AND status IN ('EN_ROUTE', 'ON_SITE', 'IN_PROGRESS')) AS in_progress_jobs,
            (SELECT COUNT(*) FROM jobs
                WHERE organization_id = $1
                AND scheduled_at IS NOT NULL
                AND scheduled_at < NOW()
                AND status NOT IN ('COMPLETED', 'CANCELLED')) AS delayed_jobs,
            (SELECT COUNT(*) FROM technicians t
                WHERE t.organization_id = $1
                AND t.status != 'inactive'
                AND NOT EXISTS (
                    SELECT 1 FROM jobs j
                    WHERE j.technician_id = t.id
                      AND j.organization_id = t.organization_id
                      AND j.status IN ('EN_ROUTE', 'ON_SITE', 'IN_PROGRESS')
                )) AS available_technicians`,
            [organizationId]
        ),
        canViewFinancials
            ? query(
                `SELECT
                    COALESCE(SUM(CASE WHEN status NOT IN ('DRAFT', 'VOID', 'REFUNDED') THEN GREATEST(total_amount - balance_due, 0) ELSE 0 END), 0) AS total_revenue,
                    COALESCE(SUM(CASE WHEN status IN ('FINALIZED', 'PENDING_PAYMENT', 'PARTIALLY_PAID') THEN balance_due ELSE 0 END), 0) AS pending_payments,
                    COUNT(CASE WHEN status IN ('FINALIZED', 'PENDING_PAYMENT', 'PARTIALLY_PAID') AND balance_due > 0 THEN 1 END) AS unpaid_invoice_count
                 FROM invoices
                 WHERE organization_id = $1 ${dateFilterClause}`,
                [organizationId]
            ).catch(() => ({ rows: [{ total_revenue: 0, pending_payments: 0, unpaid_invoice_count: 0 }] }))
            : Promise.resolve({ rows: [{ total_revenue: null, pending_payments: null, unpaid_invoice_count: null }] }),
        query(
            `SELECT
                (SELECT COUNT(*) FROM amc_contracts WHERE organization_id = $1 AND status = 'ACTIVE') AS active_amcs,
                (SELECT COUNT(*) FROM amc_contracts WHERE organization_id = $1 AND status = 'ACTIVE' AND end_date <= NOW() + INTERVAL '30 days') AS expiring_amcs,
                (SELECT COUNT(*) FROM warranties WHERE organization_id = $1 AND status = 'ACTIVE') AS active_warranties,
                (SELECT COUNT(*) FROM warranties WHERE organization_id = $1 AND status = 'ACTIVE' AND end_date <= NOW() + INTERVAL '30 days') AS expiring_warranties,
                (SELECT COUNT(*) FROM parts WHERE organization_id = $1 AND is_active = TRUE) AS total_parts,
                (SELECT COUNT(*) FROM parts WHERE organization_id = $1 AND is_active = TRUE AND current_stock <= low_stock_threshold) AS low_stock_parts,
                (SELECT COUNT(*) FROM quotations WHERE organization_id = $1 AND status IN ('DRAFT', 'SENT')) AS pending_quotations,
                (SELECT COUNT(*) FROM automation_rules WHERE organization_id = $1 AND is_enabled = TRUE) AS active_automations,
                (SELECT COALESCE(ROUND(AVG(rating)::numeric, 1), 0) FROM job_ratings WHERE organization_id = $1) AS avg_rating,
                (SELECT COUNT(*) FROM job_ratings WHERE organization_id = $1) AS total_reviews`,
            [organizationId]
        ).catch(() => ({
            rows: [{
                active_amcs: 0, expiring_amcs: 0, active_warranties: 0, expiring_warranties: 0,
                total_parts: 0, low_stock_parts: 0, pending_quotations: 0, active_automations: 0,
                avg_rating: 0, total_reviews: 0,
            }],
        })),
        query(
            `SELECT COALESCE(s.name, 'General Service') AS service_name,
                    COALESCE(sc.name, 'General') AS category_name,
                    COUNT(j.id)::int AS job_count,
                    COUNT(CASE WHEN j.status = 'COMPLETED' THEN 1 END)::int AS completed_count
             FROM jobs j
             LEFT JOIN services s ON s.id = j.service_id
             LEFT JOIN service_categories sc ON sc.id = s.category_id
             WHERE j.organization_id = $1
             GROUP BY COALESCE(s.name, 'General Service'), COALESCE(sc.name, 'General')
             ORDER BY job_count DESC
             LIMIT 10`,
            [organizationId]
        ).catch(() => ({ rows: [] })),
        canViewRevenueTotals
            ? query(
                `SELECT TO_CHAR(DATE_TRUNC('month', created_at), 'Mon YY') AS month_label,
                        DATE_TRUNC('month', created_at) AS month_date,
                        COALESCE(SUM(CASE WHEN status NOT IN ('DRAFT', 'VOID', 'REFUNDED') THEN GREATEST(total_amount - balance_due, 0) ELSE 0 END), 0)::float AS revenue,
                        COUNT(*)::int AS invoice_count
                 FROM invoices
                 WHERE organization_id = $1
                   AND created_at >= DATE_TRUNC('month', NOW()) - INTERVAL '5 months'
                 GROUP BY DATE_TRUNC('month', created_at)
                 ORDER BY month_date ASC`,
                [organizationId]
            ).catch(() => ({ rows: [] }))
            : Promise.resolve({ rows: [] }),
        query(
            `SELECT status, COUNT(*)::int AS count
             FROM jobs
             WHERE organization_id = $1 ${dateFilterClause}
             GROUP BY status
             ORDER BY count DESC`,
            [organizationId]
        ).catch(() => ({ rows: [] })),
        query(
            `SELECT t.id, t.name, t.status,
                    COUNT(j.id)::int AS total_jobs,
                    COUNT(CASE WHEN j.status = 'COMPLETED' THEN 1 END)::int AS completed_jobs,
                    COUNT(CASE WHEN j.status IN ('ASSIGNED', 'EN_ROUTE', 'ON_SITE', 'IN_PROGRESS') THEN 1 END)::int AS active_jobs,
                    COALESCE(ROUND(AVG(jr.rating)::numeric, 1), 0)::float AS avg_rating
             FROM technicians t
             LEFT JOIN jobs j ON j.technician_id = t.id AND j.organization_id = t.organization_id
             LEFT JOIN job_ratings jr ON jr.job_id = j.id AND jr.organization_id = t.organization_id
             WHERE t.organization_id = $1 AND t.status != 'inactive'
             GROUP BY t.id, t.name, t.status
             ORDER BY completed_jobs DESC, total_jobs DESC
             LIMIT 6`,
            [organizationId]
        ).catch(() => ({ rows: [] })),
        query(
            `SELECT j.id, j.job_number AS reference, j.title, j.status, j.priority,
                    j.updated_at AS occurred_at, c.name AS customer_name, t.name AS technician_name
             FROM jobs j
             JOIN customers c ON c.id = j.customer_id
             LEFT JOIN technicians t ON t.id = j.technician_id
             WHERE j.organization_id = $1
             ORDER BY j.updated_at DESC
             LIMIT 6`,
            [organizationId]
        ).catch(() => ({ rows: [] })),
    ]);

    const row = metricsRes.rows[0] || {};
    const revRow = revenueRes.rows[0] || {};
    const extraRow = extraStatsRes.rows[0] || {};

    const commonMetrics = {
        todayJobs: parseInt(row.today_jobs, 10) || 0,
        openRequests: parseInt(row.open_requests, 10) || 0,
        activeJobs: parseInt(row.active_jobs, 10) || 0,
        pendingJobs: parseInt(row.active_jobs, 10) || 0,
        completedToday: parseInt(row.completed_today, 10) || 0,
        completedJobs: parseInt(row.completed_jobs, 10) || 0,
        totalJobs: parseInt(row.total_jobs, 10) || 0,
        activeTechnicians: parseInt(row.active_technicians, 10) || 0,
        totalCustomers: parseInt(row.total_customers, 10) || 0,
        totalAssets: parseInt(row.total_assets, 10) || 0,
        ...(canViewRevenueTotals ? {
            totalRevenue: parseFloat(revRow.total_revenue) || 0,
            pendingPayments: parseFloat(revRow.pending_payments) || 0,
        } : {}),
        ...(canViewFinancials ? {
            unpaidInvoiceCount: parseInt(revRow.unpaid_invoice_count, 10) || 0,
        } : {}),
    };

    const dispatchMetrics = {
        unassignedJobs: parseInt(row.unassigned_jobs, 10) || 0,
        inProgressJobs: parseInt(row.in_progress_jobs, 10) || 0,
        delayedJobs: parseInt(row.delayed_jobs, 10) || 0,
        availableTechnicians: parseInt(row.available_technicians, 10) || 0,
    };

    const businessMetrics = {
        jobsByCategory: jobsByServiceRes.rows,
        activeAmcs: parseInt(extraRow.active_amcs, 10) || 0,
        expiringAmcs: parseInt(extraRow.expiring_amcs, 10) || 0,
        activeWarranties: parseInt(extraRow.active_warranties, 10) || 0,
        expiringWarranties: parseInt(extraRow.expiring_warranties, 10) || 0,
        totalParts: parseInt(extraRow.total_parts, 10) || 0,
        lowStockParts: parseInt(extraRow.low_stock_parts, 10) || 0,
        pendingQuotations: parseInt(extraRow.pending_quotations, 10) || 0,
        activeAutomations: parseInt(extraRow.active_automations, 10) || 0,
        averageRating: parseFloat(extraRow.avg_rating) || 0,
        totalReviews: parseInt(extraRow.total_reviews, 10) || 0,
        emergencyJobs: parseInt(row.emergency_jobs, 10) || 0,
        emergencyRequests: parseInt(row.emergency_requests, 10) || 0,
    };

    const summary = {
        ...commonMetrics,
        organizationId: orgRow.id,
        organizationName: orgRow.name,
        businessType: orgRow.business_type,
        businessTypeName: orgRow.business_type_name,
        role,
        permissions: getPermissionsForRole(role),
        range,
        commonMetrics,
        dispatchMetrics,
        businessMetrics,
        recentActivities: recentActivitiesRes.rows,
        charts: {
            monthlyRevenue: canViewRevenueTotals ? monthlyRevenueRes.rows : [],
            jobStatus: jobStatusRes.rows,
            technicianPerformance: techPerfRes.rows,
        },
        availableModules: BUSINESS_AVAILABLE_MODULES[orgRow.business_type] || BUSINESS_AVAILABLE_MODULES.ac_hvac,
    };

    if (redis) {
        try {
            await redis.setex(cacheKey, CACHE_TTL_SECONDS, JSON.stringify(summary));
        } catch (err) { }
    }
    return summary;
};

const getUpcomingJobs = async (organizationId, limit = 5) => {
    const res = await query(
        `SELECT j.id, j.job_number, j.title, j.status, j.priority, j.scheduled_at,
            c.name as customer_name, c.phone as customer_phone, c.city as customer_city,
            t.name as technician_name,
            s.name as service_name
        FROM jobs j
        JOIN customers c ON c.id = j.customer_id
        LEFT JOIN technicians t ON t.id = j.technician_id
        LEFT JOIN services s ON s.id = j.service_id
        WHERE j.organization_id = $1 AND j.status NOT IN ('COMPLETED', 'CANCELLED')
        ORDER BY j.scheduled_at ASC NULLS LAST, j.created_at DESC
        LIMIT $2`,
        [organizationId, limit]
    );
    return res.rows;
};

const getRecentRequests = async (organizationId, limit = 5) => {
    const res = await query(
        `SELECT sr.id, sr.request_number, sr.title, sr.status, sr.priority, sr.created_at,
            c.name as customer_name, c.phone as customer_phone,
            s.name as service_name
        FROM service_requests sr
        JOIN customers c ON c.id = sr.customer_id
        JOIN services s ON s.id = sr.service_id
        WHERE sr.organization_id = $1
        ORDER BY sr.created_at DESC
        LIMIT $2`,
        [organizationId, limit]
    );
    return res.rows;
};

const getRecentCustomers = async (organizationId, limit = 5) => {
    const res = await query(
        `SELECT c.id, c.name, c.phone, c.email, c.city, c.customer_type, c.created_at,
            (SELECT COUNT(*) FROM assets a WHERE a.customer_id = c.id AND a.is_archived = FALSE) as asset_count
        FROM customers c
        WHERE c.organization_id = $1 AND c.is_archived = FALSE
        ORDER BY c.created_at DESC
        LIMIT $2`,
        [organizationId, limit]
    );
    return res.rows;
};

const invalidateDashboardCache = async (organizationId) => {
    const redis = getRedisClient();
    if (!redis) return;

    try {
        const pattern = `opspilot:dashboard:${organizationId}:*`;
        const keys = await redis.keys(pattern);
        if (keys && keys.length > 0) {
            await redis.del(...keys);
        }
    } catch (err) { }
};

module.exports = { getSummaryMetrics, getUpcomingJobs, getRecentRequests, getRecentCustomers, invalidateDashboardCache };
