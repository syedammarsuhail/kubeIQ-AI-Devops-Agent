import httpx
from loguru import logger
from core.config import OPENROUTER_API_KEY, OPENROUTER_MODEL
from ai.prompt_builder import SYSTEM_PROMPT

OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
TIMEOUT = 60
MAX_RETRIES = 2


def call_llm(user_message: str) -> str:
    if not OPENROUTER_API_KEY:
        raise ValueError("OPENROUTER_API_KEY is not set in environment")

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://github.com/ai-kubernetes-agent",
        "X-Title": "AI Kubernetes Agent",
    }

    payload = {
        "model": OPENROUTER_MODEL,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_message},
        ],
        "temperature": 0.2,
        "max_tokens": 1024,
    }

    last_error = None
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            logger.info(f"Calling LLM (attempt {attempt}/{MAX_RETRIES}): {OPENROUTER_MODEL}")
            with httpx.Client(timeout=TIMEOUT) as client:
                response = client.post(OPENROUTER_URL, headers=headers, json=payload)
                response.raise_for_status()
                data = response.json()
                content = data["choices"][0]["message"]["content"]
                logger.info("LLM response received")
                return content
        except httpx.TimeoutException as e:
            last_error = f"LLM request timed out (attempt {attempt})"
            logger.warning(last_error)
        except httpx.HTTPStatusError as e:
            last_error = f"LLM API error {e.response.status_code}: {e.response.text}"
            logger.error(last_error)
            break  # Don't retry on auth/client errors
        except Exception as e:
            last_error = f"LLM call failed: {e}"
            logger.error(last_error)

    raise RuntimeError(last_error or "LLM call failed after retries")
