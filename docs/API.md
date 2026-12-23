# SupportAI API Documentation

## Node.js Backend (`/api`)

### Auth (`/api/auth`)
- `POST /api/auth/register` — Register a new customer account.
- `POST /api/auth/login` — Authenticate and receive JWT + user profile.
- `GET /api/auth/me` — Get current authenticated user profile.
- `PUT /api/auth/profile` — Update current user's name/company/phone.

### Conversations & AI Chat (`/api/conversations`)
- `GET /api/conversations` — List conversations (Customer: own; Agent: assigned/escalated; Admin: all).
- `POST /api/conversations` — Start a new conversation.
- `GET /api/conversations/:id` — Get conversation details and messages (supports `?since=ISO_TIMESTAMP` for polling).
- `POST /api/conversations/:id/messages` — Send a message (Customer triggers AI response unless assigned/human mode; Agent sends direct human reply).
- `POST /api/conversations/:id/confirm` — Confirm or cancel a pending sensitive AI tool action (`{ messageId, actionId, approved }`).
- `POST /api/conversations/:id/escalate` — Customer explicitly requests human support.
- `POST /api/conversations/:id/resolve` — Mark conversation resolved.
- `POST /api/conversations/:id/messages/:messageId/rate` — Customer rates an AI response (`score: 1 | -1`, `feedback`).

### Support Tickets (`/api/tickets`)
- `GET /api/tickets` — List tickets with filtering (`status`, `priority`, `category`, `search`).
- `POST /api/tickets` — Create a new support ticket.
- `GET /api/tickets/:id` — Get ticket details.
- `PATCH /api/tickets/:id` — Update ticket status, priority, or assignment (Agent/Admin).
- `POST /api/tickets/:id/notes` — Add internal note (Agent/Admin).
- `POST /api/tickets/:id/replies` — Add public reply on ticket.

### Orders (`/api/orders`)
- `GET /api/orders` — List orders for current customer (or all orders for Agent/Admin).
- `GET /api/orders/:orderId` — Get specific order status (enforces customer ownership).

### Knowledge Base (`/api/knowledge`) — Admin only
- `GET /api/knowledge` — List uploaded knowledge-base documents.
- `POST /api/knowledge/upload` — Upload PDF/DOCX/TXT (multipart `file`, optional `chunkSize`, `chunkOverlap`).
- `DELETE /api/knowledge/:id` — Delete document from MongoDB and Qdrant.
- `POST /api/knowledge/search` — Test semantic search against Qdrant (`{ query, topK, threshold }`).

### Admin (`/api/admin`) — Admin only
- `GET /api/admin/analytics` — KPIs, ticket analytics, AI usage stats, recent conversations.
- `GET /api/admin/users` — List users with role/search filters.
- `POST /api/admin/users` — Create a Support Agent or Admin account.
- `PATCH /api/admin/users/:id` — Update user role or active status.
- `GET /api/admin/ai-config` — Get AI settings & escalation rules.
- `PUT /api/admin/ai-config` — Update AI settings & escalation rules.

### Agent (`/api/agent`) — Agent & Admin
- `GET /api/agent/dashboard` — Assigned tickets, escalated queue, metrics.
- `POST /api/agent/conversations/:id/summarize` — Generate/refresh AI conversation summary.
- `POST /api/agent/conversations/:id/claim` — Claim an escalated conversation.

### Internal Tool Callbacks (`/api/internal/tools`) — Protected by `X-Internal-Secret`
- `POST /api/internal/tools/order-status`
- `POST /api/internal/tools/customer-details`
- `POST /api/internal/tools/create-ticket`
- `POST /api/internal/tools/escalate`

---

## Python AI Service (`/ai`)

- `GET /health` — Service & Qdrant health check.
- `POST /ai/ingest` — Extract text, chunk, embed, and upsert into Qdrant.
- `DELETE /ai/documents/{document_id}` — Remove all vectors for a document.
- `POST /ai/search` — Semantic search returning top-K chunks above threshold.
- `POST /ai/chat` — Run Gemini agent with RAG + tool calling + intent/sentiment analysis.
- `POST /ai/confirm-action` — Execute confirmed sensitive action and produce follow-up response.
- `POST /ai/summarize` — Generate concise summary of conversation history for agents.
