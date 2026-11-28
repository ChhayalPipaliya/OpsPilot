const whatsappWebhookService = require('../services/whatsappWebhookService');
const queueService = require('../jobs/queueService');
const logger = require('../utils/logger');

class WhatsAppWebhookController {
    async verify(req, res, next) {
        try {
            const challenge = whatsappWebhookService.verifyChallenge({
                mode: req.query['hub.mode'],
                token: req.query['hub.verify_token'],
                challenge: req.query['hub.challenge'],
            });
            return res.status(200).send(String(challenge));
        } catch (error) {
            return next(error);
        }
    }

    async handleEvent(req, res, next) {
        try {
            const signature = req.headers['x-hub-signature-256'];
            whatsappWebhookService.verifySignature(req.rawBody, signature);

            const events = whatsappWebhookService.extractEvents(req.body);
            for (const evt of events) {
                await queueService.enqueueWhatsAppWebhookEvent(evt);
            }

            return res.status(200).json({ status: 'ok', enqueued: events.length });
        } catch (error) {
            logger.warn('[WhatsAppWebhookController] Rejected or failed webhook:', error.message);
            return next(error);
        }
    }
}

module.exports = new WhatsAppWebhookController();
