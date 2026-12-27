# CodeFlow AI

CodeFlow AI is a student-focused programming education platform for visualizing JavaScript execution, predicting program output before execution, replaying bug diffs, previewing HTML/CSS/JS web projects, and learning with context-aware AI tutoring.

## Architecture

```mermaid
flowchart LR
  Browser[React + Vite + Clerk] -->|Isolated iframe/Worker| Sandbox[Browser JS Sandbox & HTML/CSS/JS Preview]
  Browser -->|Clerk session JWT| API[Express API]
  API -->|AST transform only| Babel[Babel AST Instrumenter]
  API --> DB[(Supabase PostgreSQL)]
  API -->|Optional HTTP provider| ExtExec[Optional External Execution Provider]
  API -->|x-service-key| AI[FastAPI + LangGraph]
  AI --> RAG[(ChromaDB Knowledge Base)]
  AI --> LLM[Optional OpenAI-Compatible LLM]
```

- **Browser JavaScript Sandbox & Web Preview:** JavaScript runs safely client-side inside an isolated `<iframe sandbox="allow-scripts">` (opaque `null` origin, strict CSP `connect-src 'none'`) and Web Worker with step and wall-clock limits. HTML, CSS, and JavaScript workspaces render live inside a sandboxed Web Preview iframe.
- **Zero Server-Side Code Execution:** Arbitrary user-submitted code is never executed on the Express API server or the Python AI service host. `/api/execute/instrument` performs read-only Babel AST instrumentation so step-by-step traces (`line`, `variable`, `condition`, `loop`, `function`) are captured inside the browser sandbox and persisted to Supabase.
- **Extensible Execution Provider Interface:** `backend/src/services/executionProvider.ts` defines an `ExecutionProvider` interface (`UnavailableExecutionProvider` by default, plus `HttpExecutionProvider` for optional external execution runners supporting Python, Java, C, C++, Go, Rust, etc.). When no external provider is configured, unsupported languages explicitly report execution as unavailable without faking results.

## Tech Stack

- **Frontend (`frontend/`)**: React 18, TypeScript, Vite, Tailwind CSS, React Router, Zustand, Monaco Editor, Recharts, React Flow (`@xyflow/react`), Clerk (`@clerk/react`)
- **Backend (`backend/`)**: Node.js 22+, Express, TypeScript, Zod, Helmet, CORS, `@clerk/express` (JWT + Svix webhooks), `@supabase/supabase-js`, Babel AST instrumentation
- **Database (`supabase/`)**: Supabase PostgreSQL schema migrations (`supabase/migrations/`), seed data (`supabase/seed.sql`), generated TypeScript types (`backend/src/types/database.types.ts`)
- **AI Service (`ai-service/`)**: Python 3.11+, FastAPI, LangGraph, LangChain Core/OpenAI, ChromaDB (`knowledge/resources.json` + `ai-service/knowledge/*.md`)

## Prerequisites

- Node.js 22+ and npm
- Python 3.11+
- Clerk application (`VITE_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, optional `CLERK_WEBHOOK_SIGNING_SECRET`)
- Supabase PostgreSQL project (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`)
- *(Optional)* External HTTP execution service (`EXECUTION_PROVIDER=external-http`, `EXECUTION_PROVIDER_URL`) if you want server-backed execution for Python, Java, C, C++, Go, Rust, etc.

## Environment Setup

1. Copy `.env.example` to `.env` in the repository root (`frontend/vite.config.ts` and `backend/src/config/env.ts` both load root `.env`):
   ```sh
   cp .env.example .env
   ```
2. Configure Clerk:
   - Set `VITE_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and `CLERK_WEBHOOK_SIGNING_SECRET` (for `/api/webhooks/clerk`).
   - Authentication uses Email + Password (15-character minimum, email verification code, username) and optional Google OAuth without mandatory phone or SMS verification.
   - Never expose `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SIGNING_SECRET`, or `SUPABASE_SERVICE_ROLE_KEY` in `VITE_*` variables.
3. Configure Supabase:
   - Apply migrations in `supabase/migrations/` and seed catalog data via `supabase/seed.sql` or `npm --workspace backend run seed`.
4. Execution provider (optional):
   - Leave `EXECUTION_PROVIDER=none` (default) for local development and browser-sandbox JavaScript + HTML/CSS/JS preview.
   - To enable external multi-language execution later, set `EXECUTION_PROVIDER=external-http`, `EXECUTION_PROVIDER_URL`, and `EXECUTION_PROVIDER_API_KEY`.

## Local Development

```sh
npm install
npm run dev
```

In a separate terminal for the Python AI service:

```sh
python -m venv ai-service/.venv
# activate virtual environment, then:
pip install -r ai-service/requirements.txt
python ai-service/ingest.py
npm run dev:ai
```

- **Frontend:** `http://localhost:5173`
- **Express API:** `http://localhost:4000` (`GET /health`, `GET /health?checkDb=true`, `GET /api-docs`)
- **AI Service:** `http://127.0.0.1:8000` (`GET /health`, `GET /docs`)

## Production Build & Checks

```sh
npm run typecheck
npm test
npm run build
```

Production startup commands:
- Backend: `npm --workspace backend run start` (runs `node dist/server.js`; set `NODE_ENV=production`, `FRONTEND_ORIGIN`, `VITE_API_BASE_URL`, `AI_SERVICE_URL`, `AI_SERVICE_SECRET`, Clerk, and Supabase environment variables; no Docker required)
- Frontend: serve `frontend/dist/` statically via your host/CDN with SPA fallback to `index.html`
- AI Service: `uvicorn app.main:app --app-dir ai-service --host 0.0.0.0 --port 8000`

Run AI service unit tests from `ai-service/`:

```sh
python -m unittest discover -s tests -v
```
