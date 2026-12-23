const mongoose = require('mongoose');

const sourceReferenceSchema = new mongoose.Schema(
  {
    documentId: { type: String },
    filename: { type: String },
    chunkIndex: { type: Number },
    score: { type: Number },
    snippet: { type: String },
  },
  { _id: false }
);

const pendingActionSchema = new mongoose.Schema(
  {
    actionId: { type: String },
    toolName: { type: String },
    arguments: { type: mongoose.Schema.Types.Mixed },
    summary: { type: String },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'executed'],
      default: 'pending',
    },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    sender: {
      type: String,
      enum: ['customer', 'ai', 'agent', 'system'],
      required: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    content: {
      type: String,
      required: true,
    },
    sourceReferences: {
      type: [sourceReferenceSchema],
      default: [],
    },
    toolsUsed: {
      type: [String],
      default: [],
    },
    pendingAction: {
      type: pendingActionSchema,
      default: null,
    },
    metadata: {
      intent: { type: String, default: '' },
      category: { type: String, default: '' },
      sentiment: { type: String, default: '' },
      confidence: { type: Number, default: null },
      responseTimeMs: { type: Number, default: null },
    },
    rating: {
      score: { type: Number, enum: [1, -1, null], default: null },
      feedback: { type: String, default: '' },
      ratedAt: { type: Date, default: null },
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: false }
);

messageSchema.index({ conversationId: 1, timestamp: 1 });

module.exports = mongoose.model('Message', messageSchema);
