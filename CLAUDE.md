# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

An AI-powered Kubernetes troubleshooting platform. Users trigger on-demand cluster investigations — the system collects evidence via `kubectl`, runs LLM reasoning via OpenRouter, and returns a root cause + suggested fix. InsForge handles auth, investigation history storage, and realtime progress updates. FastAPI is the orchestrator; it is never replaced by InsForge for business logic.

## Commands

**Run everything (Docker):**
```bash
docker compose up --build
```
- Frontend: http://localhost:3000
- Backend: http://localhost:8000/health

**Backend (local dev):**
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**Frontend (local dev):**
```bash
cd frontend
npm install
npm run dev
```

**Frontend lint:**
```bash
cd frontend
npm run lint
```

## Architecture

```
Frontend (Next.js + Tailwind)
    ↓ POST /investigate
FastAPI Backend (orchestrator — owns all business logic)
    ↓
Kubernetes Investigation Layer  (kubectl via subprocess only — NO Python k8s SDK)
    ├── Pod Inspector          → CrashLoopBackOff, ImagePullBackOff, OOMKilled, Pending
    ├── Logs Collector         → last N lines for failed pods only
    ├── Events Analyzer        → FailedScheduling, BackOff, ErrImagePull, Unhealthy
    ├── Deployment Inspector   → replica counts, rollout conditions
    └── Network Inspector      → service selectors, missing endpoints, DNS
    ↓ structured evidence JSON
AI Agent (backend/ai/)
    ├── Prompt Builder         → converts evidence into LLM prompt
    ├── OpenRouter LLM Client  → API key from backend/.env
    └── Root Cause Analyzer    → root cause, explanation, fix, kubectl command, confidence 0–100
    ↓
InsForge (auth + realtime + history only)
    ↓
Frontend diagnosis display
```

## Environment Variables

**`backend/.env`:**
```
OPENROUTER_API_KEY=
OPENROUTER_MODEL=anthropic/claude-3-haiku
KUBECONFIG_PATH=/root/.kube/config
```

**`frontend/.env.local`:**
```
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

## Key API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Returns `{"status":"healthy","service":"ai-kubernetes-agent"}` |
| POST | `/investigate` | Full investigation + AI reasoning → diagnosis |

## InsForge Integration

InsForge (project `AI-AGENT`, API base `https://z6679pyg.us-east.insforge.app`) is used **only** for:
- Authentication (login, protected dashboard, session)
- Realtime progress updates (streamed investigation steps to frontend)
- Investigation history (store timestamp, namespace, root cause, confidence, status)

Use the `insforge` skill for SDK/app code and the `insforge-cli` skill for backend infra (migrations, RLS, buckets). Keys go in `frontend/.env.local` — never hardcode them.

## Implementation Phases

The `prompts/` directory contains the ordered build sequence. Each prompt must not break prior functionality:

1. `01-project-setup-prompt.md` — scaffold, Docker, `/health`, minimal frontend ✅
2. `02-k8s-investigation-engine-prompt.md` — kubectl evidence collection, `POST /investigate` (no AI)
3. `03-AI-reasoning-engine-prompt.md` — OpenRouter client, prompt builder, confidence scoring
4. `04-insfoge-backend-prompt.md` — InsForge auth, realtime, investigation history, dashboard
5. `05-end-to-end-integration-prompt.md` — integration testing, error handling, kubeconfig cluster selection UI

## Key Constraints

- **kubectl only** — use `subprocess` to run kubectl commands; never import the Kubernetes Python SDK.
- **FastAPI is the orchestrator** — InsForge never replaces FastAPI for business logic.
- **AI persona** — the LLM prompt should frame the agent as a "Senior Kubernetes SRE": correlate signals, avoid generic summaries.
- **Diagnosis shape** — every response must include: root cause, explanation, suggested fix, kubectl command, confidence score (0–100).
- **Do not overengineer the UI** — no charts, no complex state management; minimal professional styling only.
- **Incremental builds** — each phase extends the previous; never remove or rewrite working code from prior phases.

## Supported Failure Types

CrashLoopBackOff, ImagePullBackOff, OOMKilled, Pending Pods, Resource Exhaustion, Deployment Rollout Failures, Service Selector Mismatch, DNS Resolution Problems, Readiness/Liveness Probe Failures
