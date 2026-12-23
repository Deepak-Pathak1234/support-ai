const { z } = require('zod');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const AIConfig = require('../models/AIConfig');
const aiBridgeService = require('../services/aiBridgeService');

const createConversationSchema = z.object({
  title: z.string().max(200).optional(),
  initialMessage: z.string().min(1).max(4000).optional(),
});

const sendMessageSchema = z.object({
  content: z.string().min(1).max(4000),
});

const confirmActionSchema = z.object({
  messageId: z.string().min(1),
  actionId: z.string().min(1),
  approved: z.boolean(),
});

const rateMessageSchema = z.object({
  score: z.union([z.literal(1), z.literal(-1)]),
  feedback: z.string().max(1000).optional(),
});

const escalateSchema = z.object({
  reason: z.string().max(500).optional(),
});

function canAccessConversation(user, conversation) {
  if (user.role === 'admin') return true;
  if (user.role === 'agent') {
    return (
      !conversation.assignedAgent ||
      conversation.assignedAgent.toString() === user._id.toString() ||
      ['waiting_human', 'agent_active'].includes(conversation.status)
    );
  }
  return conversation.customerId.toString() === user._id.toString();
}

async function listConversations(req, res, next) {
  try {
    const filter = {};
    if (req.user.role === 'customer') {
      filter.customerId = req.user._id;
    } else if (req.user.role === 'agent') {
      if (req.query.scope === 'mine') {
        filter.assignedAgent = req.user._id;
      } else if (req.query.scope === 'queue') {
        filter.status = 'waiting_human';
      } else {
        filter.$or = [
          { assignedAgent: req.user._id },
          { status: { $in: ['waiting_human', 'agent_active'] } },
        ];
      }
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const conversations = await Conversation.find(filter)
      .sort({ lastMessageAt: -1 })
      .limit(100)
      .populate('customerId', 'name email company')
      .populate('assignedAgent', 'name email')
      .lean();

    return res.json({ conversations });
  } catch (err) {
    return next(err);
  }
}

async function createConversation(req, res, next) {
  try {
    const { title, initialMessage } = req.validatedBody || {};
    const conversation = await Conversation.create({
      customerId: req.user._id,
      title: title || (initialMessage ? initialMessage.slice(0, 60) : 'New Support Conversation'),
      status: 'ai_active',
    });

    if (initialMessage) {
      req.params.id = conversation._id.toString();
      req.validatedBody = { content: initialMessage };
      return sendMessage(req, res, next);
    }

    return res.status(201).json({ conversation, messages: [] });
  } catch (err) {
    return next(err);
  }
}

async function getConversation(req, res, next) {
  try {
    const conversation = await Conversation.findById(req.params.id)
      .populate('customerId', 'name email company')
      .populate('assignedAgent', 'name email');

    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    if (!canAccessConversation(req.user, conversation)) {
      return res.status(403).json({ error: 'Access denied to this conversation' });
    }

    const msgQuery = { conversationId: conversation._id };
    if (req.query.since) {
      const sinceDate = new Date(req.query.since);
      if (!Number.isNaN(sinceDate.getTime())) {
        msgQuery.timestamp = { $gt: sinceDate };
      }
    }

    const messages = await Message.find(msgQuery).sort({ timestamp: 1 }).lean();
    return res.json({ conversation, messages });
  } catch (err) {
    return next(err);
  }
}

async function sendMessage(req, res, next) {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    if (!canAccessConversation(req.user, conversation)) {
      return res.status(403).json({ error: 'Access denied to this conversation' });
    }

    const { content } = req.validatedBody;
    const isHumanAgentReply = req.user.role === 'agent' || req.user.role === 'admin';

    const userMsg = await Message.create({
      conversationId: conversation._id,
      sender: isHumanAgentReply ? 'agent' : 'customer',
      senderId: req.user._id,
      content,
    });

    if (
      !isHumanAgentReply &&
      (conversation.title === 'New Support Conversation' || !conversation.title)
    ) {
      conversation.title = content.slice(0, 70);
    }
    conversation.lastMessageAt = new Date();

    if (isHumanAgentReply) {
      if (!conversation.assignedAgent) {
        conversation.assignedAgent = req.user._id;
      }
      conversation.status = 'agent_active';
      await conversation.save();
      return res.status(201).json({
        conversation,
        userMessage: userMsg,
        aiMessage: null,
      });
    }

    // If human agent has already taken over, don't overwrite with AI response
    if (conversation.status === 'waiting_human' || conversation.status === 'agent_active') {
      await conversation.save();
      return res.status(201).json({
        conversation,
        userMessage: userMsg,
        aiMessage: null,
      });
    }

    if (conversation.status === 'resolved' || conversation.status === 'closed') {
      conversation.status = 'ai_active';
    }

    const recentMessages = await Message.find({ conversationId: conversation._id })
      .sort({ timestamp: -1 })
      .limit(12)
      .lean();

    const history = recentMessages
      .reverse()
      .filter((m) => m._id.toString() !== userMsg._id.toString())
      .map((m) => ({
        role: m.sender === 'customer' ? 'user' : 'assistant',
        content: m.content,
      }));

    const aiConfig = await AIConfig.getOrCreateDefault();
    const startTime = Date.now();
    const aiResult = await aiBridgeService.generateChatResponse({
      conversationId: conversation._id,
      customerId: conversation.customerId,
      message: content,
      history,
      aiConfig,
    });
    const elapsedMs = Date.now() - startTime;

    const aiMsg = await Message.create({
      conversationId: conversation._id,
      sender: 'ai',
      content: aiResult.answer,
      sourceReferences: aiResult.source_references || [],
      toolsUsed: aiResult.tools_used || [],
      pendingAction: aiResult.pending_action || null,
      metadata: {
        intent: aiResult.intent || 'general_inquiry',
        category: aiResult.category || 'general',
        sentiment: aiResult.sentiment || 'neutral',
        confidence: aiResult.confidence ?? null,
        responseTimeMs: aiResult.response_time_ms || elapsedMs,
      },
    });

    conversation.detectedIntent = aiResult.intent || conversation.detectedIntent;
    conversation.category = aiResult.category || conversation.category;
    conversation.sentiment = aiResult.sentiment || conversation.sentiment;
    if (aiResult.escalated) {
      conversation.status = 'waiting_human';
      conversation.escalationReason = aiResult.escalation_reason || 'Escalated by AI agent';
    }
    conversation.lastMessageAt = new Date();
    await conversation.save();

    return res.status(201).json({
      conversation,
      userMessage: userMsg,
      aiMessage: aiMsg,
    });
  } catch (err) {
    return next(err);
  }
}

async function confirmAction(req, res, next) {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    if (conversation.customerId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only the conversation owner can confirm actions' });
    }

    const { messageId, actionId, approved } = req.validatedBody;
    const targetMsg = await Message.findOne({ _id: messageId, conversationId: conversation._id });
    if (!targetMsg || !targetMsg.pendingAction || targetMsg.pendingAction.actionId !== actionId) {
      return res.status(404).json({ error: 'Pending action not found' });
    }
    if (targetMsg.pendingAction.status !== 'pending') {
      return res.status(400).json({ error: 'This action has already been processed' });
    }

    const recentMessages = await Message.find({ conversationId: conversation._id })
      .sort({ timestamp: -1 })
      .limit(10)
      .lean();
    const history = recentMessages.reverse().map((m) => ({
      role: m.sender === 'customer' ? 'user' : 'assistant',
      content: m.content,
    }));

    const aiConfig = await AIConfig.getOrCreateDefault();
    const result = await aiBridgeService.confirmPendingAction({
      conversationId: conversation._id,
      customerId: conversation.customerId,
      action: targetMsg.pendingAction,
      approved,
      history,
      aiConfig,
    });

    targetMsg.pendingAction.status = approved ? 'executed' : 'cancelled';
    await targetMsg.save();

    const followUpMsg = await Message.create({
      conversationId: conversation._id,
      sender: 'ai',
      content: result.answer,
      toolsUsed: result.tools_used || [],
      metadata: {
        intent: result.intent || conversation.detectedIntent,
        category: result.category || conversation.category,
        sentiment: result.sentiment || conversation.sentiment,
        responseTimeMs: result.response_time_ms || null,
      },
    });

    if (result.escalated) {
      conversation.status = 'waiting_human';
      conversation.escalationReason = result.escalation_reason || 'Customer confirmed human escalation';
    }
    conversation.lastMessageAt = new Date();
    await conversation.save();

    return res.json({
      conversation,
      updatedMessage: targetMsg,
      followUpMessage: followUpMsg,
    });
  } catch (err) {
    return next(err);
  }
}

async function escalateConversation(req, res, next) {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    if (!canAccessConversation(req.user, conversation)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const reason = req.validatedBody?.reason || 'Customer requested human assistance';
    conversation.status = 'waiting_human';
    conversation.escalationReason = reason;
    conversation.lastMessageAt = new Date();
    await conversation.save();

    const systemMsg = await Message.create({
      conversationId: conversation._id,
      sender: 'system',
      content: `Conversation escalated to human support queue. Reason: ${reason}`,
    });

    return res.json({ conversation, systemMessage: systemMsg });
  } catch (err) {
    return next(err);
  }
}

async function resolveConversation(req, res, next) {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    if (!canAccessConversation(req.user, conversation)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    conversation.status = 'resolved';
    conversation.resolvedBy = req.user.role === 'customer' ? 'ai' : 'human';
    await conversation.save();

    return res.json({ conversation });
  } catch (err) {
    return next(err);
  }
}

async function rateMessage(req, res, next) {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    if (conversation.customerId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only the conversation owner can rate responses' });
    }

    const message = await Message.findOne({ _id: req.params.messageId, conversationId: conversation._id });
    if (!message || message.sender !== 'ai') {
      return res.status(404).json({ error: 'AI message not found' });
    }

    message.rating = {
      score: req.validatedBody.score,
      feedback: req.validatedBody.feedback || '',
      ratedAt: new Date(),
    };
    await message.save();

    return res.json({ message });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createConversationSchema,
  sendMessageSchema,
  confirmActionSchema,
  rateMessageSchema,
  escalateSchema,
  listConversations,
  createConversation,
  getConversation,
  sendMessage,
  confirmAction,
  escalateConversation,
  resolveConversation,
  rateMessage,
};
