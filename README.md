# KubeIQ — AI Kubernetes Troubleshooting Agent

KubeIQ is an AI-powered Kubernetes troubleshooting platform. Point it at any cluster, click **Run Investigation**, and it collects evidence from pods, logs, events, deployments, and networking — then uses an LLM to return a root cause, explanation, suggested fix, kubectl command, and confidence score.

![KubeIQ Dashboard](https://img.shields.io/badge/Next.js-15-black?logo=next.js) ![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi) ![Python](https://img.shields.io/badge/Python-3.12-blue?logo=python) ![Helm](https://img.shields.io/badge/Helm-3-0f1689?logo=helm) ![License](https://img.shields.io/badge/license-MIT-green)

---

## Features

- **Multi-cluster support** — switch between kubeconfig contexts from the UI
- **Live investigation progress** — watch each step stream in real time
- **AI root cause analysis** — powered by OpenRouter (Claude, GPT-4, DeepSeek, etc.)
- **Investigation history** — every diagnosis saved to your InsForge database
- **Auth** — email/password login with InsForge
- **Helm chart** — deploy to any Kubernetes cluster in one command
- **Test scenarios** — included YAML manifests to simulate real failures

---

## How It Works

```
User clicks "Run Investigation"
        ↓
FastAPI collects Kubernetes evidence via kubectl
  ├── Pod status (CrashLoopBackOff, OOMKilled, Pending…)
  ├── Container logs (filtered to error lines)
  ├── Warning events (FailedScheduling, BackOff, ErrImagePull…)
  ├── Deployment replica counts and rollout conditions
  └── Service selector mismatches / missing endpoints
        ↓
Evidence sent to OpenRouter LLM
        ↓
AI returns root cause · explanation · fix · kubectl command · confidence %
        ↓
Result saved to InsForge · displayed in dashboard
```

---

## Prerequisites

| Tool | Install |
|---|---|
| Docker + Docker Compose | [docs.docker.com](https://docs.docker.com/get-docker/) |
| kubectl | [kubernetes.io/docs/tasks/tools](https://kubernetes.io/docs/tasks/tools/) |
| A running Kubernetes cluster | Docker Desktop, kind, minikube, or any cloud cluster |

---

## Keys You Need

KubeIQ uses two external services. **Each user must bring their own keys.**

### 1. OpenRouter API Key — for AI reasoning

1. Go to **[openrouter.ai/keys](https://openrouter.ai/keys)**
2. Sign up (free) and click **Create Key**
3. Copy the key — it looks like `sk-or-v1-...`
4. Free credits are included. `anthropic/claude-3-haiku` costs ~$0.001 per investigation.

### 2. InsForge Project — for auth and investigation history

1. Go to **[insforge.dev](https://insforge.dev)** and create a free account
2. Create a new project
3. Install the CLI:
   ```bash
   npm install -g @insforge/cli
   ```
4. Login:
   ```bash
   npx @insforge/cli login --user-api-key <your-api-key>
   ```
5. Link the project (run from repo root):
   ```bash
   npx @insforge/cli link --project-id <your-project-id>
   ```
6. Inject the OpenRouter key into your backend `.env`:
   ```bash
   npx @insforge/cli ai setup --env-file backend/.env
   ```
7. Get your anon key (for the frontend):
   ```bash
   npx @insforge/cli secrets get ANON_KEY
   ```
8. Get your base URL — open `.insforge/project.json` and copy the `oss_host` value

---

## Setup — Docker Compose (Recommended)

The fastest way to get running locally.

### Step 1 — Clone the repo

```bash
git clone https://github.com/syedammarsuhail/kubeIQ-AI-Devops-Agent.git
cd kubeIQ-AI-Devops-Agent
```

### Step 2 — Configure the backend

```bash
cp backend/.env.example backend/.env
```

Open `backend/.env` and fill in your values:

```env
OPENROUTER_API_KEY=sk-or-v1-xxxxxxxxxxxxxxxxxxxxxxxx
OPENROUTER_MODEL=anthropic/claude-3-haiku
KUBECONFIG_PATH=~/.kube/config
```

> **Windows users:** use `C:\Users\YourName\.kube\config` for `KUBECONFIG_PATH`

### Step 3 — Configure the frontend

```bash
cp frontend/.env.example frontend/.env.local
```

Open `frontend/.env.local` and fill in your values:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
NEXT_PUBLIC_INSFORGE_URL=https://xxxxxxxx.us-east.insforge.app
NEXT_PUBLIC_INSFORGE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Step 4 — Start everything

```bash
docker compose up --build
```

### Step 5 — Open the app

Go to **[http://localhost:3000](http://localhost:3000)**

1. Click **Sign Up** → enter email and password → verify with the 6-digit code sent to your email
2. Sign in
3. Select a cluster from the sidebar
4. Click **Run Investigation**

---

## Setup — Local Dev (without Docker)

Use this if you want hot-reload during development.

### Backend

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env        # fill in your keys
uvicorn main:app --reload --port 8000
```

### Frontend

Open a separate terminal:

```bash
cd frontend
npm install
cp .env.example .env.local  # fill in your keys
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**

---

## Deploy to Kubernetes — Helm

Use this to deploy KubeIQ inside a Kubernetes cluster. The backend runs with a ServiceAccount and reads the cluster automatically — no kubeconfig needed.

### Prerequisites

- Helm 3+ (`brew install helm` / [helm.sh/docs/intro/install](https://helm.sh/docs/intro/install/))
- kubectl configured for your target cluster

### Install

```bash
helm install kubeiq ./helm/kubeiq \
  --set backend.secrets.openrouterApiKey="sk-or-v1-..." \
  --set frontend.insforge.url="https://yourapp.us-east.insforge.app" \
  --set frontend.insforge.anonKey="eyJ..."
```

### Access the app

```bash
# Frontend
kubectl port-forward -n kubeiq svc/kubeiq-frontend 3000:3000

# Backend (separate terminal)
kubectl port-forward -n kubeiq svc/kubeiq-backend 8000:8000
```

Open **[http://localhost:3000](http://localhost:3000)**

### Deploy with a domain (production)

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

## Testing with Real Failure Scenarios

Four test scenarios are included in `test-scenarios/`. Apply one to your cluster, then click **Run Investigation** to see the AI diagnose it.

### Scenario 1 — CrashLoopBackOff (missing env var)

```bash
kubectl apply -f test-scenarios/01-crashloopbackoff.yaml
# wait ~30 seconds, then click Run Investigation
kubectl delete -f test-scenarios/01-crashloopbackoff.yaml
```

**Expected diagnosis:** Missing environment variable causing container to exit immediately.

### Scenario 2 — ImagePullBackOff (bad image tag)

```bash
kubectl apply -f test-scenarios/02-imagepullbackoff.yaml
kubectl delete -f test-scenarios/02-imagepullbackoff.yaml
```

**Expected diagnosis:** Invalid image tag — Kubernetes cannot pull the image.

### Scenario 3 — OOMKilled (memory limit too low)

```bash
kubectl apply -f test-scenarios/03-oomkilled.yaml
kubectl delete -f test-scenarios/03-oomkilled.yaml
```

**Expected diagnosis:** Container exceeded memory limit of 32Mi. Increase memory limits.

### Scenario 4 — Service Selector Mismatch

```bash
kubectl apply -f test-scenarios/04-selector-mismatch.yaml
kubectl delete -f test-scenarios/04-selector-mismatch.yaml
```

**Expected diagnosis:** Service has no ready endpoints — selector does not match pod labels.

---

## Environment Variables Reference

### `backend/.env`

| Variable | Required | Default | Description |
|---|---|---|---|
| `OPENROUTER_API_KEY` | Yes | — | Your OpenRouter API key |
| `OPENROUTER_MODEL` | No | `anthropic/claude-3-haiku` | Any model supported by OpenRouter |
| `KUBECONFIG_PATH` | No | `~/.kube/config` | Path to kubeconfig. Leave empty inside Kubernetes |

### `frontend/.env.local`

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Yes | Backend URL (e.g. `http://localhost:8000`) |
| `NEXT_PUBLIC_INSFORGE_URL` | Yes | Your InsForge project base URL |
| `NEXT_PUBLIC_INSFORGE_ANON_KEY` | Yes | InsForge anon key for the frontend SDK |

---

## Project Structure

```
kubeIQ-AI-Devops-Agent/
├── backend/
│   ├── api/              # FastAPI route handlers (health, investigate, clusters)
│   ├── ai/               # Prompt builder, OpenRouter client, response parser
│   ├── kubernetes/       # kubectl-based inspectors (pods, logs, events, deployments, network)
│   ├── services/         # Investigation orchestration, InsForge save
│   ├── core/             # Config and env loading
│   ├── main.py           # FastAPI app entry point
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── app/              # Next.js pages (dashboard, sign-in, sign-up, verify-email)
│   ├── lib/              # InsForge SDK client
│   ├── Dockerfile
│   └── .env.example
├── helm/
│   └── kubeiq/           # Helm chart for Kubernetes deployment
│       ├── Chart.yaml
│       ├── values.yaml
│       └── templates/    # Namespace, RBAC, deployments, services, ingress
├── test-scenarios/       # kubectl YAML files for testing failure types
└── docker-compose.yml
```

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Returns `{"status":"healthy"}` |
| `GET` | `/clusters` | Lists all kubeconfig contexts |
| `POST` | `/investigate` | Runs investigation — returns SSE stream |

**POST `/investigate`** — request body:
```json
{ "context": "my-cluster-context" }
```

**SSE stream events:**
```
data: {"step": "Checking pods", "done": false}
data: {"step": "Collecting logs", "done": false}
data: {"step": "Analyzing events", "done": false}
data: {"step": "Inspecting deployments", "done": false}
data: {"step": "Checking network", "done": false}
data: {"step": "AI reasoning", "done": false}
data: {"done": true, "diagnosis": {"root_cause": "...", "confidence": 92}, "investigation": {...}}
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15, TypeScript, Tailwind CSS |
| Backend | FastAPI, Python 3.12, Uvicorn |
| AI | OpenRouter API (Claude, GPT-4, DeepSeek, and more) |
| Kubernetes access | `kubectl` via subprocess (no Python SDK) |
| Auth & History | InsForge (Postgres + JWT + RLS) |
| Packaging | Docker, Docker Compose, Helm 3 |

---

## Supported Kubernetes Failure Types

- CrashLoopBackOff
- ImagePullBackOff / ErrImagePull
- OOMKilled
- Pending pods (resource exhaustion, node pressure)
- Deployment rollout failures
- Service selector mismatches
- Missing endpoints / DNS issues
- Readiness and liveness probe failures

---

## License

MIT — use it, fork it, ship it.
