const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Ticket = require('../models/Ticket');
const aiBridgeService = require('../services/aiBridgeService');

async function getAgentDashboard(req, res, next) {
  try {
    const agentId = req.user._id;
    const [assignedTickets, escalatedConversations, resolvedByMe] = await Promise.all([
      Ticket.find({ assignedAgent: agentId, status: { $nin: ['closed'] } })
        .sort({ priority: -1, createdAt: -1 })
        .populate('customerId', 'name email company')
        .lean(),
      Conversation.find({
        $or: [
          { assignedAgent: agentId, status: { $in: ['agent_active', 'waiting_human'] } },
          { status: 'waiting_human' },
        ],
      })
        .sort({ lastMessageAt: -1 })
        .populate('customerId', 'name email company')
        .populate('assignedAgent', 'name email')
        .lean(),
      Ticket.countDocuments({ assignedAgent: agentId, status: { $in: ['resolved', 'closed'] } }),
    ]);

    return res.json({
      stats: {
        assignedOpenTickets: assignedTickets.filter((t) => !['resolved', 'closed'].includes(t.status)).length,
        escalatedQueueCount: escalatedConversations.filter((c) => c.status === 'waiting_human').length,
        activeConversationsCount: escalatedConversations.filter((c) => c.status === 'agent_active').length,
        resolvedByMe,
      },
      assignedTickets,
      escalatedConversations,
    });
  } catch (err) {
    return next(err);
  }
}

async function claimConversation(req, res, next) {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    conversation.assignedAgent = req.user._id;
    conversation.status = 'agent_active';
    await conversation.save();

    const sysMsg = await Message.create({
      conversationId: conversation._id,
      sender: 'system',
      content: `${req.user.name} joined the conversation.`,
    });

    const populated = await Conversation.findById(conversation._id)
      .populate('customerId', 'name email company')
      .populate('assignedAgent', 'name email')
      .lean();

    return res.json({ conversation: populated, systemMessage: sysMsg });
  } catch (err) {
    return next(err);
  }
}

async function summarizeConversation(req, res, next) {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    const messages = await Message.find({ conversationId: conversation._id })
      .sort({ timestamp: 1 })
      .lean();

    if (messages.length === 0) {
      return res.status(400).json({ error: 'Cannot summarize an empty conversation' });
    }

    const formatted = messages.map((m) => ({
      role: m.sender,
      content: m.content,
    }));

    const result = await aiBridgeService.summarizeConversation({
      conversationId: conversation._id,
      messages: formatted,
    });

    conversation.aiSummary = result.summary;
    await conversation.save();

    return res.json({ summary: result.summary, conversation });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAgentDashboard,
  claimConversation,
  summarizeConversation,
};
