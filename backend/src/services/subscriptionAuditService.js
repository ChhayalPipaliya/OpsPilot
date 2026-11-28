const { query } = require('../config/db');

class SubscriptionAuditService {
    async logEvent({
        organizationId,
        subscriptionId = null,
        provider = 'RAZORPAY',
        providerEventId,
        eventType,
        status = 'PROCESSED',
        payloadHash = null,
    }) {
        try {
            const sanitizedEventId = providerEventId || `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const res = await query(
                `INSERT INTO subscription_events (
                    organization_id, subscription_id, provider, provider_event_id,
                    event_type, status, payload_hash, processed_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
                ON CONFLICT (provider_event_id) DO NOTHING
                RETURNING id`,
                [ organizationId, subscriptionId, provider, sanitizedEventId, eventType, status, payloadHash]
            );

            return res.rows[0]?.id || null;
        } catch (err) { }
    }
}

module.exports = new SubscriptionAuditService();