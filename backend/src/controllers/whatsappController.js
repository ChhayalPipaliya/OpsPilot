const whatsappAccountService = require('../services/whatsappAccountService');
const whatsappBotService = require('../services/whatsappBotService');
const apiResponse = require('../utils/apiResponse');

class WhatsAppController {
    async getAccount(req, res, next) {
        try {
            const data = await whatsappAccountService.getAccount(req.user.organizationId);
            return apiResponse.success(res, 'WhatsApp account status retrieved', data);
        } catch (error) {
            next(error);
        }
    }

    async connectAccount(req, res, next) {
        try {
            const account = await whatsappAccountService.connectAccount({
                organizationId: req.user.organizationId,
                ...req.body,
            });
            return apiResponse.success(res, 'WhatsApp Business account connected successfully', { account });
        } catch (error) {
            next(error);
        }
    }

    async embeddedSignup(req, res, next) {
        try {
            const account = await whatsappAccountService.connectViaEmbeddedSignup({
                organizationId: req.user.organizationId,
                ...req.body,
            });
            return apiResponse.success(res, 'WhatsApp Embedded Signup completed successfully', { account });
        } catch (error) {
            next(error);
        }
    }

    async updateSettings(req, res, next) {
        try {
            const account = await whatsappAccountService.updateSettings({
                organizationId: req.user.organizationId,
                ...req.body,
            });
            return apiResponse.success(res, 'WhatsApp bot settings updated', { account });
        } catch (error) {
            next(error);
        }
    }

    async disconnectAccount(req, res, next) {
        try {
            const result = await whatsappAccountService.disconnectAccount(req.user.organizationId);
            return apiResponse.success(res, 'WhatsApp Business account disconnected', result);
        } catch (error) {
            next(error);
        }
    }

    async listConversations(req, res, next) {
        try {
            const { state, limit } = req.query;
            const conversations = await whatsappBotService.listConversations(req.user.organizationId, {
                state,
                limit,
            });
            return apiResponse.success(res, 'WhatsApp conversations retrieved', { conversations });
        } catch (error) {
            next(error);
        }
    }

    async getConversationMessages(req, res, next) {
        try {
            const data = await whatsappBotService.getConversationMessages(
                req.user.organizationId,
                req.params.id
            );
            return apiResponse.success(res, 'WhatsApp conversation messages retrieved', data);
        } catch (error) {
            next(error);
        }
    }

    async sendAgentReply(req, res, next) {
        try {
            const reply = await whatsappBotService.sendAgentReply({
                organizationId: req.user.organizationId,
                conversationId: req.params.id,
                userId: req.user.id,
                message: req.body.message,
            });
            return apiResponse.success(res, 'WhatsApp reply sent', { reply });
        } catch (error) {
            next(error);
        }
    }

    async resolveConversation(req, res, next) {
        try {
            const conversation = await whatsappBotService.resolveConversation({
                organizationId: req.user.organizationId,
                conversationId: req.params.id,
                userId: req.user.id,
                userRole: req.user.role,
            });
            return apiResponse.success(res, 'WhatsApp conversation resolved', { conversation });
        } catch (error) {
            next(error);
        }
    }

    async sendTestMessage(req, res, next) {
        try {
            const result = await whatsappAccountService.sendTestMessage({
                organizationId: req.user.organizationId,
                to: req.body.to,
                message: req.body.message,
            });
            return apiResponse.success(res, 'WhatsApp test message dispatched', result);
        } catch (error) {
            next(error);
        }
    }

    async getAnalytics(req, res, next) {
        try {
            const analytics = await whatsappBotService.getAnalytics(req.user.organizationId);
            return apiResponse.success(res, 'WhatsApp analytics retrieved', { analytics });
        } catch (error) {
            next(error);
        }
    }

    async verifyPortalLink(req, res, next) {
        try {
            const aiToolRegistry = require('../services/aiToolRegistry');
            const { type, id } = req.params;
            const { token } = req.query;
            const data = await aiToolRegistry.verifyPortalLinkToken({
                token,
                expectedType: type,
                expectedId: id,
            });
            return apiResponse.success(res, 'Portal resource verified', data);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new WhatsAppController();
