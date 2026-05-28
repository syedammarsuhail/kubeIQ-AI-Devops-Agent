import asyncio
import json
from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from loguru import logger

from kubernetes.executor import check_cluster_reachable
from kubernetes.pod_inspector import inspect_pods
from kubernetes.logs_collector import collect_logs
from kubernetes.events_analyzer import analyze_events
from kubernetes.deployment_inspector import inspect_deployments
from kubernetes.network_inspector import inspect_network
from ai.reasoning_engine import run_ai_reasoning
from services.insforge_service import save_investigation

router = APIRouter()

HEALTHY_DIAGNOSIS = {
    "root_cause": "No critical issues detected",
    "explanation": "All pods are running, no warning events found, deployments are healthy, and network routing is correct.",
    "fix": "No action required. Cluster appears healthy.",
    "kubectl_command": "kubectl get pods -A",
    "prevention": "Continue monitoring with regular health checks.",
    "confidence": 95,
}


class InvestigateRequest(BaseModel):
    context: str = ""


def _event(data: dict) -> str:
    return f"data: {json.dumps(data)}\n\n"


def _run(fn, *args):
    return asyncio.get_event_loop().run_in_executor(None, fn, *args)


@router.post("/investigate")
async def investigate(body: InvestigateRequest, request: Request):
    token = request.headers.get("Authorization", "").replace("Bearer ", "").strip()
    context = body.context

    async def generate():
        try:
            # Pre-flight: check cluster is reachable
            reachable, err = await _run(check_cluster_reachable, context)
            if not reachable:
                yield _event({"error": err, "done": True})
                return

            yield _event({"step": "Checking pods", "done": False})
            pods = await _run(inspect_pods, context)

            yield _event({"step": "Collecting logs", "done": False})
            logs = await _run(collect_logs, pods.get("problematic_pods", []), context)

            yield _event({"step": "Analyzing events", "done": False})
            events = await _run(analyze_events, context)

            yield _event({"step": "Inspecting deployments", "done": False})
            deployments = await _run(inspect_deployments, context)

            yield _event({"step": "Checking network", "done": False})
            network = await _run(inspect_network, context)

            evidence = {
                "pods": pods,
                "logs": logs,
                "events": events,
                "deployments": deployments,
                "network": network,
            }

            # Detect healthy cluster — skip AI if nothing is wrong
            has_issues = (
                not pods.get("healthy", True)
                or events.get("warning_events")
                or deployments.get("unhealthy_deployments")
                or network.get("network_issues")
            )

            if has_issues:
                yield _event({"step": "AI reasoning", "done": False})
                diagnosis = await _run(run_ai_reasoning, evidence)
            else:
                yield _event({"step": "AI reasoning", "done": False})
                diagnosis = HEALTHY_DIAGNOSIS

            if token:
                await save_investigation(token, diagnosis)

            yield _event({
                "step": "Complete",
                "done": True,
                "diagnosis": diagnosis,
                "investigation": evidence,
                "healthy": not has_issues,
            })

        except Exception as e:
            logger.error(f"Investigation stream failed: {e}")
            yield _event({"error": f"Investigation failed: {e}", "done": True})

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
