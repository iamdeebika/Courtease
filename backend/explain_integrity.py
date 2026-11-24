import datetime
import hashlib
import os
import re
import shutil
import sys

from sqlalchemy import select

from b3 import UPLOAD_DIR
from database import SessionLocal
from integrity import DocFingerprint
from models import Case, Document

HEX = re.compile(r"^[0-9a-f]{64}$")
FIX = "--fix" in sys.argv
HOME = os.path.expanduser("~")
ROOTS = [os.path.join(HOME, n) for n in ("Desktop", "Downloads", "Documents", "Pictures")]
SKIP = os.path.normcase(os.path.abspath(UPLOAD_DIR))
KEEP = os.path.join(os.path.dirname(os.path.abspath(UPLOAD_DIR)), "uploads_orphans")


def values(obj):
    return {c.key: getattr(obj, c.key) for c in obj.__table__.columns}


def sha(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def find_original(recorded):
    for root in ROOTS:
        for folder, dirs, files in os.walk(root):
            if os.path.normcase(os.path.abspath(folder)).startswith(SKIP):
                dirs[:] = []
                continue
            for name in files:
                if not name.lower().endswith((".pdf", ".jpg", ".jpeg", ".png")):
                    continue
                path = os.path.join(folder, name)
                try:
                    if 500 <= os.path.getsize(path) <= 25000000 and sha(path) == recorded:
                        return path
                except OSError:
                    continue
    return None


db = SessionLocal()
docs = {d.id: d for d in db.scalars(select(Document))}
bad = 0
for fp in db.scalars(select(DocFingerprint)):
    fv = values(fp)
    recorded = next((v for v in fv.values() if isinstance(v, str) and HEX.match(v)), None)
    d = docs.get(fv.get("document_id"))
    if d is None or recorded is None or not d.stored_name:
        continue
    path = os.path.join(UPLOAD_DIR, d.stored_name)
    if not os.path.isfile(path):
        continue
    now = sha(path)
    if now == recorded:
        continue
    bad += 1
    dv = values(d)
    case = db.get(Case, dv.get("case_id"))
    print("CHANGED FILE: document %s" % d.id)
    for k, v in dv.items():
        print("   %-14s %s" % (k, str(v)[:70]))
    print("   case           %s (%s)" % (case.title if case else "?", case.status if case else "?"))
    print("   recorded       %s" % recorded[:16])
    print("   now            %s" % now[:16])
    print("   file           %d bytes, last written %s" % (os.path.getsize(path), datetime.datetime.fromtimestamp(os.path.getmtime(path)).strftime("%d %b %Y %H:%M")))
    original = find_original(recorded)
    if original is None:
        print("   No file with the recorded fingerprint was found in Desktop, Downloads, Documents or Pictures.")
    elif FIX:
        os.makedirs(KEEP, exist_ok=True)
        shutil.copyfile(path, os.path.join(KEEP, d.stored_name + ".changed"))
        shutil.copyfile(original, path)
        print("   RESTORED from %s (the changed file was kept in uploads_orphans)" % original)
    else:
        print("   The original is at: %s" % original)
        print("   Run again with --fix to put it back.")
db.close()
if bad == 0:
    print("No changed files.")
