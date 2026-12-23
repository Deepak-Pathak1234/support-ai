const Order = require('../models/Order');

async function listOrders(req, res, next) {
  try {
    const filter = req.user.role === 'customer' ? { customerId: req.user._id } : {};
    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .populate('customerId', 'name email')
      .lean();
    return res.json({ orders });
  } catch (err) {
    return next(err);
  }
}

async function getOrderByOrderId(req, res, next) {
  try {
    const orderId = req.params.orderId.toUpperCase().trim();
    const order = await Order.findOne({ orderId }).populate('customerId', 'name email').lean();
    if (!order) {
      return res.status(404).json({ error: `Order ${orderId} not found` });
    }
    if (
      req.user.role === 'customer' &&
      order.customerId._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ error: 'Access denied to this order' });
    }
    return res.json({ order });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listOrders, getOrderByOrderId };
