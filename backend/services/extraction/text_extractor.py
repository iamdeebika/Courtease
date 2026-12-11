import re
import xml.etree.ElementTree as ET
import zipfile
from typing import Any, Dict, List, Tuple

from reader import _extract as reader_extract

_PARA_RE = re.compile(r"^(?:(\d{1,4})\.\s+|\((\d{1,4})\)\s+|Para(?:graph)?\s+(\d{1,4})[:.\s]+)", re.I)
_DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"


def _extract_docx(path: str) -> str:
    """Extracts paragraph text from a .docx file without external dependencies."""
    with zipfile.ZipFile(path, "r") as zf:
        if "word/document.xml" not in zf.namelist():
            return ""
        root = ET.fromstring(zf.read("word/document.xml"))
    ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    paras: List[str] = []
    for p in root.iter(f"{ns}p"):
        texts = [t.text for t in p.iter(f"{ns}t") if t.text]
        line = "".join(texts).strip()
        if line:
            paras.append(line)
    return "\n\n".join(paras)


def extract_file_text(path: str, mime: str) -> Tuple[str, int, str, str]:
    if mime == _DOCX_MIME or path.lower().endswith(".docx"):
        try:
            txt = _extract_docx(path)
            if txt:
                return f"[Page 1]\n{txt}", 1, "docx", ""
            return "", 1, "none", "Empty DOCX document"
        except Exception as exc:
            return "", 1, "none", f"DOCX extraction failed: {exc}"[:255]
    rows, note = reader_extract(path, mime)
    methods = {m for _n, m, _t in rows}
    if "ocr" in methods and "text" in methods:
        method = "mixed"
    elif "ocr" in methods:
        method = "ocr"
    elif "text" in methods:
        method = "text"
    else:
        method = "none"
    text = "\n\n".join(f"[Page {n}]\n{txt}" for n, _m, txt in rows if txt).strip()
    return text, max(len(rows), 1), method, note[:255]


def build_paragraph_index(text: str) -> List[Dict[str, Any]]:
    entries: List[Dict[str, Any]] = []
    current_page = 1
    for block in re.split(r"\n\s*\n", text or ""):
        b = block.strip()
        if not b:
            continue
        pm = re.match(r"^\[Page\s+(\d+)\]\s*([\s\S]*)$", b)
        if pm:
            current_page = int(pm.group(1))
            b = pm.group(2).strip()
            if not b:
                continue
        for line in b.splitlines():
            ln = line.strip()
            if not ln:
                continue
            m = _PARA_RE.match(ln)
            para_no = next((g for g in (m.groups() if m else ()) if g), "")
            if para_no or len(entries) < 20:
                entries.append({"page": current_page, "paragraph": para_no or "", "excerpt": ln[:240]})
            if len(entries) >= 200:
                return entries
    return entries
