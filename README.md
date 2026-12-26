# CodeFlow AI

CodeFlow AI is a student-focused programming workspace for predicting program output, replaying supported JavaScript execution traces, asking for code explanations, comparing edits, and tracking learning evidence.

## Architecture

```mermaid
flowchart LR
  Browser[React + Vite] -->|Firebase ID token| API[Express API]
  API --> Firestore[(Firestore)]
  API -->|Docker job, no network| Runner[Restricted JavaScript container]
  API -->|Private service key| AI[FastAPI + LangGraph]
  AI --> RAG[(ChromaDB development knowledge base)]
  AI --> LLM[Optional configured LLM]
```

The JavaScript runner is intentionally a documented teaching subset. Babel parses and instruments statement lines, `if` and loop conditions, loop body iterations, identifier assignments, and block-bodied function entry and exit. Execution happens in a short-lived Docker container with CPU, memory, process, network, filesystem, and wall-clock limits. The trace reports those instrumented events, call stack names, and visible variable snapshots. It does not provide a general-purpose debugger or support every JavaScript construct. Concise arrow bodies, destructuring and member assignments are not fully snapshotted. `for...of` and `for...in` bodies are line-traced but their iterations are not separately counted. Function parameters and return values are not included in variable snapshots. Browser APIs, imports, exports, and async debugging are outside the supported subset.

## Requirements

- Node.js 22 or newer (minimum 20.9.0 for `@clerk/react`) and npm
- Python 3.11 or newer
- Docker Engine for backend code execution
- Clerk application (`VITE_CLERK_PUBLISHABLE_KEY`) for frontend authentication
- Firebase project for backend Firestore/Admin verification (backend phase)
- Optional OpenAI-compatible API key for model-generated explanations

## Clerk Authentication Setup (Frontend)

CodeFlow AI uses **`@clerk/react`** (`ClerkProvider`, `<SignIn />`, `<SignUp />`, `<UserButton />`, `<Show />`, `useAuth()`, `useUser()`, `useClerk()`) to protect `/dashboard` and all workspace/learning routes (`/playground`, `/visualizer/:id`, `/predict`, `/simulator`, `/ai-tutor`, `/misconceptions`, `/bug-replay`, `/test-generator`, `/learning-path`, `/resources`, `/history`, `/analytics`, `/profile`, `/settings`, and `/onboarding`).

1. **Link the existing Clerk application (optional CLI link):**
   Authenticate the Clerk CLI in your host terminal and run `doctor`:
   ```sh
   npx -y clerk@latest auth login
   npx -y clerk@latest link --app app_3NJPFtCoFDNqVLEVgFZe9yusFXL
   npx -y clerk@latest doctor
   ```
   Do **not** create a second Clerk application unless intentionally migrating.

2. **Environment configuration:**
   Copy `.env.example` to `.env` in the repository root (`frontend/vite.config.ts` sets `envDir: '..'`):
   ```sh
   VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
   ```
   - Never commit `.env` or expose `CLERK_SECRET_KEY` in frontend code or `VITE_*` variables.

3. **Email/Password & Verification settings:**
   - Enable **Email** (`email_code` verification at sign-up) and **Password** in **Clerk Dashboard → User & Authentication → Email, Phone, Username / Password**.
   - Note: The active Clerk development instance (`app_3NJPFtCoFDNqVLEVgFZe9yusFXL`) currently requires a **15-character minimum password**, **username**, **phone number**, and **email verification**. Clerk's `<SignUp />` component renders and enforces these fields automatically on `/signup`.
   - Password recovery is handled through Clerk's `<SignIn />` flow on `/login` and `/forgot-password`.

4. **Optional Google OAuth setup:**
   - Enable **Google** under **Clerk Dashboard → SSO Connections**.
   - Clerk's development instance works out of the box with shared OAuth credentials; before moving to production, supply your own Google Cloud OAuth Client ID & Secret and configure the redirect URI shown in the Clerk Dashboard.

## Configure

Copy `.env.example` to `.env` in the repository root and set `VITE_CLERK_PUBLISHABLE_KEY` for frontend authentication. For backend/Firestore integration in later phases, fill the `VITE_FIREBASE_*` values and configure the Admin SDK with `GOOGLE_APPLICATION_CREDENTIALS` pointing to a service account file or set `GOOGLE_CLOUD_PROJECT` when using Application Default Credentials. Keep service account files out of source control. The example credential path assumes the API runs from its workspace directory.

Set `EXECUTION_IMAGE` to the locally built image name and build it with `docker build -t codeflow-runner:local backend/execution`. The API refuses execution if Docker is unavailable. The API itself never evaluates submitted code. Seed shared resource records into Firestore with `npm --workspace backend run seed` after configuring Admin credentials.

## Run

```sh
npm install
npm --workspace frontend run dev
```

For full-stack services (backend + AI service):

```sh
python -m venv ai-service/.venv
# activate the virtual environment, then:
pip install -r ai-service/requirements.txt
python ai-service/ingest.py
npm run dev:ai
npm run dev
```

Vite runs on port 5173, Express on port 4000, and FastAPI on port 8000. Set `VITE_API_URL` if the API is elsewhere. Run `npm run build`, `npm run typecheck`, and `npm test` to verify the JavaScript workspaces. Run Python checks from the AI service directory with `python -m unittest discover -s tests`.

The learner resource library and AI retrieval pipeline read the same records from `knowledge/resources.json`. Chroma ingestion also indexes the longer Markdown teaching notes. Set `OPENAI_API_KEY` and optionally `OPENAI_MODEL`, `OPENAI_BASE_URL`, and `OPENAI_EMBEDDING_MODEL` to enable an OpenAI-compatible model and semantic embeddings. Without a key, the service uses a deterministic local feature-hash embedding and clearly labelled local tutoring responses.

## Data and security

Student-owned documents live beneath `/users/{uid}/...` and all API queries are scoped to the verified Firebase UID. Firestore rules deny client access to other users. The Admin SDK bypasses Firestore rules, so the API derives ownership from the verified token and never accepts a user ID as an ownership override. Prediction output is returned only after the prediction has been submitted. AI service requests use a private shared secret between backend services.

The runner uses Docker with `--network none`, read-only root, dropped capabilities, no-new-privileges, process and memory caps, and a deadline. Production deployments should additionally place the Docker daemon behind a dedicated execution host and apply host-level resource quotas. Do not expose the Docker socket to the public internet.

## API

OpenAPI is available at `http://127.0.0.1:4000/api-docs` and the AI service schema at `http://127.0.0.1:8000/docs`. The `/health` and `/api-docs` endpoints are public. Every `/api` endpoint, including the searchable resource endpoint, requires a Firebase bearer token.

## Features

- Playground, isolated execution, saved sessions, and trace replay
- Prediction submission before execution, followed by verified comparison
- AI code and trace explanation, tutoring, and conversation history
- What-if run comparison and bug replay using the same execution service
- AI-generated test inputs with separate unverified expected outputs and actual run results
- Misconception evidence, learning progress, recommendations, and record-backed dashboard charts
- Searchable educational resources sourced from the RAG seed documents

## Known limits

Firebase and Docker credentials are deployment configuration and are not included. Firestore-backed pages require a configured Firebase project. RAG returns retrieved source IDs with answers. With no LLM provider configured, AI requests return a clearly labelled deterministic local response using retrieved context and structured analysis. AST traces are limited to the constructs described above. Python is reserved as a future language adapter.
