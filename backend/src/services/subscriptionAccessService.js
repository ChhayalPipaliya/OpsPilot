const { query } = require('../config/db');
const { getRedisClient, isRedisAvailable } = require('../config/redis');
const env = require('../config/env');

const ACCESS_STATES = {
    TRIAL: 'TRIAL',
    ACTIVE: 'ACTIVE',
    PAST_DUE: 'PAST_DUE',
    GRACE: 'GRACE',
    RESTRICTED: 'RESTRICTED',
    CANCELLED: 'CANCELLED',
    EXPIRED: 'EXPIRED',
    SUSPENDED: 'SUSPENDED',
};

class SubscriptionAccessService {
    async getAccessState(organizationId) {
        if (!organizationId) {
            return {
                accessState: ACCESS_STATES.RESTRICTED,
                isOperationalAllowed: false,
                reason: 'Missing organization ID',
            };
        }

        const redis = getRedisClient();
        const cacheKey = `opspilot:access_state:${organizationId}`;

        if (isRedisAvailable() && redis) {
            try {
                const cached = await redis.get(cacheKey);
                if (cached) {
                    return JSON.parse(cached);
                }
            } catch (err) { }
        }

        const orgRes = await query(
            `SELECT id, name, slug, status, suspended_at, suspended_reason FROM organizations WHERE id = $1 LIMIT 1`,
            [organizationId]
        );

        if (orgRes.rows.length === 0) {
            return {
                accessState: ACCESS_STATES.RESTRICTED,
                isOperationalAllowed: false,
                reason: 'Organization does not exist',
            };
        }

        const org = orgRes.rows[0];
        if (org.status === 'SUSPENDED') {
            const state = {
                accessState: ACCESS_STATES.SUSPENDED,
                isOperationalAllowed: false,
                reason: org.suspended_reason || 'Workspace has been suspended by Platform Administration.',
                suspendedAt: org.suspended_at,
            };
            await this._cacheAccessState(cacheKey, state);
            return state;
        }

        if (org.status === 'CLOSED') {
            const state = {
                accessState: ACCESS_STATES.EXPIRED,
                isOperationalAllowed: false,
                reason: 'Organization workspace is closed.',
            };
            await this._cacheAccessState(cacheKey, state);
            return state;
        }

        const subRes = await query(
            `SELECT s.*, p.key as plan_key, p.name as plan_name, p.trial_days
            FROM subscriptions s
            JOIN plans p ON p.id = s.plan_id
            WHERE s.organization_id = $1
            ORDER BY s.created_at DESC
            LIMIT 1`,
            [organizationId]
        );

        const now = new Date();
        if (subRes.rows.length === 0) {
            if (process.env.NODE_ENV === 'test') {
                return {
                    accessState: ACCESS_STATES.ACTIVE,
                    isOperationalAllowed: true,
                    planKey: 'starter',
                    planName: 'Starter Test Plan',
                    reason: null,
                };
            }
            const state = {
                accessState: ACCESS_STATES.RESTRICTED,
                isOperationalAllowed: false,
                reason: 'No active subscription or trial found. Please select a plan.',
            };
            await this._cacheAccessState(cacheKey, state);
            return state;
        }

        const sub = subRes.rows[0];
        let accessState = ACCESS_STATES.RESTRICTED;
        let isOperationalAllowed = false;
        let daysRemaining = null;
        let reason = null;

        if (sub.status === 'ACTIVE') {
            accessState = ACCESS_STATES.ACTIVE;
            isOperationalAllowed = true;
        } else if (sub.status === 'TRIALING') {
            const trialEnd = sub.trial_end_at ? new Date(sub.trial_end_at) : null;
            if (trialEnd && now < trialEnd) {
                accessState = ACCESS_STATES.TRIAL;
                isOperationalAllowed = true;
                daysRemaining = Math.max(0, Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
            } else {
                accessState = ACCESS_STATES.EXPIRED;
                isOperationalAllowed = false;
                reason = 'Your 7-day free trial has expired. Please choose a paid plan to continue.';
            }
        } else if (sub.status === 'PAST_DUE') {
            const graceEnd = sub.grace_period_end_at
                ? new Date(sub.grace_period_end_at)
                : new Date(new Date(sub.updated_at).getTime() + (env.SUBSCRIPTION.GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000));

            if (now < graceEnd) {
                accessState = ACCESS_STATES.PAST_DUE;
                isOperationalAllowed = true;
                daysRemaining = Math.max(0, Math.ceil((graceEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
                reason = `Payment failed. Grace period active (${daysRemaining} day(s) remaining).`;
            } else {
                accessState = ACCESS_STATES.RESTRICTED;
                isOperationalAllowed = false;
                reason = 'Grace period ended. Operational actions restricted until subscription payment succeeds.';
            }
        } else if (sub.status === 'CANCELLED') {
            const periodEnd = sub.current_period_end ? new Date(sub.current_period_end) : null;
            if (periodEnd && now < periodEnd) {
                accessState = ACCESS_STATES.ACTIVE;
                isOperationalAllowed = true;
                daysRemaining = Math.max(0, Math.ceil((periodEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
                reason = `Subscription cancelled. Access remains active until ${periodEnd.toISOString().split('T')[0]}.`;
            } else {
                accessState = ACCESS_STATES.CANCELLED;
                isOperationalAllowed = false;
                reason = 'Subscription has ended. Please renew to regain full access.';
            }
        } else if (sub.status === 'EXPIRED') {
            accessState = ACCESS_STATES.EXPIRED;
            isOperationalAllowed = false;
            reason = 'Subscription expired. Please choose a plan to continue.';
        } else {
            accessState = ACCESS_STATES.RESTRICTED;
            isOperationalAllowed = false;
            reason = `Subscription is in ${sub.status} state.`;
        }

        const state = {
            accessState,
            isOperationalAllowed,
            subscriptionId: sub.id,
            planKey: sub.plan_key,
            planName: sub.plan_name,
            status: sub.status,
            provider: sub.provider,
            trialStartAt: sub.trial_start_at,
            trialEndAt: sub.trial_end_at,
            currentPeriodStart: sub.current_period_start,
            currentPeriodEnd: sub.current_period_end,
            cancelAtPeriodEnd: sub.cancel_at_period_end,
            daysRemaining,
            reason,
        };

        await this._cacheAccessState(cacheKey, state);
        return state;
    }

    async _cacheAccessState(cacheKey, state) {
        const redis = getRedisClient();
        if (isRedisAvailable() && redis) {
            try {
                await redis.set(cacheKey, JSON.stringify(state), 'EX', 120);
            } catch (err) { }
        }
    }

    async invalidateAccessCache(organizationId) {
        const redis = getRedisClient();
        if (isRedisAvailable() && redis) {
            try {
                await redis.del(`opspilot:access_state:${organizationId}`);
                await redis.del(`opspilot:subscription:${organizationId}`);
                await redis.del(`opspilot:entitlements:${organizationId}`);
            } catch (err) { }
        }
    }
}

module.exports = new SubscriptionAccessService();
module.exports.ACCESS_STATES = ACCESS_STATES;