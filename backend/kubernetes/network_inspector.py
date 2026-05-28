import json
from loguru import logger
from kubernetes.executor import run_kubectl


def inspect_network(context: str = "") -> dict:
    services_result = run_kubectl(["get", "svc", "-A", "-o", "json"], context=context)
    endpoints_result = run_kubectl(["get", "endpoints", "-A", "-o", "json"], context=context)

    issues = []

    if not services_result["success"]:
        logger.warning("Service inspection failed")
        return {"network_issues": [{"issue": services_result["stderr"]}]}

    try:
        svc_data = json.loads(services_result["stdout"])
        ep_data = json.loads(endpoints_result["stdout"]) if endpoints_result["success"] else {"items": []}

        endpoint_map = {}
        for ep in ep_data.get("items", []):
            key = f"{ep['metadata']['namespace']}/{ep['metadata']['name']}"
            endpoint_map[key] = ep.get("subsets", [])

        for svc in svc_data.get("items", []):
            name = svc["metadata"]["name"]
            namespace = svc["metadata"]["namespace"]
            svc_type = svc.get("spec", {}).get("type", "ClusterIP")
            selector = svc.get("spec", {}).get("selector", {})

            if svc_type == "ExternalName" or name == "kubernetes":
                continue

            subsets = endpoint_map.get(f"{namespace}/{name}", [])
            has_endpoints = any(s.get("addresses") for s in subsets)

            if selector and not has_endpoints:
                issues.append({
                    "service": name,
                    "namespace": namespace,
                    "issue": "No ready endpoints — possible selector mismatch or no matching pods",
                    "selector": selector,
                })
                logger.info(f"Service {namespace}/{name} has no ready endpoints")

    except json.JSONDecodeError:
        issues.append({"issue": "Failed to parse service/endpoint JSON"})

    return {"network_issues": issues}
