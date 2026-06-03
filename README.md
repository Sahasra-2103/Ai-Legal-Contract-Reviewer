# Enterprise AI Contract Intelligence Platform

A production-grade AI-powered SaaS application for analyzing legal contracts, extracting clauses, detecting risks, and providing an interactive RAG-powered Q&A interface. 

## Features
- **Multi-Agent AI Workflow**: Powered by LangGraph (Document Ingestion -> Clause Extraction -> Risk Analysis -> Compliance Review -> Report Generation).
- **Multi-LLM Routing**: Automatically falls back to Grok if Gemini fails, ensuring high availability.
- **RAG Architecture**: Pinecone Vector DB with Google Generative AI Embeddings for accurate, grounded Q&A with context citations.
- **Secure User Accounts**: JWT authentication for contract owners.
- **Risk Dashboard**: Contract status, risk totals, red flags, and attention items.
- **Security First**: Helmet, express-rate-limit, xss-clean, and comprehensive error handling.

## Technology Stack
- **Frontend**: React.js, Vite, Tailwind CSS, React Router, React Query, Recharts, Framer Motion
- **Backend**: Node.js, Express.js, LangChain, LangGraph
- **Database**: MongoDB Atlas (Primary), Pinecone (Vector)
- **AI Models**: Groq/LangChain for analysis and Pinecone embeddings for RAG
- **Deployment**: Vercel (Frontend + Serverless Functions)

---

## Database ER Diagram

```mermaid
erDiagram
    User ||--o{ Contract : uploads
    User ||--o{ AuditLog : performs
    Contract ||--o{ Clause : contains
    Contract ||--o{ Risk : identifies
    
    User {
        ObjectId id
        String name
        String email
        String password
    }
    
    Contract {
        ObjectId id
        ObjectId userId
        String title
        String filename
        String textContent
        String status
        String summary
        List missingClauses
    }
    
    Clause {
        String type
        String text
        Float confidence
        String source
    }
    
    Risk {
        String level
        String clause
        String reason
        String impact
        String recommendation
    }
    
    AuditLog {
        ObjectId id
        ObjectId userId
        String action
        String details
        String ipAddress
    }
    
    SystemMetrics {
        String model
        Float latency
        Boolean success
        Boolean routeFallback
    }
```

---

## API Documentation

### Authentication (`/api/auth`)
- `POST /register` - Register a new user (Body: name, email, password)
- `POST /login` - Login user (Body: email, password)
- `POST /refresh` - Refresh access token (Body: token)
- `POST /logout` - Logout user

### Contracts (`/api/contracts`) - Requires Auth
- `POST /upload` - Upload PDF contract (Multipart Form Data: file, title)
- `GET /list` - List all contracts for user
- `POST /analyze/:id` - Trigger LangGraph analysis pipeline for contract

### RAG System (`/api/rag`) - Requires Auth
- `POST /query` - Ask question about contract (Body: question, contractId)

## Production Deployment Guide (Vercel)

1. **Prerequisites**
   - Vercel Account connected to GitHub.
   - MongoDB Atlas Cluster.
   - Pinecone Index (`contract-intel` with dimension 768 for Google Embeddings).
   - Groq API Key.
   - LangSmith API Key (for observability).

2. **Environment Variables**
   Configure the following in your Vercel Dashboard settings:
   - `MONGO_URI`
   - `JWT_SECRET`, `JWT_REFRESH_SECRET`
   - `GOOGLE_API_KEY`, `PINECONE_API_KEY`, `PINECONE_INDEX`
   - `GROK_API_KEY`
   - `LANGSMITH_TRACING=true`
   - `LANGSMITH_ENDPOINT=https://api.smith.langchain.com`
   - `LANGSMITH_API_KEY`
   - `LANGSMITH_PROJECT`

3. **Deployment Steps**
   - Vercel will automatically detect the `vercel.json` at the root of the project.
   - It will build the React frontend using `@vercel/vite`.
   - It will serve the Express backend via Serverless Functions under `/api/*`.
   - The frontend calls the backend through same-origin `/api`, so no separate frontend API URL is needed for a single Vercel deployment.

## Local Development

```bash
# Install dependencies
cd backend && npm install
cd ../frontend && npm install

# Start Backend (Port 5000)
cd backend && npm run dev

# Start Frontend (Port 5173)
cd frontend && npm run dev
```
