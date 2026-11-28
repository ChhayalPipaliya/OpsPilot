const crypto = require('crypto');
const env = require('../config/env');
const logger = require('../utils/logger');

class RazorpayService {
    constructor() {
        this.keyId = env.RAZORPAY.KEY_ID;
        this.keySecret = env.RAZORPAY.KEY_SECRET;
        this.webhookSecret = env.RAZORPAY.WEBHOOK_SECRET;
    }

    isMockMode(credentials = null) {
        if (this.forceLiveApi) {
            return false;
        }
        const keyId = credentials?.keyId || this.keyId;
        const keySecret = credentials?.keySecret || this.keySecret;
        return (
            env.NODE_ENV === 'test' ||
            !keyId ||
            keyId.includes('opspilot_dev') ||
            keyId.includes('mock') ||
            !keySecret ||
            keySecret.includes('opspilot_dev') ||
            keySecret.includes('mock')
        );
    }

    async verifyCredentials({ keyId, keySecret }) {
        if (!keyId || !keySecret) {
            return { valid: false, error: 'Key ID and Key Secret are required' };
        }

        if (this.isMockMode({ keyId, keySecret })) {
            if (keySecret === 'invalid_secret' || keyId === 'invalid_key') {
                return { valid: false, error: 'Invalid API credentials' };
            }
            return { valid: true };
        }

        try {
            const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
            const response = await fetch('https://api.razorpay.com/v1/orders?count=1', {
                method: 'GET',
                headers: {
                    Authorization: `Basic ${authHeader}`,
                },
            });

            if (response.ok) {
                return { valid: true };
            }

            return { valid: false, error: `Gateway authentication failed with status ${response.status}` };
        } catch (err) {
            return { valid: false, error: `Gateway network error: ${err.message}` };
        }
    }

    async createOrder({ amountPaise, currency = 'INR', receipt, notes = {}, credentials = null }) {
        const keyId = credentials?.keyId || this.keyId;
        const keySecret = credentials?.keySecret || this.keySecret;

        if (this.isMockMode(credentials)) {
            const mockOrderId = `order_${crypto.randomBytes(10).toString('hex')}`;
            return {
                id: mockOrderId,
                entity: 'order',
                amount: amountPaise,
                amount_paid: 0,
                amount_due: amountPaise,
                currency,
                receipt,
                status: 'created',
                attempts: 0,
                notes,
                created_at: Math.floor(Date.now() / 1000),
            };
        }

        let response;
        try {
            const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
            response = await fetch('https://api.razorpay.com/v1/orders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Basic ${authHeader}`,
                },
                body: JSON.stringify({
                    amount: amountPaise,
                    currency,
                    receipt,
                    notes,
                }),
            });
        } catch (err) {
            const error = new Error(`Razorpay API request failed: ${err.message}`);
            error.statusCode = 502;
            throw error;
        }

        if (!response.ok) {
            const errorText = await response.text();
            const error = new Error(`Razorpay API order creation failed: ${response.status} ${errorText}`);
            error.statusCode = 502;
            throw error;
        }

        const data = await response.json();
        if (data && data.id && data.id.startsWith('order_direct_')) {
            const error = new Error('Invalid order id returned from gateway');
            error.statusCode = 502;
            throw error;
        }
        return data;
    }

    verifyPaymentSignature({ orderId, paymentId, signature, secret = null } = {}) {
        if (!paymentId || !orderId || !signature) {
            return false;
        }

        if (orderId.startsWith('order_direct_')) {
            return false;
        }

        const effectiveSecret = secret || this.keySecret;
        if (!effectiveSecret) {
            return false;
        }

        try {
            const payload = `${orderId}|${paymentId}`;
            const expectedSignature = crypto
                .createHmac('sha256', effectiveSecret)
                .update(payload)
                .digest('hex');

            if (signature.length !== expectedSignature.length) {
                return false;
            }

            return crypto.timingSafeEqual(
                Buffer.from(signature, 'hex'),
                Buffer.from(expectedSignature, 'hex')
            );
        } catch (err) {
            return false;
        }
    }

    generatePaymentSignature(orderId, paymentId, secret = null) {
        const effectiveSecret = secret || this.keySecret;
        return crypto
            .createHmac('sha256', effectiveSecret)
            .update(`${orderId}|${paymentId}`)
            .digest('hex');
    }

    verifyWebhookSignature(rawBody, signature, secret = this.webhookSecret) {
        if (!rawBody || !signature || !secret) {
            return false;
        }

        try {
            const bodyBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8');
            const expectedSignature = crypto
                .createHmac('sha256', secret)
                .update(bodyBuffer)
                .digest('hex');

            if (signature.length !== expectedSignature.length) {
                return false;
            }

            return crypto.timingSafeEqual(
                Buffer.from(signature, 'hex'),
                Buffer.from(expectedSignature, 'hex')
            );
        } catch (err) {
            return false;
        }
    }

    generateWebhookSignature(rawBody, secret = this.webhookSecret) {
        const bodyBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8');
        return crypto.createHmac('sha256', secret).update(bodyBuffer).digest('hex');
    }
}

module.exports = new RazorpayService();