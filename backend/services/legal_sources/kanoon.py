import os
import re
import threading
import time
from typing import Any, Dict, List, Tuple

import httpx

KANOON_BASE = os.getenv("KANOON_API_BASE", "https://api.kanoon.dev").rstrip("/")
TIMEOUT = 15.0
CACHE_SECONDS = 600
DOC_ID_RE = re.compile(r"^[0-9A-Za-z-]{8,64}$")

_cache: Dict[str, tuple] = {}
_lock = threading.Lock()


def _clean(text: str, cap: int = 1200) -> str:
    text = re.sub(r"<[^>]+>", " ", text or "")
    text = re.sub(r"\s+", " ", text).strip()
    return text[:cap]


def _pick(d: dict, keys: List[str]) -> str:
    for k in keys:
        v = d.get(k)
        if isinstance(v, (str, int, float)) and not isinstance(v, bool) and str(v).strip():
            return str(v).strip()
    return ""


def _items(body: Any, keys=("results", "items", "documents", "data", "hits", "pages")) -> List[dict]:
    if isinstance(body, list):
        return [i for i in body if isinstance(i, dict)]
    if isinstance(body, dict):
        for k in keys:
            v = body.get(k)
            if isinstance(v, list):
                return [i for i in v if isinstance(i, dict)]
    return []


def kanoon_get(path: str, params: dict) -> Tuple[str, Any, int]:
    """Calls kanoon.dev with optional KANOON_API_TOKEN header and 10-min cache."""
    key = path + "?" + "&".join(f"{k}={params[k]}" for k in sorted(params))
    now = time.time()
    with _lock:
        hit = _cache.get(key)
        if hit and now - hit[0] < CACHE_SECONDS:
            return "ok", hit[1], 0

    headers = {"User-Agent": "CourtEase-LegalAnalytics/1.0", "Accept": "application/json"}
    token = os.getenv("KANOON_API_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"

    try:
        r = httpx.get(KANOON_BASE + path, params=params, timeout=TIMEOUT, headers=headers)
    except httpx.HTTPError:
        return "unavailable", None, 0

    if r.status_code == 429:
        try:
            wait = max(int(r.headers.get("Retry-After", "60")), 1)
        except ValueError:
            wait = 60
        return "busy", None, wait
    if r.status_code >= 400:
        return "error", None, 0
    try:
        body = r.json()
    except Exception:
        return "error", None, 0

    with _lock:
        _cache[key] = (now, body)
    return "ok", body, 0


def normalize_kanoon_item(item: dict) -> Dict[str, Any]:
    ref = _pick(item, ["doc_id", "document_id", "id", "ref"])
    court = _pick(item, ["court", "court_name"])
    kind = _pick(item, ["doc_type", "kind", "type"]).lower()
    date = _pick(item, ["decision_date", "date", "published_date", "year"])
    title = _pick(item, ["title", "case_title", "caption", "document_title", "name"])
    if not title:
        title = " · ".join(p for p in (kind.title() if kind else "Court judgment", court, date) if p)
    citation = _pick(item, ["citation", "neutral_citation", "case_no"])
    source_url = _pick(item, ["source_url", "url"])
    if not source_url.startswith(("https://", "http://")):
        source_url = ""
    return {
        "source": "kanoon.dev",
        "source_doc_id": ref[:80],
        "title": title[:300],
        "court": court[:120],
        "decision_date": date[:40],
        "citation": citation[:120],
        "url": source_url[:600],
        "snippet": _clean(_pick(item, ["snippet", "highlight", "excerpt", "text", "content"]), 800),
    }


def kanoon_search(query: str, limit: int = 10, offset: int = 0, kind: str = "judgment") -> Tuple[str, List[Dict[str, Any]]]:
    params: Dict[str, Any] = {"q": query[:200], "limit": limit, "offset": offset}
    if kind:
        params["kind"] = kind
    status, body, _wait = kanoon_get("/v1/search", params)
    if status != "ok":
        return status, []
    return "ok", [normalize_kanoon_item(i) for i in _items(body)]


def fetch_judgment_pages(doc_id: str, max_pages: int = 30) -> Tuple[str, str]:
    """Fetches full text pages of a kanoon.dev document."""
    if not DOC_ID_RE.match(doc_id or ""):
        return "error", ""
    chunks: List[str] = []
    after = 0
    while len(chunks) < max_pages:
        status, body, _wait = kanoon_get(f"/v1/documents/{doc_id}/pages", {"after": after, "limit": 5})
        if status != "ok":
            return (status, "\n\n".join(chunks)) if chunks else (status, "")
        items = _items(body, ("pages", "results", "data", "items"))
        if not items:
            break
        for it in items:
            pno = it.get("page_number") or it.get("page") or (len(chunks) + 1)
            txt = _clean(_pick(it, ["text", "content", "extracted_text"]), 8000)
            if txt:
                chunks.append(f"[Page {pno}]\n{txt}")
        nxt = body.get("next_after") if isinstance(body, dict) else None
        if not isinstance(nxt, int) or nxt < 0:
            break
        after = nxt
    return "ok", "\n\n".join(chunks)
