const crypto = require('crypto');
const env = require('../config/env');
const { query } = require('../config/db');
const { getRedisClient } = require('../config/redis');
const { AuthenticationError, AuthorizationError } = require('../utils/errors');
const logger = require('../utils/logger');

const DEDUP_TTL_SECONDS = 86400; // 24 hours

class WhatsAppWebhookService {
    verifyChallenge({ mode, token, challenge }) {
        const expectedToken = env.WHATSAPP?.WEBHOOK_VERIFY_TOKEN;
        if (!expectedToken) {
            throw new AuthorizationError('WhatsApp webhook verify token is not configured.');
        }

        if (mode !== 'subscribe' || !token) {
            throw new AuthorizationError('Invalid webhook verification mode or token.');
        }

        const expectedBuf = Buffer.from(String(expectedToken), 'utf8');
        const receivedBuf = Buffer.from(String(token), 'utf8');
        if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
            throw new AuthorizationError('Webhook verification token mismatch.');
        }

        return challenge || '';
    }

    verifySignature(rawBody, signatureHeader) {
        const appSecret = env.WHATSAPP?.META_APP_SECRET;
        if (!appSecret) {
            throw new AuthenticationError('META_APP_SECRET is not configured for webhook verification.');
        }

        if (!rawBody || !signatureHeader || typeof signatureHeader !== 'string') {
            throw new AuthenticationError('Missing webhook signature or payload.');
        }

        const expected = `sha256=${crypto
            .createHmac('sha256', appSecret)
            .update(rawBody)
            .digest('hex')}`;

        const expectedBuf = Buffer.from(expected, 'utf8');
        const receivedBuf = Buffer.from(signatureHeader.trim(), 'utf8');

        if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
            throw new AuthenticationError('Invalid WhatsApp webhook signature.');
        }

        return true;
    }

    _extractMessageText(msg) {
        if (!msg) return '';
        if (msg.type === 'text') return msg.text?.body || '';
        if (msg.type === 'button') return msg.button?.text || msg.button?.payload || '';
        if (msg.type === 'interactive') {
            return (
                msg.interactive?.button_reply?.title ||
                msg.interactive?.button_reply?.id ||
                msg.interactive?.list_reply?.title ||
                msg.interactive?.list_reply?.id ||
                ''
            );
        }
        if (msg.type === 'location') {
            const loc = msg.location || {};
            const label = [loc.name, loc.address].filter(Boolean).join(' - ');
            return label
                ? `[Location: ${label} (${loc.latitude}, ${loc.longitude})]`
                : `[Location: ${loc.latitude}, ${loc.longitude}]`;
        }
        if (['image', 'document', 'audio', 'video', 'sticker'].includes(msg.type)) {
            const media = msg[msg.type] || {};
            return media.caption || `[${msg.type}${media.filename ? `: ${media.filename}` : ''}]`;
        }
        return `[${msg.type || 'unsupported'}]`;
    }

    extractEvents(payload) {
        if (!payload || payload.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry)) {
            return [];
        }

        const events = [];
        for (const entry of payload.entry) {
            const changes = Array.isArray(entry?.changes) ? entry.changes : [];
            for (const change of changes) {
                const value = change?.value || {};
                const phoneNumberId = value?.metadata?.phone_number_id || null;
                const displayPhoneNumber = value?.metadata?.display_phone_number || null;
                const contacts = Array.isArray(value?.contacts) ? value.contacts : [];
                const contactName = contacts[0]?.profile?.name || null;

                if (Array.isArray(value?.messages)) {
                    for (const msg of value.messages) {
                        events.push({
                            kind: 'MESSAGE',
                            phoneNumberId,
                            displayPhoneNumber,
                            waMessageId: msg.id || null,
                            from: msg.from || null,
                            contactName,
                            messageType: msg.type || 'text',
                            text: this._extractMessageText(msg),
                            interactiveId:
                                msg.interactive?.button_reply?.id ||
                                msg.interactive?.list_reply?.id ||
                                msg.button?.payload ||
                                null,
                            timestamp: msg.timestamp || null,
                            raw: msg,
                        });
                    }
                }

                if (Array.isArray(value?.statuses)) {
                    for (const st of value.statuses) {
                        events.push({
                            kind: 'STATUS',
                            phoneNumberId,
                            waMessageId: st.id || null,
                            status: (st.status || '').toUpperCase(),
                            recipientId: st.recipient_id || null,
                            timestamp: st.timestamp || null,
                            errors: st.errors || null,
                        });
                    }
                }
            }
        }

        return events;
    }

    async _acquireDedupLock(waMessageId) {
        if (!waMessageId) return true;
        const redis = getRedisClient();
        if (!redis) return true;
        try {
            const res = await redis.set(`opspilot:wa:dedup:${waMessageId}`, '1', 'EX', DEDUP_TTL_SECONDS, 'NX');
            return res === 'OK';
        } catch {
            return true;
        }
    }

    async processStatusEvent(event) {
        const { waMessageId, status, errors } = event;
        if (!waMessageId || !status) return { processed: false, reason: 'MISSING_FIELDS' };

        const statusMap = {
            SENT: 'SENT',
            DELIVERED: 'DELIVERED',
            READ: 'READ',
            FAILED: 'FAILED',
        };
        const mappedStatus = statusMap[status];
        if (!mappedStatus) return { processed: false, reason: 'IGNORED_STATUS' };

        await query(
            `UPDATE whatsapp_messages
             SET status = $1
             WHERE wa_message_id = $2`,
            [mappedStatus, waMessageId]
        );

        if (mappedStatus === 'DELIVERED') {
            await query(
                `UPDATE notification_deliveries
                 SET status = 'DELIVERED',
                     delivered_at = COALESCE(delivered_at, NOW()),
                     updated_at = NOW()
                 WHERE provider_message_id = $1 AND status NOT IN ('READ', 'CANCELLED')`,
                [waMessageId]
            );
            await query(
                `UPDATE whatsapp_messages
                 SET status = 'DELIVERED'
                 WHERE wa_message_id = $1 AND status NOT IN ('READ')`,
                [waMessageId]
            );
        } else if (mappedStatus === 'READ') {
            await query(
                `UPDATE notification_deliveries
                 SET status = 'READ',
                     delivered_at = COALESCE(delivered_at, NOW()),
                     read_at = COALESCE(read_at, NOW()),
                     updated_at = NOW()
                 WHERE provider_message_id = $1`,
                [waMessageId]
            );
            await query(
                `UPDATE whatsapp_messages
                 SET status = 'READ'
                 WHERE wa_message_id = $1`,
                [waMessageId]
            );
        } else if (mappedStatus === 'FAILED') {
            const errMsg = errors?.[0]?.title || errors?.[0]?.message || 'WhatsApp delivery failed';
            const errCode = errors?.[0]?.code ? String(errors[0].code) : 'WHATSAPP_DELIVERY_FAILED';
            await query(
                `UPDATE notification_deliveries
                 SET status = 'FAILED',
                     failed_at = COALESCE(failed_at, NOW()),
                     failure_code = $2,
                     failure_message = $3,
                     updated_at = NOW()
                 WHERE provider_message_id = $1`,
                [waMessageId, errCode, errMsg]
            );
            await query(
                `UPDATE whatsapp_messages
                 SET status = 'FAILED'
                 WHERE wa_message_id = $1`,
                [waMessageId]
            );
        } else if (mappedStatus === 'SENT') {
            await query(
                `UPDATE notification_deliveries
                 SET status = CASE WHEN status IN ('QUEUED', 'PROCESSING') THEN 'SENT' ELSE status END,
                     updated_at = NOW()
                 WHERE provider_message_id = $1`,
                [waMessageId]
            );
            await query(
                `UPDATE whatsapp_messages
                 SET status = CASE WHEN status IN ('QUEUED') THEN 'SENT' ELSE status END
                 WHERE wa_message_id = $1`,
                [waMessageId]
            );
        }

        return { processed: true, kind: 'STATUS', status: mappedStatus };
    }

    async processInboundMessageEvent(event) {
        const { phoneNumberId, waMessageId, from, contactName, messageType, text, interactiveId } = event;
        if (!phoneNumberId || !from) {
            return { processed: false, reason: 'MISSING_SENDER_OR_PHONE_ID' };
        }

        const isNew = await this._acquireDedupLock(waMessageId);
        if (!isNew) {
            return { processed: false, reason: 'DUPLICATE_EVENT' };
        }

        const { rows: accRows } = await query(
            `SELECT id, organization_id, phone_number_id, bot_enabled, ai_enabled, bot_config, encrypted_access_token
             FROM organization_whatsapp_accounts
             WHERE phone_number_id = $1 AND status = 'CONNECTED'
             LIMIT 1`,
            [phoneNumberId]
        );

        if (accRows.length === 0) {
            logger.warn(`[WhatsAppWebhook] Received message for unconnected phone_number_id=${phoneNumberId}`);
            return { processed: false, reason: 'UNCONNECTED_PHONE_NUMBER_ID' };
        }

        const account = accRows[0];

        if (waMessageId) {
            const evtRes = await query(
                `INSERT INTO whatsapp_webhook_events (
                    organization_id, whatsapp_account_id, phone_number_id, provider_event_id, event_type, status, payload, processed_at
                 ) VALUES ($1, $2, $3, $4, 'message', 'PROCESSED', $5::jsonb, NOW())
                 ON CONFLICT (provider_event_id) DO NOTHING
                 RETURNING id`,
                [account.organization_id, account.id, phoneNumberId, waMessageId, JSON.stringify(event.raw || {})]
            );
            if (evtRes.rows.length === 0) {
                return { processed: false, reason: 'DUPLICATE_EVENT' };
            }
        }

        const normalizedPhone = String(from).replace(/[^\d]/g, '');
        const last10 = normalizedPhone.slice(-10);

        const custRes = await query(
            `SELECT id FROM customers
             WHERE organization_id = $1
               AND is_archived = false
               AND regexp_replace(COALESCE(phone, ''), '[^0-9]', '', 'g') LIKE '%' || $2
             ORDER BY created_at ASC
             LIMIT 1`,
            [account.organization_id, last10]
        );
        const customerId = custRes.rows[0]?.id || null;

        const convRes = await query(
            `INSERT INTO whatsapp_conversations (
                organization_id, whatsapp_account_id, customer_id, customer_phone, customer_name,
                state, last_message_at, created_at, updated_at
             ) VALUES ($1, $2, $3, $4, $5, 'IDLE', NOW(), NOW(), NOW())
             ON CONFLICT (organization_id, customer_phone) DO UPDATE SET
                customer_id = COALESCE(whatsapp_conversations.customer_id, EXCLUDED.customer_id),
                customer_name = COALESCE(EXCLUDED.customer_name, whatsapp_conversations.customer_name),
                last_message_at = NOW(),
                updated_at = NOW()
             RETURNING id, state, context, consent_status, customer_id, language, expires_at`,
            [account.organization_id, account.id, customerId, normalizedPhone, contactName || null]
        );
        const conversation = convRes.rows[0];

        const msgRes = await query(
            `INSERT INTO whatsapp_messages (
                organization_id, conversation_id, wa_message_id, direction, message_type, content, metadata, status
             ) VALUES ($1, $2, $3, 'INBOUND', $4, $5, $6::jsonb, 'RECEIVED')
             ON CONFLICT (wa_message_id) DO NOTHING
             RETURNING id`,
            [
                account.organization_id,
                conversation.id,
                waMessageId,
                messageType || 'text',
                text || '',
                JSON.stringify({
                    interactiveId,
                    from: normalizedPhone,
                    ...(event.raw?.location ? { location: event.raw.location } : {}),
                    ...(['image', 'document', 'audio', 'video', 'sticker'].includes(messageType) && event.raw?.[messageType]
                        ? { media: event.raw[messageType] }
                        : {}),
                }),
            ]
        );

        if (msgRes.rows.length === 0) {
            return { processed: false, reason: 'DUPLICATE_DB_EVENT' };
        }

        const whatsappBotService = require('./whatsappBotService');
        const botResult = await whatsappBotService.handleInboundMessage({
            account,
            conversation,
            text,
            customerPhone: normalizedPhone,
            contactName,
        });

        return {
            processed: true,
            kind: 'MESSAGE',
            organizationId: account.organization_id,
            conversationId: conversation.id,
            messageId: msgRes.rows[0].id,
            customerId: conversation.customer_id,
            botResult,
        };
    }

    async processWebhookEvent(event) {
        if (!event || !event.kind) return { processed: false };
        if (event.kind === 'STATUS') {
            return this.processStatusEvent(event);
        }
        if (event.kind === 'MESSAGE') {
            return this.processInboundMessageEvent(event);
        }
        return { processed: false };
    }
}

module.exports = new WhatsAppWebhookService();
