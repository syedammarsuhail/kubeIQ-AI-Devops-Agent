import subprocess
from loguru import logger


def run_kubectl(args: list[str], context: str = "", timeout: int = 30) -> dict:
    command = ["kubectl"]
    if context:
        command += ["--context", context]
    command += args

    logger.info(f"Running: {' '.join(command)}")
    try:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=timeout,
        )
        if result.returncode != 0:
            logger.warning(f"kubectl error: {result.stderr.strip()}")
        return {
            "success": result.returncode == 0,
            "stdout": result.stdout.strip(),
            "stderr": result.stderr.strip(),
        }
    except subprocess.TimeoutExpired:
        logger.error(f"kubectl timed out: {' '.join(command)}")
        return {"success": False, "stdout": "", "stderr": "Command timed out after 30s"}
    except FileNotFoundError:
        logger.error("kubectl not found in PATH")
        return {"success": False, "stdout": "", "stderr": "kubectl not found in PATH"}
    except Exception as e:
        logger.error(f"kubectl exception: {e}")
        return {"success": False, "stdout": "", "stderr": str(e)}


def friendly_error(stderr: str) -> str:
    s = stderr.lower()
    if "connection refused" in s or "unable to connect" in s or "no such host" in s:
        return "Unable to connect to the Kubernetes cluster. Check that the cluster is running and accessible."
    if "not found in path" in s or "kubectl not found" in s:
        return "kubectl is not installed or not in PATH. Install kubectl and try again."
    if "no such file" in s and ("config" in s or "kube" in s):
        return "kubeconfig file not found. Set KUBECONFIG_PATH in backend/.env."
    if "unauthorized" in s or "forbidden" in s:
        return "Unauthorized. Check kubectl credentials and RBAC permissions."
    if "timed out" in s or "timeout" in s:
        return "Cluster request timed out. The cluster may be slow or unreachable."
    if "no server found" in s or "did you specify the right host" in s:
        return "No Kubernetes server found for this context. Verify the cluster is running."
    return stderr


def check_cluster_reachable(context: str = "") -> tuple[bool, str]:
    result = run_kubectl(["cluster-info"], context=context, timeout=10)
    if result["success"]:
        return True, ""
    return False, friendly_error(result["stderr"])
