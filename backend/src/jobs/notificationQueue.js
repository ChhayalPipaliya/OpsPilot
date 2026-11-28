const { getRedisClient, isRedisAvailable } = require('../config/redis');
const eventBus = require('../services/eventBus');
const db = require('../db');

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

class NotificationQueue {
    async dispatch(eventType, payload) {
        const jobPayload = {
            id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
            eventType,
            payload,
            createdAt: new Date().toISOString(),
            status: 'QUEUED',
        };

        try {
            if (isRedisAvailable()) {
                const redis = getRedisClient();
                await redis.lpush('opspilot:notification_queue', JSON.stringify(jobPayload));
            }
        } catch (err) { }

        if (process.env.NODE_ENV !== 'test') {
            this.bridgeToEventBus(eventType, payload).catch((err) => { });
        }

        this.processDevHandler(jobPayload);
        return jobPayload;
    }

    async bridgeToEventBus(eventType, payload) {
        if (payload.stagedEventId) {
            try {
                await eventBus.processEventById(payload.stagedEventId, payload.context || {});
                return;
            } catch (err) { }
        }

        let organizationId = payload.organizationId;
        let customerId = payload.customerId;
        let context = payload.context || {};

        if (payload.jobId && (!organizationId || !customerId)) {
            try {
                const jobRes = await db.query(
                    `SELECT j.id, j.organization_id, j.customer_id, j.job_number, j.scheduled_at,
                        c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
                        s.name as service_name, a.name as asset_name, t.name as technician_name,
                        o.name as business_name
                    FROM jobs j
                    JOIN customers c ON j.customer_id = c.id
                    JOIN organizations o ON j.organization_id = o.id
                    LEFT JOIN services s ON j.service_id = s.id
                    LEFT JOIN assets a ON j.asset_id = a.id
                    LEFT JOIN technicians t ON j.technician_id = t.id
                    WHERE j.id = $1`,
                    [payload.jobId]
                );

                if (jobRes.rows.length > 0) {
                    const row = jobRes.rows[0];
                    organizationId = organizationId || row.organization_id;
                    customerId = customerId || row.customer_id;
                    context = {
                        customer: {
                            name: row.customer_name,
                            phone: row.customer_phone,
                            email: row.customer_email,
                        },
                        job: {
                            number: row.job_number,
                            scheduled_date: row.scheduled_at ? new Date(row.scheduled_at).toLocaleDateString('en-IN') : 'Scheduled Date',
                            scheduled_time: row.scheduled_at ? new Date(row.scheduled_at).toLocaleTimeString('en-IN') : 'Scheduled Time',
                        },
                        service: {
                            name: row.service_name || 'Field Service',
                        },
                        asset: {
                            name: row.asset_name || 'Equipment',
                        },
                        technician: {
                            name: row.technician_name || payload.technicianName || 'Assigned Technician',
                        },
                        business: {
                            name: row.business_name,
                        },
                        service_report: {
                            url: `https://app.opspilot.com/jobs/${row.id}/report`,
                        },
                        ...context,
                    };
                }
            } catch (e) { }
        }

        if (organizationId) {
            eventBus.emitEvent(eventType, {
                organizationId,
                entityType: 'JOB',
                entityId: payload.jobId,
                jobId: payload.jobId,
                customerId,
                metadata: payload,
                context,
            });
        }
    }

    processDevHandler(jobPayload) {
        const { eventType, payload } = jobPayload;
        switch (eventType) {
            case NOTIFICATION_EVENTS.CUSTOMER_APPROVAL_REQUESTED:
                break;
            case NOTIFICATION_EVENTS.TECHNICIAN_EN_ROUTE:
                break;
            case NOTIFICATION_EVENTS.JOB_COMPLETED:
                break;
            default:
                break;
        }
    }
}

module.exports = new NotificationQueue();
module.exports.NOTIFICATION_EVENTS = NOTIFICATION_EVENTS;