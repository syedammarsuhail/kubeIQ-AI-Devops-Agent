import httpx
from loguru import logger

INSFORGE_BASE_URL = "https://z6679pyg.us-east.insforge.app"


async def save_investigation(user_token: str, diagnosis: dict) -> bool:
    headers = {
        "Authorization": f"Bearer {user_token}",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }
    payload = [{
        "root_cause": diagnosis.get("root_cause", "Unknown"),
        "namespace": "all",
        "confidence": diagnosis.get("confidence", 0),
        "status": "completed",
    }]
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.post(
                f"{INSFORGE_BASE_URL}/api/database/records/investigations",
                headers=headers,
                json=payload,
            )
            resp.raise_for_status()
            logger.info("Investigation saved to InsForge")
            return True
    except Exception as e:
        logger.warning(f"Failed to save investigation to InsForge: {e}")
        return False
