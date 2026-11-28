const { query } = require('../config/db');
const { getRedisClient, isRedisAvailable } = require('../config/redis');
const { PlanLimitError, FeatureNotIncludedError, SubscriptionRequiredError } = require('../utils/errors');
const subscriptionAccessService = require('./subscriptionAccessService');


class PlanLimitService {
    async getOrganizationPlan(organizationId) {
        const redis = getRedisClient();
        const cacheKey = `opspilot:subscription:${organizationId}`;

        if (isRedisAvailable() && redis) {
            try {
                const cached = await redis.get(cacheKey);
                if (cached) {
                    return JSON.parse(cached);
                }
            } catch (err) { }
        }

        const subRes = await query(
            `SELECT s.*, p.id as plan_id, p.key as plan_key, p.name as plan_name, p.monthly_price, p.yearly_price
            FROM subscriptions s
            JOIN plans p ON p.id = s.plan_id
            WHERE s.organization_id = $1
            ORDER BY s.created_at DESC
            LIMIT 1`,
            [organizationId]
        );

        let planRecord = null;
        if (subRes.rows.length > 0) {
            planRecord = subRes.rows[0];
        } else {
            const starterRes = await query(`SELECT * FROM plans WHERE key = 'starter' LIMIT 1`);
            if (starterRes.rows.length > 0) {
                planRecord = {
                    plan_id: starterRes.rows[0].id,
                    plan_key: starterRes.rows[0].key,
                    plan_name: starterRes.rows[0].name,
                    status: 'TRIALING',
                };
            }
        }

        if (!planRecord) {
            throw new SubscriptionRequiredError('No plan available for this organization.');
        }

        const limitsRes = await query(
            `SELECT feature_key, limit_value, is_enabled
            FROM plan_limits
            WHERE plan_id = $1`,
            [planRecord.plan_id]
        );

        const limits = {};
        const features = {};

        limitsRes.rows.forEach((row) => {
            if (row.limit_value !== null) {
                limits[row.feature_key] = parseInt(row.limit_value, 10);
            }
            features[row.feature_key] = row.is_enabled;
        });

        const overridesRes = await query(
            `SELECT feature_key, override_limit, is_enabled, expires_at
            FROM organization_entitlements
            WHERE organization_id = $1
                AND (expires_at IS NULL OR expires_at > NOW())`,
            [organizationId]
        );

        overridesRes.rows.forEach((row) => {
            if (row.override_limit !== null) {
                limits[row.feature_key] = parseInt(row.override_limit, 10);
            }
            if (row.is_enabled !== null) {
                features[row.feature_key] = row.is_enabled;
            }
        });

        const result = {
            planId: planRecord.plan_id,
            planKey: planRecord.plan_key,
            planName: planRecord.plan_name,
            subscriptionId: planRecord.id || null,
            status: planRecord.status,
            limits,
            features,
        };

        if (isRedisAvailable() && redis) {
            try {
                await redis.set(cacheKey, JSON.stringify(result), 'EX', 300);
            } catch (err) { }
        }

        return result;
    }

    async getUsage(organizationId) {
        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

        const [
            usersCountRes,
            techCountRes,
            customersCountRes,
            assetsCountRes,
            monthlyJobsRes,
            storageRes,
            monthlyNotifsRes,
            amcCountRes,
            warrantiesCountRes,
            partsCountRes,
        ] = await Promise.all([
            query(`SELECT COUNT(*)::int as cnt FROM users WHERE organization_id = $1 AND status = 'ACTIVE'`, [organizationId]),
            query(`SELECT COUNT(*)::int as cnt FROM technicians WHERE organization_id = $1 AND status != 'inactive'`, [organizationId]),
            query(`SELECT COUNT(*)::int as cnt FROM customers WHERE organization_id = $1 AND (is_archived IS NULL OR is_archived = false)`, [organizationId]),
            query(`SELECT COUNT(*)::int as cnt FROM assets WHERE organization_id = $1 AND (is_archived IS NULL OR is_archived = false)`, [organizationId]),
            query(
                `SELECT COUNT(*)::int as cnt FROM jobs
                WHERE organization_id = $1
                    AND created_at >= $2 AND created_at <= $3
                    AND (status != 'CANCELLED' OR status IS NULL)`,
                [organizationId, monthStart, monthEnd]
            ),
            query(
                `SELECT COALESCE(SUM(file_size), 0)::bigint as total_bytes
                FROM job_media
                WHERE organization_id = $1`,
                [organizationId]
            ),
            query(
                `SELECT COUNT(*)::int as cnt FROM notification_deliveries
                WHERE organization_id = $1
                    AND created_at >= $2 AND created_at <= $3`,
                [organizationId, monthStart, monthEnd]
            ),
            query(
                `SELECT COUNT(*)::int as cnt FROM amc_contracts
                WHERE organization_id = $1 AND status = 'ACTIVE'`,
                [organizationId]
            ),
            query(
                `SELECT COUNT(*)::int as cnt FROM warranties
                WHERE organization_id = $1 AND status = 'ACTIVE'`,
                [organizationId]
            ),
            query(
                `SELECT COUNT(*)::int as cnt FROM parts
                WHERE organization_id = $1 AND is_active = true`,
                [organizationId]
            ),
        ]);

        const storageBytes = parseInt(storageRes.rows[0].total_bytes || '0', 10);
        const storageMb = Math.round((storageBytes / (1024 * 1024)) * 100) / 100;

        return {
            max_users: usersCountRes.rows[0].cnt || 0,
            max_technicians: techCountRes.rows[0].cnt || 0,
            max_customers: customersCountRes.rows[0].cnt || 0,
            max_assets: assetsCountRes.rows[0].cnt || 0,
            max_jobs_per_month: monthlyJobsRes.rows[0].cnt || 0,
            max_storage_mb: storageMb,
            storage_bytes: storageBytes,
            max_monthly_notifications: monthlyNotifsRes.rows[0].cnt || 0,
            max_active_amc: amcCountRes.rows[0].cnt || 0,
            max_active_warranties: warrantiesCountRes.rows[0].cnt || 0,
            max_parts: partsCountRes.rows[0].cnt || 0,
            period_start: monthStart.toISOString().split('T')[0],
            period_end: monthEnd.toISOString().split('T')[0],
        };
    }

    async checkLimit(organizationId, featureKey, delta = 1) {
        const planInfo = await this.getOrganizationPlan(organizationId);
        const limit = planInfo.limits[featureKey];

        if (limit === undefined || limit === null) {
            return { allowed: true, current: 0, limit: null, remaining: null, upgradeRequired: false };
        }

        const usage = await this.getUsage(organizationId);
        const current = usage[featureKey] || 0;
        const projected = current + delta;
        const allowed = projected <= limit;

        return {
            allowed,
            current,
            projected,
            limit,
            remaining: Math.max(0, limit - current),
            upgradeRequired: !allowed,
            planKey: planInfo.planKey,
            planName: planInfo.planName,
        };
    }

    async enforceLimit(organizationId, featureKey, delta = 1) {
        const access = await subscriptionAccessService.getAccessState(organizationId);
        if (!access.isOperationalAllowed) {
            throw new SubscriptionRequiredError(access.reason || 'Operational actions are restricted.');
        }

        const check = await this.checkLimit(organizationId, featureKey, delta);
        if (!check.allowed) {
            const friendlyNames = {
                max_technicians: 'technicians',
                max_users: 'users',
                max_jobs_per_month: 'monthly jobs',
                max_customers: 'customers',
                max_assets: 'assets',
                max_storage_mb: 'storage capacity (MB)',
                max_monthly_notifications: 'monthly notifications',
                max_active_amc: 'active AMC contracts',
                max_active_warranties: 'active warranties',
                max_parts: 'inventory catalog parts',
            };
            const label = friendlyNames[featureKey] || featureKey;

            throw new PlanLimitError(
                featureKey,
                check.current,
                check.limit,
                `You have reached your ${check.planName} plan limit for ${label} (${check.current}/${check.limit}). Please upgrade to add more.`
            );
        }

        return check;
    }

    async checkFeature(organizationId, featureKey) {
        const planInfo = await this.getOrganizationPlan(organizationId);
        return !!planInfo.features[featureKey];
    }

    async enforceFeature(organizationId, featureKey) {
        const isEnabled = await this.checkFeature(organizationId, featureKey);
        if (!isEnabled) {
            const planInfo = await this.getOrganizationPlan(organizationId);
            throw new FeatureNotIncludedError(
                featureKey,
                `The '${featureKey}' feature is not included in your active ${planInfo.planName} plan. Upgrade to unlock this capability.`
            );
        }
    }

    async invalidateCache(organizationId) {
        const redis = getRedisClient();
        if (isRedisAvailable() && redis) {
            try {
                await redis.del(`opspilot:subscription:${organizationId}`);
                await redis.del(`opspilot:access_state:${organizationId}`);
            } catch (err) { }
        }
    }
}

module.exports = new PlanLimitService();