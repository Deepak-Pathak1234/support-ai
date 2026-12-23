process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-12345';
process.env.INTERNAL_API_SECRET = 'test-internal-secret';

const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

jest.mock('../src/services/aiBridgeService', () => ({
  ingestDocument: jest.fn(async () => ({ status: 'completed', chunk_count: 3 })),
  deleteDocumentVectors: jest.fn(async () => ({ status: 'deleted' })),
  searchKnowledgeBase: jest.fn(async ({ query }) => ({
    query,
    count: 1,
    results: [
      {
        documentId: 'doc-1',
        filename: 'Return_Policy.txt',
        chunkIndex: 0,
        score: 0.89,
        text: 'Items can be returned within 30 days.',
        snippet: 'Items can be returned within 30 days.',
      },
    ],
  })),
  generateChatResponse: jest.fn(async ({ message }) => {
    if (message.toLowerCase().includes('ticket')) {
      return {
        answer: 'Please confirm you want me to create this support ticket.',
        intent: 'create_ticket',
        category: 'general',
        sentiment: 'neutral',
        confidence: 0.9,
        source_references: [],
        tools_used: [],
        pending_action: {
          actionId: 'act-123',
          toolName: 'create_support_ticket',
          arguments: { issue: message, priority: 'medium' },
          summary: 'Create a medium priority support ticket',
          status: 'pending',
        },
        escalated: false,
        escalation_reason: '',
        response_time_ms: 120,
      };
    }
    return {
      answer: 'According to Return_Policy.txt, items can be returned within 30 days.',
      intent: 'policy_inquiry',
      category: 'general',
      sentiment: 'neutral',
      confidence: 0.91,
      source_references: [
        {
          documentId: 'doc-1',
          filename: 'Return_Policy.txt',
          chunkIndex: 0,
          score: 0.91,
          snippet: 'Items can be returned within 30 days.',
        },
      ],
      tools_used: ['search_knowledge_base'],
      pending_action: null,
      escalated: false,
      escalation_reason: '',
      response_time_ms: 150,
    };
  }),
  confirmPendingAction: jest.fn(async ({ approved }) => ({
    answer: approved ? 'Ticket created!' : 'Action cancelled.',
    tools_used: approved ? ['create_support_ticket'] : [],
    escalated: false,
    escalation_reason: '',
    response_time_ms: 90,
  })),
  summarizeConversation: jest.fn(async () => ({
    summary: 'Customer asked about return policy and received grounded answer.',
  })),
}));

const { createApp } = require('../src/app');
const User = require('../src/models/User');
const Order = require('../src/models/Order');

let mongoServer;
let app;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = createApp();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('SupportAI Backend API Integration Tests', () => {
  let customerToken;
  let customerId;
  let otherCustomerToken;
  let otherCustomerId;
  let agentToken;
  let agentId;
  let adminToken;
  let createdTicketId;
  let createdConversationId;

  test('1. Registration & Login flow works with JWT and hashed passwords', async () => {
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test Customer',
        email: 'cust1@example.com',
        password: 'Password123!',
        company: 'Acme Inc',
      });

    expect(regRes.status).toBe(201);
    expect(regRes.body.token).toBeTruthy();
    expect(regRes.body.user.role).toBe('customer');
    expect(regRes.body.user.password).toBeUndefined();
    customerToken = regRes.body.token;
    customerId = regRes.body.user.id;

    const regOther = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Other Customer',
        email: 'cust2@example.com',
        password: 'Password123!',
      });
    otherCustomerToken = regOther.body.token;
    otherCustomerId = regOther.body.user.id;

    // Seed agent and admin directly
    const agent = await User.create({
      name: 'Agent One',
      email: 'agent1@example.com',
      password: 'Password123!',
      role: 'agent',
    });
    agentId = agent._id.toString();

    const admin = await User.create({
      name: 'Admin One',
      email: 'admin1@example.com',
      password: 'Password123!',
      role: 'admin',
    });

    const agentLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'agent1@example.com', password: 'Password123!' });
    expect(agentLogin.status).toBe(200);
    agentToken = agentLogin.body.token;

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: admin.email, password: 'Password123!' });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;
  });

  test('2. Role-based authorization blocks unauthorized access', async () => {
    const custAdminAttempt = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(custAdminAttempt.status).toBe(403);

    const agentAdminAttempt = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${agentToken}`);
    expect(agentAdminAttempt.status).toBe(403);

    const unauthAttempt = await request(app).get('/api/tickets');
    expect(unauthAttempt.status).toBe(401);
  });

  test('3. Ticket creation and assignment with internal notes isolation', async () => {
    const createRes = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        subject: 'Damaged shipment box',
        description: 'Hardware hub arrived with dented corner.',
        category: 'order',
        priority: 'high',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.ticket.ticketNumber).toMatch(/^TKT-/);
    createdTicketId = createRes.body.ticket._id;

    // Admin assigns ticket to agent
    const assignRes = await request(app)
      .patch(`/api/tickets/${createdTicketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedAgent: agentId, status: 'in_progress' });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.ticket.assignedAgent._id).toBe(agentId);
    expect(assignRes.body.ticket.status).toBe('in_progress');

    // Agent adds internal note
    const noteRes = await request(app)
      .post(`/api/tickets/${createdTicketId}/notes`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ note: 'Internal check: replacement unit approved.' });
    expect(noteRes.status).toBe(201);

    // Customer cannot see internalNotes
    const custView = await request(app)
      .get(`/api/tickets/${createdTicketId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(custView.status).toBe(200);
    expect(custView.body.ticket.internalNotes).toBeUndefined();

    // Other customer cannot view ticket
    const otherView = await request(app)
      .get(`/api/tickets/${createdTicketId}`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    expect(otherView.status).toBe(403);
  });

  test('4. Order status internal tool enforces customer ownership', async () => {
    await Order.create({
      customerId,
      orderId: 'ORD-5555',
      products: [{ name: 'Pro Router', sku: 'PR-1', quantity: 1, price: 199 }],
      orderStatus: 'shipped',
      trackingNumber: 'TRK-9988',
      totalAmount: 199,
    });

    // Reject missing secret
    const noSecret = await request(app)
      .post('/api/internal/tools/order-status')
      .send({ order_id: 'ORD-5555', customer_id: customerId });
    expect(noSecret.status).toBe(403);

    // Reject cross-customer lookup
    const wrongOwner = await request(app)
      .post('/api/internal/tools/order-status')
      .set('X-Internal-Secret', 'test-internal-secret')
      .send({ order_id: 'ORD-5555', customer_id: otherCustomerId });
    expect(wrongOwner.status).toBe(403);

    // Succeed for actual owner
    const validLookup = await request(app)
      .post('/api/internal/tools/order-status')
      .set('X-Internal-Secret', 'test-internal-secret')
      .send({ order_id: 'ORD-5555', customer_id: customerId });
    expect(validLookup.status).toBe(200);
    expect(validLookup.body.found).toBe(true);
    expect(validLookup.body.order.order_status).toBe('shipped');
  });

  test('5. RAG chat, confirmation gate, rating, and human escalation', async () => {
    const chatRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ initialMessage: 'What is your return policy?' });

    expect(chatRes.status).toBe(201);
    createdConversationId = chatRes.body.conversation._id;
    expect(chatRes.body.aiMessage.sourceReferences.length).toBe(1);

    // Rate AI message
    const rateRes = await request(app)
      .post(`/api/conversations/${createdConversationId}/messages/${chatRes.body.aiMessage._id}/rate`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ score: 1, feedback: 'Great' });
    expect(rateRes.status).toBe(200);
    expect(rateRes.body.message.rating.score).toBe(1);

    // Trigger pending confirmation action
    const ticketChat = await request(app)
      .post(`/api/conversations/${createdConversationId}/messages`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ content: 'Please create a ticket for my damaged router' });
    expect(ticketChat.status).toBe(201);
    expect(ticketChat.body.aiMessage.pendingAction.status).toBe('pending');

    // Confirm action
    const confirmRes = await request(app)
      .post(`/api/conversations/${createdConversationId}/confirm`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        messageId: ticketChat.body.aiMessage._id,
        actionId: ticketChat.body.aiMessage.pendingAction.actionId,
        approved: true,
      });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.updatedMessage.pendingAction.status).toBe('executed');

    // Human escalation
    const escRes = await request(app)
      .post(`/api/conversations/${createdConversationId}/escalate`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Need billing specialist' });
    expect(escRes.status).toBe(200);
    expect(escRes.body.conversation.status).toBe('waiting_human');
  });

  test('6. API error handling returns proper 400/404 responses', async () => {
    const badReg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: '123' });
    expect(badReg.status).toBe(400);

    const missingOrder = await request(app)
      .get('/api/orders/ORD-NONEXISTENT')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(missingOrder.status).toBe(404);
  });
});
