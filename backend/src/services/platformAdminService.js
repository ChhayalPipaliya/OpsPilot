const crypto = require('crypto');
const { query, getClient } = require('../config/db');
const { getRedisClient, isRedisAvailable } = require('../config/redis');
const { NotFoundError, ValidationError, ConflictError } = require('../utils/errors');
const { generateUniqueSlug } = require('../utils/slug');
const { hashPassword } = require('../utils/password');
const planLimitService = require('./planLimitService');
const subscriptionAccessService = require('./subscriptionAccessService');
const platformAuditService = require('./platformAuditService');


const DEMO_ORG_SLUGS = [
    'apex-cooling-services',
    'sunpeak-solar-services',
    'pureflow-water-solutions',
    'securevision-systems',
    'homefix-appliance-care',
    'aquafix-plumbing-services',
    'voltedge-electrical-services',
    'sparkpro-cleaning-services',
];

class PlatformAdminService {
    async getPlatformSummary() {
        const [orgs, subs, failedJobs, recentAudit] = await Promise.all([
            query(`
                SELECT
                    COUNT(*) as total,
                    COUNT(*) FILTER (WHERE status = 'ACTIVE') as active,
                    COUNT(*) FILTER (WHERE status = 'SUSPENDED') as suspended,
                    COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days') as new_this_month
                FROM organizations
                WHERE slug != 'opspilot-platform'
            `),
            query(`
                SELECT
                    COUNT(*) as total,
                    COUNT(*) FILTER (WHERE s.status = 'ACTIVE') as active,
                    COUNT(*) FILTER (WHERE s.status = 'TRIALING') as trialing,
                    COUNT(*) FILTER (WHERE s.status = 'PAST_DUE') as past_due,
                    COUNT(*) FILTER (WHERE s.status = 'EXPIRED') as expired,
                    COUNT(*) FILTER (WHERE s.status = 'CANCELLED') as cancelled
                FROM subscriptions s
                JOIN organizations o ON o.id = s.organization_id
                WHERE o.slug != 'opspilot-platform'
            `),
            query(`
                SELECT COUNT(*) as failed
                FROM subscription_events
                WHERE status = 'FAILED'
                    AND created_at >= NOW() - INTERVAL '24 hours'
            `).catch(() => ({ rows: [{ failed: 0 }] })),
            query(`
                SELECT action, admin_email, created_at, organization_id
                FROM platform_audit_logs
                ORDER BY created_at DESC
                LIMIT 5
            `).catch(() => ({ rows: [] })),
        ]);

        const orgRow = orgs.rows[0];
        const subRow = subs.rows[0];

        return {
            organizations: {
                total: parseInt(orgRow.total, 10),
                active: parseInt(orgRow.active, 10),
                suspended: parseInt(orgRow.suspended, 10),
                newThisMonth: parseInt(orgRow.new_this_month, 10),
            },
            subscriptions: {
                total: parseInt(subRow.total, 10),
                active: parseInt(subRow.active, 10),
                trialing: parseInt(subRow.trialing, 10),
                pastDue: parseInt(subRow.past_due, 10),
                expired: parseInt(subRow.expired, 10),
                cancelled: parseInt(subRow.cancelled, 10),
            },
            failedQueueJobs: parseInt(failedJobs.rows[0]?.failed || 0, 10),
            recentAuditEvents: recentAudit.rows.map((r) => ({
                action: r.action,
                adminEmail: r.admin_email,
                createdAt: r.created_at,
                organizationId: r.organization_id,
            })),
        };
    }

    async listOrganizations({ search = '', status = '', page = 1, limit = 20 } = {}) {
        const conditions = [`o.slug != 'opspilot-platform'`];
        const params = [];
        let idx = 1;

        if (search) {
            conditions.push(`(
                o.name ILIKE $${idx} OR
                o.slug ILIKE $${idx} OR
                u.email ILIKE $${idx} OR
                u.full_name ILIKE $${idx}
            )`);
            params.push(`%${search}%`);
            idx++;
        }

        if (status) {
            conditions.push(`o.status = $${idx++}`);
            params.push(status);
        }

        const whereClause = `WHERE ${conditions.join(' AND ')}`;
        const offset = (page - 1) * limit;

        const [rowsRes, countRes] = await Promise.all([
            query(
                `SELECT o.id, o.name, o.slug, o.status, o.suspended_at, o.suspended_reason,
                    o.is_demo, o.onboarding_completed, o.created_at,
                    bt.key as business_type_key, bt.name as business_type_name,
                    u.email as owner_email, u.full_name as owner_name,
                    s.id as subscription_id, s.status as subscription_status, s.provider,
                    s.trial_start_at, s.trial_end_at, s.current_period_end, s.amount,
                    s.billing_interval, s.cancel_at_period_end,
                    p.key as plan_key, p.name as plan_name,
                    (SELECT COUNT(*) FROM users u2 WHERE u2.organization_id = o.id AND u2.status = 'ACTIVE') as active_users
                FROM organizations o
                JOIN business_types bt ON bt.id = o.business_type_id
                LEFT JOIN users u ON u.organization_id = o.id AND u.role = 'OWNER'
                LEFT JOIN LATERAL (
                SELECT * FROM subscriptions WHERE organization_id = o.id ORDER BY created_at DESC LIMIT 1
                ) s ON true
                LEFT JOIN plans p ON p.id = s.plan_id
                ${whereClause}
                ORDER BY o.created_at DESC
                LIMIT $${idx} OFFSET $${idx + 1}`,
                [...params, limit, offset]
            ),
            query(
                `SELECT COUNT(*) as total
                FROM organizations o
                JOIN business_types bt ON bt.id = o.business_type_id
                LEFT JOIN users u ON u.organization_id = o.id AND u.role = 'OWNER'
                ${whereClause}`,
                params
            ),
        ]);

        return {
            organizations: rowsRes.rows.map((row) => this._formatOrg(row)),
            pagination: {
                page,
                limit,
                total: parseInt(countRes.rows[0].total, 10),
                totalPages: Math.ceil(parseInt(countRes.rows[0].total, 10) / limit),
            },
        };
    }

    async createOrganization(data, admin = {}) {
        let { name, businessTypeId, ownerName, ownerEmail, ownerPhone, ownerPassword, planKey = 'starter', trialDays = 14 } = data;

        if (!name || !name.trim()) throw new ValidationError('Organization name is required.');
        if (!businessTypeId) throw new ValidationError('Business type is required.');
        if (!ownerName || !ownerName.trim()) throw new ValidationError('Owner full name is required.');
        if (!ownerEmail || !ownerEmail.trim()) throw new ValidationError('Owner email is required.');
        if (!ownerPhone || !ownerPhone.trim()) throw new ValidationError('Owner phone is required.');
        if (!ownerPassword || ownerPassword.length < 6) throw new ValidationError('Password must be at least 6 characters.');

        name = name.trim();
        ownerName = ownerName.trim();
        ownerEmail = ownerEmail.toLowerCase().trim();
        ownerPhone = ownerPhone.trim();
        trialDays = parseInt(trialDays, 10) || 14;

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const btRes = await client.query('SELECT id, key, name FROM business_types WHERE id = $1 LIMIT 1', [businessTypeId]);
            if (btRes.rows.length === 0) {
                throw new ValidationError('Invalid business type selected.');
            }
            const businessType = btRes.rows[0];

            const existingUser = await client.query('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [ownerEmail]);
            if (existingUser.rows.length > 0) {
                throw new ConflictError('A user with this email address already exists.');
            }

            const slug = await generateUniqueSlug(client, name);

            const orgRes = await client.query(
                `INSERT INTO organizations (name, slug, business_type_id, status, onboarding_completed, onboarding_step)
                 VALUES ($1, $2, $3, 'ACTIVE', true, 'completed')
                 RETURNING id, name, slug, status, created_at`,
                [name, slug, businessType.id]
            );
            const organization = orgRes.rows[0];

            const planRes = await client.query('SELECT id, trial_days, key, name FROM plans WHERE key = $1 OR id::text = $1 LIMIT 1', [planKey]);
            const plan = planRes.rows[0];
            if (plan) {
                const now = new Date();
                const trialEnd = new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000);
                await client.query(
                    `INSERT INTO subscriptions (
                        organization_id, plan_id, provider, provider_subscription_id,
                        status, billing_interval, amount, currency,
                        trial_start_at, trial_end_at, current_period_start, current_period_end
                    ) VALUES ($1, $2, 'PLATFORM_ADMIN', $3, 'TRIALING', 'monthly', 0.00, 'INR', $4, $5, $4, $5)`,
                    [organization.id, plan.id, `sub_admin_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`, now, trialEnd]
                );
            }

            const passwordHash = await hashPassword(ownerPassword);
            const userRes = await client.query(
                `INSERT INTO users (organization_id, full_name, email, phone, password_hash, role, status)
                 VALUES ($1, $2, $3, $4, $5, 'OWNER', 'ACTIVE')
                 RETURNING id, full_name, email, phone, role, status, created_at`,
                [organization.id, ownerName, ownerEmail, ownerPhone, passwordHash]
            );
            const user = userRes.rows[0];

            await client.query(
                `INSERT INTO organization_services (organization_id, service_id, custom_name, custom_price, is_enabled)
                 SELECT $1, id, name, base_price, true
                 FROM services
                 WHERE business_type_id = $2 AND is_active = true
                 ON CONFLICT DO NOTHING`,
                [organization.id, businessType.id]
            );

            await client.query('COMMIT');

            await platformAuditService.logAction({
                adminId: admin.id,
                adminEmail: admin.email,
                action: 'ORGANIZATION_CREATED',
                entityType: 'organization',
                entityId: organization.id,
                organizationId: organization.id,
                reason: `Super Admin created organization: ${name}`,
                metadata: { slug, ownerEmail, businessType: businessType.name },
            });

            return {
                organization,
                owner: user,
                businessType: businessType.name,
            };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async getOrganization(organizationId) {
        const res = await query(
            `SELECT o.id, o.name, o.slug, o.status, o.suspended_at, o.suspended_reason,
                o.is_demo, o.onboarding_completed, o.created_at, o.updated_at,
                bt.key as business_type_key, bt.name as business_type_name,
                u.email as owner_email, u.full_name as owner_name, u.phone as owner_phone,
                (SELECT COUNT(*) FROM users u2 WHERE u2.organization_id = o.id AND u2.status = 'ACTIVE') as active_users,
                (SELECT COUNT(*) FROM users u3 WHERE u3.organization_id = o.id AND u3.role = 'TECHNICIAN' AND u3.status = 'ACTIVE') as technician_count
            FROM organizations o
            JOIN business_types bt ON bt.id = o.business_type_id
            LEFT JOIN users u ON u.organization_id = o.id AND u.role = 'OWNER'
            WHERE o.id = $1 LIMIT 1`,
            [organizationId]
        );

        if (res.rows.length === 0) throw new NotFoundError('Organization not found.');

        const org = res.rows[0];

        const subRes = await query(
            `SELECT s.*, p.key as plan_key, p.name as plan_name, p.monthly_price
            FROM subscriptions s
            JOIN plans p ON p.id = s.plan_id
            WHERE s.organization_id = $1
            ORDER BY s.created_at DESC LIMIT 1`,
            [organizationId]
        );

        let usage = {};
        try {
            usage = await planLimitService.getUsage(organizationId);
        } catch (_) { }

        const entRes = await query(
            `SELECT * FROM organization_entitlements WHERE organization_id = $1 ORDER BY feature_key ASC`,
            [organizationId]
        );

        return {
            id: org.id,
            name: org.name,
            slug: org.slug,
            status: org.status,
            suspendedAt: org.suspended_at,
            suspendedReason: org.suspended_reason,
            isDemo: org.is_demo,
            onboardingCompleted: org.onboarding_completed,
            createdAt: org.created_at,
            updatedAt: org.updated_at,
            businessType: { key: org.business_type_key, name: org.business_type_name },
            owner: { email: org.owner_email, name: org.owner_name, phone: org.owner_phone },
            activeUsers: parseInt(org.active_users, 10),
            technicianCount: parseInt(org.technician_count, 10),
            subscription: subRes.rows.length > 0 ? {
                id: subRes.rows[0].id,
                planKey: subRes.rows[0].plan_key,
                planName: subRes.rows[0].plan_name,
                status: subRes.rows[0].status,
                provider: subRes.rows[0].provider,
                billingInterval: subRes.rows[0].billing_interval,
                amount: parseFloat(subRes.rows[0].amount),
                currency: subRes.rows[0].currency,
                trialStartAt: subRes.rows[0].trial_start_at,
                trialEndAt: subRes.rows[0].trial_end_at,
                currentPeriodEnd: subRes.rows[0].current_period_end,
                cancelAtPeriodEnd: subRes.rows[0].cancel_at_period_end,
            } : null,
            usage,
            entitlementOverrides: entRes.rows.map((e) => ({
                id: e.id,
                featureKey: e.feature_key,
                overrideLimit: e.override_limit !== null ? parseInt(e.override_limit, 10) : null,
                isEnabled: e.is_enabled,
                expiresAt: e.expires_at,
                reason: e.reason,
            })),
        };
    }

    _formatOrg(row) {
        return {
            id: row.id,
            name: row.name,
            slug: row.slug,
            status: row.status,
            suspendedAt: row.suspended_at,
            suspendedReason: row.suspended_reason,
            isDemo: row.is_demo,
            onboardingCompleted: row.onboarding_completed,
            businessType: row.business_type_name,
            businessTypeKey: row.business_type_key,
            ownerEmail: row.owner_email,
            ownerName: row.owner_name,
            activeUsers: parseInt(row.active_users || '0', 10),
            planKey: row.plan_key || 'starter',
            planName: row.plan_name || 'Starter',
            subscriptionStatus: row.subscription_status || 'TRIALING',
            provider: row.provider,
            trialEndAt: row.trial_end_at,
            currentPeriodEnd: row.current_period_end,
            amount: row.amount ? parseFloat(row.amount) : 0,
            billingInterval: row.billing_interval,
            cancelAtPeriodEnd: row.cancel_at_period_end,
            createdAt: row.created_at,
        };
    }

    async suspendOrganization(organizationId, reason = 'Administrative suspension', admin = {}) {
        if (!reason || !reason.trim()) {
            throw new ValidationError('Reason is required to suspend an organization.');
        }

        const orgRes = await query(`SELECT id, name, status FROM organizations WHERE id = $1 LIMIT 1`, [organizationId]);
        if (orgRes.rows.length === 0) throw new NotFoundError('Organization not found.');

        const org = orgRes.rows[0];
        if (org.status === 'SUSPENDED') {
            throw new ValidationError('Organization is already suspended.');
        }

        await query(
            `UPDATE organizations
            SET status = 'SUSPENDED',
                suspended_at = NOW(),
                suspended_reason = $1,
                updated_at = NOW()
            WHERE id = $2`,
            [reason.trim(), organizationId]
        );

        await planLimitService.invalidateCache(organizationId);
        await subscriptionAccessService.invalidateAccessCache(organizationId);
        await platformAuditService.logAction({
            adminId: admin.id,
            adminEmail: admin.email,
            action: 'SUSPEND_ORGANIZATION',
            entityType: 'organization',
            entityId: organizationId,
            organizationId,
            reason,
            metadata: { previousStatus: org.status, orgName: org.name },
        });

        return { success: true, status: 'SUSPENDED', reason };
    }

    async reactivateOrganization(organizationId, reason = '', admin = {}) {
        const orgRes = await query(`SELECT id, name, status FROM organizations WHERE id = $1 LIMIT 1`, [organizationId]);
        if (orgRes.rows.length === 0) throw new NotFoundError('Organization not found.');

        const org = orgRes.rows[0];

        await query(
            `UPDATE organizations
            SET status = 'ACTIVE',
                suspended_at = NULL,
                suspended_reason = NULL,
                updated_at = NOW()
            WHERE id = $1`,
            [organizationId]
        );

        await planLimitService.invalidateCache(organizationId);
        await subscriptionAccessService.invalidateAccessCache(organizationId);
        await platformAuditService.logAction({
            adminId: admin.id,
            adminEmail: admin.email,
            action: 'REACTIVATE_ORGANIZATION',
            entityType: 'organization',
            entityId: organizationId,
            organizationId,
            reason: reason || 'Administrative reactivation',
            metadata: { previousStatus: org.status, orgName: org.name },
        });

        return { success: true, status: 'ACTIVE' };
    }

    async extendTrial(organizationId, additionalDays = 7, reason, admin = {}) {
        const days = parseInt(additionalDays, 10);
        if (isNaN(days) || days <= 0) {
            throw new ValidationError('additionalDays must be a positive integer.');
        }
        if (days > 90) {
            throw new ValidationError('Cannot extend trial by more than 90 days at a time.');
        }
        if (!reason || !reason.trim()) {
            throw new ValidationError('Reason is required for trial extension.');
        }

        const subRes = await query(
            `SELECT * FROM subscriptions WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 1`,
            [organizationId]
        );

        if (subRes.rows.length === 0) {
            throw new NotFoundError('No subscription found for this organization.');
        }

        const sub = subRes.rows[0];
        const baseDate = sub.trial_end_at && new Date(sub.trial_end_at) > new Date()
            ? new Date(sub.trial_end_at)
            : new Date();

        const newTrialEnd = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);

        await query(
            `UPDATE subscriptions
            SET trial_end_at = $1,
                status = 'TRIALING',
                updated_at = NOW()
            WHERE id = $2`,
            [newTrialEnd.toISOString(), sub.id]
        );

        await planLimitService.invalidateCache(organizationId);
        await subscriptionAccessService.invalidateAccessCache(organizationId);
        await platformAuditService.logAction({
            adminId: admin.id,
            adminEmail: admin.email,
            action: 'EXTEND_TRIAL',
            entityType: 'subscription',
            entityId: sub.id,
            organizationId,
            reason,
            metadata: { additionalDays: days, oldEnd: sub.trial_end_at, newEnd: newTrialEnd },
        });

        return {
            success: true,
            subscriptionId: sub.id,
            status: 'TRIALING',
            trialEndAt: newTrialEnd,
            daysAdded: days,
        };
    }

    async listPlans() {
        const plansRes = await query(`SELECT * FROM plans ORDER BY sort_order ASC`);
        const limitsRes = await query(`SELECT * FROM plan_limits ORDER BY feature_key ASC`);

        const limitsByPlan = {};
        limitsRes.rows.forEach((l) => {
            if (!limitsByPlan[l.plan_id]) limitsByPlan[l.plan_id] = [];
            limitsByPlan[l.plan_id].push({
                id: l.id,
                featureKey: l.feature_key,
                limitValue: l.limit_value !== null ? parseInt(l.limit_value, 10) : null,
                isEnabled: l.is_enabled,
            });
        });

        const subCountRes = await query(
            `SELECT plan_id, COUNT(*) as count
            FROM subscriptions
            WHERE status IN ('ACTIVE','TRIALING','PAST_DUE')
            GROUP BY plan_id`
        );
        const subCountMap = {};
        subCountRes.rows.forEach((r) => { subCountMap[r.plan_id] = parseInt(r.count, 10); });

        return plansRes.rows.map((p) => ({
            id: p.id,
            key: p.key,
            name: p.name,
            description: p.description,
            monthlyPrice: parseFloat(p.monthly_price),
            yearlyPrice: p.yearly_price ? parseFloat(p.yearly_price) : null,
            currency: p.currency,
            trialDays: p.trial_days,
            isActive: p.is_active,
            isPublic: p.is_public,
            sortOrder: p.sort_order,
            limits: limitsByPlan[p.id] || [],
            activeSubscriptionCount: subCountMap[p.id] || 0,
        }));
    }

    async createPlan(data, admin = {}) {
        const { key, name, description, monthlyPrice, yearlyPrice, currency = 'INR', trialDays = 7, isPublic = true, sortOrder = 99, limits = [] } = data;

        if (!key || !name || monthlyPrice === undefined) {
            throw new ValidationError('key, name, and monthlyPrice are required.');
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const planRes = await client.query(
                `INSERT INTO plans (key, name, description, monthly_price, yearly_price, currency, trial_days, is_active, is_public, sort_order)
                VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, $9)
                RETURNING *`,
                [key, name, description, monthlyPrice, yearlyPrice, currency, trialDays, isPublic, sortOrder]
            );

            const plan = planRes.rows[0];

            for (const limit of limits) {
                await client.query(
                    `INSERT INTO plan_limits (plan_id, feature_key, limit_value, is_enabled)
                    VALUES ($1, $2, $3, $4)
                    ON CONFLICT (plan_id, feature_key) DO UPDATE SET
                        limit_value = EXCLUDED.limit_value,
                        is_enabled = EXCLUDED.is_enabled,
                        updated_at = NOW()`,
                    [plan.id, limit.featureKey, limit.limitValue, limit.isEnabled !== false]
                );
            }

            await client.query('COMMIT');
            await platformAuditService.logAction({
                adminId: admin.id,
                adminEmail: admin.email,
                action: 'PLAN_CREATED',
                entityType: 'plan',
                entityId: plan.id,
                reason: `Created plan: ${name}`,
                metadata: { key, name, monthlyPrice },
            });

            return plan;
        } catch (err) {
            await client.query('ROLLBACK');
            if (err.code === '23505') throw new ConflictError(`Plan with key "${key}" already exists.`);
            throw err;
        } finally {
            client.release();
        }
    }

    async updatePlan(planId, data, admin = {}) {
        const planRes = await query(`SELECT * FROM plans WHERE id = $1 LIMIT 1`, [planId]);
        if (planRes.rows.length === 0) throw new NotFoundError('Plan not found.');

        const { name, description, monthlyPrice, yearlyPrice, trialDays, isPublic, sortOrder, limits } = data;
        const plan = planRes.rows[0];

        const client = await getClient();
        try {
            await client.query('BEGIN');

            await client.query(
                `UPDATE plans SET
                    name = COALESCE($1, name),
                    description = COALESCE($2, description),
                    monthly_price = COALESCE($3, monthly_price),
                    yearly_price = COALESCE($4, yearly_price),
                    trial_days = COALESCE($5, trial_days),
                    is_public = COALESCE($6, is_public),
                    sort_order = COALESCE($7, sort_order),
                    updated_at = NOW()
                WHERE id = $8`,
                [name, description, monthlyPrice, yearlyPrice, trialDays, isPublic, sortOrder, planId]
            );

            if (Array.isArray(limits)) {
                for (const limit of limits) {
                    await client.query(
                        `INSERT INTO plan_limits (plan_id, feature_key, limit_value, is_enabled)
                        VALUES ($1, $2, $3, $4)
                        ON CONFLICT (plan_id, feature_key) DO UPDATE SET
                            limit_value = EXCLUDED.limit_value,
                            is_enabled = EXCLUDED.is_enabled,
                            updated_at = NOW()`,
                        [planId, limit.featureKey, limit.limitValue, limit.isEnabled !== false]
                    );
                }
            } else if (limits && typeof limits === 'object') {
                for (const [key, val] of Object.entries(limits)) {
                    let limitVal = null;
                    let isEnabled = true;
                    if (typeof val === 'number') {
                        limitVal = val;
                        isEnabled = true;
                    } else if (typeof val === 'boolean') {
                        isEnabled = val;
                        limitVal = null;
                    } else if (val && typeof val === 'object') {
                        limitVal = val.limitValue !== undefined ? val.limitValue : val.limit_value;
                        isEnabled = val.isEnabled !== undefined ? val.isEnabled : (val.is_enabled !== undefined ? val.is_enabled : true);
                    }
                    await client.query(
                        `INSERT INTO plan_limits (plan_id, feature_key, limit_value, is_enabled)
                        VALUES ($1, $2, $3, $4)
                        ON CONFLICT (plan_id, feature_key) DO UPDATE SET
                            limit_value = EXCLUDED.limit_value,
                            is_enabled = EXCLUDED.is_enabled,
                            updated_at = NOW()`,
                        [planId, key, limitVal, isEnabled]
                    );
                }
            }

            await client.query('COMMIT');
            await platformAuditService.logAction({
                adminId: admin.id,
                adminEmail: admin.email,
                action: 'PLAN_UPDATED',
                entityType: 'plan',
                entityId: planId,
                reason: `Updated plan: ${plan.name}`,
                metadata: { updatedFields: Object.keys(data) },
            });

            return { success: true };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async deactivatePlan(planId, admin = {}) {
        const planRes = await query(`SELECT * FROM plans WHERE id = $1 LIMIT 1`, [planId]);
        if (planRes.rows.length === 0) throw new NotFoundError('Plan not found.');

        const plan = planRes.rows[0];
        const activeSubsRes = await query(
            `SELECT COUNT(*) as count FROM subscriptions WHERE plan_id = $1 AND status IN ('ACTIVE','TRIALING','PAST_DUE')`,
            [planId]
        );
        const activeSubs = parseInt(activeSubsRes.rows[0].count, 10);

        if (activeSubs > 0) {
            throw new ValidationError(
                `Cannot deactivate plan "${plan.name}": ${activeSubs} active subscription(s) are using this plan. Please migrate them first.`
            );
        }

        await query(`UPDATE plans SET is_active = false, updated_at = NOW() WHERE id = $1`, [planId]);
        await platformAuditService.logAction({
            adminId: admin.id,
            adminEmail: admin.email,
            action: 'PLAN_DEACTIVATED',
            entityType: 'plan',
            entityId: planId,
            reason: `Deactivated plan: ${plan.name}`,
        });

        return { success: true };
    }

    async listSubscriptions({ page = 1, limit = 20, status = '', planId = '' } = {}) {
        const conditions = [`o.slug != 'opspilot-platform'`];
        const params = [];
        let idx = 1;

        if (status) {
            conditions.push(`s.status = $${idx++}`);
            params.push(status);
        }
        if (planId) {
            conditions.push(`s.plan_id = $${idx++}`);
            params.push(planId);
        }

        const whereClause = `WHERE ${conditions.join(' AND ')}`;
        const offset = (page - 1) * limit;

        const [rowsRes, countRes] = await Promise.all([
            query(
                `SELECT s.id, s.organization_id, s.plan_id, s.provider,
                    s.provider_subscription_id, s.status, s.billing_interval,
                    s.amount, s.currency, s.trial_start_at, s.trial_end_at,
                    s.current_period_start, s.current_period_end,
                    s.cancel_at_period_end, s.cancelled_at, s.ended_at, s.created_at,
                    o.name as organization_name, o.slug as organization_slug,
                    p.key as plan_key, p.name as plan_name
                FROM subscriptions s
                JOIN organizations o ON o.id = s.organization_id
                JOIN plans p ON p.id = s.plan_id
                ${whereClause}
                ORDER BY s.created_at DESC
                LIMIT $${idx} OFFSET $${idx + 1}`,
                [...params, limit, offset]
            ),
            query(
                `SELECT COUNT(*) as total
                FROM subscriptions s
                JOIN organizations o ON o.id = s.organization_id
                ${whereClause}`,
                params
            ),
        ]);

        return {
            subscriptions: rowsRes.rows.map((s) => ({
                id: s.id,
                organizationId: s.organization_id,
                organizationName: s.organization_name,
                organizationSlug: s.organization_slug,
                planKey: s.plan_key,
                planName: s.plan_name,
                provider: s.provider,
                status: s.status,
                billingInterval: s.billing_interval,
                amount: parseFloat(s.amount),
                currency: s.currency,
                trialStartAt: s.trial_start_at,
                trialEndAt: s.trial_end_at,
                currentPeriodStart: s.current_period_start,
                currentPeriodEnd: s.current_period_end,
                cancelAtPeriodEnd: s.cancel_at_period_end,
                createdAt: s.created_at,
            })),
            pagination: {
                page,
                limit,
                total: parseInt(countRes.rows[0].total, 10),
                totalPages: Math.ceil(parseInt(countRes.rows[0].total, 10) / limit),
            },
        };
    }

    async getSubscription(subscriptionId) {
        const res = await query(
            `SELECT s.*, o.name as organization_name, o.slug as organization_slug,
                p.key as plan_key, p.name as plan_name, p.monthly_price
            FROM subscriptions s
            JOIN organizations o ON o.id = s.organization_id
            JOIN plans p ON p.id = s.plan_id
            WHERE s.id = $1 LIMIT 1`,
            [subscriptionId]
        );

        if (res.rows.length === 0) throw new NotFoundError('Subscription not found.');

        const s = res.rows[0];

        const eventsRes = await query(
            `SELECT event_type, status, processed_at, created_at
            FROM subscription_events
            WHERE subscription_id = $1
            ORDER BY created_at DESC LIMIT 20`,
            [subscriptionId]
        );

        return {
            id: s.id,
            organizationId: s.organization_id,
            organizationName: s.organization_name,
            organizationSlug: s.organization_slug,
            planKey: s.plan_key,
            planName: s.plan_name,
            provider: s.provider,
            providerSubscriptionId: s.provider_subscription_id ? `${s.provider_subscription_id.slice(0, 8)}...` : null,
            status: s.status,
            billingInterval: s.billing_interval,
            amount: parseFloat(s.amount),
            currency: s.currency,
            trialStartAt: s.trial_start_at,
            trialEndAt: s.trial_end_at,
            currentPeriodStart: s.current_period_start,
            currentPeriodEnd: s.current_period_end,
            cancelAtPeriodEnd: s.cancel_at_period_end,
            cancelledAt: s.cancelled_at,
            endedAt: s.ended_at,
            createdAt: s.created_at,
            recentEvents: eventsRes.rows,
        };
    }

    async getPlatformUsage({ page = 1, limit = 20, planKey = '' } = {}) {
        const conditions = [`o.slug != 'opspilot-platform'`];
        const params = [];
        let idx = 1;

        if (planKey) {
            conditions.push(`p.key = $${idx++}`);
            params.push(planKey);
        }

        const whereClause = `WHERE ${conditions.join(' AND ')}`;
        const offset = (page - 1) * limit;
        const [rowsRes, countRes] = await Promise.all([
            query(
                `SELECT o.id, o.name, o.slug,
                    p.key as plan_key, p.name as plan_name,
                    (SELECT COUNT(*) FROM users u WHERE u.organization_id = o.id AND u.role != 'TECHNICIAN' AND u.status = 'ACTIVE') as user_count,
                    (SELECT COUNT(*) FROM users u WHERE u.organization_id = o.id AND u.role = 'TECHNICIAN' AND u.status = 'ACTIVE') as technician_count,
                    (SELECT COUNT(*) FROM customers c WHERE c.organization_id = o.id) as customer_count,
                    (SELECT COUNT(*) FROM jobs j WHERE j.organization_id = o.id AND j.created_at >= date_trunc('month', NOW())) as jobs_this_month
                FROM organizations o
                LEFT JOIN LATERAL (
                    SELECT * FROM subscriptions WHERE organization_id = o.id ORDER BY created_at DESC LIMIT 1
                ) s ON true
                LEFT JOIN plans p ON p.id = s.plan_id
                ${whereClause}
                ORDER BY o.name ASC
                LIMIT $${idx} OFFSET $${idx + 1}`,
                [...params, limit, offset]
            ),
            query(
                `SELECT COUNT(*) as total FROM organizations o
                LEFT JOIN LATERAL (SELECT * FROM subscriptions WHERE organization_id = o.id ORDER BY created_at DESC LIMIT 1) s ON true
                LEFT JOIN plans p ON p.id = s.plan_id
                ${whereClause}`,
                params
            ),
        ]);

        return {
            usage: rowsRes.rows.map((r) => ({
                organizationId: r.id,
                organizationName: r.name,
                organizationSlug: r.slug,
                planKey: r.plan_key || 'starter',
                planName: r.plan_name || 'Starter',
                users: parseInt(r.user_count, 10),
                technicians: parseInt(r.technician_count, 10),
                customers: parseInt(r.customer_count, 10),
                jobsThisMonth: parseInt(r.jobs_this_month, 10),
            })),
            pagination: {
                page,
                limit,
                total: parseInt(countRes.rows[0].total, 10),
                totalPages: Math.ceil(parseInt(countRes.rows[0].total, 10) / limit),
            },
        };
    }

    async getOrganizationUsage(organizationId) {
        const orgRes = await query(`SELECT id, name FROM organizations WHERE id = $1 LIMIT 1`, [organizationId]);
        if (orgRes.rows.length === 0) throw new NotFoundError('Organization not found.');

        const [planInfo, usage, entitlements] = await Promise.all([
            planLimitService.getOrganizationPlan(organizationId),
            planLimitService.getUsage(organizationId),
            query(
                `SELECT * FROM organization_entitlements WHERE organization_id = $1 ORDER BY feature_key ASC`,
                [organizationId]
            ),
        ]);

        return {
            organization: orgRes.rows[0],
            plan: planInfo,
            usage,
            entitlementOverrides: entitlements.rows.map((e) => ({
                id: e.id,
                featureKey: e.feature_key,
                overrideLimit: e.override_limit !== null ? parseInt(e.override_limit, 10) : null,
                isEnabled: e.is_enabled,
                expiresAt: e.expires_at,
                reason: e.reason,
            })),
        };
    }

    async listAllEntitlements({ page = 1, limit = 50 } = {}) {
        const offset = (page - 1) * limit;

        const [rowsRes, countRes] = await Promise.all([
            query(
                `SELECT oe.*, o.name as organization_name, o.slug as organization_slug
                FROM organization_entitlements oe
                JOIN organizations o ON o.id = oe.organization_id
                ORDER BY oe.updated_at DESC
                LIMIT $1 OFFSET $2`,
                [limit, offset]
            ),
            query(`SELECT COUNT(*) as total FROM organization_entitlements`),
        ]);

        return {
            entitlements: rowsRes.rows.map((e) => ({
                id: e.id,
                organizationId: e.organization_id,
                organizationName: e.organization_name,
                organizationSlug: e.organization_slug,
                featureKey: e.feature_key,
                overrideLimit: e.override_limit !== null ? parseInt(e.override_limit, 10) : null,
                isEnabled: e.is_enabled,
                expiresAt: e.expires_at,
                reason: e.reason,
                createdAt: e.created_at,
                updatedAt: e.updated_at,
            })),
            pagination: {
                page,
                limit,
                total: parseInt(countRes.rows[0].total, 10),
                totalPages: Math.ceil(parseInt(countRes.rows[0].total, 10) / limit),
            },
        };
    }

    async createEntitlement(organizationId, { featureKey, overrideLimit, isEnabled = true, expiresAt = null, reason = '' }, admin = {}) {
        if (!featureKey) throw new ValidationError('featureKey is required.');
        if (!organizationId) throw new ValidationError('organizationId is required.');

        const res = await query(
            `INSERT INTO organization_entitlements (
                organization_id, feature_key, override_limit, is_enabled, expires_at, reason, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
            ON CONFLICT (organization_id, feature_key) DO UPDATE SET
                override_limit = EXCLUDED.override_limit,
                is_enabled = EXCLUDED.is_enabled,
                expires_at = EXCLUDED.expires_at,
                reason = EXCLUDED.reason,
                updated_at = NOW()
            RETURNING *`,
            [organizationId, featureKey, overrideLimit, isEnabled, expiresAt, reason]
        );

        await planLimitService.invalidateCache(organizationId);
        await subscriptionAccessService.invalidateAccessCache(organizationId);
        await platformAuditService.logAction({
            adminId: admin.id,
            adminEmail: admin.email,
            action: 'ENTITLEMENT_CREATED',
            entityType: 'entitlement',
            entityId: res.rows[0].id,
            organizationId,
            reason,
            metadata: { featureKey, overrideLimit, isEnabled },
        });

        return res.rows[0];
    }

    async updateEntitlement(entitlementId, data, admin = {}) {
        const { overrideLimit, isEnabled, expiresAt, reason } = data;

        const existRes = await query(`SELECT * FROM organization_entitlements WHERE id = $1 LIMIT 1`, [entitlementId]);
        if (existRes.rows.length === 0) throw new NotFoundError('Entitlement not found.');

        const ent = existRes.rows[0];

        const res = await query(
            `UPDATE organization_entitlements
            SET override_limit = COALESCE($1, override_limit),
                is_enabled = COALESCE($2, is_enabled),
                expires_at = $3,
                reason = COALESCE($4, reason),
                updated_at = NOW()
            WHERE id = $5
            RETURNING *`,
            [overrideLimit, isEnabled, expiresAt, reason, entitlementId]
        );

        await planLimitService.invalidateCache(ent.organization_id);
        await subscriptionAccessService.invalidateAccessCache(ent.organization_id);
        await platformAuditService.logAction({
            adminId: admin.id,
            adminEmail: admin.email,
            action: 'ENTITLEMENT_UPDATED',
            entityType: 'entitlement',
            entityId: entitlementId,
            organizationId: ent.organization_id,
            reason: reason || 'Entitlement updated',
            metadata: { featureKey: ent.feature_key, changes: data },
        });

        return res.rows[0];
    }

    async deleteEntitlement(entitlementId, admin = {}) {
        const existRes = await query(`SELECT * FROM organization_entitlements WHERE id = $1 LIMIT 1`, [entitlementId]);
        if (existRes.rows.length === 0) throw new NotFoundError('Entitlement not found.');

        const ent = existRes.rows[0];

        await query(`DELETE FROM organization_entitlements WHERE id = $1`, [entitlementId]);
        await planLimitService.invalidateCache(ent.organization_id);
        await subscriptionAccessService.invalidateAccessCache(ent.organization_id);
        await platformAuditService.logAction({
            adminId: admin.id,
            adminEmail: admin.email,
            action: 'ENTITLEMENT_DELETED',
            entityType: 'entitlement',
            entityId: entitlementId,
            organizationId: ent.organization_id,
            reason: 'Entitlement removed',
            metadata: { featureKey: ent.feature_key },
        });

        return { success: true };
    }

    async listBusinessTypes() {
        const res = await query(
            `SELECT bt.id, bt.key, bt.name, bt.description, bt.is_active, bt.created_at,
                COUNT(DISTINCT o.id) FILTER (WHERE o.status != 'CLOSED') as org_count
            FROM business_types bt
            LEFT JOIN organizations o ON o.business_type_id = bt.id
            GROUP BY bt.id
            ORDER BY bt.key ASC`
        );

        return res.rows.map((bt) => ({
            id: bt.id,
            key: bt.key,
            name: bt.name,
            description: bt.description,
            isActive: bt.is_active,
            orgCount: parseInt(bt.org_count, 10),
            createdAt: bt.created_at,
        }));
    }

    async updateBusinessType(businessTypeId, data, admin = {}) {
        const { isActive, name, description } = data;

        const btRes = await query(`SELECT * FROM business_types WHERE id = $1 LIMIT 1`, [businessTypeId]);
        if (btRes.rows.length === 0) throw new NotFoundError('Business type not found.');

        const bt = btRes.rows[0];

        if (isActive === false) {
            const activeOrgsRes = await query(
                `SELECT COUNT(*) as count FROM organizations WHERE business_type_id = $1 AND status = 'ACTIVE'`,
                [businessTypeId]
            );
            const activeOrgs = parseInt(activeOrgsRes.rows[0].count, 10);
            if (activeOrgs > 0) {
                throw new ValidationError(
                    `Cannot deactivate business type "${bt.name}": ${activeOrgs} active organization(s) depend on it.`
                );
            }
        }

        await query(
            `UPDATE business_types
            SET is_active = COALESCE($1, is_active),
                name = COALESCE($2, name),
                description = COALESCE($3, description),
                updated_at = NOW()
            WHERE id = $4`,
            [isActive, name, description, businessTypeId]
        );

        await platformAuditService.logAction({
            adminId: admin.id,
            adminEmail: admin.email,
            action: isActive === false ? 'BUSINESS_TYPE_DEACTIVATED' : 'BUSINESS_TYPE_UPDATED',
            entityType: 'business_type',
            entityId: businessTypeId,
            reason: `Updated business type: ${bt.name}`,
            metadata: { key: bt.key, changes: data },
        });

        return { success: true };
    }

    async createBusinessType(data, admin = {}) {
        let { name, key, description, starterServices } = data;

        if (!name || !name.trim()) {
            throw new ValidationError('Business type name is required.');
        }

        name = name.trim();
        if (!key || !key.trim()) {
            key = name.toLowerCase().replace(/[\s\W-]+/g, '_').replace(/^_+|_+$/g, '');
        } else {
            key = key.trim().toLowerCase().replace(/[\s\W-]+/g, '_').replace(/^_+|_+$/g, '');
        }

        if (!key) {
            throw new ValidationError('A valid key is required for the business type.');
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const existing = await client.query('SELECT id FROM business_types WHERE key = $1 LIMIT 1', [key]);
            if (existing.rows.length > 0) {
                throw new ConflictError(`Business type with key "${key}" already exists.`);
            }

            const btRes = await client.query(
                `INSERT INTO business_types (key, name, description, is_active)
                VALUES ($1, $2, $3, true)
                RETURNING *`,
                [key, name, description || `${name} operations and service workflows`]
            );
            const bt = btRes.rows[0];

            const catRes = await client.query(
                `INSERT INTO service_categories (business_type_id, name, key, description, is_active, sort_order)
                VALUES ($1, 'General Services', 'general_services', 'Standard operational services', true, 1)
                RETURNING id`,
                [bt.id]
            );
            const categoryId = catRes.rows[0].id;

            let servicesToCreate = [];
            if (Array.isArray(starterServices) && starterServices.length > 0) {
                servicesToCreate = starterServices.map((s, idx) => ({
                    name: typeof s === 'string' ? s.trim() : (s.name || `Service ${idx + 1}`),
                    price: typeof s === 'object' && s.price ? parseFloat(s.price) : 499.00,
                    duration: typeof s === 'object' && s.duration ? parseInt(s.duration, 10) : 60,
                })).filter(s => s.name);
            }

            if (servicesToCreate.length === 0) {
                servicesToCreate = [
                    { name: `${name} General Inspection`, price: 349.00, duration: 45 },
                    { name: `${name} Standard Service & Repair`, price: 799.00, duration: 90 },
                    { name: `${name} Preventive Maintenance`, price: 1299.00, duration: 120 }
                ];
            }

            for (let i = 0; i < servicesToCreate.length; i++) {
                const s = servicesToCreate[i];
                const sKey = `svc_${s.name.toLowerCase().replace(/[\s\W-]+/g, '_').slice(0, 30)}_${i + 1}`;
                await client.query(
                    `INSERT INTO services (
                        business_type_id, category_id, name, key, description,
                        estimated_duration_minutes, base_price, is_active, sort_order
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8)`,
                    [bt.id, categoryId, s.name, sKey, `Standard ${s.name} for ${name}`, s.duration, s.price, i + 1]
                );
            }

            const wfRes = await client.query(
                `INSERT INTO workflow_templates (business_type_id, name, description, is_default, is_active)
                VALUES ($1, $2, $3, true, true)
                RETURNING id`,
                [bt.id, `Standard ${name} Workflow`, `Standard operational procedure for ${name}`]
            );
            const wfId = wfRes.rows[0].id;

            const defaultSteps = [
                { step_key: 'request', step_name: 'Customer Request', step_type: 'request', sort_order: 1, is_required: true },
                { step_key: 'scheduling', step_name: 'Schedule Visit', step_type: 'scheduling', sort_order: 2, is_required: true },
                { step_key: 'assignment', step_name: 'Assign Technician', step_type: 'assignment', sort_order: 3, is_required: true },
                { step_key: 'technician_arrival', step_name: 'Technician Arrival', step_type: 'technician_arrival', sort_order: 4, is_required: true },
                { step_key: 'diagnosis', step_name: 'Diagnosis & Inspection', step_type: 'diagnosis', sort_order: 5, is_required: true },
                { step_key: 'before_photo', step_name: 'Before Photos & Work Site', step_type: 'before_photo', sort_order: 6, is_required: false },
                { step_key: 'work', step_name: 'Perform Service', step_type: 'work', sort_order: 7, is_required: true },
                { step_key: 'parts', step_name: 'Parts & Materials Used', step_type: 'parts', sort_order: 8, is_required: false },
                { step_key: 'after_photo', step_name: 'After Photos & Verification', step_type: 'after_photo', sort_order: 9, is_required: false },
                { step_key: 'customer_approval', step_name: 'Customer OTP Verification', step_type: 'customer_approval', sort_order: 10, is_required: true },
                { step_key: 'completion', step_name: 'Complete Job & Payment', step_type: 'completion', sort_order: 11, is_required: true },
            ];

            for (const step of defaultSteps) {
                await client.query(
                    `INSERT INTO workflow_steps (workflow_template_id, step_key, step_name, step_type, sort_order, is_required)
                    VALUES ($1, $2, $3, $4, $5, $6)`,
                    [wfId, step.step_key, step.step_name, step.step_type, step.sort_order, step.is_required]
                );
            }

            await client.query('COMMIT');
            await platformAuditService.logAction({
                adminId: admin.id,
                adminEmail: admin.email,
                action: 'BUSINESS_TYPE_CREATED',
                entityType: 'business_type',
                entityId: bt.id,
                reason: `Super Admin created business vertical: ${name}`,
                metadata: { key, name, starterServicesCount: servicesToCreate.length },
            });

            return {
                id: bt.id,
                key: bt.key,
                name: bt.name,
                description: bt.description,
                isActive: bt.is_active,
                createdAt: bt.created_at,
            };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async getPlatformAuditLogs(filters = {}) {
        return platformAuditService.getAuditLogs(filters);
    }

    async getPlatformHealth() {
        const { checkDbConnection } = require('../config/db');
        const { checkRedisConnection, isRedisAvailable } = require('../config/redis');

        const [dbOk, redisOk] = await Promise.all([
            checkDbConnection(),
            checkRedisConnection(),
        ]);

        let queueStats = {};
        try {
            const redis = getRedisClient();
            if (isRedisAvailable() && redis) {
                const queues = ['notifications', 'email', 'whatsapp', 'sms', 'subscription-billing'];
                const stats = {};
                for (const q of queues) {
                    const waiting = await redis.llen(`bull:${q}:wait`).catch(() => 0);
                    const active = await redis.llen(`bull:${q}:active`).catch(() => 0);
                    const failed = await redis.zcard(`bull:${q}:failed`).catch(() => 0);
                    const delayed = await redis.zcard(`bull:${q}:delayed`).catch(() => 0);
                    stats[q] = { waiting, active, failed, delayed };
                }
                queueStats = stats;
            }
        } catch (_) { }

        const mem = process.memoryUsage();
        return {
            timestamp: new Date().toISOString(),
            database: { status: dbOk ? 'healthy' : 'unhealthy', latencyMs: 1 },
            redis: { status: redisOk ? 'healthy' : (isRedisAvailable() ? 'healthy' : 'unavailable'), latencyMs: 1 },
            provider: {
                configured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
                mode: process.env.RAZORPAY_KEY_ID?.startsWith('rzp_test') ? 'test' : 'live',
            },
            environment: process.env.NODE_ENV || 'development',
            nodeVersion: process.version,
            uptimeSeconds: Math.floor(process.uptime()),
            memoryUsageMb: Math.round(mem.heapUsed / 1024 / 1024),
            queues: queueStats,
            services: {
                database: { status: dbOk ? 'healthy' : 'error', name: 'PostgreSQL' },
                redis: { status: redisOk ? 'healthy' : 'error', name: 'Redis' },
                razorpay: {
                    status: process.env.RAZORPAY_KEY_ID ? 'configured' : 'not_configured',
                    name: 'Razorpay',
                },
            },
        };
    }

    async getDemoOrganizations() {
        const res = await query(
            `SELECT o.id, o.name, o.slug, o.status, o.is_demo, o.created_at,
                bt.key as business_type_key, bt.name as business_type_name,
                s.status as subscription_status,
                p.key as plan_key, p.name as plan_name,
                s.trial_end_at, s.current_period_end,
                u.email as owner_email
            FROM organizations o
            JOIN business_types bt ON bt.id = o.business_type_id
            LEFT JOIN users u ON u.organization_id = o.id AND u.role = 'OWNER'
            LEFT JOIN LATERAL (
                SELECT * FROM subscriptions WHERE organization_id = o.id ORDER BY created_at DESC LIMIT 1
            ) s ON true
            LEFT JOIN plans p ON p.id = s.plan_id
            WHERE o.slug = ANY($1)
            ORDER BY bt.key ASC`,
            [DEMO_ORG_SLUGS]
        );

        return res.rows.map((r) => ({
            id: r.id,
            name: r.name,
            slug: r.slug,
            status: r.status,
            isDemo: r.is_demo,
            businessTypeKey: r.business_type_key,
            businessTypeName: r.business_type_name,
            subscriptionStatus: r.subscription_status || 'NONE',
            planKey: r.plan_key,
            planName: r.plan_name,
            trialEndAt: r.trial_end_at,
            currentPeriodEnd: r.current_period_end,
            ownerEmail: r.owner_email,
            createdAt: r.created_at,
        }));
    }

    async getPlatformSettings() {
        const res = await query(`SELECT key, value, description, updated_at FROM platform_settings ORDER BY key ASC`);
        return res.rows.map((r) => ({
            key: r.key,
            value: r.value,
            description: r.description,
            updatedAt: r.updated_at,
        }));
    }

    async updatePlatformSetting(key, value, admin = {}) {
        if (!key) throw new ValidationError('Setting key is required.');

        await query(
            `INSERT INTO platform_settings (key, value, updated_by, updated_at)
            VALUES ($1, $2, $3, NOW())
            ON CONFLICT (key) DO UPDATE SET
                value = EXCLUDED.value,
                updated_by = EXCLUDED.updated_by,
                updated_at = NOW()`,
            [key, JSON.stringify(value), admin.id || null]
        );

        await platformAuditService.logAction({
            adminId: admin.id,
            adminEmail: admin.email,
            action: 'PLATFORM_SETTING_UPDATED',
            entityType: 'platform_setting',
            entityId: key,
            reason: `Updated setting: ${key}`,
        });

        return { success: true, key };
    }

    async getPlatformAdminUser() {
        const res = await query(
            `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.status
            FROM users u
            WHERE u.role = 'PLATFORM_ADMIN' AND u.status = 'ACTIVE'
            ORDER BY u.created_at ASC LIMIT 1`
        );

        if (res.rows.length === 0) {
            throw new Error('No active PLATFORM_ADMIN user found. Please run seeds.');
        }

        return res.rows[0];
    }
}

module.exports = new PlatformAdminService();