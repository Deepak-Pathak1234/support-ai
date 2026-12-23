const mongoose = require('mongoose');

const aiConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'default',
    },
    systemPrompt: {
      type: String,
      default:
        'You are SupportAI, a helpful, accurate, and empathetic enterprise customer support assistant. Always ground your answers in the verified company knowledge base and real database tools. Never fabricate order statuses, customer details, or ticket IDs. Require customer confirmation before creating a support ticket or escalating to a human agent.',
    },
    temperature: {
      type: Number,
      default: 0.2,
      min: 0,
      max: 1,
    },
    retrievalThreshold: {
      type: Number,
      default: 0.45,
      min: 0,
      max: 1,
    },
    topK: {
      type: Number,
      default: 4,
      min: 1,
      max: 15,
    },
    defaultChunkSize: {
      type: Number,
      default: 800,
      min: 200,
      max: 4000,
    },
    defaultChunkOverlap: {
      type: Number,
      default: 150,
      min: 0,
      max: 1000,
    },
    escalationRules: {
      autoEscalateNegativeSentiment: { type: Boolean, default: true },
      maxUnresolvedTurns: { type: Number, default: 4 },
      escalateKeywords: {
        type: [String],
        default: ['human', 'agent', 'manager', 'representative', 'lawsuit', 'chargeback'],
      },
      requireConfirmationForActions: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

aiConfigSchema.statics.getOrCreateDefault = async function getOrCreateDefault() {
  let doc = await this.findOne({ key: 'default' });
  if (!doc) {
    doc = await this.create({ key: 'default' });
  }
  return doc;
};

module.exports = mongoose.model('AIConfig', aiConfigSchema);
