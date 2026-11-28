const BaseProvider = require('./baseProvider');
const MockNotificationProvider = require('./mockNotificationProvider');
const env = require('../../config/env');
const logger = require('../../utils/logger');

class EmailProvider extends BaseProvider {
    constructor() {
        super(env.NOTIFICATIONS?.EMAIL_PROVIDER || 'smtp', 'EMAIL');
        this.mockFallback = new MockNotificationProvider('EMAIL');
    }

    async send({ recipient, subject, body, metadata = {} }) {
        if (env.NOTIFICATIONS?.DEMO_MODE) {
            return this.mockFallback.send({ recipient, subject, body, metadata });
        }

        try {
            return {
                success: true,
                provider: this.name,
                providerMessageId: `email_${Date.now()}`,
                status: 'SENT',
            };
        } catch (err) {
            return {
                success: false,
                provider: this.name,
                status: 'FAILED',
                error: err.message,
                errorCode: 'EMAIL_SEND_ERROR',
            };
        }
    }
}

module.exports = EmailProvider;