const crypto = require('crypto');
const env = require('../config/env');
const { query } = require('../config/db');
const { getRedisClient } = require('../config/redis');
const { decryptGatewaySecret } = require('../utils/gatewayEncryption');
const whatsappCloudClient = require('./whatsappCloudClient');
const aiIntentService = require('./aiIntentService');
const aiToolRegistry = require('./aiToolRegistry');
const whatsappConversationEngine = require('./whatsappConversationEngine');
const { NotFoundError, ValidationError, ConflictError, ForbiddenError } = require('../utils/errors');
const logger = require('../utils/logger');

const RATE_LIMIT_MAX_PER_MIN = 20;

class WhatsAppBotService {
    async _checkRateLimit(organizationId, customerPhone) {
        const redis = getRedisClient();
        if (!redis) return true;
        const key = `opspilot:wa:rl:${organizationId}:${customerPhone}`;
        try {
            const count = await redis.incr(key);
            if (count === 1) await redis.expire(key, 60);
            return count <= RATE_LIMIT_MAX_PER_MIN;
        } catch {
            return true;
        }
    }

    async isWithinServiceWindow(conversationId) {
        const res = await query(
            `SELECT created_at FROM whatsapp_messages
             WHERE conversation_id = $1 AND direction = 'INBOUND'
             ORDER BY created_at DESC LIMIT 1`,
            [conversationId]
        );
        if (res.rows.length === 0) return false;
        const ageMs = Date.now() - new Date(res.rows[0].created_at).getTime();
        return ageMs <= 24 * 60 * 60 * 1000;
    }

    async _sendReply({ account, conversationId, to, body, idempotencyKey }) {
        body = aiIntentService.validateResponse(body);
        if (idempotencyKey) {
            const redis = getRedisClient();
            if (redis) {
                try {
                    const acquired = await redis.set(`opspilot:wa:out:${idempotencyKey}`, '1', 'EX', 300, 'NX');
                    if (acquired !== 'OK') {
                        return { deduplicated: true, status: 'SKIPPED', body };
                    }
                } catch {}
            }
        }

        const isDemoMode = Boolean(env.NOTIFICATIONS?.DEMO_MODE);
        let waMessageId = isDemoMode ? `wa_bot_${crypto.randomBytes(6).toString('hex')}` : null;
        let status = 'SENT';

        if (!isDemoMode && account.encrypted_access_token) {
            const accessToken = decryptGatewaySecret(account.encrypted_access_token);
            for (let attempt = 0; attempt < 2; attempt++) {
                try {
                    const res = await whatsappCloudClient.sendTextMessage({
                        phoneNumberId: account.phone_number_id,
                        accessToken,
                        to,
                        body,
                    });
                    if (res?.messageId) {
                        waMessageId = res.messageId;
                        status = 'SENT';
                    } else {
                        status = 'FAILED';
                    }
                    break;
                } catch (err) {
                    const isPermanent = whatsappCloudClient.isPermanentError(err);
                    logger.error('[WhatsAppBotService] Failed to send Cloud API reply:', {
                        attempt: attempt + 1,
                        permanent: isPermanent,
                        message: err.message,
                    });
                    status = 'FAILED';
                    if (isPermanent || attempt === 1) break;
                }
            }
        } else if (!isDemoMode) {
            status = 'FAILED';
        }

        await query(
            `INSERT INTO whatsapp_messages (
                organization_id, conversation_id, wa_message_id, direction, message_type, content, status
             ) VALUES ($1, $2, $3, 'OUTBOUND', 'text', $4, $5)`,
            [account.organization_id, conversationId, waMessageId, body, status]
        );

        return { waMessageId, status, body };
    }

    async handleInboundMessage({ account, conversation, text, customerPhone, contactName }) {
        if (!account.bot_enabled) {
            return { handled: false, reason: 'BOT_DISABLED' };
        }

        const withinLimit = await this._checkRateLimit(account.organization_id, customerPhone);
        if (!withinLimit) {
            return { handled: false, reason: 'RATE_LIMITED' };
        }

        // Re-check fresh DB state to prevent AI/staff race conditions
        const freshConvRes = await query(
            `SELECT state, assigned_user_id FROM whatsapp_conversations WHERE id = $1`,
            [conversation.id]
        );
        const liveState = freshConvRes.rows[0]?.state || conversation.state;
        const liveAssigned = freshConvRes.rows[0]?.assigned_user_id || conversation.assigned_user_id;

        // If escalated to human support or owned by a human agent, do not auto-reply with bot
        if (liveState === 'HUMAN_HANDOVER' || liveState === 'HUMAN_HANDOFF' || liveAssigned) {
            return { handled: false, reason: 'HUMAN_HANDOVER_ACTIVE' };
        }

        const orgServicesRes = await query(
            `SELECT s.id, s.name, s.description, s.base_price, bt.key AS business_type_key, bt.name AS business_type_name, o.name AS org_name
             FROM organizations o
             LEFT JOIN business_types bt ON bt.id = o.business_type_id
             LEFT JOIN services s ON s.business_type_id = o.business_type_id AND s.is_active = true
             WHERE o.id = $1
             ORDER BY s.name ASC`,
            [account.organization_id]
        );
        const orgName = orgServicesRes.rows[0]?.org_name || 'Our Service Desk';
        const businessTypeKey = orgServicesRes.rows[0]?.business_type_key || null;
        const businessTypeName = orgServicesRes.rows[0]?.business_type_name || 'Field Service';
        const availableServices = orgServicesRes.rows.filter((r) => r.id).map((r) => ({
            id: r.id,
            name: r.name,
            description: r.description || '',
            basePrice: r.base_price,
        }));

        const classifyStart = Date.now();
        const classification = await aiIntentService.classify({
            text,
            businessTypeName,
            availableServices,
            aiEnabled: account.ai_enabled,
        });
        const latencyMs = Date.now() - classifyStart;

        await query(
            `INSERT INTO whatsapp_ai_logs (
                organization_id, conversation_id, intent, confidence, source, model, prompt_injection_blocked, latency_ms
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
                account.organization_id,
                conversation.id,
                classification.intent || 'UNKNOWN',
                Number(classification.confidence || 0),
                classification.source || 'rule',
                classification.source === 'openai' ? (env.AI?.MODEL || 'gpt-4o-mini') : null,
                classification.source === 'security_guard',
                latencyMs,
            ]
        ).catch((err) => logger.warn('[WhatsAppBotService] Failed to write whatsapp_ai_logs:', err.message));

        const botConfig = account.bot_config || {};

        // Handle OPT_OUT immediately
        if (classification.intent === 'OPT_OUT') {
            await query(
                `UPDATE whatsapp_conversations SET consent_status = 'OPTED_OUT', consent_updated_at = NOW(), state = 'IDLE', updated_at = NOW() WHERE id = $1`,
                [conversation.id]
            );
            if (conversation.customer_id) {
                await query(
                    `UPDATE notification_preferences SET is_enabled = false, updated_at = NOW()
                     WHERE organization_id = $1 AND customer_id = $2 AND channel = 'WHATSAPP'`,
                    [account.organization_id, conversation.customer_id]
                );
            }
            return this._sendReply({
                account,
                conversationId: conversation.id,
                to: customerPhone,
                body: `You have been unsubscribed from WhatsApp updates from ${orgName}. Reply START anytime to opt back in.`,
            });
        }

        if (classification.intent === 'OPT_IN') {
            await query(
                `UPDATE whatsapp_conversations SET consent_status = 'OPTED_IN', consent_updated_at = NOW(), state = 'IDLE', updated_at = NOW() WHERE id = $1`,
                [conversation.id]
            );
            return this._sendReply({
                account,
                conversationId: conversation.id,
                to: customerPhone,
                body: `Welcome back! WhatsApp updates from ${orgName} are now active.`,
            });
        }

        // Respect OPTED_OUT consent for all other automated replies
        if (conversation.consent_status === 'OPTED_OUT') {
            return { handled: false, reason: 'CUSTOMER_OPTED_OUT' };
        }

        if (classification.intent === 'HUMAN_SUPPORT') {
            await query(
                `UPDATE whatsapp_conversations SET state = 'HUMAN_HANDOVER', updated_at = NOW() WHERE id = $1`,
                [conversation.id]
            );
            await query(
                `INSERT INTO whatsapp_handovers (organization_id, conversation_id, reason, status)
                 VALUES ($1, $2, 'CUSTOMER_REQUESTED', 'OPEN')`,
                [account.organization_id, conversation.id]
            );
            const handoffMsg = botConfig.handoffMessage || `Connecting you with ${orgName} support. A team member will reply shortly.`;
            return this._sendReply({
                account,
                conversationId: conversation.id,
                to: customerPhone,
                body: handoffMsg,
            });
        }

        // Check approved organization FAQs before general intent routing
        if (Array.isArray(botConfig.faqs) && botConfig.faqs.length > 0 && conversation.state === 'INITIAL') {
            const lowerText = String(text || '').toLowerCase();
            const matchedFaq = botConfig.faqs.find((f) => {
                const q = String(f.question || '').toLowerCase().trim();
                if (!q) return false;
                if (lowerText.includes(q)) return true;
                const words = q.split(/\s+/).filter((w) => w.length > 2);
                return words.length >= 2 && words.filter((w) => lowerText.includes(w)).length >= 2;
            });
            if (matchedFaq) {
                return this._sendReply({
                    account,
                    conversationId: conversation.id,
                    to: customerPhone,
                    body: matchedFaq.answer,
                });
            }
        }

        if (classification.intent === 'GREETING' || classification.intent === 'HELP') {
            const greeting = botConfig.greetingMessage || `Hello! Welcome to ${orgName} (${businessTypeName}).`;
            const menu = `\n\nYou can reply with:\n1. Book a service\n2. Check booking status\n3. View invoices or pay\n4. Talk to support`;
            return this._sendReply({
                account,
                conversationId: conversation.id,
                to: customerPhone,
                body: `${greeting}${menu}`,
            });
        }

        if (classification.intent === 'BOOK_SERVICE' || conversation.state === 'BOOKING_FLOW') {
            return this._handleBooking({
                account,
                conversation,
                orgName,
                availableServices,
                classification,
                text,
                customerPhone,
                contactName,
            });
        }

        if (classification.intent === 'CHECK_STATUS') {
            if (!conversation.customer_id) {
                return this._sendReply({
                    account,
                    conversationId: conversation.id,
                    to: customerPhone,
                    body: `We couldn't find an active booking linked to your phone number with ${orgName}. Reply "Book service" to create a new request or "Support" to talk to our team.`,
                });
            }
            const jobRes = await query(
                `SELECT j.job_number, j.title, j.status, j.scheduled_at, t.name AS technician_name
                 FROM jobs j
                 LEFT JOIN technicians t ON t.id = j.technician_id
                 WHERE j.organization_id = $1 AND j.customer_id = $2
                 ORDER BY j.created_at DESC
                 LIMIT 5`,
                [account.organization_id, conversation.customer_id]
            );
            if (jobRes.rows.length > 0) {
                const lines = jobRes.rows.map((j) => {
                    const tech = j.technician_name ? ` — Technician: ${j.technician_name}` : '';
                    return `• ${j.job_number}: ${j.title} (${j.status})${tech}`;
                }).join('\n');
                return this._sendReply({
                    account,
                    conversationId: conversation.id,
                    to: customerPhone,
                    body: `Your latest jobs with ${orgName}:\n${lines}`,
                });
            }
            const reqRes = await query(
                `SELECT request_number, title, status FROM service_requests
                 WHERE organization_id = $1 AND customer_id = $2
                 ORDER BY created_at DESC LIMIT 3`,
                [account.organization_id, conversation.customer_id]
            );
            if (reqRes.rows.length > 0) {
                const lines = reqRes.rows.map((r) => `• ${r.request_number}: ${r.title} (${r.status})`).join('\n');
                return this._sendReply({
                    account,
                    conversationId: conversation.id,
                    to: customerPhone,
                    body: `Your recent service requests with ${orgName}:\n${lines}`,
                });
            }
            return this._sendReply({
                account,
                conversationId: conversation.id,
                to: customerPhone,
                body: `You have no active bookings or jobs with ${orgName} right now.`,
            });
        }

        // Handle explicit quotation approval or rejection via WhatsApp
        const quoteActionMatch = String(text || '').trim().match(/^(approve|accept|reject)\s+(?:quotation\s+)?(QUO-[A-Z0-9-]+)/i);
        if (quoteActionMatch && conversation.customer_id) {
            const action = quoteActionMatch[1].toLowerCase();
            const qNum = quoteActionMatch[2].toUpperCase();
            const qOwnerRes = await query(
                `SELECT id, status FROM quotations
                 WHERE organization_id = $1 AND customer_id = $2 AND quotation_number = $3
                 LIMIT 1`,
                [account.organization_id, conversation.customer_id, qNum]
            );
            if (qOwnerRes.rows.length === 0) {
                return this._sendReply({
                    account,
                    conversationId: conversation.id,
                    to: customerPhone,
                    body: `Quotation *${qNum}* was not found for your account with ${orgName}.`,
                });
            }
            const quotationService = require('./quotationService');
            if (action === 'reject') {
                await quotationService.rejectQuotation({
                    organizationId: account.organization_id,
                    quotationId: qOwnerRes.rows[0].id,
                    userId: null,
                    reason: 'Rejected via WhatsApp',
                });
                return this._sendReply({
                    account,
                    conversationId: conversation.id,
                    to: customerPhone,
                    body: `Quotation *${qNum}* has been rejected. Reply "Support" if you need a revised estimate.`,
                });
            }
            await quotationService.acceptQuotation({
                organizationId: account.organization_id,
                quotationId: qOwnerRes.rows[0].id,
                userId: null,
                notes: 'Approved via WhatsApp',
            });
            return this._sendReply({
                account,
                conversationId: conversation.id,
                to: customerPhone,
                body: `✅ Quotation *${qNum}* has been approved! Our ${orgName} team will proceed with scheduling.`,
            });
        }

        if (classification.intent === 'REQUEST_QUOTATION') {
            if (conversation.customer_id) {
                const qRes = await query(
                    `SELECT id, quotation_number, total_amount, status FROM quotations
                     WHERE organization_id = $1 AND customer_id = $2
                     ORDER BY created_at DESC LIMIT 3`,
                    [account.organization_id, conversation.customer_id]
                );
                if (qRes.rows.length > 0) {
                    const lines = qRes.rows.map((q) => {
                        const link = aiToolRegistry.createExpiringPortalLink({
                            type: 'quotation',
                            id: q.id,
                            organizationId: account.organization_id,
                            customerId: conversation.customer_id,
                        });
                        return `• ${q.quotation_number}: ₹${Number(q.total_amount || 0).toFixed(2)} (${q.status}) — ${link}`;
                    }).join('\n');
                    return this._sendReply({
                        account,
                        conversationId: conversation.id,
                        to: customerPhone,
                        body: `Your recent quotations from ${orgName}:\n${lines}\n\nReply "Approve <QUO-NUMBER>" or "Reject <QUO-NUMBER>".`,
                    });
                }
            }
            return this._sendReply({
                account,
                conversationId: conversation.id,
                to: customerPhone,
                body: `To request a quotation from ${orgName}, please tell us which service you need (e.g., "Book AC service") or reply "Support" to speak with our estimator.`,
            });
        }

        if (classification.intent === 'VIEW_INVOICES' || classification.intent === 'MAKE_PAYMENT') {
            if (!conversation.customer_id) {
                return this._sendReply({
                    account,
                    conversationId: conversation.id,
                    to: customerPhone,
                    body: `No customer account is linked to this number for ${orgName}. Please reply "Support" if you need billing assistance.`,
                });
            }
            const invRes = await query(
                `SELECT id, invoice_number, total_amount, balance_due, status
                 FROM invoices
                 WHERE organization_id = $1 AND customer_id = $2
                 ORDER BY created_at DESC
                 LIMIT 3`,
                [account.organization_id, conversation.customer_id]
            );
            if (invRes.rows.length === 0) {
                return this._sendReply({
                    account,
                    conversationId: conversation.id,
                    to: customerPhone,
                    body: `You have no invoices on record with ${orgName}.`,
                });
            }
            const lines = invRes.rows.map((inv) => {
                const due = Number(inv.balance_due || 0);
                const link = aiToolRegistry.createExpiringPortalLink({
                    type: 'invoice',
                    id: inv.id,
                    organizationId: account.organization_id,
                    customerId: conversation.customer_id,
                });
                const payNote = due > 0 ? ` — Due ₹${due.toFixed(2)} (${link})` : ` — Paid (${link})`;
                return `• ${inv.invoice_number}: ₹${Number(inv.total_amount || 0).toFixed(2)} [${inv.status}]${payNote}`;
            }).join('\n');
            return this._sendReply({
                account,
                conversationId: conversation.id,
                to: customerPhone,
                body: `Your invoices with ${orgName}:\n${lines}`,
            });
        }

        const statefulMidFlow = [
            'BOOKING_FLOW',
            'SERVICE_SELECTION',
            'CUSTOMER_DETAILS',
            'LOCATION_REQUIRED',
            'DATE_SELECTION',
            'TIME_SELECTION',
            'AVAILABILITY_CHECK',
            'CONFIRMATION_REQUIRED',
        ].includes(conversation.state);

        if (classification.intent === 'UNKNOWN' && Array.isArray(botConfig.faqs) && botConfig.faqs.length > 0) {
            const lowerText = String(text || '').toLowerCase();
            const matchedFaq = botConfig.faqs.find((f) => {
                const words = String(f.question || '').toLowerCase().split(/\s+/).filter((w) => w.length > 2);
                return words.length > 0 && words.some((w) => lowerText.includes(w));
            });
            if (matchedFaq) {
                return this._sendReply({
                    account,
                    conversationId: conversation.id,
                    to: customerPhone,
                    body: matchedFaq.answer,
                });
            }
        }

        if (
            statefulMidFlow ||
            (botConfig.multiStepBooking && (classification.intent === 'BOOK_SERVICE' || classification.intent === 'CREATE_BOOKING')) ||
            ['SERVICE_INFORMATION', 'RESCHEDULE_BOOKING', 'CANCEL_BOOKING', 'TECHNICIAN_TRACKING', 'UNKNOWN'].includes(classification.intent)
        ) {
            const turn = await whatsappConversationEngine.handleStatefulTurn({
                account,
                conversation,
                text,
                availableServices,
                orgName,
                businessTypeKey,
                botConfig,
                customerPhone,
                contactName,
                intentResult: classification,
            });
            return this._sendReply({
                account,
                conversationId: conversation.id,
                to: customerPhone,
                body: turn.reply,
            });
        }

        return this._sendReply({
            account,
            conversationId: conversation.id,
            to: customerPhone,
            body: `Thanks for messaging ${orgName}. Reply with "Book service", "Check status", "Invoices", or "Support" to connect with our team.`,
        });
    }

    async _handleBooking({ account, conversation, orgName, availableServices, classification, text, customerPhone, contactName }) {
        let customerId = conversation.customer_id;
        if (!customerId) {
            const newCust = await query(
                `INSERT INTO customers (organization_id, name, phone, customer_type, notes)
                 VALUES ($1, $2, $3, 'residential', 'Created via WhatsApp Bot')
                 RETURNING id`,
                [account.organization_id, contactName || `WhatsApp Customer ${customerPhone.slice(-4)}`, customerPhone]
            );
            customerId = newCust.rows[0].id;
            await query(
                `UPDATE whatsapp_conversations SET customer_id = $1, updated_at = NOW() WHERE id = $2`,
                [customerId, conversation.id]
            );
        }

        const matchedService =
            (classification.slots?.serviceId && availableServices.find((s) => s.id === classification.slots.serviceId)) ||
            aiIntentService._matchService(String(text || '').toLowerCase(), availableServices) ||
            availableServices[0];

        if (!matchedService) {
            await query(`UPDATE whatsapp_conversations SET state = 'HUMAN_HANDOVER', updated_at = NOW() WHERE id = $1`, [conversation.id]);
            return this._sendReply({
                account,
                conversationId: conversation.id,
                to: customerPhone,
                body: `Thank you! Our ${orgName} team has received your booking request and will confirm your slot shortly.`,
            });
        }

        const reqNumber = `REQ-WA-${Date.now().toString().slice(-6)}`;
        const srRes = await query(
            `INSERT INTO service_requests (
                organization_id, customer_id, service_id, request_number, title, description, priority, status, source
             ) VALUES ($1, $2, $3, $4, $5, $6, 'MEDIUM', 'NEW', 'WHATSAPP')
             RETURNING id, request_number`,
            [
                account.organization_id,
                customerId,
                matchedService.id,
                reqNumber,
                `${matchedService.name} (WhatsApp)`,
                text || `Requested via WhatsApp`,
            ]
        );

        await query(
            `UPDATE whatsapp_conversations SET state = 'IDLE', context = '{}'::jsonb, updated_at = NOW() WHERE id = $1`,
            [conversation.id]
        );

        return this._sendReply({
            account,
            conversationId: conversation.id,
            to: customerPhone,
            body: `✅ Service request *${srRes.rows[0].request_number}* created for *${matchedService.name}* with ${orgName}. Our team will assign a technician shortly!`,
        });
    }

    async listConversations(organizationId, { state, limit = 30 } = {}) {
        const params = [organizationId];
        let stateClause = '';
        if (state) {
            params.push(state);
            stateClause = `AND wc.state = $${params.length}`;
        }
        const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
        params.push(safeLimit);

        const res = await query(
            `SELECT wc.id, wc.organization_id, wc.customer_id, wc.customer_phone, wc.state,
                    wc.consent_status, wc.assigned_user_id, wc.last_message_at, wc.created_at, wc.updated_at,
                    c.name AS customer_name,
                    (SELECT m.content FROM whatsapp_messages m
                     WHERE m.conversation_id = wc.id AND m.organization_id = wc.organization_id
                     ORDER BY m.created_at DESC LIMIT 1) AS last_message_content
             FROM whatsapp_conversations wc
             LEFT JOIN customers c ON c.id = wc.customer_id
             WHERE wc.organization_id = $1 ${stateClause}
             ORDER BY wc.last_message_at DESC NULLS LAST, wc.updated_at DESC
             LIMIT $${params.length}`,
            params
        );
        return res.rows;
    }

    async getConversationMessages(organizationId, conversationId) {
        const convRes = await query(
            `SELECT wc.id, wc.organization_id, wc.customer_id, wc.customer_phone, wc.state,
                    wc.consent_status, wc.assigned_user_id, wc.last_message_at, wc.created_at, wc.updated_at,
                    c.name AS customer_name
             FROM whatsapp_conversations wc
             LEFT JOIN customers c ON c.id = wc.customer_id
             WHERE wc.id = $1 AND wc.organization_id = $2`,
            [conversationId, organizationId]
        );
        if (convRes.rows.length === 0) {
            throw new NotFoundError('Conversation not found');
        }

        const msgRes = await query(
            `SELECT id, wa_message_id, direction, message_type, content, status, created_at
             FROM whatsapp_messages
             WHERE conversation_id = $1 AND organization_id = $2
             ORDER BY created_at ASC
             LIMIT 200`,
            [conversationId, organizationId]
        );

        return {
            conversation: convRes.rows[0],
            messages: msgRes.rows,
        };
    }

    async sendAgentReply({ organizationId, conversationId, userId, message }) {
        const convRes = await query(
            `SELECT id, organization_id, customer_phone, state, assigned_user_id
             FROM whatsapp_conversations
             WHERE id = $1 AND organization_id = $2`,
            [conversationId, organizationId]
        );
        if (convRes.rows.length === 0) {
            throw new NotFoundError('Conversation not found');
        }
        const conversation = convRes.rows[0];

        if (conversation.assigned_user_id && conversation.assigned_user_id !== userId) {
            throw new ConflictError('Conversation is currently assigned to another support agent.');
        }

        const accRes = await query(
            `SELECT id, organization_id, phone_number_id, encrypted_access_token
             FROM organization_whatsapp_accounts
             WHERE organization_id = $1 AND status = 'CONNECTED'
             LIMIT 1`,
            [organizationId]
        );
        if (accRes.rows.length === 0) {
            throw new ValidationError('No active WhatsApp account connected for this organization');
        }
        const account = accRes.rows[0];

        const claimRes = await query(
            `UPDATE whatsapp_conversations
             SET assigned_user_id = $1,
                 state = 'HUMAN_HANDOVER',
                 last_message_at = NOW(),
                 updated_at = NOW()
             WHERE id = $2 AND organization_id = $3
               AND (assigned_user_id IS NULL OR assigned_user_id = $1)
             RETURNING id`,
            [userId, conversationId, organizationId]
        );
        if (claimRes.rows.length === 0) {
            throw new ConflictError('Conversation was claimed by another support agent.');
        }

        await query(
            `UPDATE whatsapp_handovers
             SET assigned_user_id = COALESCE(assigned_user_id, $1),
                 assigned_at = COALESCE(assigned_at, NOW()),
                 first_response_at = COALESCE(first_response_at, NOW()),
                 updated_at = NOW()
             WHERE conversation_id = $2 AND organization_id = $3 AND status = 'OPEN'`,
            [userId, conversationId, organizationId]
        );

        return this._sendReply({
            account,
            conversationId,
            to: conversation.customer_phone,
            body: message,
        });
    }

    async resolveConversation({ organizationId, conversationId, userId = null, userRole = null }) {
        const existingRes = await query(
            `SELECT id, assigned_user_id FROM whatsapp_conversations WHERE id = $1 AND organization_id = $2`,
            [conversationId, organizationId]
        );
        if (existingRes.rows.length === 0) {
            throw new NotFoundError('Conversation not found');
        }
        const existing = existingRes.rows[0];
        if (
            userId &&
            existing.assigned_user_id &&
            existing.assigned_user_id !== userId &&
            !['OWNER', 'ADMIN'].includes(userRole)
        ) {
            throw new ForbiddenError('Only the assigned agent or an Owner/Admin can resolve this handover.');
        }

        const res = await query(
            `UPDATE whatsapp_conversations
             SET state = 'IDLE', assigned_user_id = NULL, context = '{}'::jsonb, updated_at = NOW()
             WHERE id = $1 AND organization_id = $2
             RETURNING id, organization_id, customer_id, customer_phone, state, consent_status, assigned_user_id, last_message_at, updated_at`,
            [conversationId, organizationId]
        );
        await query(
            `UPDATE whatsapp_handovers
             SET status = 'RESOLVED', resolved_at = NOW(), updated_at = NOW()
             WHERE conversation_id = $1 AND organization_id = $2 AND status = 'OPEN'`,
            [conversationId, organizationId]
        );
        return res.rows[0];
    }

    async getAnalytics(organizationId) {
        const [convRes, msgRes, reqRes, custRes, aiRes, handoverRes] = await Promise.all([
            query(
                `SELECT
                    COUNT(*)::int AS total_conversations,
                    COUNT(*) FILTER (WHERE state IN ('HUMAN_HANDOVER', 'HUMAN_HANDOFF'))::int AS open_handovers,
                    COUNT(*) FILTER (WHERE consent_status = 'OPTED_OUT')::int AS opted_out_count,
                    COUNT(*) FILTER (
                        WHERE state IN ('BOOKING_COMPLETED', 'IDLE', 'RESOLVED')
                          AND id NOT IN (SELECT DISTINCT conversation_id FROM whatsapp_handovers WHERE organization_id = $1)
                    )::int AS ai_resolved_conversations
                 FROM whatsapp_conversations
                 WHERE organization_id = $1`,
                [organizationId]
            ),
            query(
                `SELECT
                    COUNT(*)::int AS total_messages,
                    COUNT(*) FILTER (WHERE direction = 'INBOUND')::int AS inbound_messages,
                    COUNT(*) FILTER (WHERE direction = 'OUTBOUND')::int AS outbound_messages,
                    COUNT(*) FILTER (WHERE direction = 'OUTBOUND' AND status IN ('DELIVERED', 'READ'))::int AS delivered_messages,
                    COUNT(*) FILTER (WHERE direction = 'OUTBOUND' AND status = 'FAILED')::int AS failed_messages
                 FROM whatsapp_messages
                 WHERE organization_id = $1`,
                [organizationId]
            ),
            query(
                `SELECT
                    COUNT(*)::int AS booking_requests,
                    COUNT(*) FILTER (WHERE status NOT IN ('CANCELLED'))::int AS confirmed_bookings,
                    COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled_bookings
                 FROM service_requests
                 WHERE organization_id = $1 AND source = 'WHATSAPP'`,
                [organizationId]
            ),
            query(
                `SELECT COUNT(*)::int AS new_customers
                 FROM customers
                 WHERE organization_id = $1 AND notes ILIKE '%WhatsApp%'`,
                [organizationId]
            ),
            query(
                `SELECT intent, COUNT(*)::int AS count,
                        COUNT(*) FILTER (WHERE prompt_injection_blocked)::int AS blocked_count
                 FROM whatsapp_ai_logs
                 WHERE organization_id = $1
                 GROUP BY intent
                 ORDER BY count DESC
                 LIMIT 10`,
                [organizationId]
            ),
            query(
                `SELECT
                    COUNT(*)::int AS total_handovers,
                    COUNT(*) FILTER (WHERE status = 'OPEN')::int AS open_count,
                    COUNT(*) FILTER (WHERE status = 'RESOLVED')::int AS resolved_count,
                    COALESCE(ROUND(AVG(EXTRACT(EPOCH FROM (first_response_at - requested_at))) FILTER (WHERE first_response_at IS NOT NULL)::numeric, 1), 0) AS avg_response_seconds
                 FROM whatsapp_handovers
                 WHERE organization_id = $1`,
                [organizationId]
            ),
        ]);

        const conv = convRes.rows[0] || { total_conversations: 0, open_handovers: 0, opted_out_count: 0, ai_resolved_conversations: 0 };
        const msg = msgRes.rows[0] || { total_messages: 0, inbound_messages: 0, outbound_messages: 0, delivered_messages: 0, failed_messages: 0 };
        const req = reqRes.rows[0] || { booking_requests: 0, confirmed_bookings: 0, cancelled_bookings: 0 };
        const handover = handoverRes.rows[0] || { total_handovers: 0, open_count: 0, resolved_count: 0, avg_response_seconds: 0 };

        const messageDeliveryRate = msg.outbound_messages > 0
            ? Number(((msg.delivered_messages / msg.outbound_messages) * 100).toFixed(1))
            : 0;
        const bookingConversionRate = conv.total_conversations > 0
            ? Number(((req.confirmed_bookings / conv.total_conversations) * 100).toFixed(1))
            : 0;

        return {
            conversations: conv,
            messages: msg,
            bookings: req.booking_requests,
            intents: aiRes.rows || [],
            handovers: handover,
            metrics: {
                totalConversations: conv.total_conversations,
                newCustomers: custRes.rows[0]?.new_customers || 0,
                bookingRequests: req.booking_requests,
                confirmedBookings: req.confirmed_bookings,
                cancelledBookings: req.cancelled_bookings,
                aiResolvedConversations: conv.ai_resolved_conversations,
                humanHandovers: handover.total_handovers,
                avgResponseTimeSeconds: Number(handover.avg_response_seconds || 0),
                messageDeliveryRate,
                failedMessages: msg.failed_messages,
                bookingConversionRate,
            },
        };
    }
}

module.exports = new WhatsAppBotService();
