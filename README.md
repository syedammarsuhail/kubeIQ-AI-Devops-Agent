# KubeIQ — AI Kubernetes Troubleshooting Agent

KubeIQ investigates Kubernetes cluster failures on demand. It collects evidence from pods, logs, events, deployments, and networking — then sends it to an LLM to return a root cause, explanation, suggested fix, kubectl command, and confidence score.

---

## How it works

```
User clicks "Run Investigation"
        ↓
FastAPI backend runs kubectl commands
        ↓
Evidence collected (pods · logs · events · deployments · network)
        ↓
OpenRouter LLM reasons like a Senior SRE
        ↓
Root cause + fix returned to dashboard
        ↓
Investigation saved to InsForge history
```

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Docker | 24+ | For Docker Compose deployment |
| kubectl | 1.28+ | Must be able to reach your cluster |
| Node.js | 20+ | Only for local dev without Docker |
| Python | 3.12+ | Only for local dev without Docker |

---

## Keys you need

KubeIQ requires two external services. Both have free tiers.

### 1. OpenRouter API Key (AI reasoning)
1. Go to [openrouter.ai/keys](https://openrouter.ai/keys)
2. Create an account and generate a key
3. Free credits included — `anthropic/claude-3-haiku` costs ~$0.001 per investigation

### 2. InsForge Project (auth + investigation history)
1. Go to [insforge.dev](https://insforge.dev) and create a free project
2. Install the CLI: `npm install -g @insforge/cli`
3. Login: `npx @insforge/cli login --user-api-key <your-key>`
4. Link your project: `npx @insforge/cli link --project-id <your-project-id>`
5. Get your OpenRouter key injected: `npx @insforge/cli ai setup --env-file backend/.env`
6. Get your anon key: `npx @insforge/cli secrets get ANON_KEY`
7. Get your base URL from `.insforge/project.json` → `oss_host`

---

## Quickstart — Docker Compose (easiest)

**Step 1 — Clone the repo**
```bash
git clone https://github.com/syedammarsuhail/AI-DevOps-Kubernetes-Agent.git
cd AI-DevOps-Kubernetes-Agent/AI-DevOps-Kubernetes-Agent
```

**Step 2 — Configure backend**
```bash
cp backend/.env.example backend/.env
```
Edit `backend/.env`:
```env
OPENROUTER_API_KEY=sk-or-v1-...        # from openrouter.ai
OPENROUTER_MODEL=anthropic/claude-3-haiku
KUBECONFIG_PATH=~/.kube/config          # path to your kubeconfig
```

**Step 3 — Configure frontend**
```bash
cp frontend/.env.example frontend/.env.local
```
Edit `frontend/.env.local`:
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
NEXT_PUBLIC_INSFORGE_URL=https://<your-app>.us-east.insforge.app
NEXT_PUBLIC_INSFORGE_ANON_KEY=eyJ...
```

**Step 4 — Start**
```bash
docker compose up --build
```

Open **http://localhost:3000** — sign up, select a cluster, click **Run Investigation**.

---

## Quickstart — Local dev (no Docker)

**Backend**
```bash
cd backend
pip install -r requirements.txt
cp .env.example .env   # fill in your keys
uvicorn main:app --reload --port 8000
```

**Frontend** (separate terminal)
```bash
cd frontend
npm install
cp .env.example .env.local   # fill in your keys
npm run dev
```

Open **http://localhost:3000**

---

## Deploy to Kubernetes — Helm Chart

This is the recommended production deployment. The backend runs inside your cluster and uses its own ServiceAccount (no kubeconfig needed).

### Prerequisites
- Helm 3+
- A running Kubernetes cluster
- kubectl configured

### Install

```bash
helm install kubeiq ./helm/kubeiq \
  --set backend.secrets.openrouterApiKey="sk-or-v1-..." \
  --set frontend.insforge.url="https://yourapp.us-east.insforge.app" \
  --set frontend.insforge.anonKey="eyJ..."
```

### Access the app

```bash
# Port-forward the frontend
kubectl port-forward -n kubeiq svc/kubeiq-frontend 3000:3000

# Port-forward the backend (separate terminal)
kubectl port-forward -n kubeiq svc/kubeiq-backend 8000:8000
```

Open **http://localhost:3000**

### With Ingress (production)

```bash
helm install kubeiq ./helm/kubeiq \
  --set backend.secrets.openrouterApiKey="sk-or-v1-..." \
  --set frontend.insforge.url="https://yourapp.us-east.insforge.app" \
  --set frontend.insforge.anonKey="eyJ..." \
  --set ingress.enabled=true \
  --set ingress.host=kubeiq.yourdomain.com
```

### Upgrade

```bash
helm upgrade kubeiq ./helm/kubeiq -f my-values.yaml
```

### Uninstall

```bash
helm uninstall kubeiq
kubectl delete namespace kubeiq
```

---

## Test Kubernetes Failure Scenarios

Four test scenarios are included in `test-scenarios/`. Apply any of them to your cluster, then click **Run Investigation** to see the AI diagnose the failure.

| Scenario | File | Expected Diagnosis |
|---|---|---|
| CrashLoopBackOff (missing env var) | `01-crashloopbackoff.yaml` | Missing environment variable |
| ImagePullBackOff (bad image tag) | `02-imagepullbackoff.yaml` | Invalid image tag |
| OOMKilled (low memory limit) | `03-oomkilled.yaml` | Container exceeded memory limit |
| Service selector mismatch | `04-selector-mismatch.yaml` | No ready endpoints |

```bash
# Apply
kubectl apply -f test-scenarios/01-crashloopbackoff.yaml

# Wait ~30 seconds, then click Run Investigation in the UI

# Clean up
kubectl delete -f test-scenarios/01-crashloopbackoff.yaml
```

---

## Environment Variables Reference

### Backend (`backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `OPENROUTER_API_KEY` | Yes | Your OpenRouter API key |
| `OPENROUTER_MODEL` | No | LLM model (default: `anthropic/claude-3-haiku`) |
| `KUBECONFIG_PATH` | No | Path to kubeconfig. Leave empty inside Kubernetes (uses in-cluster auth) |

### Frontend (`frontend/.env.local`)

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Yes | Backend URL (e.g. `http://localhost:8000`) |
| `NEXT_PUBLIC_INSFORGE_URL` | Yes | InsForge project base URL |
| `NEXT_PUBLIC_INSFORGE_ANON_KEY` | Yes | InsForge anon key for frontend SDK |

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check |
| `GET` | `/clusters` | List all kubeconfig contexts |
| `POST` | `/investigate` | Run investigation (SSE stream) |

**POST /investigate** body:
```json
{ "context": "my-cluster-context" }
```

**POST /investigate** SSE stream events:
```json
{ "step": "Checking pods", "done": false }
{ "step": "AI reasoning", "done": false }
{ "done": true, "diagnosis": { "root_cause": "...", "confidence": 92 }, "investigation": { ... } }
```

---

## Architecture

```
Frontend (Next.js + Tailwind)
    │
    │  POST /investigate  (SSE stream)
    ▼
FastAPI Backend  ←── orchestrates everything
    │
    ├── kubectl executor  (subprocess, no Python SDK)
    │     ├── Pod Inspector      → CrashLoopBackOff, OOMKilled, Pending
    │     ├── Logs Collector     → error-relevant log lines
    │     ├── Events Analyzer    → FailedScheduling, BackOff, ErrImagePull
    │     ├── Deployment Inspector → replica counts, rollout failures
    │     └── Network Inspector  → service selector mismatches
    │
    └── AI Agent
          ├── Prompt Builder  → structures evidence for LLM
          ├── OpenRouter LLM  → claude-3-haiku (or any model)
          └── Response Parser → root cause · fix · kubectl cmd · confidence
    │
    ▼
InsForge
    ├── Auth (email/password, email verification)
    ├── Investigation history (Postgres with RLS)
    └── Anon key for frontend SDK
```

---

## Supported Failure Types

- CrashLoopBackOff
- ImagePullBackOff / ErrImagePull
- OOMKilled
- Pending pods (resource exhaustion, scheduling failures)
- Deployment rollout failures
- Service selector mismatches
- Missing endpoints / DNS issues
- Readiness / liveness probe failures

---

## Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15, TypeScript, Tailwind CSS |
| Backend | FastAPI, Python 3.12, Uvicorn |
| AI | OpenRouter API (any LLM) |
| Kubernetes | `kubectl` via subprocess |
| Auth & History | InsForge (Postgres + JWT) |
| Container | Docker, Docker Compose |
| Kubernetes Deploy | Helm 3 |
