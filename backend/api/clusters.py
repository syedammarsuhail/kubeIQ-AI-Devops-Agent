from pathlib import Path
from fastapi import APIRouter
from loguru import logger
import yaml

from core.config import KUBECONFIG_PATH

router = APIRouter()


@router.get("/clusters")
def get_clusters():
    kubeconfig = Path(KUBECONFIG_PATH) if KUBECONFIG_PATH else Path.home() / ".kube" / "config"

    if not kubeconfig.exists():
        return {
            "clusters": [],
            "current": "",
            "error": f"kubeconfig not found at {kubeconfig}. Set KUBECONFIG_PATH in backend/.env.",
        }

    try:
        with open(kubeconfig) as f:
            config = yaml.safe_load(f)

        contexts = []
        for ctx in config.get("contexts", []):
            name = ctx.get("name", "")
            cluster = ctx.get("context", {}).get("cluster", "")
            contexts.append({"name": name, "cluster": cluster})

        current = config.get("current-context", "")
        logger.info(f"Found {len(contexts)} cluster contexts")
        return {"clusters": contexts, "current": current}

    except Exception as e:
        logger.error(f"Failed to read kubeconfig: {e}")
        return {"clusters": [], "current": "", "error": f"Failed to read kubeconfig: {e}"}
