const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');
const env = require('../config/env');
const serviceRequestService = require('./serviceRequestService');
const paymentService = require('./paymentService');
const {
    AuthenticationError,
    ForbiddenError,
    ValidationError,
    NotFoundError,
} = require('../utils/errors');
const logger = require('../utils/logger');

const APPROVED_TOOLS = new Set([
    'get_services',
    'get_service_details',
    'check_availability',
    'create_booking_draft',
    'confirm_booking',
    'get_booking_status',
    'get_quotation',
    'get_invoice',
    'create_payment_link',
    'request_human_support',
]);

class AiToolRegistry {
    isAllowedTool(toolName) {
        return APPROVED_TOOLS.has(String(toolName || '').trim());
    }

    async executeTool({ toolName, organizationId, customerId = null, conversationId = null, args = {} }) {
        const cleanTool = String(toolName || '').trim();
        if (!this.isAllowedTool(cleanTool)) {
            logger.warn('[AiToolRegistry] Blocked unauthorized AI tool call', {
                toolName: cleanTool,
                organizationId,
            });
            throw new ForbiddenError(`Unauthorized AI tool: ${cleanTool}`);
        }

        if (!organizationId) {
            throw new ValidationError('Trusted server-side organizationId is required for AI tool execution.');
        }

        switch (cleanTool) {
            case 'get_services': {
                const res = await query(
                    `SELECT s.id, s.name, s.description, s.base_price
                     FROM services s
                     JOIN organizations o ON o.business_type_id = s.business_type_id
                     WHERE o.id = $1 AND s.is_active = true
                     ORDER BY s.name ASC`,
                    [organizationId]
                );
                return { services: res.rows };
            }

            case 'get_service_details': {
                if (!args.serviceId) throw new ValidationError('serviceId is required');
                const res = await query(
                    `SELECT s.id, s.name, s.description, s.base_price
                     FROM services s
                     JOIN organizations o ON o.business_type_id = s.business_type_id
                     WHERE s.id = $1 AND o.id = $2 AND s.is_active = true`,
                    [args.serviceId, organizationId]
                );
                if (res.rows.length === 0) throw new NotFoundError('Service not found for this organization');
                return { service: res.rows[0] };
            }

            case 'check_availability': {
                const { preferredDate, preferredTime } = args;
                const [techRes, slotRes] = await Promise.all([
                    query(
                        `SELECT COUNT(*)::int AS active_techs FROM users
                         WHERE organization_id = $1 AND role = 'TECHNICIAN' AND status = 'ACTIVE'`,
                        [organizationId]
                    ),
                    preferredDate && preferredTime
                        ? query(
                            `SELECT COUNT(*)::int AS booked_count FROM service_requests
                             WHERE organization_id = $1 AND preferred_date = $2 AND preferred_time_start = $3
                               AND status NOT IN ('CANCELLED', 'COMPLETED')`,
                            [organizationId, preferredDate, preferredTime]
                        )
                        : Promise.resolve({ rows: [{ booked_count: 0 }] }),
                ]);
                const activeTechs = techRes.rows[0]?.active_techs || 0;
                const bookedCount = slotRes.rows[0]?.booked_count || 0;
                return {
                    available: activeTechs > 0 && bookedCount < activeTechs,
                    activeTechs,
                    bookedCount,
                };
            }

            case 'create_booking_draft': {
                if (!conversationId) throw new ValidationError('conversationId is required');
                const draft = {
                    serviceId: args.serviceId || null,
                    location: args.location || null,
                    preferredDate: args.preferredDate || null,
                    preferredTime: args.preferredTime || null,
                };
                await query(
                    `UPDATE whatsapp_conversations
                     SET state = 'CONFIRMATION_REQUIRED',
                         context = COALESCE(context, '{}'::jsonb) || $1::jsonb,
                         updated_at = NOW()
                     WHERE id = $2 AND organization_id = $3`,
                    [JSON.stringify(draft), conversationId, organizationId]
                );
                return { draft, awaitingConfirmation: true };
            }

            case 'confirm_booking': {
                if (!customerId || !args.serviceId) {
                    throw new ValidationError('customerId and serviceId are required to confirm booking.');
                }
                const created = await serviceRequestService.createRequest({
                    organizationId,
                    userId: null,
                    data: {
                        customerId,
                        serviceId: args.serviceId,
                        title: args.title || 'WhatsApp Service Booking',
                        description: args.description || 'Booked via WhatsApp AI Assistant',
                        priority: 'MEDIUM',
                        source: 'WHATSAPP',
                        allowPartial: true,
                        preferredDate: args.preferredDate || null,
                        preferredTimeStart: args.preferredTime || null,
                        customFieldsData: args.customFieldsData || {},
                        idempotencyKey: args.idempotencyKey || null,
                    },
                });
                return { booking: created };
            }

            case 'get_booking_status': {
                if (!customerId) return { bookings: [] };
                const res = await query(
                    `SELECT id, request_number, title, status, preferred_date, preferred_time_start, created_at
                     FROM service_requests
                     WHERE organization_id = $1 AND customer_id = $2
                     ORDER BY created_at DESC LIMIT 5`,
                    [organizationId, customerId]
                );
                return { bookings: res.rows };
            }

            case 'get_quotation': {
                if (!customerId) return { quotations: [] };
                const res = await query(
                    `SELECT id, quotation_number, total_amount, status, created_at
                     FROM quotations
                     WHERE organization_id = $1 AND customer_id = $2
                     ORDER BY created_at DESC LIMIT 5`,
                    [organizationId, customerId]
                );
                return { quotations: res.rows };
            }

            case 'get_invoice': {
                if (!customerId) return { invoices: [] };
                const res = await query(
                    `SELECT id, invoice_number, total_amount, balance_due, status, created_at
                     FROM invoices
                     WHERE organization_id = $1 AND customer_id = $2
                     ORDER BY created_at DESC LIMIT 5`,
                    [organizationId, customerId]
                );
                return { invoices: res.rows };
            }

            case 'create_payment_link': {
                if (!customerId || !args.invoiceId) {
                    throw new ValidationError('customerId and invoiceId are required');
                }
                const res = await query(
                    `SELECT id, invoice_number, balance_due, status
                     FROM invoices
                     WHERE id = $1 AND organization_id = $2 AND customer_id = $3`,
                    [args.invoiceId, organizationId, customerId]
                );
                if (res.rows.length === 0) {
                    throw new NotFoundError('Invoice not found for this customer and organization');
                }
                const inv = res.rows[0];
                let orderId = null;
                try {
                    const initiated = await paymentService.initiateRazorpayOrder({
                        organizationId,
                        invoiceId: inv.id,
                        customerId,
                    });
                    orderId = initiated?.razorpayOrder?.id || initiated?.payment?.gateway_order_id || null;
                } catch (err) {
                    if (err.code !== 'GATEWAY_NOT_CONFIGURED' && err.statusCode !== 400) {
                        throw err;
                    }
                }
                return {
                    invoiceNumber: inv.invoice_number,
                    balanceDue: Number(inv.balance_due || 0),
                    orderId,
                    paymentUrl: this.createExpiringPortalLink({
                        type: 'invoice',
                        id: inv.id,
                        organizationId,
                        customerId,
                    }),
                };
            }

            case 'request_human_support': {
                if (!conversationId) throw new ValidationError('conversationId is required');
                await query(
                    `UPDATE whatsapp_conversations SET state = 'HUMAN_HANDOVER', updated_at = NOW()
                     WHERE id = $1 AND organization_id = $2`,
                    [conversationId, organizationId]
                );
                await query(
                    `INSERT INTO whatsapp_handovers (organization_id, conversation_id, reason, status)
                     VALUES ($1, $2, $3, 'OPEN')`,
                    [organizationId, conversationId, String(args.reason || 'AI_ESCALATED').slice(0, 255)]
                );
                return { escalated: true, state: 'HUMAN_HANDOVER' };
            }

            default:
                throw new ForbiddenError(`Unauthorized AI tool: ${cleanTool}`);
        }
    }

    _getPortalLinkSecret() {
        if (env.WHATSAPP?.PORTAL_LINK_SECRET) {
            return env.WHATSAPP.PORTAL_LINK_SECRET;
        }
        const baseSecret = env.JWT?.ACCESS_SECRET || 'dev_only_insecure_jwt_access_secret';
        return crypto
            .createHmac('sha256', baseSecret)
            .update('whatsapp_portal_link')
            .digest('hex');
    }

    createExpiringPortalLink({ type, id, organizationId, customerId, expiresIn = '15m' }) {
        if (!['invoice', 'quotation'].includes(type)) {
            throw new ValidationError('Unsupported portal resource type');
        }
        const portalBase = env.CLIENT_URL || 'http://localhost:5173';
        const secret = this._getPortalLinkSecret();
        const token = jwt.sign(
            {
                tokenPurpose: 'WHATSAPP_PORTAL_LINK',
                scope: `whatsapp_${type}`,
                id: String(id),
                organizationId: String(organizationId),
                customerId: String(customerId),
            },
            secret,
            {
                audience: 'whatsapp_portal_link',
                subject: String(customerId),
                expiresIn,
            }
        );
        return `${portalBase}/customer/${type}s/${id}?token=${encodeURIComponent(token)}`;
    }

    async verifyPortalLinkToken({ token, expectedType, expectedId }) {
        if (!token || typeof token !== 'string') {
            throw new AuthenticationError('Portal link token is required');
        }
        if (!['invoice', 'quotation'].includes(expectedType)) {
            throw new ValidationError('Unsupported portal resource type');
        }

        let decoded;
        try {
            decoded = jwt.verify(token, this._getPortalLinkSecret(), {
                audience: 'whatsapp_portal_link',
            });
        } catch (err) {
            if (err.name === 'TokenExpiredError') {
                throw new AuthenticationError('Portal link has expired');
            }
            throw new AuthenticationError('Invalid portal link token');
        }

        if (decoded.tokenPurpose !== 'WHATSAPP_PORTAL_LINK') {
            throw new ForbiddenError('Invalid portal token purpose');
        }

        const expectedScope = `whatsapp_${expectedType}`;
        if (decoded.scope !== expectedScope) {
            throw new ForbiddenError('Portal token scope does not match resource type');
        }

        if (String(decoded.id) !== String(expectedId)) {
            throw new ForbiddenError('Portal token does not match requested resource');
        }

        if (!decoded.organizationId || !decoded.customerId) {
            throw new ForbiddenError('Portal token missing ownership claims');
        }

        if (expectedType === 'invoice') {
            const res = await query(
                `SELECT id, invoice_number, subtotal, tax_amount, total_amount, balance_due, status, currency, created_at
                 FROM invoices
                 WHERE id = $1 AND organization_id = $2 AND customer_id = $3`,
                [expectedId, decoded.organizationId, decoded.customerId]
            );
            if (!res.rows.length) {
                throw new NotFoundError('Invoice not found for this customer');
            }
            return {
                resourceType: 'invoice',
                organizationId: decoded.organizationId,
                customerId: decoded.customerId,
                resource: res.rows[0],
            };
        }

        const res = await query(
            `SELECT id, quotation_number, title, subtotal, tax_amount, total_amount, status, created_at
             FROM quotations
             WHERE id = $1 AND organization_id = $2 AND customer_id = $3`,
            [expectedId, decoded.organizationId, decoded.customerId]
        );
        if (!res.rows.length) {
            throw new NotFoundError('Quotation not found for this customer');
        }
        return {
            resourceType: 'quotation',
            organizationId: decoded.organizationId,
            customerId: decoded.customerId,
            resource: res.rows[0],
        };
    }
}

module.exports = new AiToolRegistry();
module.exports.APPROVED_TOOLS = APPROVED_TOOLS;
