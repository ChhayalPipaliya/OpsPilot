const express = require('express');
const router = express.Router();
const whatsappController = require('../controllers/whatsappController');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const { requireRole } = require('../middleware/authorize');
const {
    connectAccountValidator,
    embeddedSignupValidator,
    updateSettingsValidator,
    replyValidator,
    testMessageValidator,
} = require('../validators/whatsappValidators');

// Public customer portal link verification (uses dedicated whatsapp_portal_link JWT, never user auth)
router.get('/portal-link/:type/:id', whatsappController.verifyPortalLink);

router.use(authenticate);

router.get('/account', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), whatsappController.getAccount);
router.get('/analytics', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), whatsappController.getAnalytics);
router.post('/connect', requireRole('OWNER'), validate(connectAccountValidator), whatsappController.connectAccount);
router.post('/embedded-signup', requireRole('OWNER'), validate(embeddedSignupValidator), whatsappController.embeddedSignup);
router.patch('/settings', requireRole('OWNER', 'ADMIN'), validate(updateSettingsValidator), whatsappController.updateSettings);
router.post('/test-message', requireRole('OWNER', 'ADMIN'), validate(testMessageValidator), whatsappController.sendTestMessage);
router.delete('/account', requireRole('OWNER'), whatsappController.disconnectAccount);

router.get('/conversations', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), whatsappController.listConversations);
router.get('/conversations/:id/messages', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), whatsappController.getConversationMessages);
router.post('/conversations/:id/reply', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), validate(replyValidator), whatsappController.sendAgentReply);
router.post('/conversations/:id/resolve', requireRole('OWNER', 'ADMIN', 'DISPATCHER'), whatsappController.resolveConversation);

module.exports = router;
