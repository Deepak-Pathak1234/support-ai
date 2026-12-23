const mongoose = require('mongoose');

const internalNoteSchema = new mongoose.Schema(
  {
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true },
    note: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const ticketReplySchema = new mongoose.Schema(
  {
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    senderRole: { type: String, enum: ['customer', 'agent', 'admin'], required: true },
    senderName: { type: String, required: true },
    message: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      unique: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      default: null,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: ['billing', 'order', 'technical', 'account', 'general'],
      default: 'general',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
      index: true,
    },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'waiting_customer', 'resolved', 'closed'],
      default: 'open',
      index: true,
    },
    assignedAgent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    internalNotes: {
      type: [internalNoteSchema],
      default: [],
    },
    replies: {
      type: [ticketReplySchema],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

ticketSchema.pre('save', async function assignTicketNumber(next) {
  if (!this.ticketNumber) {
    const rand = Math.floor(10000 + Math.random() * 90000);
    this.ticketNumber = `TKT-${Date.now().toString().slice(-4)}${rand.toString().slice(0, 2)}`;
  }
  if ((this.status === 'resolved' || this.status === 'closed') && !this.resolvedAt) {
    this.resolvedAt = new Date();
  }
  return next();
});

ticketSchema.index({ customerId: 1, createdAt: -1 });
ticketSchema.index({ assignedAgent: 1, status: 1 });

module.exports = mongoose.model('Ticket', ticketSchema);
