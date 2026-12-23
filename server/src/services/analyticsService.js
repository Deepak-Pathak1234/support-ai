const User = require('../models/User');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Ticket = require('../models/Ticket');
const KnowledgeDocument = require('../models/KnowledgeDocument');

async function getAdminAnalytics() {
  const [
    totalCustomers,
    totalAgents,
    totalConversations,
    aiResolvedConversations,
    humanResolvedConversations,
    escalatedConversations,
    totalTickets,
    resolvedTickets,
    pendingTickets,
    totalDocuments,
    ticketsByStatusRaw,
    ticketsByPriorityRaw,
    ticketsByCategoryRaw,
    aiStatsRaw,
    recentConversations,
  ] = await Promise.all([
    User.countDocuments({ role: 'customer' }),
    User.countDocuments({ role: 'agent' }),
    Conversation.countDocuments(),
    Conversation.countDocuments({ status: 'resolved', resolvedBy: 'ai' }),
    Conversation.countDocuments({ status: 'resolved', resolvedBy: 'human' }),
    Conversation.countDocuments({ status: { $in: ['waiting_human', 'agent_active'] } }),
    Ticket.countDocuments(),
    Ticket.countDocuments({ status: { $in: ['resolved', 'closed'] } }),
    Ticket.countDocuments({ status: { $in: ['open', 'in_progress', 'waiting_customer'] } }),
    KnowledgeDocument.countDocuments({ processingStatus: 'completed' }),
    Ticket.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Ticket.aggregate([{ $group: { _id: '$priority', count: { $sum: 1 } } }]),
    Ticket.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
    Message.aggregate([
      { $match: { sender: 'ai' } },
      {
        $group: {
          _id: null,
          totalAiMessages: { $sum: 1 },
          avgResponseTimeMs: { $avg: '$metadata.responseTimeMs' },
          positiveRatings: {
            $sum: { $cond: [{ $eq: ['$rating.score', 1] }, 1, 0] },
          },
          negativeRatings: {
            $sum: { $cond: [{ $eq: ['$rating.score', -1] }, 1, 0] },
          },
          toolInvocations: {
            $sum: { $size: { $ifNull: ['$toolsUsed', []] } },
          },
        },
      },
    ]),
    Conversation.find()
      .sort({ lastMessageAt: -1 })
      .limit(8)
      .populate('customerId', 'name email')
      .populate('assignedAgent', 'name email')
      .lean(),
  ]);

  const aiStats = aiStatsRaw[0] || {
    totalAiMessages: 0,
    avgResponseTimeMs: 0,
    positiveRatings: 0,
    negativeRatings: 0,
    toolInvocations: 0,
  };

  const totalRated = aiStats.positiveRatings + aiStats.negativeRatings;
  const customerSatisfaction = totalRated > 0
    ? Math.round((aiStats.positiveRatings / totalRated) * 100)
    : 100;

  const totalHandledConversations = aiResolvedConversations + humanResolvedConversations + escalatedConversations;
  const aiResolutionRate = totalHandledConversations > 0
    ? Math.round((aiResolvedConversations / totalHandledConversations) * 100)
    : totalConversations > 0
      ? Math.round(((totalConversations - escalatedConversations) / totalConversations) * 100)
      : 0;

  const formatBreakdown = (arr) =>
    arr.reduce((acc, item) => {
      acc[item._id || 'unknown'] = item.count;
      return acc;
    }, {});

  return {
    overview: {
      totalCustomers,
      totalAgents,
      totalConversations,
      totalTickets,
      resolvedTickets,
      pendingTickets,
      totalDocuments,
      aiResolutionRate,
      avgResponseTimeMs: Math.round(aiStats.avgResponseTimeMs || 0),
      customerSatisfaction,
      escalatedConversations,
    },
    ticketAnalytics: {
      byStatus: formatBreakdown(ticketsByStatusRaw),
      byPriority: formatBreakdown(ticketsByPriorityRaw),
      byCategory: formatBreakdown(ticketsByCategoryRaw),
    },
    aiUsage: {
      totalAiResponses: aiStats.totalAiMessages,
      toolInvocations: aiStats.toolInvocations,
      positiveRatings: aiStats.positiveRatings,
      negativeRatings: aiStats.negativeRatings,
      totalRated,
      aiResolvedConversations,
      humanResolvedConversations,
    },
    recentConversations,
  };
}

module.exports = { getAdminAnalytics };
