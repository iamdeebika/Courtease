import json
import logging
import os
import random
import re
import time
from typing import Any, Dict, List, Optional, Tuple, Type

import httpx
from pydantic import BaseModel, ValidationError

logger = logging.getLogger("courtease.ai")


def ai_config() -> Dict[str, str]:
    """Reads AI provider configuration from environment variables. Never hardcodes keys."""
    try:
        from dotenv import load_dotenv
        env_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))
        if os.path.isfile(env_path):
            load_dotenv(env_path, override=False)
    except Exception:
        pass
    provider = os.getenv("AI_PROVIDER", "").strip().lower()
    api_key = (
        os.getenv("AI_API_KEY", "").strip()
        or os.getenv("GEMINI_API_KEY", "").strip()
        or os.getenv("OPENAI_API_KEY", "").strip()
    )
    if not provider:
        if os.getenv("GEMINI_API_KEY", "").strip():
            provider = "gemini"
        elif os.getenv("OPENAI_API_KEY", "").strip():
            provider = "openai"
        elif api_key.startswith("AIza"):
            provider = "gemini"
        elif api_key:
            provider = "openai"
        else:
            provider = "unconfigured"

    default_model = "gemini-3.5-flash-lite" if provider == "gemini" else "gpt-4o-mini"
    model = os.getenv("GEMINI_MODEL", "").strip() or os.getenv("AI_MODEL", "").strip() or default_model
    fallback_default = "gemini-3.5-flash" if model == "gemini-3.5-flash-lite" else "gemini-3.5-flash-lite"
    fallback_model = os.getenv("GEMINI_FALLBACK_MODEL", "").strip() or (fallback_default if provider == "gemini" else "")
    base_url = os.getenv("AI_BASE_URL", "").strip().rstrip("/")
    return {
        "provider": provider,
        "api_key": api_key,
        "model": model,
        "fallback_model": fallback_model,
        "base_url": base_url,
    }


def ai_ready() -> Tuple[bool, str]:
    cfg = ai_config()
    if cfg["provider"] == "openai_compatible" and cfg["base_url"]:
        return True, f"{cfg['provider']}:{cfg['model']}"
    key = cfg["api_key"]
    if not key or key.lower().startswith(("your_", "replace_", "changeme")):
        return (
            False,
            "Service not configured: GEMINI_API_KEY is missing in backend/.env",
        )
    return True, f"{cfg['provider']}:{cfg['model']}"


def chunk_text(text: str, max_chars: int = 18000, overlap: int = 600) -> List[str]:
    """Splits long text into overlapping chunks without silently truncating."""
    clean = (text or "").strip()
    if not clean:
        return []
    if len(clean) <= max_chars:
        return [clean]
    chunks: List[str] = []
    start = 0
    while start < len(clean):
        end = min(len(clean), start + max_chars)
        if end < len(clean):
            cut = clean.rfind("\n\n", start + max_chars // 2, end)
            if cut == -1:
                cut = clean.rfind("\n", start + max_chars // 2, end)
            if cut > start:
                end = cut
        chunks.append(clean[start:end].strip())
        if end >= len(clean):
            break
        start = max(end - overlap, start + 1)
    return chunks


def _extract_json(raw: str) -> Dict[str, Any]:
    text = (raw or "").strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if fence:
        text = fence.group(1).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end > start:
        text = text[start : end + 1]
    return json.loads(text)


def _call_gemini_sdk_or_rest(
    api_key: str, model: str, system_prompt: str, user_prompt: str, timeout: float
) -> str:
    """Uses official google-genai SDK when installed, with REST fallback."""
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key, http_options={"timeout": int(timeout * 1000)})
        resp = client.models.generate_content(
            model=model,
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                temperature=0.1,
                response_mime_type="application/json",
            ),
        )
        text = getattr(resp, "text", None) or ""
        if not text.strip():
            raise RuntimeError("Gemini SDK returned an empty response.")
        return text
    except ImportError:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        payload = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {
                "temperature": 0.1,
                "responseMimeType": "application/json",
            },
        }
        with httpx.Client(timeout=timeout) as client:
            resp = client.post(url, params={"key": api_key}, json=payload)
            if resp.status_code >= 400:
                raise RuntimeError(f"Gemini API error ({resp.status_code}): {resp.text[:300]}")
            data = resp.json()
            return data["candidates"][0]["content"]["parts"][0]["text"]


def classify_gemini_error(exc: Exception) -> Tuple[str, str]:
    """Classifies provider exceptions into safe, actionable error codes without exposing keys."""
    msg = str(exc or "").lower()
    if any(k in msg for k in ("missing", "not configured")):
        return "missing_api_key", "GEMINI_API_KEY is missing in backend/.env."
    if any(k in msg for k in ("api_key_invalid", "api key not valid", "permission_denied", "401", "403", "unauthorized")):
        return "invalid_api_key", "Gemini API key is invalid or unauthorized. Check GEMINI_API_KEY in backend/.env."
    if any(k in msg for k in ("not found", "unsupported", "unknown model", "404", "is not supported")):
        return "unsupported_model", "Configured Gemini model is unsupported or not found. Check GEMINI_MODEL in backend/.env."
    if any(k in msg for k in ("429", "resource_exhausted", "quota", "rate limit", "too many requests")):
        return "quota_exceeded", "Gemini API quota exceeded or rate-limited. Wait or check billing/quota."
    if any(k in msg for k in ("timeout", "timed out", "deadline")):
        return "network_timeout", "Network timeout while contacting Gemini API."
    if any(k in msg for k in ("503", "502", "500", "unavailable", "high demand", "connection", "dns", "network")):
        return "service_unavailable", "Gemini AI is temporarily experiencing high demand or is unavailable. Your uploaded documents are saved—please click Retry Analysis in a moment."
    return "service_unavailable", f"Gemini request failed: {str(exc)[:180]}"


def _extract_status_and_retry_after(exc: Exception) -> Tuple[Optional[int], Optional[float]]:
    """Extracts HTTP status code and Retry-After seconds (if present) from SDK/HTTP exceptions."""
    status: Optional[int] = None
    retry_after: Optional[float] = None
    resp = getattr(exc, "response", None)
    if resp is not None:
        status = getattr(resp, "status_code", None)
        headers = getattr(resp, "headers", None)
        if headers and "Retry-After" in headers:
            try:
                retry_after = min(max(float(headers["Retry-After"]), 0.5), 30.0)
            except (TypeError, ValueError):
                pass
    if status is None:
        status = getattr(exc, "code", None)
    if status is None:
        m = re.search(r"\b(429|500|502|503|504|401|403|404)\b", str(exc))
        if m:
            status = int(m.group(1))
    return status, retry_after


def _is_transient_error(status: Optional[int], exc: Exception) -> bool:
    if status in (429, 500, 502, 503):
        return True
    msg = str(exc).lower()
    return any(k in msg for k in ("503", "502", "500", "429", "unavailable", "high demand", "rate", "timeout", "timed out"))


def verify_gemini_connectivity(timeout: float = 15.0) -> Dict[str, Any]:
    """
    Verifies whether Gemini is configured, initialized, and succeeds on an actual API call.
    Never returns or logs the API key.
    """
    cfg = ai_config()
    ok, info = ai_ready()
    if not ok:
        return {
            "configured": False,
            "provider": cfg["provider"],
            "model": cfg["model"],
            "provider_initialized": False,
            "connected": False,
            "error_code": "missing_api_key",
            "message": info,
        }
    try:
        parsed, provider, model = call_llm_json(
            "Respond strictly with valid JSON: {\"ok\": true}",
            "Connectivity check.",
            timeout=timeout,
            max_retries=1,
        )
        return {
            "configured": True,
            "provider": provider,
            "model": model,
            "provider_initialized": True,
            "connected": bool(parsed.get("ok", True)),
            "error_code": "",
            "message": f"Connected to {provider} ({model}).",
        }
    except Exception as exc:
        code, safe_msg = classify_gemini_error(exc)
        return {
            "configured": True,
            "provider": cfg["provider"],
            "model": cfg["model"],
            "provider_initialized": code != "invalid_api_key",
            "connected": False,
            "error_code": code,
            "message": safe_msg,
        }


def call_llm_json(
    system_prompt: str,
    user_prompt: str,
    timeout: float = 60.0,
    max_retries: int = 2,
    response_model: Optional[Type[BaseModel]] = None,
) -> Tuple[Dict[str, Any], str, str]:
    """
    Calls configured AI provider with exponential backoff + jitter (max 2 retries after initial),
    respects Retry-After headers, falls back to GEMINI_FALLBACK_MODEL on persistent 503/transient errors,
    and optionally validates output with Pydantic. Returns (parsed_json, provider, model).
    """
    ok, info = ai_ready()
    if not ok:
        raise RuntimeError(info)
    cfg = ai_config()
    provider, api_key, primary_model, fallback_model, base_url = (
        cfg["provider"],
        cfg["api_key"],
        cfg["model"],
        cfg.get("fallback_model", ""),
        cfg["base_url"],
    )

    models_to_try = [primary_model]
    if provider == "gemini" and fallback_model and fallback_model != primary_model:
        models_to_try.append(fallback_model)

    last_err: Optional[Exception] = None
    for model in models_to_try:
        total_attempts = 1 + max(0, min(max_retries, 2))  # initial + up to 2 retries
        for attempt in range(total_attempts):
            try:
                if provider == "gemini":
                    raw_text = _call_gemini_sdk_or_rest(api_key, model, system_prompt, user_prompt, timeout)
                else:
                    endpoint = f"{base_url or 'https://api.openai.com/v1'}/chat/completions"
                    headers = {"Content-Type": "application/json"}
                    if api_key:
                        headers["Authorization"] = f"Bearer {api_key}"
                    payload = {
                        "model": model,
                        "temperature": 0.1,
                        "response_format": {"type": "json_object"},
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                    }
                    with httpx.Client(timeout=timeout) as client:
                        resp = client.post(endpoint, headers=headers, json=payload)
                        if resp.status_code >= 400:
                            err = RuntimeError(f"AI provider error ({resp.status_code}): {resp.text[:300]}")
                            setattr(err, "response", resp)
                            raise err
                        data = resp.json()
                        raw_text = data["choices"][0]["message"]["content"]

                parsed = _extract_json(raw_text)
                if response_model is not None:
                    parsed = response_model.model_validate(parsed).model_dump()
                logger.info("AI call succeeded provider=%s model=%s attempt=%d", provider, model, attempt + 1)
                return parsed, provider, model
            except (ValidationError, json.JSONDecodeError) as exc:
                logger.warning("AI invalid JSON provider=%s model=%s attempt=%d", provider, model, attempt + 1)
                last_err = RuntimeError(f"AI returned invalid structured JSON: {exc}")
                break
            except Exception as exc:
                status, retry_after = _extract_status_and_retry_after(exc)
                logger.warning(
                    "AI call failed provider=%s model=%s status=%s attempt=%d",
                    provider,
                    model,
                    status or "unknown",
                    attempt + 1,
                )
                msg = str(exc).lower()
                if status in (401, 403) or any(k in msg for k in ("api_key_invalid", "api key not valid", "permission_denied")):
                    raise RuntimeError("Gemini API key is invalid or unauthorized. Check GEMINI_API_KEY in backend/.env.")
                last_err = exc
                if not _is_transient_error(status, exc):
                    break
                if attempt < total_attempts - 1:
                    delay = retry_after if retry_after is not None else min(1.5 * (2 ** attempt) + random.uniform(0.1, 0.8), 15.0)
                    time.sleep(delay)

    _code, safe_msg = classify_gemini_error(last_err or RuntimeError("AI provider unavailable"))
    raise RuntimeError(safe_msg)
