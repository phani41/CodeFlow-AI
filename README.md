# CodeFlow AI

CodeFlow AI is a multi-language coding playground and AI learning platform built with React, Monaco Editor, Express, Judge0 CE, FastAPI + LangGraph, Clerk, and Supabase.

## Architecture

```mermaid
flowchart LR
  Browser[React + Monaco + Clerk] -->|HTML / CSS Preview| Preview[Sandboxed Web Preview iframe]
  Browser -->|Clerk JWT| API[Express API Server]
  API -->|Base64 Submission + Polling| Judge0[Judge0 CE Execution API]
  API --> DB[(Supabase PostgreSQL)]
  API -->|x-service-key| AI[FastAPI + LangGraph AI Service]
  AI --> RAG[(ChromaDB Knowledge Base)]
  AI --> LLM[OpenAI-Compatible LLM / Ollama]
```

- **Backend-Gated Judge0 Execution:** Programmable languages (`JavaScript`, `TypeScript`, `Python`, `Java`, `C`, `C++`, `Go`, `SQL`, and additional runtimes reported by Judge0 `/languages`) execute exclusively via the Express backend (`POST /api/execute` and `POST /api/workspaces/:id/execute`) proxying to Judge0 CE (`Judge0ExecutionProvider`). Arbitrary user code is never executed directly inside Express or the Python AI service process, and Judge0 API keys remain strictly server-side (`JUDGE0_API_KEY` is never exposed in `VITE_*` variables).
- **SQL Isolation:** SQL queries execute inside Judge0's ephemeral SQLite runtime (`SQLite 3.27.2`), providing an isolated temporary database per run.
- **Sandboxed Web Preview:** HTML, CSS, and Markdown render directly inside a sandboxed `<iframe sandbox="allow-scripts">` in the Playground **Web Preview** panel.
- **Multi-Language AI Assistant & Tutor:** Explain Code, Debug Code, Optimize Code, Compare Code, Generate Code, Generate Tests, and AI Tutor forward the active selected language, source code, stdin, stdout, compile errors, and runtime errors to the LangGraph AI service.

## Language & Runtime Matrix

| Language | Execution Mode | Runtime / Preview |
|---|---|---|
| JavaScript | `external-provider` | Judge0 CE (Node.js) via Express |
| TypeScript | `external-provider` | Judge0 CE (tsc / Node.js) via Express |
| Python | `external-provider` | Judge0 CE (Python 3) via Express |
| Java | `external-provider` | Judge0 CE (OpenJDK) via Express |
| C | `external-provider` | Judge0 CE (GCC) via Express |
| C++ | `external-provider` | Judge0 CE (G++ / GCC) via Express |
| Go | `external-provider` | Judge0 CE (Go) via Express |
| SQL | `external-provider` | Judge0 CE (Isolated Ephemeral SQLite) via Express |
| HTML / CSS / Markdown | `browser-preview` | Isolated Browser `<iframe sandbox="allow-scripts">` |
| JSON / YAML | `editor-only` | Monaco syntax validation only (honest non-executable status) |

Additional Judge0 languages (`Rust`, `C#`, `PHP`, `Ruby`, `Kotlin`, `Swift`, `Dart`, `Bash`, `Shell`) activate dynamically when present in the configured Judge0 `/languages` catalog. If a runtime or Judge0 instance is unavailable or unconfigured, the UI and API explicitly report **Execution Unavailable** without falling back to JavaScript or faking output.

## Tech Stack

- **Frontend (`frontend/`)**: React 18, TypeScript, Vite, Tailwind CSS, React Router (`BrowserRouter`), Zustand, Monaco Editor (`@monaco-editor/react`), xterm.js, Recharts, React Flow, Clerk (`@clerk/react`)
- **Backend (`backend/`)**: Node.js 22+, Express, TypeScript, Zod, Helmet, CORS, `express-rate-limit` (global `/api` limit + per-user execution rate limiter), `@clerk/express` (JWT + Svix webhooks), `@supabase/supabase-js`, Babel AST instrumenter
- **Database (`supabase/`)**: Supabase PostgreSQL migrations (`supabase/migrations/`), seed data (`supabase/seed.sql`)
- **AI Service (`ai-service/`)**: Python 3.11+, FastAPI, LangGraph, LangChain Core/OpenAI, ChromaDB

## Environment Setup

1. Copy `.env.example` to `.env` in the repository root (`frontend/vite.config.ts` and `backend/src/config/env.ts` both read root `.env`):
   ```sh
   cp .env.example .env
   ```
2. Configure Judge0 CE on the Express backend (never expose Judge0 credentials in `VITE_*` variables):
   - **Judge0 CE Public Endpoint** (subject to public traffic/rate limits):
     ```env
     EXECUTION_PROVIDER=judge0
     JUDGE0_API_URL=https://ce.judge0.com
     ```
   - **Judge0 CE via RapidAPI** (recommended for reliable production SLAs):
     ```env
     EXECUTION_PROVIDER=judge0
     JUDGE0_API_URL=https://judge0-ce.p.rapidapi.com
     JUDGE0_API_KEY=<your-rapidapi-key>
     JUDGE0_API_HOST=judge0-ce.p.rapidapi.com
     ```
   - Optional execution safety limits:
     - `EXECUTION_TIMEOUT_MS=5000`
     - `EXECUTION_MEMORY_LIMIT_KB=131072` (128 MB)
     - `EXECUTION_RATE_LIMIT_MAX=30` (requests/minute per authenticated user)
3. Configure Clerk (`VITE_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SIGNING_SECRET`) and Supabase (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`).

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
- **Express API:** `http://localhost:4000` (`GET /health`, `GET /api-docs`)
- **AI Service:** `http://127.0.0.1:8000` (`GET /health`, `GET /docs`)

## Build & Verification Tests

```sh
npm run typecheck
npm test
npm run build
```

Run live Judge0 integration checks against your configured `JUDGE0_API_URL`:

```sh
RUN_JUDGE0_INTEGRATION=1 JUDGE0_API_URL=https://ce.judge0.com npx --workspace backend vitest run src/services/judge0.live.integration.test.ts
```

Run AI service unit tests from `ai-service/`:

```sh
python -m unittest discover -s tests -v
```

## Production Deployment

1. **Supabase (Database):**
   - Apply all SQL migrations in `supabase/migrations/` and run seed (`supabase/seed.sql`).
2. **Render — Python AI Service:**
   - Root directory: `ai-service`
   - Build command: `pip install -r requirements.txt && python ingest.py`
   - Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Set `AI_SERVICE_SECRET`, `AI_SERVICE_CORS_ORIGINS`, `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_BASE_URL`.
3. **Render — Node.js Express Backend:**
   - Root directory: repository root (or workspace build)
   - Build command: `npm install && npm --workspace backend run build`
   - Start command: `npm --workspace backend run start`
   - Set `NODE_ENV=production`, `FRONTEND_ORIGIN=https://<your-vercel-domain>`, `AI_SERVICE_URL=https://<your-render-ai-service>`, `AI_SERVICE_SECRET`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SIGNING_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `WORKSPACE_SECRET_KEY`, `EXECUTION_PROVIDER=judge0`, `JUDGE0_API_URL`, `JUDGE0_API_KEY`, `JUDGE0_API_HOST`, `EXECUTION_TIMEOUT_MS`, `EXECUTION_MEMORY_LIMIT_KB`, `EXECUTION_RATE_LIMIT_MAX`.
4. **Vercel — React Frontend:**
   - Root Directory: `frontend` (uses `frontend/vercel.json` SPA rewrites so `/dashboard` and all client routes resolve cleanly on refresh)
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Environment Variables: `VITE_API_BASE_URL=https://<your-render-backend>`, `VITE_CLERK_PUBLISHABLE_KEY=<your-clerk-publishable-key>`.
