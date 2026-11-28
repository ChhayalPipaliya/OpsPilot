const { Queue, Worker } = require('bullmq');
const env = require('../config/env');
const db = require('../db');
const providerResolver = require('../services/providers/providerResolver');
const logger = require('../utils/logger');

const NOTIFICATIONS_QUEUE_NAME = 'opspilot:notifications';
const REMINDERS_QUEUE_NAME = 'opspilot:reminders';
const WHATSAPP_INBOUND_QUEUE_NAME = 'opspilot:whatsapp-inbound';

const redisConnection = {
    host: env.REDIS.HOST,
    port: env.REDIS.PORT,
    password: env.REDIS.PASSWORD || undefined,
    maxRetriesPerRequest: null,
};

let notificationsQueue = null;
let remindersQueue = null;
let whatsappInboundQueue = null;
let notificationWorker = null;
let reminderWorker = null;
let whatsappInboundWorker = null;
let isQueueOperational = false;

const inMemoryFallbackQueue = [];
const isQuietHoursActive = (orgSettings = {}) => {
    if (!orgSettings.quiet_hours_enabled) return false;

    const tz = orgSettings.timezone || 'Asia/Kolkata';
    const now = new Date();

    try {
        const timeString = new Intl.DateTimeFormat('en-US', {
            timeZone: tz,
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
        }).format(now);

        const [curHour, curMin] = timeString.split(':').map(Number);
        const curTotal = curHour * 60 + curMin;
        const [startHour, startMin] = (orgSettings.quiet_hours_start || '21:00').split(':').map(Number);
        const startTotal = startHour * 60 + startMin;
        const [endHour, endMin] = (orgSettings.quiet_hours_end || '08:00').split(':').map(Number);
        const endTotal = endHour * 60 + endMin;

        if (startTotal > endTotal) {
            return curTotal >= startTotal || curTotal < endTotal;
        } else {
            return curTotal >= startTotal && curTotal < endTotal;
        }
    } catch (err) {
        return false;
    }
};

const processNotificationJob = async (data) => {
    const { deliveryId, organizationId, channel, recipient, subject, body, metadata = {}, attempt = 1 } = data;
    const delRes = await db.query(
        `SELECT * FROM notification_deliveries WHERE id = $1 AND organization_id = $2`,
        [deliveryId, organizationId]
    );

    if (delRes.rows.length === 0) {
        return;
    }

    const delivery = delRes.rows[0];
    if (['DELIVERED', 'SENT', 'CANCELLED'].includes(delivery.status)) {
        return;
    }

    if (metadata.isCustomerFacing && metadata.eventKey !== 'CUSTOMER_APPROVAL_REQUESTED') {
        const orgRes = await db.query(
            `SELECT quiet_hours_enabled, quiet_hours_start, quiet_hours_end, timezone FROM organizations WHERE id = $1`,
            [organizationId]
        );
        if (orgRes.rows.length > 0 && isQuietHoursActive(orgRes.rows[0])) {
            return { deferred: true, reason: 'QUIET_HOURS' };
        }
    }

    await db.query(
        `UPDATE notification_deliveries
        SET status = 'PROCESSING',
            attempt_count = attempt_count + 1,
            last_attempt_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1`,
        [deliveryId]
    );

    try {
        const provider = providerResolver.resolve(channel);
        const result = await provider.send({
            recipient,
            subject,
            body,
            metadata: { ...metadata, organizationId },
        });

        if (result.success) {
            await db.query(
                `UPDATE notification_deliveries
                SET status = $1,
                    provider = $2,
                    provider_message_id = $3,
                    delivered_at = CURRENT_TIMESTAMP,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $4`,
                [result.status || 'DELIVERED', result.provider, result.providerMessageId, deliveryId]
            );
            return result;
        } else {
            throw new Error(result.error || 'Provider dispatch failed');
        }
    } catch (err) {
        const maxAttempts = 3;
        if (attempt < maxAttempts) {
            const nextDelayMs = attempt === 1 ? 30000 : 120000;
            await db.query(
                `UPDATE notification_deliveries
                SET status = 'QUEUED',
                    failure_code = 'RETRYING',
                    failure_message = $1,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $2`,
                [`Attempt ${attempt} error: ${err.message}`, deliveryId]
            );

            if (notificationsQueue && isQueueOperational) {
                await notificationsQueue.add(
                    'dispatch',
                    { ...data, attempt: attempt + 1 },
                    { delay: nextDelayMs }
                );
            }
        } else {
            await db.query(
                `UPDATE notification_deliveries
                SET status = 'FAILED',
                    failed_at = CURRENT_TIMESTAMP,
                    failure_code = 'MAX_RETRIES_EXCEEDED',
                    failure_message = $1,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $2`,
                [`Final failure after ${maxAttempts} attempts: ${err.message}`, deliveryId]
            );
        }
        return { success: false, error: err.message };
    }
};

const initQueues = () => {
    try {
        notificationsQueue = new Queue(NOTIFICATIONS_QUEUE_NAME, {
            connection: redisConnection,
            defaultJobOptions: {
                removeOnComplete: true,
                removeOnFail: false,
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 30000,
                },
            },
        });

        remindersQueue = new Queue(REMINDERS_QUEUE_NAME, {
            connection: redisConnection,
            defaultJobOptions: {
                removeOnComplete: true,
                removeOnFail: false,
            },
        });

        whatsappInboundQueue = new Queue(WHATSAPP_INBOUND_QUEUE_NAME, {
            connection: redisConnection,
            defaultJobOptions: {
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 2000,
                },
                removeOnComplete: true,
                removeOnFail: false,
            },
        });

        notificationWorker = new Worker(
            NOTIFICATIONS_QUEUE_NAME,
            async (job) => {
                return processNotificationJob(job.data);
            },
            {
                connection: redisConnection,
                concurrency: 5,
            }
        );

        whatsappInboundWorker = new Worker(
            WHATSAPP_INBOUND_QUEUE_NAME,
            async (job) => {
                const whatsappWebhookService = require('../services/whatsappWebhookService');
                return whatsappWebhookService.processWebhookEvent(job.data);
            },
            {
                connection: redisConnection,
                concurrency: 5,
            }
        );

        whatsappInboundWorker.on('failed', async (job, err) => {
            const maxAttempts = job?.opts?.attempts || 3;
            const exhausted = (job?.attemptsMade || 0) >= maxAttempts;
            logger.error('[QueueService] WhatsApp inbound job failed', {
                jobId: job?.id,
                attemptsMade: job?.attemptsMade,
                exhausted,
                waMessageId: job?.data?.waMessageId,
                error: err?.message,
            });
            if (exhausted && job?.data?.waMessageId) {
                try {
                    const { query } = require('../config/db');
                    await query(
                        `UPDATE whatsapp_webhook_events
                         SET status = 'FAILED', error_message = $2, updated_at = NOW()
                         WHERE provider_event_id = $1`,
                        [job.data.waMessageId, String(err?.message || 'Dead-lettered after retries').slice(0, 500)]
                    );
                } catch {}
            }
        });

        isQueueOperational = true;
    } catch (err) {
        isQueueOperational = false;
    }
};

const activeFallbackJobs = new Set();

const enqueueNotification = async (jobData, options = {}) => {
    const delayMs = options.delaySeconds ? options.delaySeconds * 1000 : 0;

    if (notificationsQueue && isQueueOperational) {
        try {
            await notificationsQueue.add('dispatch', jobData, { delay: delayMs });
            return { enqueued: true, mode: 'bullmq' };
        } catch (err) {
            logger.warn('[QueueService] BullMQ enqueue failed, falling back to in-memory processing:', err.message);
        }
    }

    let jobResolver;
    const trackingPromise = new Promise((resolve) => {
        jobResolver = resolve;
    });

    const jobPromise = trackingPromise.finally(() => {
        activeFallbackJobs.delete(jobPromise);
    });
    activeFallbackJobs.add(jobPromise);

    const executeJob = async () => {
        try {
            await module.exports.processNotificationJob(jobData);
        } catch (e) {
            logger.error('[QueueFallback] Error processing notification job:', e.message);
        } finally {
            jobResolver();
        }
    };

    if (delayMs > 0) {
        const t = setTimeout(executeJob, Math.min(delayMs, 2000));
        if (t.unref) t.unref();
    } else {
        setImmediate(executeJob);
    }
    return { enqueued: true, mode: 'fallback' };
};

const enqueueWhatsAppWebhookEvent = async (eventData) => {
    if (whatsappInboundQueue && isQueueOperational) {
        try {
            await whatsappInboundQueue.add('inbound', eventData);
            return { enqueued: true, mode: 'bullmq' };
        } catch (err) {
            logger.warn('[QueueService] WhatsApp BullMQ enqueue failed, falling back to in-memory processing:', err.message);
        }
    }

    let jobResolver;
    const trackingPromise = new Promise((resolve) => {
        jobResolver = resolve;
    });
    const jobPromise = trackingPromise.finally(() => {
        activeFallbackJobs.delete(jobPromise);
    });
    activeFallbackJobs.add(jobPromise);

    setImmediate(async () => {
        try {
            const whatsappWebhookService = require('../services/whatsappWebhookService');
            await whatsappWebhookService.processWebhookEvent(eventData);
        } catch (e) {
            logger.error('[QueueFallback] Error processing WhatsApp webhook event:', e.message);
        } finally {
            jobResolver();
        }
    });

    return { enqueued: true, mode: 'fallback' };
};

const drain = async () => {
    while (activeFallbackJobs.size > 0) {
        await Promise.all(Array.from(activeFallbackJobs));
    }
};

const closeQueues = async () => {
    await drain();
    if (notificationWorker) {
        await notificationWorker.close();
        notificationWorker = null;
    }
    if (reminderWorker) {
        await reminderWorker.close();
        reminderWorker = null;
    }
    if (whatsappInboundWorker) {
        await whatsappInboundWorker.close();
        whatsappInboundWorker = null;
    }
    if (notificationsQueue) {
        await notificationsQueue.close();
        notificationsQueue = null;
    }
    if (remindersQueue) {
        await remindersQueue.close();
        remindersQueue = null;
    }
    if (whatsappInboundQueue) {
        await whatsappInboundQueue.close();
        whatsappInboundQueue = null;
    }
    isQueueOperational = false;
};

const sweepPendingDeliveries = async () => {
    try {
        await db.query(
            `UPDATE notification_deliveries
            SET status = 'FAILED',
                failure_code = 'PROCESSING_TIMEOUT',
                failure_message = 'Delivery timed out after exceeding max attempts while in PROCESSING',
                failed_at = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP
            WHERE status = 'PROCESSING'
                AND updated_at < NOW() - INTERVAL '15 minutes'
                AND attempt_count >= 3`
        );

        await db.query(
            `UPDATE notification_deliveries
            SET status = 'QUEUED',
                failure_code = 'LEASE_EXPIRED',
                failure_message = 'Reclaimed stale PROCESSING delivery for retry',
                updated_at = CURRENT_TIMESTAMP
            WHERE status = 'PROCESSING'
                AND updated_at < NOW() - INTERVAL '15 minutes'
                AND attempt_count < 3`
        );

        const pending = await db.query(
            `SELECT nd.id, nd.organization_id, nd.channel, nd.recipient, nd.idempotency_key,
                nt.subject, nt.body, ne.metadata, ne.event_key, ne.entity_type, ne.entity_id
            FROM notification_deliveries nd
            LEFT JOIN notification_templates nt ON nt.id = nd.template_id
            LEFT JOIN notification_events ne ON ne.id = nd.event_id
            WHERE nd.status = 'QUEUED'
               AND (nd.last_attempt_at IS NULL OR nd.last_attempt_at < NOW() - INTERVAL '5 minutes')
               AND nd.created_at > NOW() - INTERVAL '24 hours'
            LIMIT 50`
        );

        let recoveredCount = 0;
        for (const row of pending.rows) {
            await module.exports.processNotificationJob({
                deliveryId: row.id,
                organizationId: row.organization_id,
                channel: row.channel,
                recipient: row.recipient,
                subject: row.subject || '',
                body: row.body || '',
                metadata: {
                    ...(row.metadata || {}),
                    eventKey: row.event_key,
                    entityType: row.entity_type,
                    entityId: row.entity_id,
                    isCustomerFacing: row.channel !== 'IN_APP',
                },
            });
            recoveredCount++;
        }
        return recoveredCount;
    } catch (err) {
        return 0;
    }
};

module.exports = { initQueues, enqueueNotification, enqueueWhatsAppWebhookEvent, processNotificationJob, isQuietHoursActive, closeQueues, drain, sweepPendingDeliveries, NOTIFICATIONS_QUEUE_NAME, REMINDERS_QUEUE_NAME, WHATSAPP_INBOUND_QUEUE_NAME };