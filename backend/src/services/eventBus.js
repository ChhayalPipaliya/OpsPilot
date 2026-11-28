const EventEmitter = require('events');
const db = require('../db');
const templateEngine = require('./templateEngine');
const queueService = require('../jobs/queueService');
const logger = require('../utils/logger');

const NOTIFICATION_EVENTS = {
    JOB_SCHEDULED: 'JOB_SCHEDULED',
    TECHNICIAN_EN_ROUTE: 'TECHNICIAN_EN_ROUTE',
    CUSTOMER_APPROVAL_REQUESTED: 'CUSTOMER_APPROVAL_REQUESTED',
    JOB_COMPLETED: 'JOB_COMPLETED',
    JOB_CANCELLED: 'JOB_CANCELLED',
    JOB_RESCHEDULED: 'JOB_RESCHEDULED',
    PAYMENT_CAPTURED: 'PAYMENT_CAPTURED',
    PAYMENT_FAILED: 'PAYMENT_FAILED',
    PAYMENT_DUE: 'PAYMENT_DUE',
    WARRANTY_EXPIRING: 'WARRANTY_EXPIRING',
    AMC_DUE: 'AMC_DUE',
    REQUEST_DECLINED: 'REQUEST_DECLINED',
};

let _hasIdempotencyIndex = null;
let _lastIndexCheck = 0;

async function checkIdempotencyIndexSupport() {
    const now = Date.now();
    if (_hasIdempotencyIndex === true) {
        return true;
    }
    if (_hasIdempotencyIndex === false && now - _lastIndexCheck < 15000) {
        return false;
    }
    try {
        const res = await db.query(
            `SELECT 1 FROM pg_indexes
            WHERE tablename = 'notification_deliveries'
                AND indexname = 'uq_notification_deliveries_idempotency'
            LIMIT 1`
        );
        _lastIndexCheck = now;
        _hasIdempotencyIndex = res.rows.length > 0;
        return _hasIdempotencyIndex;
    } catch (err) {
        return false;
    }
}

class AppEventBus extends EventEmitter {
    constructor() {
        super();
        this._activePromises = new Set();
        this.setupListeners();
    }

    setupListeners() {
        Object.values(NOTIFICATION_EVENTS).forEach((eventKey) => {
            this.on(eventKey, (payload) => {
                const promise = Promise.resolve()
                    .then(() => this.handleEvent(eventKey, payload))
                    .catch((err) => {
                        logger.error(`[EventBus] Error handling event ${eventKey}: ${err.message}`);
                    })
                    .finally(() => {
                        this._activePromises.delete(promise);
                    });
                this._activePromises.add(promise);
            });
        });
    }

    async drain() {
        while (this._activePromises.size > 0) {
            await Promise.all(Array.from(this._activePromises));
        }
    }

    emitEvent(eventKey, payload) {
        this.emit(eventKey, payload);
    }

    async stageEvent(client, { organizationId, eventKey, entityType, entityId, customerId = null, jobId = null, invoiceId = null, metadata = {} }) {
        if (!organizationId) {
            return null;
        }
        const runner = client || db;
        const res = await runner.query(
            `INSERT INTO notification_events (
                organization_id, event_key, entity_type, entity_id,
                customer_id, job_id, invoice_id, metadata
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING id, created_at`,
            [organizationId, eventKey, entityType, entityId, customerId, jobId, invoiceId, JSON.stringify(metadata)]
        );
        return res.rows[0]?.id || null;
    }

    async handleEvent(eventKey, payload) {
        const { organizationId, entityType, entityId, customerId = null, jobId = null, invoiceId = null, metadata = {}, context = {} } = payload;
        if (!organizationId) {
            return;
        }

        const eventId = await this.stageEvent(null, { organizationId, eventKey, entityType, entityId, customerId, jobId, invoiceId, metadata});
        if (eventId) {
            await this.processEventById(eventId, context);
        }
    }

    async processEventById(eventId, context = {}) {
        const evRes = await db.query(
            `SELECT * FROM notification_events WHERE id = $1`,
            [eventId]
        );
        if (evRes.rows.length === 0) {
            return;
        }

        const ev = evRes.rows[0];
        const { organization_id: organizationId, event_key: eventKey, entity_type: entityType, entity_id: entityId, customer_id: customerId, metadata = {} } = ev;

        let rulesRes = await db.query(
            `SELECT * FROM automation_rules
            WHERE organization_id = $1 AND event_key = $2 AND is_enabled = true`,
            [organizationId, eventKey]
        );

        let rules = rulesRes.rows;
        if (rules.length === 0) {
            const templatesRes = await db.query(
                `SELECT * FROM notification_templates
                WHERE (organization_id = $1 OR organization_id IS NULL)
                    AND key = $2
                    AND is_active = true
                ORDER BY organization_id NULLS LAST`,
                [organizationId, eventKey]
            );

            const channelTemplateMap = new Map();
            for (const t of templatesRes.rows) {
                if (!channelTemplateMap.has(t.channel)) {
                    channelTemplateMap.set(t.channel, t);
                }
            }

            rules = Array.from(channelTemplateMap.values()).map((t) => ({
                id: null,
                organization_id: organizationId,
                channel: t.channel,
                delay_seconds: 0,
                template_id: t.id,
                template: t,
                conditions: {},
            }));
        }

        for (const rule of rules) {
            const channel = rule.channel;

            if (customerId) {
                const prefRes = await db.query(
                    `SELECT is_enabled FROM notification_preferences
                    WHERE organization_id = $1 AND customer_id = $2 AND event_key = $3 AND channel = $4`,
                    [organizationId, customerId, eventKey, channel]
                );
                if (prefRes.rows.length > 0 && prefRes.rows[0].is_enabled === false) {
                    continue;
                }
            }

            let recipient = '';
            if (channel === 'WHATSAPP' || channel === 'SMS') {
                recipient = context.customer?.phone || metadata.customerPhone || metadata.phone || '';
            } else if (channel === 'EMAIL') {
                recipient = context.customer?.email || metadata.customerEmail || metadata.email || '';
            } else if (channel === 'IN_APP') {
                recipient = metadata.userId || metadata.user_id || '';
            }

            if (!recipient && channel !== 'IN_APP') {
                continue;
            }

            let template = rule.template;
            if (!template && rule.template_id) {
                const tRes = await db.query(`SELECT * FROM notification_templates WHERE id = $1`, [rule.template_id]);
                if (tRes.rows.length > 0) template = tRes.rows[0];
            }

            if (!template) {
                const fallbackRes = await db.query(
                    `SELECT * FROM notification_templates
                    WHERE (organization_id = $1 OR organization_id IS NULL)
                        AND key = $2 AND channel = $3 AND is_active = true
                    ORDER BY organization_id NULLS LAST LIMIT 1`,
                    [organizationId, eventKey, channel]
                );
                if (fallbackRes.rows.length > 0) {
                    template = fallbackRes.rows[0];
                }
            }

            if (!template) {
                continue;
            }

            const rendered = templateEngine.renderTemplate(template, context);
            const idempotencyKey = `${organizationId}_${eventKey}_${entityType}_${entityId}_${channel}_${template.id}`;
            let deliveryId;
            const hasIndex = await checkIdempotencyIndexSupport();
            let isDeduplicated = false;

            if (hasIndex) {
                try {
                    const delRes = await db.query(
                        `INSERT INTO notification_deliveries (
                            organization_id, event_id, template_id, channel,
                            recipient, provider, status, idempotency_key
                        ) VALUES ($1, $2, $3, $4, $5, $6, 'QUEUED', $7)
                        ON CONFLICT (organization_id, idempotency_key) WHERE idempotency_key IS NOT NULL
                        DO UPDATE SET
                            status = 'QUEUED',
                            event_id = EXCLUDED.event_id,
                            template_id = EXCLUDED.template_id,
                            recipient = EXCLUDED.recipient,
                            attempt_count = 0,
                            last_attempt_at = NULL,
                            failed_at = NULL,
                            failure_code = NULL,
                            failure_message = NULL,
                            updated_at = CURRENT_TIMESTAMP
                        WHERE notification_deliveries.status = 'FAILED'
                        RETURNING id`,
                        [organizationId, eventId, template.id, channel, recipient || 'In-App User', 'pending_resolver', idempotencyKey]
                    );

                    if (delRes.rows.length === 0) {
                        isDeduplicated = true;
                    } else {
                        deliveryId = delRes.rows[0].id;
                    }
                } catch (err) {
                    if (err.code === '42P10') {
                        _hasIdempotencyIndex = false;
                        _lastIndexCheck = Date.now();
                    } else {
                        throw err;
                    }
                }
            }

            if (isDeduplicated) {
                continue;
            }

            if (!deliveryId) {
                const existingDel = await db.query(
                    `SELECT id, status FROM notification_deliveries
                    WHERE organization_id = $1 AND idempotency_key = $2
                    ORDER BY created_at DESC LIMIT 1`,
                    [organizationId, idempotencyKey]
                );

                if (existingDel.rows.length > 0) {
                    const existing = existingDel.rows[0];
                    if (['QUEUED', 'PROCESSING', 'SENT', 'DELIVERED'].includes(existing.status)) {
                        continue;
                    }
                    if (existing.status === 'FAILED') {
                        const updateRes = await db.query(
                            `UPDATE notification_deliveries SET
                                status = 'QUEUED',
                                event_id = $1,
                                template_id = $2,
                                recipient = $3,
                                attempt_count = 0,
                                last_attempt_at = NULL,
                                failed_at = NULL,
                                failure_code = NULL,
                                failure_message = NULL,
                                updated_at = CURRENT_TIMESTAMP
                            WHERE id = $4 AND status = 'FAILED'
                            RETURNING id`,
                            [eventId, template.id, recipient || 'In-App User', existing.id]
                        );
                        deliveryId = updateRes.rows[0]?.id;
                    } else {
                        continue;
                    }
                } else {
                    const fallbackRes = await db.query(
                        `INSERT INTO notification_deliveries (
                            organization_id, event_id, template_id, channel,
                            recipient, provider, status, idempotency_key
                        ) VALUES ($1, $2, $3, $4, $5, $6, 'QUEUED', $7)
                        RETURNING id`,
                        [organizationId, eventId, template.id, channel, recipient || 'In-App User', 'pending_resolver', idempotencyKey]
                    );
                    deliveryId = fallbackRes.rows[0]?.id;
                }
            }

            if (!deliveryId) {
                continue;
            }
            await queueService.enqueueNotification(
                {
                    deliveryId,
                    organizationId,
                    channel,
                    recipient: recipient || 'In-App User',
                    subject: rendered.subject,
                    body: rendered.body,
                    metadata: {
                        ...metadata,
                        eventKey,
                        entityType,
                        entityId,
                        isCustomerFacing: channel !== 'IN_APP',
                    },
                },
                { delaySeconds: rule.delay_seconds || 0 }
            );
        }
    }

    async sweepStagedEvents() {
        try {
            const unhandled = await db.query(
                `SELECT ne.id
                FROM notification_events ne
                LEFT JOIN notification_deliveries nd ON nd.event_id = ne.id
                WHERE nd.id IS NULL
                   AND ne.created_at < NOW() - INTERVAL '10 seconds'
                   AND ne.created_at > NOW() - INTERVAL '24 hours'
                ORDER BY ne.created_at ASC
                LIMIT 50`
            );
            for (const row of unhandled.rows) {
                await this.processEventById(row.id);
            }
            return unhandled.rows.length;
        } catch (err) {
            return 0;
        }
    }
}

module.exports = new AppEventBus();
module.exports.NOTIFICATION_EVENTS = NOTIFICATION_EVENTS;