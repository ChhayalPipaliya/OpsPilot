const { query, getClient } = require('../config/db');
const env = require('../config/env');
const { encryptGatewaySecret, decryptGatewaySecret } = require('../utils/gatewayEncryption');
const { ValidationError, ConflictError, NotFoundError } = require('../utils/errors');
const { getSampleBotConfig, validateBotConfig } = require('../config/whatsappBotDefaults');
const whatsappCloudClient = require('./whatsappCloudClient');
const logger = require('../utils/logger');

const DEFAULT_BOT_CONFIG = {
    greetingMessage: 'Hello! Welcome to our service desk. How can we help you today?',
    handoffMessage: 'Connecting you to our support team. A representative will reply shortly.',
    autoReplyEnabled: true,
    allowBooking: true,
    allowQuotation: true,
    allowInvoices: true,
    allowPayments: true,
    allowHumanHandover: true,
};

const formatAccountRow = (row) => {
    if (!row) return null;
    return {
        id: row.id,
        organizationId: row.organization_id,
        wabaId: row.waba_id,
        phoneNumberId: row.phone_number_id,
        displayPhoneNumber: row.display_phone_number,
        verifiedName: row.verified_name,
        botEnabled: row.bot_enabled,
        aiEnabled: row.ai_enabled,
        botConfig: { ...DEFAULT_BOT_CONFIG, ...(row.bot_config || {}) },
        status: row.status,
        lastError: row.last_error,
        connectedAt: row.connected_at,
        updatedAt: row.updated_at,
        hasToken: Boolean(row.encrypted_access_token && row.status === 'CONNECTED'),
    };
};

class WhatsAppAccountService {
    async getAccount(organizationId) {
        const { rows } = await query(
            `SELECT id, organization_id, waba_id, phone_number_id, display_phone_number,
                    verified_name, encrypted_access_token, bot_enabled, ai_enabled, bot_config,
                    status, last_error, connected_at, updated_at
             FROM organization_whatsapp_accounts
             WHERE organization_id = $1
             LIMIT 1`,
            [organizationId]
        );

        const orgBtRes = await query(
            `SELECT bt.key AS business_type_key
             FROM organizations o
             JOIN business_types bt ON bt.id = o.business_type_id
             WHERE o.id = $1`,
            [organizationId]
        ).catch(() => ({ rows: [] }));
        const businessTypeKey = orgBtRes.rows[0]?.business_type_key || 'ac_hvac';
        const sampleConfig = getSampleBotConfig(businessTypeKey);

        if (rows.length === 0) {
            return {
                connected: false,
                account: null,
                sampleConfig,
                telemetry: {
                    webhookStatus: env.WHATSAPP?.META_APP_SECRET && env.WHATSAPP?.WEBHOOK_VERIFY_TOKEN ? 'CONFIGURED' : 'PENDING_SETUP',
                    lastWebhookAt: null,
                    lastSuccessfulMessageAt: null,
                    lastSuccessfulMessagePreview: null,
                },
                metaConfig: {
                    embeddedSignupEnabled: Boolean(env.WHATSAPP?.META_APP_ID),
                    appId: env.WHATSAPP?.META_APP_ID || null,
                },
            };
        }

        const [webhookRes, msgRes] = await Promise.all([
            query(
                `SELECT created_at, status FROM whatsapp_webhook_events
                 WHERE organization_id = $1
                 ORDER BY created_at DESC LIMIT 1`,
                [organizationId]
            ).catch(() => ({ rows: [] })),
            query(
                `SELECT created_at, content FROM whatsapp_messages
                 WHERE organization_id = $1 AND direction = 'OUTBOUND' AND status IN ('SENT', 'DELIVERED', 'READ')
                 ORDER BY created_at DESC LIMIT 1`,
                [organizationId]
            ).catch(() => ({ rows: [] })),
        ]);

        const webhookConfigured = Boolean(env.WHATSAPP?.META_APP_SECRET && env.WHATSAPP?.WEBHOOK_VERIFY_TOKEN);
        const webhookStatus = webhookRes.rows.length > 0
            ? 'ACTIVE'
            : (webhookConfigured ? 'CONFIGURED' : 'PENDING_SETUP');

        const account = formatAccountRow(rows[0]);
        return {
            connected: account.status === 'CONNECTED',
            account,
            sampleConfig,
            telemetry: {
                webhookStatus,
                lastWebhookAt: webhookRes.rows[0]?.created_at || null,
                lastSuccessfulMessageAt: msgRes.rows[0]?.created_at || null,
                lastSuccessfulMessagePreview: msgRes.rows[0]?.content ? String(msgRes.rows[0].content).slice(0, 80) : null,
            },
            metaConfig: {
                embeddedSignupEnabled: Boolean(env.WHATSAPP?.META_APP_ID),
                appId: env.WHATSAPP?.META_APP_ID || null,
            },
        };
    }

    async connectAccount({
        organizationId,
        wabaId,
        phoneNumberId,
        accessToken,
        displayPhoneNumber = null,
        verifiedName = null,
        botConfig = {},
        verifiedOwnership = null,
    }) {
        const cleanWabaId = String(wabaId || '').trim();
        const cleanPhoneNumberId = String(phoneNumberId || '').trim();
        const cleanToken = String(accessToken || '').trim();

        if (!cleanWabaId || !cleanPhoneNumberId || !cleanToken) {
            throw new ValidationError('wabaId, phoneNumberId, and accessToken are required.');
        }

        if (!/^[A-Za-z0-9_-]{3,128}$/.test(cleanWabaId)) {
            throw new ValidationError('Invalid wabaId format.');
        }
        if (!/^[A-Za-z0-9_-]{3,128}$/.test(cleanPhoneNumberId)) {
            throw new ValidationError('Invalid phoneNumberId format.');
        }

        // Enforce Meta token & WABA/Phone Number ownership verification before any DB write
        const ownership =
            verifiedOwnership ||
            (await this.verifyMetaTokenAndOwnership({
                accessToken: cleanToken,
                wabaId: cleanWabaId,
                phoneNumberId: cleanPhoneNumberId,
            }));

        const encryptedToken = encryptGatewaySecret(cleanToken);
        const mergedConfig = { ...DEFAULT_BOT_CONFIG, ...(botConfig || {}) };
        const resolvedDisplayPhone =
            ownership?.displayPhoneNumber || (displayPhoneNumber ? String(displayPhoneNumber).trim() : null);
        const resolvedVerifiedName =
            ownership?.verifiedName || (verifiedName ? String(verifiedName).trim() : null);

        const client = await getClient();
        try {
            await client.query('BEGIN');

            // Serialize concurrent connection attempts for the same WABA or Phone Number ID
            const lockKeys = [
                `wa_phone:${cleanPhoneNumberId}`,
                `wa_waba:${cleanWabaId}`,
            ].sort();
            for (const key of lockKeys) {
                await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [key]);
            }

            // Prevent another organization from hijacking an already-connected phoneNumberId or wabaId
            const { rows: conflictRows } = await client.query(
                `SELECT organization_id, phone_number_id, waba_id
                 FROM organization_whatsapp_accounts
                 WHERE organization_id != $3
                   AND status = 'CONNECTED'
                   AND (phone_number_id = $1 OR waba_id = $2)
                 FOR UPDATE
                 LIMIT 1`,
                [cleanPhoneNumberId, cleanWabaId, organizationId]
            );
            if (conflictRows.length > 0) {
                if (conflictRows[0].phone_number_id === cleanPhoneNumberId) {
                    throw new ConflictError('This WhatsApp phone_number_id is already connected to another organization.');
                }
                throw new ConflictError('This WhatsApp Business Account (waba_id) is already connected to another organization.');
            }

            const { rows } = await client.query(
                `INSERT INTO organization_whatsapp_accounts (
                    organization_id, waba_id, phone_number_id, display_phone_number,
                    verified_name, encrypted_access_token, bot_enabled, ai_enabled,
                    bot_config, status, last_error, connected_at, updated_at
                ) VALUES ($1, $2, $3, $4, $5, $6, true, true, $7::jsonb, 'CONNECTED', NULL, NOW(), NOW())
                ON CONFLICT (organization_id) DO UPDATE SET
                    waba_id = EXCLUDED.waba_id,
                    phone_number_id = EXCLUDED.phone_number_id,
                    display_phone_number = COALESCE(EXCLUDED.display_phone_number, organization_whatsapp_accounts.display_phone_number),
                    verified_name = COALESCE(EXCLUDED.verified_name, organization_whatsapp_accounts.verified_name),
                    encrypted_access_token = EXCLUDED.encrypted_access_token,
                    status = 'CONNECTED',
                    last_error = NULL,
                    connected_at = NOW(),
                    updated_at = NOW()
                RETURNING id, organization_id, waba_id, phone_number_id, display_phone_number,
                          verified_name, encrypted_access_token, bot_enabled, ai_enabled, bot_config,
                          status, last_error, connected_at, updated_at`,
                [
                    organizationId,
                    cleanWabaId,
                    cleanPhoneNumberId,
                    resolvedDisplayPhone,
                    resolvedVerifiedName,
                    encryptedToken,
                    JSON.stringify(mergedConfig),
                ]
            );

            await client.query('COMMIT');
            logger.info(`[WhatsAppAccountService] Connected WhatsApp phone_number_id=${cleanPhoneNumberId} for org=${organizationId}`);
            return formatAccountRow(rows[0]);
        } catch (err) {
            await client.query('ROLLBACK').catch(() => {});
            throw err;
        } finally {
            client.release();
        }
    }

    async verifyMetaTokenAndOwnership({ accessToken, wabaId, phoneNumberId, forceVerify = false }) {
        const isProd = env.NODE_ENV === 'production';
        if (!isProd && env.NOTIFICATIONS?.DEMO_MODE && !forceVerify) {
            return {
                verified: true,
                mode: 'demo',
                wabaId: String(wabaId),
                phoneNumberId: String(phoneNumberId),
            };
        }

        try {
            return await whatsappCloudClient.verifyWabaOwnership({
                accessToken,
                wabaId,
                phoneNumberId,
            });
        } catch (err) {
            if (err.statusCode === 401 || err.statusCode === 403 || err.statusCode === 400) {
                throw new ValidationError(err.message);
            }
            throw new ValidationError(`Meta token verification failed: ${err.message}`);
        }
    }

    async connectViaEmbeddedSignup({
        organizationId,
        code,
        redirectUri,
        wabaId,
        phoneNumberId,
        displayPhoneNumber = null,
        verifiedName = null,
    }) {
        if (!code || !wabaId || !phoneNumberId) {
            throw new ValidationError('Authorization code, wabaId, and phoneNumberId are required.');
        }

        const tokenData = await whatsappCloudClient.exchangeEmbeddedSignupCode({ code, redirectUri });
        const ownership = await this.verifyMetaTokenAndOwnership({
            accessToken: tokenData.access_token,
            wabaId,
            phoneNumberId,
        });

        await whatsappCloudClient.subscribeWabaToApp({ wabaId, accessToken: tokenData.access_token });
        return this.connectAccount({
            organizationId,
            wabaId,
            phoneNumberId,
            accessToken: tokenData.access_token,
            displayPhoneNumber: ownership.displayPhoneNumber || displayPhoneNumber,
            verifiedName: ownership.verifiedName || verifiedName,
            verifiedOwnership: ownership,
        });
    }

    async updateSettings({ organizationId, botEnabled, aiEnabled, botConfig }) {
        const { rows: existingRows } = await query(
            `SELECT id, bot_enabled, ai_enabled, bot_config
             FROM organization_whatsapp_accounts
             WHERE organization_id = $1
             LIMIT 1`,
            [organizationId]
        );

        if (existingRows.length === 0) {
            throw new NotFoundError('No WhatsApp Business account found for this organization.');
        }

        const current = existingRows[0];
        const nextBotEnabled = typeof botEnabled === 'boolean' ? botEnabled : current.bot_enabled;
        const nextAiEnabled = typeof aiEnabled === 'boolean' ? aiEnabled : current.ai_enabled;
        let nextBotConfig = current.bot_config || DEFAULT_BOT_CONFIG;
        if (botConfig && typeof botConfig === 'object') {
            validateBotConfig(botConfig);
            const currentVersion = Number(current.bot_config?.configVersion || 1);
            nextBotConfig = {
                ...DEFAULT_BOT_CONFIG,
                ...(current.bot_config || {}),
                ...botConfig,
                configVersion: currentVersion + 1,
                updatedAt: new Date().toISOString(),
            };
        }

        const { rows } = await query(
            `UPDATE organization_whatsapp_accounts
             SET bot_enabled = $1,
                 ai_enabled = $2,
                 bot_config = $3::jsonb,
                 updated_at = NOW()
             WHERE organization_id = $4
             RETURNING id, organization_id, waba_id, phone_number_id, display_phone_number,
                       verified_name, encrypted_access_token, bot_enabled, ai_enabled, bot_config,
                       status, last_error, connected_at, updated_at`,
            [nextBotEnabled, nextAiEnabled, JSON.stringify(nextBotConfig), organizationId]
        );

        return formatAccountRow(rows[0]);
    }

    async disconnectAccount(organizationId) {
        const { rows } = await query(
            `UPDATE organization_whatsapp_accounts
             SET status = 'DISCONNECTED',
                 bot_enabled = false,
                 ai_enabled = false,
                 encrypted_access_token = '',
                 updated_at = NOW()
             WHERE organization_id = $1
             RETURNING id, organization_id, waba_id, phone_number_id, status, updated_at`,
            [organizationId]
        );

        if (rows.length === 0) {
            throw new NotFoundError('No WhatsApp Business account found for this organization.');
        }

        logger.info(`[WhatsAppAccountService] Disconnected WhatsApp account for org=${organizationId}`);
        return {
            disconnected: true,
            organizationId,
            status: rows[0].status,
        };
    }

    async sendTestMessage({ organizationId, to, message }) {
        const cleanTo = String(to || '').trim();
        if (!cleanTo) {
            throw new ValidationError('Recipient phone number (to) is required.');
        }

        const { rows } = await query(
            `SELECT id, phone_number_id, encrypted_access_token, status
             FROM organization_whatsapp_accounts
             WHERE organization_id = $1 AND status = 'CONNECTED'
             LIMIT 1`,
            [organizationId]
        );
        if (rows.length === 0) {
            throw new ValidationError('No active WhatsApp Business account connected for this organization.');
        }

        const account = rows[0];
        const bodyText = (message && String(message).trim()) || 'OpsPilot WhatsApp Cloud API test message.';

        if (env.NOTIFICATIONS?.DEMO_MODE) {
            return {
                to: cleanTo,
                messageId: `wa_test_${Date.now()}`,
                status: 'SENT',
                mode: 'demo',
            };
        }

        const accessToken = decryptGatewaySecret(account.encrypted_access_token);
        const result = await whatsappCloudClient.sendTextMessage({
            phoneNumberId: account.phone_number_id,
            accessToken,
            to: cleanTo,
            body: bodyText,
        });

        return {
            to: cleanTo,
            messageId: result.messageId,
            status: result.messageId ? 'SENT' : 'FAILED',
            mode: 'live',
        };
    }
}

module.exports = new WhatsAppAccountService();
