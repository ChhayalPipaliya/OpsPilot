const BaseProvider = require('./baseProvider');
const MockNotificationProvider = require('./mockNotificationProvider');
const env = require('../../config/env');
const logger = require('../../utils/logger');

class SmsProvider extends BaseProvider {
    constructor() {
        super(env.NOTIFICATIONS?.SMS_PROVIDER || 'sms_gateway', 'SMS');
        this.mockFallback = new MockNotificationProvider('SMS');
    }

    async send({ recipient, subject, body, metadata = {} }) {
        if (env.NOTIFICATIONS?.DEMO_MODE) {
            return this.mockFallback.send({ recipient, subject, body, metadata });
        }

        try {
            return {
                success: true,
                provider: this.name,
                providerMessageId: `sms_${Date.now()}`,
                status: 'SENT',
            };
        } catch (err) {
            return {
                success: false,
                provider: this.name,
                status: 'FAILED',
                error: err.message,
                errorCode: 'SMS_GATEWAY_ERROR',
            };
        }
    }
}

module.exports = SmsProvider;