const express = require('express');
const agentController = require('../controllers/agentController');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, authorize('agent', 'admin'));

router.get('/dashboard', agentController.getAgentDashboard);
router.post('/conversations/:id/claim', agentController.claimConversation);
router.post('/conversations/:id/summarize', agentController.summarizeConversation);

module.exports = router;
