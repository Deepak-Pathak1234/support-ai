# SupportAI – AI-Powered Customer Support & Automation Platform

SupportAI is a production-style, multi-role SaaS customer support platform combining the **MERN stack** (MongoDB Atlas, Express.js, React.js, Node.js) with a **Python FastAPI Generative AI microservice** powered by **Google Gemini**, **LangChain**, and **Qdrant Vector Database**.

## Key Capabilities

- **3 Role-Based Portals**: Customer Portal, Human Support Agent Workspace, and Admin Dashboard.
- **RAG Knowledge Pipeline**: Upload PDF, DOCX, or TXT files → extract & clean text → LangChain recursive chunking (configurable size & overlap) → Gemini embeddings (`gemini-embedding-001`) → Qdrant Cloud / local Qdrant storage → cited answers with retrieval thresholds.
- **Gemini Function Calling Agent**:
  - `get_order_status(order_id)` — Live MongoDB order lookup with customer ownership checks.
  - `get_customer_details(customer_id)` — Scoped customer profile & account metrics.
  - `search_knowledge_base(query)` — Semantic vector search in Qdrant.
  - `create_support_ticket(customer_id, issue, priority)` — Confirmation-gated ticket creation in MongoDB.
  - `escalate_to_human(conversation_id, reason)` — Confirmation-gated handoff to human agents.
- **Security & Guardrails**: JWT auth, bcrypt hashing, RBAC middleware, rate limiting, file upload validation, customer ownership checks, confirmation gates for sensitive actions, and prompt injection defenses (`<untrusted_knowledge_document>` sandboxing + pattern blocking).

## Documentation

- [Architecture & Security Design](docs/ARCHITECTURE.md)
- [Database Schema & Qdrant Collection](docs/DATABASE_SCHEMA.md)
- [REST & AI Service API Reference](docs/API.md)
- [Sample Knowledge Base Document](docs/sample_knowledge_base.txt) (upload via Admin → Knowledge Base)

---

## Local Installation & Running

### Prerequisites
- Node.js `v20+` and npm
- Python `3.11+`
- MongoDB Atlas URI (or local MongoDB)
- Google Gemini API Key (`GEMINI_API_KEY`)
- Qdrant Cloud URL & API Key (optional for local dev — defaults to local `./qdrant_data` when `QDRANT_URL` is blank)

### 1. Setup Environment Variables
Copy `.env.example` to `.env` in each service:
```bash
cp server/.env.example server/.env
cp ai-service/.env.example ai-service/.env
cp client/.env.example client/.env
```
Ensure `INTERNAL_API_SECRET` matches between `server/.env` and `ai-service/.env`.

### 2. Run Python AI Service (`/ai-service`)
```bash
cd ai-service
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 3. Run Node.js Backend (`/server`)
```bash
cd server
npm install
npm run seed   # Seeds demo Admin, Agents, Customers, Orders, Tickets, and Conversations
npm run dev    # Starts Express API on http://localhost:5000
```

### 4. Run React Frontend (`/client`)
```bash
cd client
npm install
npm run dev    # Starts Vite app on http://localhost:5173
```

---

## Demo Seed Accounts (Password: `Password123!`)
- **Admin:** `admin@supportai.demo`
- **Support Agent:** `agent@supportai.demo`
- **Customer:** `customer@supportai.demo` (Orders: `ORD-1001`, `ORD-1002`)

---

## Running Tests & AI Evaluations

### Backend API Integration Tests
```bash
cd server
npm test
```

### AI Service Unit, RAG & Evaluation Suite
```bash
cd ai-service
pytest -v
```

---

## Free-Tier Deployment Guide

1. **Database & Vector Store**:
   - Create a free **MongoDB Atlas** M0 cluster and copy the connection string (`MONGODB_URI`).
   - Create a free **Qdrant Cloud** cluster and copy `QDRANT_URL` and `QDRANT_API_KEY`.
2. **Backend & AI Service (Render)**:
   - Connect this repository to Render using the root [`render.yaml`](render.yaml) Blueprint to deploy both `supportai-server` (Node.js) and `supportai-ai-service` (Python FastAPI).
   - Set `AI_SERVICE_URL` on `supportai-server` to the Render URL of `supportai-ai-service`, and `NODE_BACKEND_URL` on `supportai-ai-service` to the Render URL of `supportai-server`.
3. **Frontend (Vercel)**:
   - Import the `/client` directory in Vercel (`vercel.json` is pre-configured for SPA routing).
   - Set `VITE_API_URL` to `https://<your-render-node-service>.onrender.com/api`.
   - Set `CLIENT_URL` on `supportai-server` to your Vercel production URL.
