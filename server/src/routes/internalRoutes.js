const express = require('express');
const internalToolController = require('../controllers/internalToolController');
const { verifyInternalSecret } = require('../middleware/auth');

const router = express.Router();

router.use(verifyInternalSecret);

router.post('/order-status', internalToolController.toolGetOrderStatus);
router.post('/customer-details', internalToolController.toolGetCustomerDetails);
router.post('/create-ticket', internalToolController.toolCreateSupportTicket);
router.post('/escalate', internalToolController.toolEscalateToHuman);

module.exports = router;
