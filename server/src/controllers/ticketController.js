const { z } = require('zod');
const Ticket = require('../models/Ticket');
const User = require('../models/User');

const createTicketSchema = z.object({
  subject: z.string().min(3).max(200),
  description: z.string().min(5).max(4000),
  category: z.enum(['billing', 'order', 'technical', 'account', 'general']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  conversationId: z.string().optional(),
});

const updateTicketSchema = z.object({
  status: z.enum(['open', 'in_progress', 'waiting_customer', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  category: z.enum(['billing', 'order', 'technical', 'account', 'general']).optional(),
  assignedAgent: z.string().nullable().optional(),
});

const noteSchema = z.object({
  note: z.string().min(1).max(2000),
});

const replySchema = z.object({
  message: z.string().min(1).max(4000),
});

function canAccessTicket(user, ticket) {
  if (user.role === 'admin' || user.role === 'agent') return true;
  return ticket.customerId.toString() === user._id.toString();
}

async function listTickets(req, res, next) {
  try {
    const filter = {};
    if (req.user.role === 'customer') {
      filter.customerId = req.user._id;
    } else if (req.user.role === 'agent' && req.query.scope === 'mine') {
      filter.assignedAgent = req.user._id;
    }

    if (req.query.status) filter.status = req.query.status;
    if (req.query.priority) filter.priority = req.query.priority;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.search) {
      const regex = new RegExp(req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ subject: regex }, { ticketNumber: regex }, { description: regex }];
    }

    const tickets = await Ticket.find(filter)
      .sort({ createdAt: -1 })
      .populate('customerId', 'name email company')
      .populate('assignedAgent', 'name email')
      .lean();

    // Hide internal notes from customers
    const sanitized = req.user.role === 'customer'
      ? tickets.map(({ internalNotes, ...rest }) => rest)
      : tickets;

    return res.json({ tickets: sanitized });
  } catch (err) {
    return next(err);
  }
}

async function createTicket(req, res, next) {
  try {
    const { subject, description, category, priority, conversationId } = req.validatedBody;
    const ticket = await Ticket.create({
      customerId: req.user._id,
      conversationId: conversationId || null,
      subject,
      description,
      category: category || 'general',
      priority: priority || 'medium',
      status: 'open',
    });

    const populated = await Ticket.findById(ticket._id)
      .populate('customerId', 'name email')
      .populate('assignedAgent', 'name email')
      .lean();

    return res.status(201).json({ ticket: populated });
  } catch (err) {
    return next(err);
  }
}

async function getTicket(req, res, next) {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate('customerId', 'name email company phone')
      .populate('assignedAgent', 'name email')
      .lean();

    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    if (!canAccessTicket(req.user, { customerId: ticket.customerId._id || ticket.customerId })) {
      return res.status(403).json({ error: 'Access denied to this ticket' });
    }

    if (req.user.role === 'customer') {
      delete ticket.internalNotes;
    }

    return res.json({ ticket });
  } catch (err) {
    return next(err);
  }
}

async function updateTicket(req, res, next) {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const { status, priority, category, assignedAgent } = req.validatedBody;
    if (status) {
      ticket.status = status;
      if (status === 'resolved' || status === 'closed') {
        ticket.resolvedAt = ticket.resolvedAt || new Date();
      } else {
        ticket.resolvedAt = null;
      }
    }
    if (priority) ticket.priority = priority;
    if (category) ticket.category = category;

    if (assignedAgent !== undefined) {
      if (assignedAgent === null || assignedAgent === '') {
        ticket.assignedAgent = null;
      } else {
        if (req.user.role !== 'admin' && assignedAgent !== req.user._id.toString()) {
          return res.status(403).json({ error: 'Only admins can assign tickets to other agents' });
        }
        const agent = await User.findById(assignedAgent);
        if (!agent || !['agent', 'admin'].includes(agent.role)) {
          return res.status(400).json({ error: 'Assigned user must be a support agent or admin' });
        }
        ticket.assignedAgent = agent._id;
      }
    }

    await ticket.save();
    const populated = await Ticket.findById(ticket._id)
      .populate('customerId', 'name email')
      .populate('assignedAgent', 'name email')
      .lean();

    return res.json({ ticket: populated });
  } catch (err) {
    return next(err);
  }
}

async function addInternalNote(req, res, next) {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    ticket.internalNotes.push({
      authorId: req.user._id,
      authorName: req.user.name,
      note: req.validatedBody.note,
    });
    await ticket.save();

    return res.status(201).json({ ticket });
  } catch (err) {
    return next(err);
  }
}

async function addReply(req, res, next) {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    if (!canAccessTicket(req.user, ticket)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    ticket.replies.push({
      senderId: req.user._id,
      senderRole: req.user.role,
      senderName: req.user.name,
      message: req.validatedBody.message,
    });

    if (req.user.role === 'customer' && ticket.status === 'waiting_customer') {
      ticket.status = 'in_progress';
    } else if (req.user.role !== 'customer' && ticket.status === 'open') {
      ticket.status = 'in_progress';
    }

    await ticket.save();
    const populated = await Ticket.findById(ticket._id)
      .populate('customerId', 'name email')
      .populate('assignedAgent', 'name email')
      .lean();

    if (req.user.role === 'customer') {
      delete populated.internalNotes;
    }

    return res.status(201).json({ ticket: populated });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createTicketSchema,
  updateTicketSchema,
  noteSchema,
  replySchema,
  listTickets,
  createTicket,
  getTicket,
  updateTicket,
  addInternalNote,
  addReply,
};
