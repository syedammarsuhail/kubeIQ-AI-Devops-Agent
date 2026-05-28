import json
import re
from loguru import logger
from ai.prompt_builder import build_prompt
from ai.llm_client import call_llm

FALLBACK_DIAGNOSIS = {
    "root_cause": "Unable to determine root cause",
    "explanation": "The AI reasoning engine could not parse a structured diagnosis from the LLM response.",
    "fix": "Review the raw Kubernetes evidence manually.",
    "kubectl_command": "kubectl get pods -A && kubectl get events -A",
    "prevention": "Ensure proper monitoring and alerting is in place.",
    "confidence": 0,
}


def _extract_json(text: str) -> dict:
    # Try direct parse first
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # Extract JSON block from markdown code fences
    match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(1))
        except json.JSONDecodeError:
            pass

    # Last resort: find first { ... } block
    match = re.search(r"\{.*\}", text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(0))
        except json.JSONDecodeError:
            pass

    return {}


def run_ai_reasoning(investigation: dict) -> dict:
    logger.info("Starting AI reasoning")

    user_message = build_prompt(investigation)
    raw_response = call_llm(user_message)
    logger.debug(f"Raw LLM response: {raw_response[:300]}")

    parsed = _extract_json(raw_response)

    if not parsed or "root_cause" not in parsed:
        logger.warning("Failed to parse structured diagnosis from LLM response")
        return FALLBACK_DIAGNOSIS

    diagnosis = {
        "root_cause": str(parsed.get("root_cause", "Unknown")),
        "explanation": str(parsed.get("explanation", "")),
        "fix": str(parsed.get("fix", "")),
        "kubectl_command": str(parsed.get("kubectl_command", "")),
        "prevention": str(parsed.get("prevention", "")),
        "confidence": int(parsed.get("confidence", 0)),
    }

    logger.info(f"AI diagnosis complete — root cause: {diagnosis['root_cause']} (confidence: {diagnosis['confidence']}%)")
    return diagnosis
