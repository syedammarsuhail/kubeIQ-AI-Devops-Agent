import json
from loguru import logger
from kubernetes.executor import run_kubectl

WARNING_REASONS = {
    "FailedScheduling", "BackOff", "FailedMount", "FailedPull",
    "ErrImagePull", "Unhealthy", "Failed", "OOMKilling", "Evicted", "FailedCreate",
}


def analyze_events(context: str = "") -> dict:
    result = run_kubectl(["get", "events", "-A", "-o", "json"], context=context)
    if not result["success"]:
        logger.warning("Events fetch failed")
        return {"warning_events": [], "error": result["stderr"]}

    try:
        data = json.loads(result["stdout"])
    except json.JSONDecodeError:
        return {"warning_events": [], "error": "Failed to parse events JSON"}

    warning_events = []
    for item in data.get("items", []):
        event_type = item.get("type", "")
        reason = item.get("reason", "")
        if event_type == "Warning" or reason in WARNING_REASONS:
            warning_events.append({
                "namespace": item["metadata"]["namespace"],
                "reason": reason,
                "message": item.get("message", ""),
                "object": item.get("involvedObject", {}).get("name", ""),
                "count": item.get("count", 1),
            })

    logger.info(f"Found {len(warning_events)} warning events")
    return {"warning_events": warning_events[:30]}
