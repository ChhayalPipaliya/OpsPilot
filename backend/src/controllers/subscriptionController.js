const subscriptionBillingService = require('../services/subscriptionBillingService');
const planLimitService = require('../services/planLimitService');
const { query } = require('../config/db');
const apiResponse = require('../utils/apiResponse');
const { ValidationError, AuthorizationError } = require('../utils/errors');

class SubscriptionController {
    async getPlans(req, res, next) {
        try {
            const plansRes = await query(
                `SELECT id, key, name, description, monthly_price, yearly_price, currency, trial_days, sort_order
                FROM plans
                WHERE is_active = true AND is_public = true
                ORDER BY sort_order ASC`
            );

            const limitsRes = await query(
                `SELECT plan_id, feature_key, limit_value, is_enabled
                FROM plan_limits
                ORDER BY feature_key ASC`
            );

            const limitsByPlan = {};
            limitsRes.rows.forEach((l) => {
                if (!limitsByPlan[l.plan_id]) limitsByPlan[l.plan_id] = {};
                limitsByPlan[l.plan_id][l.feature_key] = {
                    limitValue: l.limit_value !== null ? parseInt(l.limit_value, 10) : null,
                    isEnabled: l.is_enabled,
                };
            });

            const data = plansRes.rows.map((p) => ({
                id: p.id,
                key: p.key,
                name: p.name,
                description: p.description,
                monthlyPrice: parseFloat(p.monthly_price),
                yearlyPrice: p.yearly_price ? parseFloat(p.yearly_price) : null,
                currency: p.currency,
                trialDays: p.trial_days,
                features: limitsByPlan[p.id] || {},
            }));

            return apiResponse.success(res, 'SaaS plans retrieved successfully', data);
        } catch (err) {
            next(err);
        }
    }

    async getCurrentSubscription(req, res, next) {
        try {
            const sub = await subscriptionBillingService.getCurrentSubscription(req.user.organizationId);
            return apiResponse.success(res, 'Current subscription retrieved successfully', sub);
        } catch (err) {
            next(err);
        }
    }

    async createSubscription(req, res, next) {
        try {
            const { planKey, billingInterval = 'monthly' } = req.body;
            if (!planKey) throw new ValidationError('planKey is required.');

            const result = await subscriptionBillingService.createSubscription({
                organizationId: req.user.organizationId,
                planKey,
                billingInterval,
            });

            return apiResponse.created(res, 'Subscription created successfully', result);
        } catch (err) {
            next(err);
        }
    }

    async changePlan(req, res, next) {
        try {
            const { planKey, billingInterval = 'monthly' } = req.body;
            if (!planKey) throw new ValidationError('planKey is required.');

            const result = await subscriptionBillingService.changePlan({
                organizationId: req.user.organizationId,
                planKey,
                billingInterval,
            });

            return apiResponse.success(res, 'Plan changed successfully', result);
        } catch (err) {
            next(err);
        }
    }

    async cancelSubscription(req, res, next) {
        try {
            const { cancelAtPeriodEnd = true } = req.body;
            const result = await subscriptionBillingService.cancelSubscription({
                organizationId: req.user.organizationId,
                cancelAtPeriodEnd,
            });

            return apiResponse.success(res, 'Subscription cancelled successfully', result);
        } catch (err) {
            next(err);
        }
    }

    async resumeSubscription(req, res, next) {
        try {
            const result = await subscriptionBillingService.resumeSubscription({
                organizationId: req.user.organizationId,
            });

            return apiResponse.success(res, 'Subscription resumed successfully', result);
        } catch (err) {
            next(err);
        }
    }

    async getUsage(req, res, next) {
        try {
            const [usage, planInfo] = await Promise.all([
                planLimitService.getUsage(req.user.organizationId),
                planLimitService.getOrganizationPlan(req.user.organizationId),
            ]);

            const metrics = [
                { key: 'max_technicians', label: 'Technicians', current: usage.max_technicians, limit: planInfo.limits.max_technicians },
                { key: 'max_users', label: 'Team Members', current: usage.max_users, limit: planInfo.limits.max_users },
                { key: 'max_jobs_per_month', label: 'Jobs this Month', current: usage.max_jobs_per_month, limit: planInfo.limits.max_jobs_per_month },
                { key: 'max_customers', label: 'Active Customers', current: usage.max_customers, limit: planInfo.limits.max_customers },
                { key: 'max_assets', label: 'Active Assets', current: usage.max_assets, limit: planInfo.limits.max_assets },
                { key: 'max_storage_mb', label: 'Storage (MB)', current: usage.max_storage_mb, limit: planInfo.limits.max_storage_mb },
                { key: 'max_monthly_notifications', label: 'Monthly Notifications', current: usage.max_monthly_notifications, limit: planInfo.limits.max_monthly_notifications },
                { key: 'max_active_amc', label: 'Active AMCs', current: usage.max_active_amc, limit: planInfo.limits.max_active_amc },
                { key: 'max_active_warranties', label: 'Active Warranties', current: usage.max_active_warranties, limit: planInfo.limits.max_active_warranties },
            ];

            return apiResponse.success(res, 'Usage details retrieved successfully', {
                planKey: planInfo.planKey,
                planName: planInfo.planName,
                metrics,
                rawUsage: usage,
            });
        } catch (err) {
            next(err);
        }
    }

    async getEntitlements(req, res, next) {
        try {
            const planInfo = await planLimitService.getOrganizationPlan(req.user.organizationId);
            return apiResponse.success(res, 'Organization entitlements retrieved successfully', planInfo);
        } catch (err) {
            next(err);
        }
    }

    async getPayments(req, res, next) {
        try {
            const resData = await query(
                `SELECT id, provider, provider_payment_id, provider_invoice_id, amount, currency, status, paid_at, created_at
                FROM subscription_payments
                WHERE organization_id = $1
                ORDER BY created_at DESC`,
                [req.user.organizationId]
            );

            return apiResponse.success(res, 'Subscription payments retrieved successfully', resData.rows);
        } catch (err) {
            next(err);
        }
    }

    async getInvoices(req, res, next) {
        try {
            const resData = await query(
                `SELECT id, invoice_number, provider_invoice_id, amount, currency, status,
                    billing_period_start, billing_period_end, pdf_url, paid_at, created_at
                FROM subscription_invoices
                WHERE organization_id = $1
                ORDER BY created_at DESC`,
                [req.user.organizationId]
            );

            return apiResponse.success(res, 'Subscription invoices retrieved successfully', resData.rows);
        } catch (err) {
            next(err);
        }
    }

    async handleRazorpayWebhook(req, res, next) {
        try {
            const signature = req.headers['x-razorpay-signature'];
            const eventIdHeader = req.headers['x-razorpay-event-id'];
            const rawBody = req.rawBody || JSON.stringify(req.body);

            const result = await subscriptionBillingService.processWebhook({
                rawBody,
                signature,
                event: req.body,
                eventIdHeader,
            });

            return res.status(200).json({ received: true, ...result });
        } catch (err) {
            next(err);
        }
    }

    async simulateDemoPayment(req, res, next) {
        try {
            if (process.env.NODE_ENV !== 'development' && process.env.NODE_ENV !== 'test') {
                throw new AuthorizationError('Payment simulation endpoints are only allowed in development or test environments.');
            }

            const { type = 'success' } = req.body;
            let result;
            if (type === 'failure') {
                result = await subscriptionBillingService.simulatePaymentFailure(req.user.organizationId);
            } else if (type === 'trial_expired') {
                result = await subscriptionBillingService.simulateTrialExpiry(req.user.organizationId);
            } else {
                result = await subscriptionBillingService.simulatePaymentSuccess(req.user.organizationId);
            }

            return apiResponse.success(res, `Simulated payment ${type} applied`, result);
        } catch (err) {
            next(err);
        }
    }
}

module.exports = new SubscriptionController();