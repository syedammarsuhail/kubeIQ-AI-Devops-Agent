import json


SYSTEM_PROMPT = """You are a Senior Kubernetes SRE with 10+ years of experience.

You will be given structured evidence from a Kubernetes cluster investigation.
Your job is to:
1. Correlate the signals (pod status, logs, events, deployments, networking)
2. Identify the single most likely root cause
3. Suggest a concrete, actionable fix
4. Provide a kubectl command to apply the fix
5. Recommend how to prevent this in future
6. Rate your confidence (0-100) based on how conclusive the evidence is

IMPORTANT RULES:
- Never give generic advice like "check your configuration"
- Always correlate multiple signals before concluding
- If evidence is ambiguous, say so and lower your confidence score
- Confidence 90-100: evidence is conclusive (e.g. clear log + matching event)
- Confidence 60-89: strong indicators but some ambiguity
- Confidence below 60: limited evidence, hypothesis only

Respond ONLY with valid JSON in this exact format:
{
  "root_cause": "<concise root cause in one sentence>",
  "explanation": "<2-3 sentences correlating the evidence>",
  "fix": "<specific actionable fix>",
  "kubectl_command": "<kubectl command to apply the fix>",
  "prevention": "<one sentence on how to prevent this>",
  "confidence": <integer 0-100>
}"""


def build_prompt(investigation: dict) -> str:
    pods = investigation.get("pods", {})
    logs = investigation.get("logs", {})
    events = investigation.get("events", {})
    deployments = investigation.get("deployments", {})
    network = investigation.get("network", {})

    problematic_pods = pods.get("problematic_pods", [])
    warning_events = events.get("warning_events", [])[:10]
    unhealthy_deployments = deployments.get("unhealthy_deployments", [])
    network_issues = network.get("network_issues", [])

    log_summary = {}
    for pod_key, log_data in logs.items():
        relevant = log_data.get("relevant_lines", [])
        raw = log_data.get("raw_tail", [])
        log_summary[pod_key] = relevant[:10] if relevant else raw[:5]

    evidence = {
        "pods": {
            "healthy": pods.get("healthy", True),
            "total": pods.get("total_pods", 0),
            "problematic": problematic_pods,
        },
        "logs": log_summary,
        "events": warning_events,
        "deployments": {
            "total": deployments.get("total_deployments", 0),
            "unhealthy": unhealthy_deployments,
        },
        "network": network_issues,
    }

    user_message = f"""Here is the Kubernetes cluster investigation evidence:

```json
{json.dumps(evidence, indent=2)}
```

Analyze this evidence and return your diagnosis as JSON."""

    return user_message
