const dotenv = require('dotenv');
dotenv.config();

const { connectDB } = require('../config/db');
const User = require('../models/User');
const Order = require('../models/Order');
const Ticket = require('../models/Ticket');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const AIConfig = require('../models/AIConfig');

async function seed() {
  await connectDB();
  console.log('Connected to MongoDB. Seeding SupportAI demo data...');

  await Promise.all([
    User.deleteMany({}),
    Order.deleteMany({}),
    Ticket.deleteMany({}),
    Conversation.deleteMany({}),
    Message.deleteMany({}),
  ]);

  const admin = await User.create({
    name: 'Elena Vance',
    email: 'admin@supportai.demo',
    password: 'Password123!',
    role: 'admin',
    company: 'SupportAI Corp',
    phone: '+1-555-0100',
  });

  const agent1 = await User.create({
    name: 'Marcus Chen',
    email: 'agent@supportai.demo',
    password: 'Password123!',
    role: 'agent',
    company: 'SupportAI Corp',
    phone: '+1-555-0101',
  });

  const agent2 = await User.create({
    name: 'Priya Nair',
    email: 'priya@supportai.demo',
    password: 'Password123!',
    role: 'agent',
    company: 'SupportAI Corp',
    phone: '+1-555-0102',
  });

  const customer1 = await User.create({
    name: 'Alex Rivera',
    email: 'customer@supportai.demo',
    password: 'Password123!',
    role: 'customer',
    company: 'Acme Retail LLC',
    phone: '+1-555-0201',
  });

  const customer2 = await User.create({
    name: 'Sarah Jenkins',
    email: 'sarah@acme.demo',
    password: 'Password123!',
    role: 'customer',
    company: 'Northstar Labs',
    phone: '+1-555-0202',
  });

  await Order.insertMany([
    {
      customerId: customer1._id,
      orderId: 'ORD-1001',
      products: [
        { name: 'CloudSync Pro Hardware Hub', sku: 'CSH-900', quantity: 1, price: 249.0 },
        { name: 'USB-C Braided Power Cable', sku: 'CBL-102', quantity: 2, price: 19.5 },
      ],
      orderStatus: 'shipped',
      trackingNumber: '1Z999AA10123456784',
      estimatedDelivery: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      totalAmount: 288.0,
    },
    {
      customerId: customer1._id,
      orderId: 'ORD-1002',
      products: [{ name: 'Enterprise Sensor Pack (4x)', sku: 'ESP-400', quantity: 1, price: 399.0 }],
      orderStatus: 'delivered',
      trackingNumber: '1Z999AA10198765432',
      estimatedDelivery: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      totalAmount: 399.0,
    },
    {
      customerId: customer2._id,
      orderId: 'ORD-2001',
      products: [{ name: 'SmartDock Station Gen 3', sku: 'SDS-300', quantity: 1, price: 179.0 }],
      orderStatus: 'processing',
      trackingNumber: '',
      estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      totalAmount: 179.0,
    },
  ]);

  const conv1 = await Conversation.create({
    customerId: customer1._id,
    title: 'Return policy & warranty question for CloudSync Pro',
    status: 'resolved',
    detectedIntent: 'policy_inquiry',
    category: 'general',
    sentiment: 'positive',
    resolvedBy: 'ai',
    aiSummary: 'Customer inquired about the 30-day return policy; AI provided grounded documentation citations and resolved the query.',
  });

  await Message.insertMany([
    {
      conversationId: conv1._id,
      sender: 'customer',
      senderId: customer1._id,
      content: 'What is your return policy for hardware purchases?',
      timestamp: new Date(Date.now() - 3600000),
    },
    {
      conversationId: conv1._id,
      sender: 'ai',
      content: 'We offer a 30-day money-back return window on unopened or defective hardware items from the date of delivery.',
      sourceReferences: [
        {
          documentId: 'seed-doc',
          filename: 'SupportAI_Return_Policy.txt',
          chunkIndex: 0,
          score: 0.91,
          snippet: 'Hardware purchases may be returned within 30 days of delivery for a full refund.',
        },
      ],
      toolsUsed: ['search_knowledge_base'],
      metadata: { intent: 'policy_inquiry', category: 'general', sentiment: 'neutral', confidence: 0.91, responseTimeMs: 620 },
      rating: { score: 1, feedback: 'Clear and helpful!', ratedAt: new Date() },
      timestamp: new Date(Date.now() - 3590000),
    },
  ]);

  const conv2 = await Conversation.create({
    customerId: customer2._id,
    title: 'Billing discrepancy on enterprise invoice',
    status: 'waiting_human',
    detectedIntent: 'billing_dispute',
    category: 'billing',
    sentiment: 'frustrated',
    escalationReason: 'Customer requested billing specialist review for duplicate charge.',
    aiSummary: 'Sarah Jenkins reported a duplicate invoice charge on Northstar Labs account and requested a human billing review.',
  });

  await Message.insertMany([
    {
      conversationId: conv2._id,
      sender: 'customer',
      senderId: customer2._id,
      content: 'I see two charges for our SmartDock order and need a specialist to check this right away.',
      timestamp: new Date(Date.now() - 1800000),
    },
    {
      conversationId: conv2._id,
      sender: 'system',
      content: 'Conversation escalated to human support queue. Reason: Customer requested billing specialist review for duplicate charge.',
      timestamp: new Date(Date.now() - 1790000),
    },
  ]);

  await Ticket.insertMany([
    {
      ticketNumber: 'TKT-1001',
      customerId: customer1._id,
      conversationId: conv1._id,
      subject: 'Request VAT invoice copy for ORD-1002',
      description: 'Need an updated PDF VAT invoice showing Acme Retail LLC tax ID for order ORD-1002.',
      category: 'billing',
      priority: 'medium',
      status: 'in_progress',
      assignedAgent: agent1._id,
      internalNotes: [
        {
          authorId: agent1._id,
          authorName: agent1.name,
          note: 'Verified Acme Retail tax ID in billing ledger; generating PDF invoice.',
        },
      ],
    },
    {
      ticketNumber: 'TKT-1002',
      customerId: customer2._id,
      conversationId: conv2._id,
      subject: 'Duplicate charge investigation on Northstar Labs',
      description: 'Two pending authorizations appeared on card ending 4242 for SmartDock order.',
      category: 'billing',
      priority: 'high',
      status: 'open',
      assignedAgent: agent1._id,
    },
    {
      ticketNumber: 'TKT-1003',
      customerId: customer1._id,
      subject: 'Firmware update issue on Sensor Pack',
      description: 'One sensor failed to pair after v2.4 firmware update.',
      category: 'technical',
      priority: 'low',
      status: 'resolved',
      assignedAgent: agent2._id,
      resolvedAt: new Date(Date.now() - 86400000),
    },
  ]);

  await AIConfig.getOrCreateDefault();

  console.log('Seed completed successfully!');
  console.log('Demo Accounts (password: Password123!):');
  console.log(`  Admin:    ${admin.email}`);
  console.log(`  Agent:    ${agent1.email}`);
  console.log(`  Customer: ${customer1.email}`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
