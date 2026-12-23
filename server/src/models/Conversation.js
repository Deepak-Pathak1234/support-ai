const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: 'New Support Conversation',
      trim: true,
      maxlength: 200,
    },
    status: {
      type: String,
      enum: ['ai_active', 'waiting_human', 'agent_active', 'resolved', 'closed'],
      default: 'ai_active',
      index: true,
    },
    assignedAgent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    detectedIntent: {
      type: String,
      default: 'general_inquiry',
    },
    category: {
      type: String,
      default: 'general',
    },
    sentiment: {
      type: String,
      enum: ['positive', 'neutral', 'negative', 'frustrated'],
      default: 'neutral',
    },
    aiSummary: {
      type: String,
      default: '',
    },
    escalationReason: {
      type: String,
      default: '',
    },
    resolvedBy: {
      type: String,
      enum: ['ai', 'human', null],
      default: null,
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

conversationSchema.index({ customerId: 1, lastMessageAt: -1 });
conversationSchema.index({ status: 1, assignedAgent: 1 });

module.exports = mongoose.model('Conversation', conversationSchema);
