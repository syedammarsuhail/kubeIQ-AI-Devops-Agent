from loguru import logger
from kubernetes.pod_inspector import inspect_pods
from kubernetes.logs_collector import collect_logs
from kubernetes.events_analyzer import analyze_events
from kubernetes.deployment_inspector import inspect_deployments
from kubernetes.network_inspector import inspect_network
from ai.reasoning_engine import run_ai_reasoning


def run_investigation() -> dict:
    logger.info("Starting Kubernetes investigation")

    logger.info("Step 1/5: Inspecting pods")
    pods = inspect_pods()

    logger.info("Step 2/5: Collecting logs")
    logs = collect_logs(pods.get("problematic_pods", []))

    logger.info("Step 3/5: Analyzing events")
    events = analyze_events()

    logger.info("Step 4/5: Inspecting deployments")
    deployments = inspect_deployments()

    logger.info("Step 5/5: Inspecting network")
    network = inspect_network()

    evidence = {
        "pods": pods,
        "logs": logs,
        "events": events,
        "deployments": deployments,
        "network": network,
    }

    logger.info("Step 6/6: Running AI reasoning")
    diagnosis = run_ai_reasoning(evidence)

    logger.info("Investigation complete")
    return {
        "investigation": evidence,
        "diagnosis": diagnosis,
    }
