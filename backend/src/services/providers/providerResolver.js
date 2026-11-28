const EmailProvider = require('./emailProvider');
const WhatsAppProvider = require('./whatsappProvider');
const SmsProvider = require('./smsProvider');
const InAppProvider = require('./inAppProvider');
const MockNotificationProvider = require('./mockNotificationProvider');

class ProviderResolver {
    constructor() {
        this.providers = {
            EMAIL: new EmailProvider(),
            WHATSAPP: new WhatsAppProvider(),
            SMS: new SmsProvider(),
            IN_APP: new InAppProvider(),
        };
        this.mockProvider = new MockNotificationProvider();
    }

    resolve(channel) {
        const provider = this.providers[channel?.toUpperCase()];
        if (!provider) {
            throw new Error(`Unsupported notification channel: ${channel}`);
        }
        return provider;
    }
}

module.exports = new ProviderResolver();