import json
from loguru import logger
from kubernetes.executor import run_kubectl

UNHEALTHY_STATUSES = {
    "CrashLoopBackOff",
    "ImagePullBackOff",
    "ErrImagePull",
    "Pending",
    "Error",
    "OOMKilled",
    "ContainerCreating",
    "CreateContainerError",
    "RunContainerError",
}


def inspect_pods(context: str = "") -> dict:
    result = run_kubectl(["get", "pods", "-A", "-o", "json"], context=context)
    if not result["success"]:
        logger.warning("Pod inspection failed")
        return {"healthy": False, "problematic_pods": [], "total_pods": 0, "error": result["stderr"]}

    try:
        data = json.loads(result["stdout"])
    except json.JSONDecodeError:
        return {"healthy": False, "problematic_pods": [], "total_pods": 0, "error": "Failed to parse pod JSON"}

    problematic_pods = []
    for item in data.get("items", []):
        name = item["metadata"]["name"]
        namespace = item["metadata"]["namespace"]
        phase = item.get("status", {}).get("phase", "Unknown")

        container_statuses = item.get("status", {}).get("containerStatuses", [])
        init_statuses = item.get("status", {}).get("initContainerStatuses", [])

        pod_status = phase
        for cs in container_statuses + init_statuses:
            waiting = cs.get("state", {}).get("waiting", {})
            terminated = cs.get("state", {}).get("terminated", {})
            reason = waiting.get("reason") or terminated.get("reason", "")
            if reason in UNHEALTHY_STATUSES:
                pod_status = reason
                break

        if pod_status in UNHEALTHY_STATUSES or phase in ("Failed", "Unknown"):
            problematic_pods.append({
                "name": name,
                "namespace": namespace,
                "status": pod_status,
                "phase": phase,
            })
            logger.info(f"Problematic pod: {namespace}/{name} [{pod_status}]")

    return {
        "healthy": len(problematic_pods) == 0,
        "total_pods": len(data.get("items", [])),
        "problematic_pods": problematic_pods,
    }
