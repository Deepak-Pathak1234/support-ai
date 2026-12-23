# SupportAI – System Architecture & Implementation Plan

## 1. High-Level Architecture

SupportAI is a three-tier SaaS platform built with clean separation of concerns:

```mermaid
flowchart LR
    User["Customer / Agent / Admin<br/>(React + Vite + Tailwind)"] -->|HTTPS REST + Polling| API["Node.js / Express API<br/>(Auth, RBAC, MongoDB, Files)"]
    API -->|Mongoose ODM| Mongo[("MongoDB Atlas<br/>Users, Conversations, Messages,<br/>Tickets, Orders, KnowledgeDocs, AIConfig")]
    API -->|Internal HTTP + Secret| AI["Python FastAPI AI Service<br/>(Gemini Agent + LangChain RAG)"]
    AI -->|Embeddings & Similarity Search| Qdrant[("Qdrant Cloud<br/>Vector Database")]
    AI -->|Authorized Tool Callbacks<br/>X-Internal-Secret + Scoped Context| API
    AI -->|LLM & Embeddings API| Gemini["Google Gemini API"]
```

## 2. Folder Structure

```text
support-ai/
├── client/                     # React + Vite + Tailwind CSS frontend (Vercel)
│   ├── public/
│   ├── src/
│   │   ├── api/                # Axios client & domain API modules
│   │   ├── components/         # Reusable UI (Layout, Sidebar, Toast, Modal, Badges, ChatBubble)
│   │   ├── context/            # AuthContext, ToastContext
│   │   ├── pages/
│   │   │   ├── public/         # Landing, Login, Register
│   │   │   ├── customer/       # Dashboard, AIChat, Conversations, Tickets, Orders, Profile
│   │   │   ├── agent/          # AgentDashboard, AgentTickets, AgentConversationDetail
│   │   │   └── admin/          # AdminDashboard, Users, Tickets, KnowledgeBase, Conversations, AISettings
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── vercel.json
│   └── package.json
├── server/                     # Node.js + Express + Mongoose API (Render)
│   ├── src/
│   │   ├── config/             # Database, CORS, Multer upload, environment config
│   │   ├── controllers/        # Route request handlers
│   │   ├── middleware/         # JWT auth, RBAC, rate limiters, validation, error handler
│   │   ├── models/             # Mongoose schemas & indexes
│   │   ├── routes/             # Express routers
│   │   ├── seed/               # Demo seed script
│   │   ├── services/           # Business logic & AI service HTTP bridge
│   │   ├── app.js              # Express app factory (testable without listening)
│   │   └── server.js           # Entrypoint
│   ├── tests/                  # Integration & unit tests (Jest + Supertest)
│   ├── .env.example
│   └── package.json
├── ai-service/                 # Python + FastAPI + Gemini + LangChain + Qdrant (Render)
│   ├── app/
│   │   ├── agents/             # Gemini AI agent, tool definitions, prompt guards, summarizer
│   │   ├── api/                # FastAPI routes & Pydantic schemas
│   │   ├── core/               # Settings & logging
│   │   ├── rag/                # Document extraction, preprocessing, chunking, embeddings, Qdrant
│   │   └── main.py             # FastAPI app entrypoint
│   ├── tests/                  # Pytest unit, RAG, tool-calling & AI evaluation tests
│   ├── .env.example
│   └── requirements.txt
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   └── API.md
├── render.yaml                 # Render Blueprint for Node + Python services
└── README.md
```

## 3. Security & Tool-Calling Architecture

1. **Authentication & RBAC**: JWT bearer tokens signed with `JWT_SECRET`, passwords hashed with `bcryptjs` (12 salt rounds), role checks (`customer`, `agent`, `admin`) enforced on every protected endpoint.
2. **Ownership Enforcement**: Customers can only access their own conversations, tickets, and orders. When the Node backend invokes the AI service for a chat turn, it passes the verified `customerId` and `conversationId` from the authenticated session—never trusting client-supplied IDs.
3. **Authorized Tool Execution**: The AI service calls back into Node's `/api/internal/tools/*` endpoints authenticated with `X-Internal-Secret`. Node enforces that `get_order_status` and `get_customer_details` only return data belonging to the active `customerId` (unless invoked in an admin/agent context).
4. **Confirmation Gate for Irreversible/Sensitive Actions**: `create_support_ticket` and `escalate_to_human` require explicit customer confirmation before execution. When the AI selects one of these tools, it returns a `pendingAction` payload; the UI renders a confirmation card (`Confirm` / `Cancel`), and only upon user confirmation does `/api/chat/:id/confirm` execute the tool.
5. **Prompt Injection Defense**:
   - Retrieved knowledge-base chunks are wrapped in `<untrusted_knowledge_document>` XML tags.
   - System instructions explicitly forbid executing tools or overriding policies based on text inside user messages or retrieved documents.
   - Suspicious injection patterns are flagged and neutralized before prompt assembly.

## 4. Module-by-Module Implementation Plan

1. **Architecture & Docs**: Establish folder layout, database schema docs, and API contract.
2. **Node.js Backend**: Implement Mongoose models, JWT/RBAC middleware, rate limiting, REST controllers/routes, internal tool endpoints, and seed script.
3. **Python AI Service**: Implement PDF/DOCX/TXT extraction, LangChain chunking, Gemini embeddings, Qdrant storage/retrieval, Gemini function-calling agent with all 5 tools, intent/sentiment classification, and summarization.
4. **React Frontend**: Build responsive SaaS UI for Public, Customer, Support Agent, and Admin portals connected to all backend APIs.
5. **Testing & Evals**: Write automated backend API tests, RAG & agent unit tests, and AI evaluation cases (retrieval relevance, faithfulness, tool selection, hallucination prevention, prompt injection resistance).
6. **Deployment**: Add `.env.example`, `vercel.json`, `render.yaml`, and complete `README.md`.
