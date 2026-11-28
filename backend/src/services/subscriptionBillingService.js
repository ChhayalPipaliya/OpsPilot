const crypto = require('crypto');
const { getClient, query } = require('../config/db');
const env = require('../config/env');
const logger = require('../utils/logger');
const { ValidationError, ConflictError, NotFoundError, AuthorizationError } = require('../utils/errors');
const subscriptionAccessService = require('./subscriptionAccessService');
const planLimitService = require('./planLimitService');
const subscriptionAuditService = require('./subscriptionAuditService');
const eventBus = require('./eventBus');

const KNOWN_WEBHOOK_EVENTS = new Set([
    'subscription.activated',
    'subscription.resumed',
    'subscription.charged',
    'subscription.cancelled',
    'subscription.completed',
    'payment.failed',
]);

class SubscriptionBillingService {
    constructor() {
        this.keyId = env.RAZORPAY_SUBSCRIPTION.KEY_ID;
        this.keySecret = env.RAZORPAY_SUBSCRIPTION.KEY_SECRET;
        this.webhookSecret = env.RAZORPAY_SUBSCRIPTION.WEBHOOK_SECRET;
        this._isDemoMode = undefined;
    }

    get isDemoMode() {
        if (process.env.NODE_ENV === 'production') {
            return false;
        }
        if (this._isDemoMode !== undefined) {
            return Boolean(this._isDemoMode);
        }
        return process.env.DEMO_SUBSCRIPTION_MODE === 'true';
    }

    set isDemoMode(val) {
        this._isDemoMode = val;
    }

    verifyWebhookSignature(rawBody, signature, secret = this.webhookSecret) {
        if (!rawBody || !signature || !secret) {
            return false;
        }

        try {
            const bodyBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8');
            const expectedSignature = crypto
                .createHmac('sha256', secret)
                .update(bodyBuffer)
                .digest('hex');

            if (signature.length !== expectedSignature.length) {
                return false;
            }

            return crypto.timingSafeEqual(
                Buffer.from(signature, 'hex'),
                Buffer.from(expectedSignature, 'hex')
            );
        } catch (err) {
            return false;
        }
    }

    generateWebhookSignature(rawBody, secret = this.webhookSecret) {
        const bodyBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8');
        return crypto.createHmac('sha256', secret).update(bodyBuffer).digest('hex');
    }

    async getCurrentSubscription(organizationId) {
        const res = await query(
            `SELECT s.*,
                p.key as plan_key,
                p.name as plan_name,
                p.description as plan_description,
                p.monthly_price,
                p.yearly_price
            FROM subscriptions s
            JOIN plans p ON p.id = s.plan_id
            WHERE s.organization_id = $1
            ORDER BY s.created_at DESC
            LIMIT 1`,
            [organizationId]
        );

        if (res.rows.length === 0) {
            return null;
        }

        const sub = res.rows[0];
        const access = await subscriptionAccessService.getAccessState(organizationId);

        return {
            id: sub.id,
            organizationId: sub.organization_id,
            planId: sub.plan_id,
            planKey: sub.plan_key,
            planName: sub.plan_name,
            planDescription: sub.plan_description,
            provider: sub.provider,
            providerSubscriptionId: sub.provider_subscription_id,
            status: sub.status,
            accessState: access.accessState,
            billingInterval: sub.billing_interval,
            amount: parseFloat(sub.amount),
            currency: sub.currency,
            trialStartAt: sub.trial_start_at,
            trialEndAt: sub.trial_end_at,
            currentPeriodStart: sub.current_period_start,
            currentPeriodEnd: sub.current_period_end,
            gracePeriodEndAt: sub.grace_period_end_at,
            cancelAtPeriodEnd: sub.cancel_at_period_end,
            cancelledAt: sub.cancelled_at,
            daysRemaining: access.daysRemaining,
            isDemo: sub.provider === 'DEMO',
            createdAt: sub.created_at,
        };
    }

    async createSubscription({ organizationId, planKey, billingInterval = 'monthly' }) {
        if (!['monthly', 'yearly'].includes(billingInterval)) {
            throw new ValidationError("Billing interval must be 'monthly' or 'yearly'.");
        }

        const planRes = await query(
            `SELECT * FROM plans WHERE key = $1 AND is_active = true LIMIT 1`,
            [planKey.toLowerCase()]
        );

        if (planRes.rows.length === 0) {
            throw new NotFoundError(`Plan '${planKey}' not found or inactive.`);
        }

        const plan = planRes.rows[0];
        const amount = billingInterval === 'yearly' && plan.yearly_price ? plan.yearly_price : plan.monthly_price;

        const activeSubRes = await query(
            `SELECT id, status, plan_id FROM subscriptions
            WHERE organization_id = $1 AND status IN ('ACTIVE', 'TRIALING')
            LIMIT 1`,
            [organizationId]
        );

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const now = new Date();
            const periodDays = billingInterval === 'yearly' ? 365 : 30;
            const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000);

            let providerSubscriptionId = null;
            let provider = 'RAZORPAY';

            if (this.isDemoMode) {
                provider = 'DEMO';
                providerSubscriptionId = `sub_demo_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
            } else {
                providerSubscriptionId = `sub_rzp_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
            }

            let subscriptionId;
            if (activeSubRes.rows.length > 0 && activeSubRes.rows[0].status === 'TRIALING') {
                const updateRes = await client.query(
                    `UPDATE subscriptions
                    SET plan_id = $1,
                        provider = $2,
                        provider_subscription_id = $3,
                        status = 'ACTIVE',
                        billing_interval = $4,
                        amount = $5,
                        current_period_start = $6,
                        current_period_end = $7,
                        cancel_at_period_end = false,
                        cancelled_at = NULL,
                        updated_at = NOW()
                    WHERE id = $8
                    RETURNING id`,
                    [ plan.id, provider, providerSubscriptionId, billingInterval, amount, now, periodEnd, activeSubRes.rows[0].id]
                );
                subscriptionId = updateRes.rows[0].id;
            } else {
                await client.query(
                    `UPDATE subscriptions SET status = 'EXPIRED', updated_at = NOW()
                    WHERE organization_id = $1 AND status IN ('TRIALING', 'ACTIVE', 'PAST_DUE')`,
                    [organizationId]
                );

                const insertRes = await client.query(
                    `INSERT INTO subscriptions (
                        organization_id, plan_id, provider, provider_subscription_id,
                        status, billing_interval, amount, currency,
                        current_period_start, current_period_end, cancel_at_period_end
                    ) VALUES ($1, $2, $3, $4, 'ACTIVE', $5, $6, $7, $8, $9, false)
                    RETURNING id`,
                    [ organizationId, plan.id, provider, providerSubscriptionId, billingInterval, amount, plan.currency || 'INR', now, periodEnd ]
                );
                subscriptionId = insertRes.rows[0].id;
            }

            const paymentId = `pay_sub_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
            await client.query(
                `INSERT INTO subscription_payments (
                    organization_id, subscription_id, provider, provider_payment_id,
                    amount, currency, status, paid_at
                ) VALUES ($1, $2, $3, $4, $5, $6, 'CAPTURED', NOW())`,
                [organizationId, subscriptionId, provider, paymentId, amount, plan.currency || 'INR']
            );

            const invoiceNumber = `OPS-INV-${Date.now().toString().slice(-6)}`;
            await client.query(
                `INSERT INTO subscription_invoices (
                    organization_id, subscription_id, invoice_number,
                    amount, currency, status, billing_period_start, billing_period_end, paid_at
                ) VALUES ($1, $2, $3, $4, $5, 'PAID', $6, $7, NOW())`,
                [organizationId, subscriptionId, invoiceNumber, amount, plan.currency || 'INR', now, periodEnd]
            );

            await client.query('COMMIT');
            await planLimitService.invalidateCache(organizationId);
            await subscriptionAccessService.invalidateAccessCache(organizationId);

            await subscriptionAuditService.logEvent({
                organizationId,
                subscriptionId,
                provider,
                providerEventId: `evt_${Date.now()}_sub_created`,
                eventType: 'subscription.activated',
            });

            return {
                subscriptionId,
                planKey: plan.key,
                planName: plan.name,
                amount: parseFloat(amount),
                currency: plan.currency || 'INR',
                billingInterval,
                status: 'ACTIVE',
                provider,
                isDemo: provider === 'DEMO',
                currentPeriodStart: now,
                currentPeriodEnd: periodEnd,
            };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async changePlan({ organizationId, planKey, billingInterval = 'monthly' }) {
        const planRes = await query(
            `SELECT * FROM plans WHERE key = $1 AND is_active = true LIMIT 1`,
            [planKey.toLowerCase()]
        );

        if (planRes.rows.length === 0) {
            throw new NotFoundError(`Target plan '${planKey}' not found.`);
        }

        const newPlan = planRes.rows[0];
        const currentSub = await this.getCurrentSubscription(organizationId);
        if (!currentSub) {
            return this.createSubscription({ organizationId, planKey, billingInterval });
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const amount = billingInterval === 'yearly' && newPlan.yearly_price ? newPlan.yearly_price : newPlan.monthly_price;
            const isUpgrade = parseFloat(amount) >= parseFloat(currentSub.amount);
            const now = new Date();
            const periodDays = billingInterval === 'yearly' ? 365 : 30;
            const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000);

            await client.query(
                `UPDATE subscriptions
                SET plan_id = $1,
                    amount = $2,
                    billing_interval = $3,
                    status = 'ACTIVE',
                    current_period_start = $4,
                    current_period_end = $5,
                    cancel_at_period_end = false,
                    cancelled_at = NULL,
                    updated_at = NOW()
                WHERE id = $6`,
                [newPlan.id, amount, billingInterval, now, periodEnd, currentSub.id]
            );

            const paymentId = `pay_change_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
            await client.query(
                `INSERT INTO subscription_payments (
                    organization_id, subscription_id, provider, provider_payment_id,
                    amount, currency, status, paid_at
                ) VALUES ($1, $2, $3, $4, $5, $6, 'CAPTURED', NOW())`,
                [organizationId, currentSub.id, currentSub.provider, paymentId, amount, newPlan.currency || 'INR']
            );

            const invoiceNumber = `OPS-INV-${Date.now().toString().slice(-6)}`;
            await client.query(
                `INSERT INTO subscription_invoices (
                    organization_id, subscription_id, invoice_number,
                    amount, currency, status, billing_period_start, billing_period_end, paid_at
                ) VALUES ($1, $2, $3, $4, $5, 'PAID', $6, $7, NOW())`,
                [organizationId, currentSub.id, invoiceNumber, amount, newPlan.currency || 'INR', now, periodEnd]
            );

            await client.query('COMMIT');
            await planLimitService.invalidateCache(organizationId);
            await subscriptionAccessService.invalidateAccessCache(organizationId);

            const eventType = isUpgrade ? 'subscription.upgraded' : 'subscription.downgraded';
            await subscriptionAuditService.logEvent({
                organizationId,
                subscriptionId: currentSub.id,
                provider: currentSub.provider,
                providerEventId: `evt_${Date.now()}_${eventType.replace('.', '_')}`,
                eventType,
            });

            return {
                success: true,
                action: isUpgrade ? 'UPGRADE' : 'DOWNGRADE',
                newPlanKey: newPlan.key,
                newPlanName: newPlan.name,
                amount: parseFloat(amount),
                billingInterval,
                currentPeriodEnd: periodEnd,
            };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async cancelSubscription({ organizationId, cancelAtPeriodEnd = true }) {
        const currentSub = await this.getCurrentSubscription(organizationId);
        if (!currentSub) {
            throw new NotFoundError('No active subscription found to cancel.');
        }

        const now = new Date();
        const newStatus = cancelAtPeriodEnd ? 'ACTIVE' : 'CANCELLED';

        await query(
            `UPDATE subscriptions
            SET cancel_at_period_end = $1,
                cancelled_at = $2,
                status = $3,
                updated_at = NOW()
            WHERE id = $4`,
            [cancelAtPeriodEnd, now, newStatus, currentSub.id]
        );

        await planLimitService.invalidateCache(organizationId);
        await subscriptionAccessService.invalidateAccessCache(organizationId);
        await subscriptionAuditService.logEvent({
            organizationId,
            subscriptionId: currentSub.id,
            provider: currentSub.provider,
            providerEventId: `evt_${Date.now()}_sub_cancelled`,
            eventType: 'subscription.cancelled',
        });

        return {
            success: true,
            cancelAtPeriodEnd,
            cancelledAt: now,
            status: newStatus,
            effectiveEndDate: currentSub.currentPeriodEnd,
        };
    }

    async resumeSubscription({ organizationId }) {
        const currentSub = await this.getCurrentSubscription(organizationId);
        if (!currentSub) {
            throw new NotFoundError('No subscription found to resume.');
        }

        await query(
            `UPDATE subscriptions
            SET cancel_at_period_end = false,
                cancelled_at = NULL,
                status = 'ACTIVE',
                updated_at = NOW()
            WHERE id = $1`,
            [currentSub.id]
        );

        await planLimitService.invalidateCache(organizationId);
        await subscriptionAccessService.invalidateAccessCache(organizationId);
        await subscriptionAuditService.logEvent({
            organizationId,
            subscriptionId: currentSub.id,
            provider: currentSub.provider,
            providerEventId: `evt_${Date.now()}_sub_resumed`,
            eventType: 'subscription.resumed',
        });

        return {
            success: true,
            status: 'ACTIVE',
            cancelAtPeriodEnd: false,
        };
    }

    async processWebhook({ rawBody, signature, event, eventIdHeader }) {
        const isValid = this.verifyWebhookSignature(rawBody, signature);
        if (!isValid) {
            throw new ValidationError('Invalid webhook signature.');
        }

        const rawBodyString = typeof rawBody === 'string' ? rawBody : (rawBody ? JSON.stringify(rawBody) : JSON.stringify(event || {}));
        const payloadHash = crypto.createHash('sha256').update(rawBodyString).digest('hex');
        const providerEventId = eventIdHeader || event?.id || `hash_${payloadHash}`;
        const eventType = event?.event;

        if (!eventType || !KNOWN_WEBHOOK_EVENTS.has(eventType)) {
            logger.info(`[SubscriptionBillingService] Unknown or missing webhook event type '${eventType}' ignored.`);
            return { ignored: true, reason: 'unknown_event_type', eventType: eventType || null };
        }

        const client = await getClient();
        try {
            await client.query('BEGIN');

            const subscriptionEntity = event?.payload?.subscription?.entity || {};
            const paymentEntity = event?.payload?.payment?.entity || {};
            const providerSubId = subscriptionEntity.id || paymentEntity.subscription_id;

            let subRecord = null;
            if (providerSubId) {
                const subRes = await client.query(
                    `SELECT id, organization_id, plan_id, status FROM subscriptions WHERE provider_subscription_id = $1 LIMIT 1`,
                    [providerSubId]
                );
                if (subRes.rows.length > 0) {
                    subRecord = subRes.rows[0];
                }
            }

            if (!subRecord) {
                await client.query(
                    `INSERT INTO subscription_events (
                        organization_id, subscription_id, provider, provider_event_id,
                        event_type, status, payload_hash, processed_at
                    ) VALUES (NULL, NULL, 'RAZORPAY', $1, $2, 'UNMATCHED', $3, NOW())
                    ON CONFLICT (provider_event_id) DO NOTHING`,
                    [providerEventId, eventType, payloadHash]
                );
                await client.query('COMMIT');
                logger.info(`[SubscriptionBillingService] Unmatched webhook ${providerEventId} for provider subscription '${providerSubId}' recorded with status UNMATCHED.`);
                return { success: true, unmatched: true };
            }

            const orgId = subRecord.organization_id;
            const insertEventRes = await client.query(
                `INSERT INTO subscription_events (
                    organization_id, subscription_id, provider, provider_event_id,
                    event_type, status, payload_hash, processed_at
                ) VALUES ($1, $2, 'RAZORPAY', $3, $4, 'PROCESSING', $5, NOW())
                ON CONFLICT (provider_event_id) DO NOTHING
                RETURNING id`,
                [orgId, subRecord.id, providerEventId, eventType, payloadHash]
            );

            if (insertEventRes.rows.length === 0) {
                await client.query('COMMIT');
                logger.info(`[SubscriptionBillingService] Duplicate webhook ${providerEventId} ignored.`);
                return { duplicate: true, eventId: providerEventId };
            }

            if (['subscription.activated', 'subscription.resumed'].includes(eventType)) {
                await client.query(
                    `UPDATE subscriptions
                    SET status = 'ACTIVE',
                        cancel_at_period_end = false,
                        cancelled_at = NULL,
                        updated_at = NOW()
                    WHERE organization_id = $1`,
                    [orgId]
                );
            } else if (eventType === 'subscription.charged') {
                if (paymentEntity.amount === undefined || paymentEntity.amount === null || isNaN(Number(paymentEntity.amount)) || Number(paymentEntity.amount) <= 0) {
                    logger.warn(`[SubscriptionBillingService] subscription.charged event ${providerEventId} ignored: missing or invalid payment amount.`);
                    await client.query('ROLLBACK');
                    return { ignored: true, reason: 'missing_payment_amount', eventId: providerEventId };
                }

                const now = new Date();
                const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
                await client.query(
                    `UPDATE subscriptions
                    SET status = 'ACTIVE',
                        current_period_start = $1,
                        current_period_end = $2,
                        updated_at = NOW()
                    WHERE organization_id = $3`,
                    [now, periodEnd, orgId]
                );

                const amount = Number(paymentEntity.amount) / 100;
                await client.query(
                    `INSERT INTO subscription_payments (
                        organization_id, subscription_id, provider, provider_payment_id,
                        amount, currency, status, paid_at
                    ) VALUES ($1, $2, 'RAZORPAY', $3, $4, 'INR', 'CAPTURED', NOW())`,
                    [orgId, subRecord.id, paymentEntity.id || `pay_${Date.now()}`, amount]
                );

                const invNumber = `OPS-INV-${Date.now().toString().slice(-6)}`;
                await client.query(
                    `INSERT INTO subscription_invoices (
                        organization_id, subscription_id, invoice_number,
                        amount, currency, status, billing_period_start, billing_period_end, paid_at
                    ) VALUES ($1, $2, $3, $4, 'INR', 'PAID', $5, $6, NOW())`,
                    [orgId, subRecord.id, invNumber, amount, now, periodEnd]
                );
            } else if (['subscription.cancelled', 'subscription.completed'].includes(eventType)) {
                await client.query(
                    `UPDATE subscriptions
                    SET status = 'CANCELLED',
                        cancelled_at = NOW(),
                        updated_at = NOW()
                    WHERE organization_id = $1`,
                    [orgId]
                );
            } else if (eventType === 'payment.failed') {
                const graceEnd = new Date(Date.now() + (env.SUBSCRIPTION.GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000));
                await client.query(
                    `UPDATE subscriptions
                    SET status = 'PAST_DUE',
                        grace_period_end_at = $1,
                        updated_at = NOW()
                    WHERE organization_id = $2`,
                    [graceEnd, orgId]
                );
            }

            await client.query(
                `UPDATE subscription_events SET status = 'PROCESSED' WHERE id = $1`,
                [insertEventRes.rows[0].id]
            );

            await client.query('COMMIT');
            await planLimitService.invalidateCache(orgId);
            await subscriptionAccessService.invalidateAccessCache(orgId);

            return { success: true, processed: true, eventId: providerEventId };
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    }

    async simulatePaymentSuccess(organizationId) {
        const currentSub = await this.getCurrentSubscription(organizationId);
        if (!currentSub) throw new NotFoundError('No subscription found.');

        const now = new Date();
        const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        await query(
            `UPDATE subscriptions
            SET status = 'ACTIVE',
                grace_period_end_at = NULL,
                current_period_start = $1,
                current_period_end = $2,
                updated_at = NOW()
            WHERE id = $3`,
            [now, periodEnd, currentSub.id]
        );

        const paymentId = `pay_demo_${Date.now()}`;
        await query(
            `INSERT INTO subscription_payments (
                organization_id, subscription_id, provider, provider_payment_id,
                amount, currency, status, paid_at
            ) VALUES ($1, $2, 'DEMO', $3, $4, 'INR', 'CAPTURED', NOW())`,
            [organizationId, currentSub.id, paymentId, currentSub.amount]
        );

        await planLimitService.invalidateCache(organizationId);
        await subscriptionAccessService.invalidateAccessCache(organizationId);
        return { success: true, status: 'ACTIVE', currentPeriodEnd: periodEnd };
    }

    async simulatePaymentFailure(organizationId) {
        const currentSub = await this.getCurrentSubscription(organizationId);
        if (!currentSub) throw new NotFoundError('No subscription found.');

        const graceEnd = new Date(Date.now() + (env.SUBSCRIPTION.GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000));
        await query(
            `UPDATE subscriptions
            SET status = 'PAST_DUE',
                grace_period_end_at = $1,
                updated_at = NOW()
            WHERE id = $2`,
            [graceEnd, currentSub.id]
        );

        await planLimitService.invalidateCache(organizationId);
        await subscriptionAccessService.invalidateAccessCache(organizationId);
        return { success: true, status: 'PAST_DUE', gracePeriodEndAt: graceEnd };
    }

    async simulateTrialExpiry(organizationId) {
        const currentSub = await this.getCurrentSubscription(organizationId);
        if (!currentSub) throw new NotFoundError('No subscription found.');

        const pastDate = new Date(Date.now() - 1000 * 60 * 60);
        await query(
            `UPDATE subscriptions
            SET status = 'EXPIRED',
                trial_end_at = $1,
                updated_at = NOW()
            WHERE id = $2`,
            [pastDate, currentSub.id]
        );

        await planLimitService.invalidateCache(organizationId);
        await subscriptionAccessService.invalidateAccessCache(organizationId);
        return { success: true, status: 'EXPIRED' };
    }
}

module.exports = new SubscriptionBillingService();