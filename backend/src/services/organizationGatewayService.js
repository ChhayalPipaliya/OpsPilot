const { query } = require('../config/db');
const { encryptGatewaySecret, decryptGatewaySecret } = require('../utils/gatewayEncryption');
const razorpayService = require('./razorpayService');
const { ValidationError, NotFoundError, AuthorizationError } = require('../utils/errors');
const logger = require('../utils/logger');

function maskKeyId(keyId) {
    if (!keyId || typeof keyId !== 'string') return null;
    if (keyId.length <= 12) return keyId;
    const prefix = keyId.slice(0, 9);
    const suffix = keyId.slice(-4);
    return `${prefix}****${suffix}`;
}

function sanitizeGatewayResponse(row) {
    if (!row) return null;
    return {
        id: row.id,
        organizationId: row.organization_id,
        provider: row.provider,
        keyId: row.key_id,
        maskedKeyId: maskKeyId(row.key_id),
        isActive: !!row.is_active,
        verificationStatus: row.verification_status,
        hasWebhookSecret: !!row.encrypted_webhook_secret,
        verifiedAt: row.verified_at,
        lastVerifiedAt: row.last_verified_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

class OrganizationGatewayService {
    async getGatewayConfig(organizationId) {
        if (!organizationId) {
            throw new ValidationError('Organization ID is required.');
        }

        const { rows } = await query(
            `SELECT id, organization_id, provider, key_id, is_active,
                verification_status, encrypted_webhook_secret,
                verified_at, last_verified_at, created_at, updated_at
            FROM organization_payment_gateways
            WHERE organization_id = $1 AND provider = 'RAZORPAY'
            LIMIT 1`,
            [organizationId]
        );

        if (rows.length === 0) {
            return {
                isConfigured: false,
                provider: 'RAZORPAY',
                isActive: false,
                verificationStatus: 'UNVERIFIED',
            };
        }

        return {
            isConfigured: true,
            ...sanitizeGatewayResponse(rows[0]),
        };
    }

    async saveGatewayConfig({ organizationId, provider = 'RAZORPAY', keyId, keySecret, webhookSecret, userId }) {
        if (!organizationId) {
            throw new ValidationError('Organization ID is required.');
        }
        if (!keyId || typeof keyId !== 'string' || keyId.trim().length < 8) {
            throw new ValidationError('A valid Razorpay Key ID is required (min 8 characters).');
        }
        if (!keySecret || typeof keySecret !== 'string' || keySecret.trim().length < 8) {
            throw new ValidationError('A valid Razorpay Key Secret is required (min 8 characters).');
        }

        const trimmedKeyId = keyId.trim();
        const trimmedKeySecret = keySecret.trim();
        const trimmedWebhookSecret = webhookSecret && typeof webhookSecret === 'string' ? webhookSecret.trim() : null;
        const encryptedSecret = encryptGatewaySecret(trimmedKeySecret);
        const encryptedWebhookSecret = trimmedWebhookSecret ? encryptGatewaySecret(trimmedWebhookSecret) : null;

        const { rows } = await query(
            `INSERT INTO organization_payment_gateways (
                organization_id, provider, key_id, encrypted_secret, encrypted_webhook_secret,
                is_active, verification_status, verified_at, last_verified_at, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, false, 'UNVERIFIED', NULL, NULL, NOW(), NOW())
            ON CONFLICT (organization_id, provider) DO UPDATE SET
                key_id = EXCLUDED.key_id,
                encrypted_secret = EXCLUDED.encrypted_secret,
                encrypted_webhook_secret = EXCLUDED.encrypted_webhook_secret,
                is_active = false,
                verification_status = 'UNVERIFIED',
                verified_at = NULL,
                updated_at = NOW()
            RETURNING id, organization_id, provider, key_id, is_active,
                verification_status, encrypted_webhook_secret,
                verified_at, last_verified_at, created_at, updated_at`,
            [organizationId, provider, trimmedKeyId, encryptedSecret, encryptedWebhookSecret]
        );

        return sanitizeGatewayResponse(rows[0]);
    }

    async verifyGatewayCredentials({ organizationId, userId }) {
        if (!organizationId) {
            throw new ValidationError('Organization ID is required.');
        }

        const { rows } = await query(
            `SELECT id, organization_id, provider, key_id, encrypted_secret, is_active, verification_status
            FROM organization_payment_gateways
            WHERE organization_id = $1 AND provider = 'RAZORPAY'
            LIMIT 1`,
            [organizationId]
        );

        if (rows.length === 0) {
            throw new NotFoundError('No payment gateway credentials configured for this organization.');
        }

        const gateway = rows[0];
        let decryptedSecret;
        try {
            decryptedSecret = decryptGatewaySecret(gateway.encrypted_secret);
        } catch (err) {
            await query(
                `UPDATE organization_payment_gateways SET
                    verification_status = 'FAILED', is_active = false, last_verified_at = NOW(), updated_at = NOW()
                WHERE id = $1`,
                [gateway.id]
            );
            throw new ValidationError(`Credential decryption failed: ${err.message}`);
        }

        const verification = await razorpayService.verifyCredentials({
            keyId: gateway.key_id,
            keySecret: decryptedSecret,
        });

        if (!verification.valid) {
            await query(
                `UPDATE organization_payment_gateways SET
                    verification_status = 'FAILED', is_active = false, last_verified_at = NOW(), updated_at = NOW()
                WHERE id = $1`,
                [gateway.id]
            );
            throw new ValidationError(`Gateway verification failed with provider: ${verification.error || 'Invalid credentials'}`);
        }

        const { rows: updatedRows } = await query(
            `UPDATE organization_payment_gateways SET
                verification_status = 'VERIFIED',
                is_active = true,
                verified_at = NOW(),
                last_verified_at = NOW(),
                verified_by = $1,
                updated_at = NOW()
            WHERE id = $2
            RETURNING id, organization_id, provider, key_id, is_active,
                verification_status, encrypted_webhook_secret,
                verified_at, last_verified_at, created_at, updated_at`,
            [userId || null, gateway.id]
        );

        return sanitizeGatewayResponse(updatedRows[0]);
    }

    async toggleGatewayStatus({ organizationId, isActive }) {
        if (!organizationId) {
            throw new ValidationError('Organization ID is required.');
        }

        const { rows } = await query(
            `SELECT id, is_active, verification_status, verified_at
            FROM organization_payment_gateways
            WHERE organization_id = $1 AND provider = 'RAZORPAY'
            LIMIT 1`,
            [organizationId]
        );

        if (rows.length === 0) {
            throw new NotFoundError('No payment gateway credentials configured for this organization.');
        }

        const gateway = rows[0];
        if (isActive) {
            if (gateway.verification_status !== 'VERIFIED' || !gateway.verified_at) {
                throw new ValidationError('Cannot activate an unverified gateway. Please verify credentials first.');
            }

            const { rows: updated } = await query(
                `UPDATE organization_payment_gateways SET
                    is_active = true, updated_at = NOW()
                WHERE id = $1
                RETURNING id, organization_id, provider, key_id, is_active,
                    verification_status, encrypted_webhook_secret,
                    verified_at, last_verified_at, created_at, updated_at`,
                [gateway.id]
            );
            return sanitizeGatewayResponse(updated[0]);
        } else {
            const { rows: updated } = await query(
                `UPDATE organization_payment_gateways SET
                    is_active = false, verification_status = 'UNVERIFIED', updated_at = NOW()
                WHERE id = $1
                RETURNING id, organization_id, provider, key_id, is_active,
                    verification_status, encrypted_webhook_secret,
                    verified_at, last_verified_at, created_at, updated_at`,
                [gateway.id]
            );
            return sanitizeGatewayResponse(updated[0]);
        }
    }

    async getActiveGateway(organizationId) {
        if (!organizationId) return null;

        const { rows } = await query(
            `SELECT id, organization_id, provider, key_id, encrypted_secret, encrypted_webhook_secret, is_active, verification_status
            FROM organization_payment_gateways
            WHERE organization_id = $1 AND provider = 'RAZORPAY' AND is_active = true AND verification_status = 'VERIFIED'
            LIMIT 1`,
            [organizationId]
        );

        if (rows.length === 0) {
            return null;
        }

        const row = rows[0];
        return {
            ...row,
            getDecryptedCredentials: () => ({
                keyId: row.key_id,
                keySecret: decryptGatewaySecret(row.encrypted_secret),
                webhookSecret: row.encrypted_webhook_secret ? decryptGatewaySecret(row.encrypted_webhook_secret) : null,
            }),
        };
    }
}

module.exports = new OrganizationGatewayService();