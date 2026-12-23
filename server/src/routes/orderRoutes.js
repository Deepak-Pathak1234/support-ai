const express = require('express');
const orderController = require('../controllers/orderController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', orderController.listOrders);
router.get('/:orderId', orderController.getOrderByOrderId);

module.exports = router;
