from loguru import logger
from kubernetes.executor import run_kubectl

MAX_LOG_LINES = 50

ERROR_KEYWORDS = [
    "error", "exception", "fatal", "failed", "panic",
    "traceback", "connectionrefused", "no such file",
    "env", "missing", "timeout", "crash", "oomkilled",
]


def _is_relevant_line(line: str) -> bool:
    lower = line.lower()
    return any(kw in lower for kw in ERROR_KEYWORDS)


def collect_logs(problematic_pods: list[dict], context: str = "") -> dict:
    logs = {}
    for pod in problematic_pods:
        name = pod["name"]
        namespace = pod["namespace"]
        key = f"{namespace}/{name}"

        result = run_kubectl(
            ["logs", name, "-n", namespace, "--tail", str(MAX_LOG_LINES), "--previous"],
            context=context,
        )

        if not result["success"] or not result["stdout"]:
            result = run_kubectl(
                ["logs", name, "-n", namespace, "--tail", str(MAX_LOG_LINES)],
                context=context,
            )

        raw_lines = result["stdout"].splitlines() if result["stdout"] else []
        relevant = [l for l in raw_lines if _is_relevant_line(l)]

        logs[key] = {
            "raw_tail": raw_lines[-20:],
            "relevant_lines": relevant[:20],
            "error": result["stderr"] if not result["success"] else None,
        }
        logger.info(f"Collected logs for {key}: {len(relevant)} relevant lines")

    return logs
