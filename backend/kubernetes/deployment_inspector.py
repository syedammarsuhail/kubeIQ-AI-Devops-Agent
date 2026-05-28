import json
from loguru import logger
from kubernetes.executor import run_kubectl


def inspect_deployments(context: str = "") -> dict:
    result = run_kubectl(["get", "deployments", "-A", "-o", "json"], context=context)
    if not result["success"]:
        logger.warning("Deployment inspection failed")
        return {"unhealthy_deployments": [], "total_deployments": 0, "error": result["stderr"]}

    try:
        data = json.loads(result["stdout"])
    except json.JSONDecodeError:
        return {"unhealthy_deployments": [], "total_deployments": 0, "error": "Failed to parse deployment JSON"}

    unhealthy = []
    for item in data.get("items", []):
        name = item["metadata"]["name"]
        namespace = item["metadata"]["namespace"]
        spec_replicas = item.get("spec", {}).get("replicas", 0)
        status = item.get("status", {})
        available = status.get("availableReplicas", 0)
        unavailable = status.get("unavailableReplicas", 0)
        ready = status.get("readyReplicas", 0)

        conditions = [
            {"type": c["type"], "status": c["status"], "reason": c.get("reason", "")}
            for c in status.get("conditions", [])
        ]

        if unavailable > 0 or ready < spec_replicas:
            unhealthy.append({
                "name": name,
                "namespace": namespace,
                "desired": spec_replicas,
                "ready": ready,
                "available": available,
                "unavailable": unavailable,
                "conditions": conditions,
            })
            logger.info(f"Unhealthy deployment: {namespace}/{name} ({ready}/{spec_replicas} ready)")

    return {
        "total_deployments": len(data.get("items", [])),
        "unhealthy_deployments": unhealthy,
    }
