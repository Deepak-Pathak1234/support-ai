const { z } = require('zod');
const User = require('../models/User');
const AIConfig = require('../models/AIConfig');
const { getAdminAnalytics } = require('../services/analyticsService');

const createUserSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  role: z.enum(['customer', 'agent', 'admin']),
  company: z.string().max(120).optional(),
});

const updateUserSchema = z.object({
  role: z.enum(['customer', 'agent', 'admin']).optional(),
  isActive: z.boolean().optional(),
  name: z.string().min(2).max(100).optional(),
});

const aiConfigSchema = z.object({
  systemPrompt: z.string().min(10).max(4000).optional(),
  temperature: z.number().min(0).max(1).optional(),
  retrievalThreshold: z.number().min(0).max(1).optional(),
  topK: z.number().int().min(1).max(15).optional(),
  defaultChunkSize: z.number().int().min(200).max(4000).optional(),
  defaultChunkOverlap: z.number().int().min(0).max(1000).optional(),
  escalationRules: z
    .object({
      autoEscalateNegativeSentiment: z.boolean().optional(),
      maxUnresolvedTurns: z.number().int().min(1).max(20).optional(),
      escalateKeywords: z.array(z.string()).optional(),
      requireConfirmationForActions: z.boolean().optional(),
    })
    .optional(),
});

async function getAnalytics(req, res, next) {
  try {
    const analytics = await getAdminAnalytics();
    return res.json(analytics);
  } catch (err) {
    return next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.search) {
      const regex = new RegExp(req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { company: regex }];
    }

    const users = await User.find(filter).sort({ createdAt: -1 }).lean();
    return res.json({ users });
  } catch (err) {
    return next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const { name, email, password, role, company } = req.validatedBody;
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      role,
      company: company || '',
    });
    return res.status(201).json({ user: user.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const { role, isActive, name } = req.validatedBody;
    if (role !== undefined) user.role = role;
    if (isActive !== undefined) user.isActive = isActive;
    if (name !== undefined) user.name = name;
    await user.save();
    return res.json({ user: user.toSafeJSON() });
  } catch (err) {
    return next(err);
  }
}

async function getAIConfig(req, res, next) {
  try {
    const aiConfig = await AIConfig.getOrCreateDefault();
    return res.json({ aiConfig });
  } catch (err) {
    return next(err);
  }
}

async function updateAIConfig(req, res, next) {
  try {
    const aiConfig = await AIConfig.getOrCreateDefault();
    const updates = req.validatedBody;
    if (updates.systemPrompt !== undefined) aiConfig.systemPrompt = updates.systemPrompt;
    if (updates.temperature !== undefined) aiConfig.temperature = updates.temperature;
    if (updates.retrievalThreshold !== undefined) aiConfig.retrievalThreshold = updates.retrievalThreshold;
    if (updates.topK !== undefined) aiConfig.topK = updates.topK;
    if (updates.defaultChunkSize !== undefined) aiConfig.defaultChunkSize = updates.defaultChunkSize;
    if (updates.defaultChunkOverlap !== undefined) aiConfig.defaultChunkOverlap = updates.defaultChunkOverlap;
    if (updates.escalationRules) {
      aiConfig.escalationRules = {
        ...aiConfig.escalationRules.toObject(),
        ...updates.escalationRules,
      };
    }
    await aiConfig.save();
    return res.json({ aiConfig });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createUserSchema,
  updateUserSchema,
  aiConfigSchema,
  getAnalytics,
  listUsers,
  createUser,
  updateUser,
  getAIConfig,
  updateAIConfig,
};
