const db = require('../db');
const warrantyService = require('../services/warrantyService');
const amcService = require('../services/amcService');
const eventBus = require('../services/eventBus');
const logger = require('../utils/logger');

class AutomationScheduler {
    constructor() {
        this.intervalHandle = null;
        this.recoveryIntervalHandle = null;
        this.isStopped = false;
        this.isRunning = false;
        this.isRecoveryRunning = false;
        this._activeRuns = new Set();
        this.lastError = null;
        this.lastRecoveryError = null;
    }

    start(intervalMs = 6 * 60 * 60 * 1000, recoveryIntervalMs = 60 * 1000) {
        this.isStopped = false;

        this.triggerRun('initial');
        this.intervalHandle = setInterval(() => {
            this.triggerRun('periodic');
        }, intervalMs);

        if (this.intervalHandle && typeof this.intervalHandle.unref === 'function') {
            this.intervalHandle.unref();
        }

        this.triggerRecoveryRun('initial');
        this.recoveryIntervalHandle = setInterval(() => {
            this.triggerRecoveryRun('periodic');
        }, recoveryIntervalMs);

        if (this.recoveryIntervalHandle && typeof this.recoveryIntervalHandle.unref === 'function') {
            this.recoveryIntervalHandle.unref();
        }
    }

    triggerRun(triggerType = 'periodic') {
        if (this.isStopped) {
            return null;
        }

        if (this.isRunning) {
            return null;
        }

        this.isRunning = true;
        let runResolver;
        const trackingPromise = new Promise((resolve) => {
            runResolver = resolve;
        });

        const runPromise = trackingPromise.finally(() => {
            this.isRunning = false;
            this._activeRuns.delete(runPromise);
        });
        this._activeRuns.add(runPromise);

        (async () => {
            try {
                await this.runAllChecks();
                this.lastError = null;
            } catch (e) {
                this.lastError = e;
                logger.error(`[AutomationScheduler] Error running automation checks: ${e.message}`, e);
            } finally {
                runResolver();
            }
        })();

        return runPromise;
    }

    triggerRecoveryRun(triggerType = 'periodic') {
        if (this.isStopped) {
            return null;
        }

        if (this.isRecoveryRunning) {
            return null;
        }

        this.isRecoveryRunning = true;
        let runResolver;
        const trackingPromise = new Promise((resolve) => {
            runResolver = resolve;
        });

        const runPromise = trackingPromise.finally(() => {
            this.isRecoveryRunning = false;
            this._activeRuns.delete(runPromise);
        });
        this._activeRuns.add(runPromise);

        (async () => {
            try {
                await this.runNotificationRecovery();
                this.lastRecoveryError = null;
            } catch (e) {
                this.lastRecoveryError = e;
            } finally {
                runResolver();
            }
        })();

        return runPromise;
    }

    async runNotificationRecovery() {
        const queueService = require('./queueService');
        const stagedCount = await eventBus.sweepStagedEvents();
        const pendingCount = await queueService.sweepPendingDeliveries();
        return { stagedCount, pendingCount };
    }

    async drain() {
        while (this._activeRuns.size > 0) {
            await Promise.all(Array.from(this._activeRuns));
        }
    }

    async stop() {
        this.isStopped = true;
        if (this.intervalHandle) {
            clearInterval(this.intervalHandle);
            this.intervalHandle = null;
        }
        if (this.recoveryIntervalHandle) {
            clearInterval(this.recoveryIntervalHandle);
            this.recoveryIntervalHandle = null;
        }
        await this.drain();
    }

    async runAllChecks() {
        const results = await Promise.allSettled([
            this.checkPaymentDueReminders(),
            warrantyService.checkExpiringWarranties(),
            amcService.checkExpiringAmcs(),
            this.checkSubscriptionLifecycleReminders(),
            this.runNotificationRecovery(),
        ]);

        const rejected = results.filter((r) => r.status === 'rejected');
        if (rejected.length > 0) {
            const checkNames = ['paymentDue', 'warranty', 'amc', 'subscription', 'notificationRecovery'];
            results.forEach((r, idx) => {
                if (r.status === 'rejected') {
                    logger.error(`[AutomationScheduler] Sub-check "${checkNames[idx] || idx}" failed:`, r.reason?.message || r.reason);
                }
            });
            const firstError = rejected[0].reason;
            throw (firstError instanceof Error ? firstError : new Error(String(firstError)));
        }
    }

    async checkPaymentDueReminders() {
        const daysIntervals = [7, 1, 0];

        for (const days of daysIntervals) {
            const query = `
                SELECT 
                    i.*,
                    c.name as customer_name,
                    c.phone as customer_phone,
                    c.email as customer_email,
                    o.name as business_name
                FROM invoices i
                JOIN customers c ON i.customer_id = c.id
                JOIN organizations o ON i.organization_id = o.id
                WHERE i.status IN ('ISSUED', 'PARTIALLY_PAID', 'OVERDUE')
                    AND i.due_date = CURRENT_DATE + ($1 || ' days')::interval
            `;

            const res = await db.query(query, [days]);
            for (const inv of res.rows) {
                eventBus.emitEvent('PAYMENT_DUE', {
                    organizationId: inv.organization_id,
                    entityType: 'INVOICE',
                    entityId: inv.id,
                    customerId: inv.customer_id,
                    invoiceId: inv.id,
                    metadata: {
                        daysBeforeDue: days,
                        invoiceNumber: inv.invoice_number,
                        amountDue: inv.balance_amount || inv.total_amount,
                    },
                    context: {
                        customer: {
                            name: inv.customer_name || 'Valued Customer',
                            phone: inv.customer_phone,
                            email: inv.customer_email,
                        },
                        invoice: {
                            number: inv.invoice_number,
                            amount_due: `₹${parseFloat(inv.balance_amount || inv.total_amount).toFixed(2)}`,
                        },
                        business: {
                            name: inv.business_name,
                        },
                    },
                });
            }
        }
    }

    async checkSubscriptionLifecycleReminders() {
        const now = new Date();
        const trialCheckQuery = `
            SELECT s.id, s.organization_id, s.trial_end_at, o.name as org_name,
                u.id as owner_user_id, u.email as owner_email, u.full_name as owner_name
            FROM subscriptions s
            JOIN organizations o ON o.id = s.organization_id
            JOIN users u ON u.organization_id = o.id AND u.role = 'OWNER'
            WHERE s.status = 'TRIALING'
                AND s.trial_end_at > NOW()
                AND s.trial_end_at <= NOW() + interval '3 days'
        `;
        const trialRes = await db.query(trialCheckQuery);

        for (const row of trialRes.rows) {
            const daysLeft = Math.max(0, Math.ceil((new Date(row.trial_end_at) - now) / (1000 * 60 * 60 * 24)));
            const title = daysLeft <= 1 ? 'Trial Ending Tomorrow' : `Trial Ends in ${daysLeft} Days`;
            const msg = `Your 7-day free trial ends in ${daysLeft} day(s). Choose a plan to prevent service interruption.`;

            await db.query(
                `INSERT INTO in_app_notifications (organization_id, user_id, type, title, message, entity_type, entity_id)
                VALUES ($1, $2, 'WARNING', $3, $4, 'SUBSCRIPTION', $5)`,
                [row.organization_id, row.owner_user_id, title, msg, row.id]
            );
        }
    }
}

const schedulerInstance = new AutomationScheduler();
schedulerInstance.AutomationScheduler = AutomationScheduler;
module.exports = schedulerInstance;