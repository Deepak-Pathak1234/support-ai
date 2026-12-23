const express = require('express');
const chatController = require('../controllers/chatController');
const { authenticate } = require('../middleware/auth');
const { aiChatLimiter } = require('../middleware/rateLimiter');
const { validateBody } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/', chatController.listConversations);
router.post('/', aiChatLimiter, validateBody(chatController.createConversationSchema), chatController.createConversation);
router.get('/:id', chatController.getConversation);
router.post('/:id/messages', aiChatLimiter, validateBody(chatController.sendMessageSchema), chatController.sendMessage);
router.post('/:id/confirm', validateBody(chatController.confirmActionSchema), chatController.confirmAction);
router.post('/:id/escalate', validateBody(chatController.escalateSchema), chatController.escalateConversation);
router.post('/:id/resolve', chatController.resolveConversation);
router.post('/:id/messages/:messageId/rate', validateBody(chatController.rateMessageSchema), chatController.rateMessage);

module.exports = router;
