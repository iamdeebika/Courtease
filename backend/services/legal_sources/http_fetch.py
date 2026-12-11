import hashlib
import ipaddress
import os
import re
import secrets
import socket
from html.parser import HTMLParser
from typing import Dict, List
from urllib.parse import urljoin, urlparse
from urllib.robotparser import RobotFileParser

import httpx
from fastapi import HTTPException

from b3 import UPLOAD_DIR
from reader import SUPPORTED as OCR_MIMES, _extract as reader_extract

MAX_FETCH_BYTES = 15 * 1024 * 1024
ALLOWED_MIMES = {"application/pdf", "text/html", "text/plain", "image/jpeg", "image/png"}


class _HTMLTextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self._skip = False
        self._parts: List[str] = []
        self.title = ""
        self._in_title = False

    def handle_starttag(self, tag, attrs):
        t = tag.lower()
        if t in ("script", "style", "noscript", "svg"):
            self._skip = True
        elif t == "title":
            self._in_title = True

    def handle_endtag(self, tag):
        t = tag.lower()
        if t in ("script", "style", "noscript", "svg"):
            self._skip = False
        elif t == "title":
            self._in_title = False
        elif t in ("p", "div", "br", "li", "h1", "h2", "h3", "h4", "tr"):
            self._parts.append("\n")

    def handle_data(self, data):
        if self._in_title and not self.title:
            self.title = data.strip()[:300]
        if not self._skip:
            clean = re.sub(r"\s+", " ", data).strip()
            if clean:
                self._parts.append(clean + " ")


def _is_forbidden_ip(ip_str: str) -> bool:
    try:
        ip = ipaddress.ip_address(ip_str)
    except ValueError:
        return True
    return ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_reserved or ip.is_unspecified


def validate_public_url(raw_url: str) -> str:
    url = (raw_url or "").strip()
    parsed = urlparse(url)
    if parsed.scheme.lower() not in ("http", "https"):
        raise HTTPException(status_code=400, detail="Only http:// or https:// URLs are permitted")
    host = (parsed.hostname or "").strip().lower()
    if not host or host in ("localhost", "127.0.0.1", "::1") or host.endswith((".local", ".internal", ".localhost")):
        raise HTTPException(status_code=400, detail="Private or local network URLs are not permitted")
    if parsed.username or parsed.password:
        raise HTTPException(status_code=400, detail="URLs with embedded credentials are not permitted")
    try:
        infos = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80), type=socket.SOCK_STREAM)
    except socket.gaierror:
        raise HTTPException(status_code=400, detail="Could not resolve host name")
    if not infos:
        raise HTTPException(status_code=400, detail="Could not resolve host name")
    for info in infos:
        if _is_forbidden_ip(info[4][0]):
            raise HTTPException(status_code=400, detail="Target resolves to a restricted network address")
    return url


def _robots_allowed(url: str) -> bool:
    parsed = urlparse(url)
    robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"
    rp = RobotFileParser()
    try:
        with httpx.Client(timeout=4.0, follow_redirects=False) as client:
            r = client.get(robots_url, headers={"User-Agent": "CourtEaseBot/1.0"})
            if r.status_code == 200:
                rp.parse(r.text.splitlines())
                return rp.can_fetch("CourtEaseBot", url)
    except Exception:
        return True
    return True


def safe_fetch_public_url(raw_url: str) -> Dict:
    """Safely fetches a public URL with SSRF, redirect, robots.txt, MIME, and size guards."""
    url = validate_public_url(raw_url)
    if not _robots_allowed(url):
        raise HTTPException(status_code=403, detail="Access disallowed by robots.txt")

    current = url
    headers = {"User-Agent": "CourtEase-LegalAnalytics/1.0"}
    resp = None
    with httpx.Client(timeout=15.0, follow_redirects=False) as client:
        for _ in range(4):
            validate_public_url(current)
            resp = client.get(current, headers=headers)
            if resp.status_code in (301, 302, 303, 307, 308):
                loc = resp.headers.get("location", "")
                if not loc:
                    break
                current = urljoin(current, loc)
                continue
            break

    if resp is None:
        raise HTTPException(status_code=502, detail="No response from target website")
    if resp.status_code >= 400:
        raise HTTPException(status_code=502, detail=f"Target website returned HTTP {resp.status_code}")

    content_type = (resp.headers.get("content-type") or "").split(";")[0].strip().lower()
    if content_type not in ALLOWED_MIMES:
        raise HTTPException(status_code=400, detail=f"Unsupported content type ({content_type or 'unknown'})")
    raw = resp.content
    if len(raw) > MAX_FETCH_BYTES:
        raise HTTPException(status_code=400, detail="Remote file exceeds 15 MB limit")

    sha = hashlib.sha256(raw).hexdigest()
    domain = urlparse(current).hostname or ""
    title, extracted, stored_name = "", "", ""

    if content_type == "text/html":
        html_text = raw.decode("utf-8", errors="replace")
        parser = _HTMLTextExtractor()
        parser.feed(html_text)
        title = parser.title or domain
        extracted = re.sub(r"\n{3,}", "\n\n", "".join(parser._parts)).strip()[:50000]
    elif content_type == "text/plain":
        title = os.path.basename(urlparse(current).path) or domain
        extracted = raw.decode("utf-8", errors="replace").strip()[:50000]
    elif content_type in OCR_MIMES:
        os.makedirs(UPLOAD_DIR, exist_ok=True)
        ext = ".pdf" if content_type == "application/pdf" else (".png" if content_type == "image/png" else ".jpg")
        stored_name = f"ext_{secrets.token_hex(12)}{ext}"
        path = os.path.join(UPLOAD_DIR, stored_name)
        with open(path, "wb") as f:
            f.write(raw)
        rows, _ = reader_extract(path, content_type)
        title = os.path.basename(urlparse(current).path) or domain
        extracted = "\n\n".join(f"[Page {n}]\n{txt}" for n, _m, txt in rows if txt)[:50000]

    return {
        "final_url": current,
        "domain": domain,
        "title": title[:300],
        "mime": content_type,
        "size": len(raw),
        "sha256": sha,
        "stored_name": stored_name,
        "extracted_text": extracted,
    }
