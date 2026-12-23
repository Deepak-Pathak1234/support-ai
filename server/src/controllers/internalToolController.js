const Order = require('../models/Order');
const User = require('../models/User');
const Ticket = require('../models/Ticket');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');

async function toolGetOrderStatus(req, res, next) {
  try {
    const { order_id, customer_id } = req.body;
    if (!order_id || !customer_id) {
      return res.status(400).json({ error: 'order_id and customer_id are required' });
    }
    const normalizedOrderId = String(order_id).toUpperCase().trim();
    const order = await Order.findOne({ orderId: normalizedOrderId }).lean();
    if (!order) {
      return res.json({ found: false, message: `No order found with ID ${normalizedOrderId}` });
    }
    // Strict ownership enforcement: prevent cross-customer data leakage
    if (order.customerId.toString() !== String(customer_id)) {
      return res.status(403).json({
        found: false,
        error: 'Access denied: order does not belong to the authenticated customer',
      });
    }
    return res.json({
      found: true,
      order: {
        order_id: order.orderId,
        order_status: order.orderStatus,
        tracking_number: order.trackingNumber,
        estimated_delivery: order.estimatedDelivery,
        total_amount: order.totalAmount,
        products: order.products,
        created_at: order.createdAt,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function toolGetCustomerDetails(req, res, next) {
  try {
    const { customer_id, requesting_customer_id } = req.body;
    if (!customer_id) {
      return res.status(400).json({ error: 'customer_id is required' });
    }
    if (requesting_customer_id && String(customer_id) !== String(requesting_customer_id)) {
      return res.status(403).json({
        error: 'Access denied: cannot retrieve another customer profile',
      });
    }
    const user = await User.findById(customer_id).lean();
    if (!user) {
      return res.status(404).json({ found: false, error: 'Customer not found' });
    }
    const [recentOrdersCount, openTicketsCount] = await Promise.all([
      Order.countDocuments({ customerId: user._id }),
      Ticket.countDocuments({ customerId: user._id, status: { $in: ['open', 'in_progress', 'waiting_customer'] } }),
    ]);

    return res.json({
      found: true,
      customer: {
        customer_id: user._id.toString(),
        name: user.name,
        email: user.email,
        company: user.company,
        phone: user.phone,
        total_orders: recentOrdersCount,
        open_tickets: openTicketsCount,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function toolCreateSupportTicket(req, res, next) {
  try {
    const { customer_id, conversation_id, issue, priority, subject, category } = req.body;
    if (!customer_id || !issue) {
      return res.status(400).json({ error: 'customer_id and issue are required' });
    }
    const validPriority = ['low', 'medium', 'high', 'urgent'].includes(priority) ? priority : 'medium';
    const validCategory = ['billing', 'order', 'technical', 'account', 'general'].includes(category)
      ? category
      : 'general';

    const ticket = await Ticket.create({
      customerId: customer_id,
      conversationId: conversation_id || null,
      subject: subject || issue.slice(0, 80),
      description: issue,
      priority: validPriority,
      category: validCategory,
      status: 'open',
    });

    return res.status(201).json({
      created: true,
      ticket: {
        id: ticket._id.toString(),
        ticket_number: ticket.ticketNumber,
        subject: ticket.subject,
        priority: ticket.priority,
        status: ticket.status,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function toolEscalateToHuman(req, res, next) {
  try {
    const { conversation_id, customer_id, reason } = req.body;
    if (!conversation_id) {
      return res.status(400).json({ error: 'conversation_id is required' });
    }
    const conversation = await Conversation.findById(conversation_id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    if (customer_id && conversation.customerId.toString() !== String(customer_id)) {
      return res.status(403).json({ error: 'Access denied to this conversation' });
    }

    conversation.status = 'waiting_human';
    conversation.escalationReason = reason || 'Escalated by AI agent';
    conversation.lastMessageAt = new Date();
    await conversation.save();

    await Message.create({
      conversationId: conversation._id,
      sender: 'system',
      content: `Conversation escalated to human support queue. Reason: ${conversation.escalationReason}`,
    });

    return res.json({
      escalated: true,
      conversation_id: conversation._id.toString(),
      status: conversation.status,
      reason: conversation.escalationReason,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  toolGetOrderStatus,
  toolGetCustomerDetails,
  toolCreateSupportTicket,
  toolEscalateToHuman,
};
