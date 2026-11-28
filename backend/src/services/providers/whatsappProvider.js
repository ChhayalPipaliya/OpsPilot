const BaseProvider = require('./baseProvider');
const MockNotificationProvider = require('./mockNotificationProvider');
const env = require('../../config/env');
const { query } = require('../../config/db');
const { decryptGatewaySecret } = require('../../utils/gatewayEncryption');
const whatsappCloudClient = require('../whatsappCloudClient');
const logger = require('../../utils/logger');

class WhatsAppProvider extends BaseProvider {
    constructor() {
        super(env.NOTIFICATIONS?.WHATSAPP_PROVIDER || 'whatsapp_cloud', 'WHATSAPP');
        this.mockFallback = new MockNotificationProvider('WHATSAPP');
    }

    async send({ recipient, subject, body, metadata = {} }) {
        if (env.NODE_ENV !== 'production' && env.NOTIFICATIONS?.DEMO_MODE) {
            return this.mockFallback.send({ recipient, subject, body, metadata });
        }

        const organizationId = metadata?.organizationId;
        if (!organizationId) {
            return {
                success: false,
                provider: this.name,
                status: 'FAILED',
                error: 'organizationId is required for WhatsApp Cloud API delivery.',
                errorCode: 'WHATSAPP_ORG_MISSING',
            };
        }

        try {
            const { rows } = await query(
                `SELECT id, phone_number_id, encrypted_access_token, status
                 FROM organization_whatsapp_accounts
                 WHERE organization_id = $1 AND status = 'CONNECTED'
                 LIMIT 1`,
                [organizationId]
            );

            if (rows.length === 0) {
                return {
                    success: false,
                    provider: this.name,
                    status: 'FAILED',
                    error: 'WhatsApp Business account is not connected for this organization.',
                    errorCode: 'WHATSAPP_NOT_CONFIGURED',
                };
            }

            const account = rows[0];
            const accessToken = decryptGatewaySecret(account.encrypted_access_token);

            let result;
            if (metadata?.templateName) {
                result = await whatsappCloudClient.sendTemplateMessage({
                    phoneNumberId: account.phone_number_id,
                    accessToken,
                    to: recipient,
                    templateName: metadata.templateName,
                    languageCode: metadata.languageCode || 'en',
                    components: metadata.templateComponents || [],
                });
            } else if (metadata?.documentUrl) {
                result = await whatsappCloudClient.sendDocumentMessage({
                    phoneNumberId: account.phone_number_id,
                    accessToken,
                    to: recipient,
                    documentUrl: metadata.documentUrl,
                    filename: metadata.filename,
                    caption: metadata.caption || body,
                });
            } else if (metadata?.interactive?.type === 'button') {
                result = await whatsappCloudClient.sendInteractiveButtons({
                    phoneNumberId: account.phone_number_id,
                    accessToken,
                    to: recipient,
                    body,
                    buttons: metadata.interactive.buttons,
                    headerText: metadata.interactive.headerText,
                    footerText: metadata.interactive.footerText,
                });
            } else if (metadata?.interactive?.type === 'list') {
                result = await whatsappCloudClient.sendInteractiveList({
                    phoneNumberId: account.phone_number_id,
                    accessToken,
                    to: recipient,
                    body,
                    buttonText: metadata.interactive.buttonText,
                    sections: metadata.interactive.sections,
                    headerText: metadata.interactive.headerText,
                    footerText: metadata.interactive.footerText,
                });
            } else {
                result = await whatsappCloudClient.sendTextMessage({
                    phoneNumberId: account.phone_number_id,
                    accessToken,
                    to: recipient,
                    body,
                });
            }

            return {
                success: true,
                provider: this.name,
                providerMessageId: result.messageId,
                status: 'SENT',
            };
        } catch (err) {
            const permanentFailure = whatsappCloudClient.isPermanentError(err);
            logger.error('[WhatsAppProvider] Cloud API send failed:', {
                organizationId,
                errorCode: err.code || 'WHATSAPP_SEND_ERROR',
                permanentFailure,
                message: err.message,
            });
            return {
                success: false,
                provider: this.name,
                status: 'FAILED',
                permanentFailure,
                error: err.message,
                errorCode: err.code ? String(err.code) : 'WHATSAPP_SEND_ERROR',
            };
        }
    }
}

module.exports = WhatsAppProvider;
