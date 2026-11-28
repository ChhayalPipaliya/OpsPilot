const crypto = require('crypto');
const BaseProvider = require('./baseProvider');
const logger = require('../../utils/logger');

class MockNotificationProvider extends BaseProvider {
    constructor(channel = 'MOCK') {
        super('mock_notification_provider', channel);
    }

    async send({ recipient, subject, body, metadata = {} }) {
        const providerMessageId = `demo_msg_${crypto.randomBytes(8).toString('hex')}`;

        if (metadata?.simulateFailure) {
            return {
                success: false,
                provider: this.name,
                providerMessageId,
                status: 'FAILED',
                error: 'Simulated downstream carrier gateway failure (DEMO_MODE)',
                errorCode: 'SIMULATED_CARRIER_TIMEOUT',
            };
        }

        return {
            success: true,
            provider: this.name,
            providerMessageId,
            status: 'DELIVERED',
            note: 'Demo delivery (simulation active)',
        };
    }
}

module.exports = MockNotificationProvider;