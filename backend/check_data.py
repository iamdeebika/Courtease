import os
import sys

from sqlalchemy import inspect, select, text

from database import SessionLocal, engine
from models import Case, CaseCounsel, Document, User

try:
    from b3 import UPLOAD_DIR
except Exception:
    UPLOAD_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads")

levels = []


def say(level, message):
    levels.append(level)
    print("%-5s %s" % (level, message))


def listing(items):
    return ", ".join(str(i) for i in items[:6]) + (" ..." if len(items) > 6 else "")


def rule(bad, ok_text, bad_text, level="FAIL"):
    if bad:
        say(level, "%s: %s" % (bad_text, listing(bad)))
    else:
        say("PASS", ok_text)


PARENTS = {
    "case_id": "cases", "user_id": "users", "document_id": "documents", "judge_id": "users",
    "assignee_id": "users", "invited_by": "users", "uploaded_by": "users",
}
insp = inspect(engine)
names = set(insp.get_table_names())

print("Links between tables:")
checked = 0
orphans = 0
with engine.connect() as conn:
    for table in sorted(names):
        for col in [c["name"] for c in insp.get_columns(table)]:
            parent = PARENTS.get(col)
            if parent is None or parent not in names or parent == table:
                continue
            checked += 1
            sql = (
                "SELECT COUNT(*) FROM `%s` x WHERE x.`%s` IS NOT NULL AND x.`%s` <> 0 "
                "AND NOT EXISTS (SELECT 1 FROM `%s` p WHERE p.id = x.`%s`)" % (table, col, col, parent, col)
            )
            n = conn.execute(text(sql)).scalar()
            if n:
                orphans += n
                say("FAIL", "%s.%s: %d row(s) point to a missing %s row" % (table, col, n, parent))
if checked == 0:
    say("WARN", "No table links were found to check. The table names may differ from what I assumed")
elif orphans == 0:
    say("PASS", "All %d links between tables point to rows that exist" % checked)

db = SessionLocal()
cases = list(db.scalars(select(Case)))
counsel = list(db.scalars(select(CaseCounsel)))
docs = list(db.scalars(select(Document)))
users = list(db.scalars(select(User)))
prints = None
try:
    from integrity import DocFingerprint
    prints = {getattr(f, "document_id") for f in db.scalars(select(DocFingerprint))}
except Exception:
    prints = None
db.close()

print()
print("Case rules:")
after = ("filed", "registered", "allocated", "notice", "pleadings", "review", "judgment", "closed")


def need(attr, label, statuses, ok_text, bad_text):
    if not hasattr(Case, attr):
        say("WARN", "The cases table has no %s column, so the %s check was skipped" % (attr, label))
        return
    rule([c.id for c in cases if c.status in statuses and not getattr(c, attr)], ok_text, bad_text)


need("filed_at", "filing date", after, "Every filed case has a filing date", "Filed cases without a filing date")
need("case_no", "case number", after[1:], "Every registered case has a case number", "Registered cases without a case number")
need("judge_id", "judge", ("allocated", "notice", "pleadings", "review", "judgment"), "Every allocated case has a judge", "Allocated cases without a judge")
need("case_code", "notice code", ("notice",), "Every case at notice has a code", "Notice cases without a code")
need("response_due", "response date", ("notice",), "Every case at notice has a response date", "Notice cases without a response date")
lead = {}
for t in counsel:
    if t.side == "claimant" and t.position == 0:
        lead[t.case_id] = lead.get(t.case_id, 0) + 1
rule([c.id for c in cases if lead.get(c.id, 0) != 1], "Every case has exactly one claimant lead advocate", "Cases without exactly one claimant lead advocate")

print()
print("Users and documents:")
rule([u.id for u in users if u.status == "approved" and u.role in ("lawyer", "judge") and not u.registry_id], "Every approved lawyer and judge has a registry ID", "Approved users without a registry ID", "WARN")
rule([u.id for u in users if u.status == "approved" and u.role == "judge" and not (u.court and u.courtroom)], "Every approved judge has a court and courtroom", "Approved judges without a court or courtroom", "WARN")
missing = [d.id for d in docs if d.stored_name and not os.path.isfile(os.path.join(UPLOAD_DIR, d.stored_name))]
rule(missing, "Every document's file is on disk", "Documents whose file is missing")
if prints is None:
    say("WARN", "The fingerprint table could not be read, so that check was skipped")
else:
    rule([d.id for d in docs if d.stored_name and d.id not in prints], "Every document has an integrity fingerprint", "Documents without a fingerprint", "WARN")
known = {d.stored_name for d in docs if d.stored_name}
stray = [n for n in os.listdir(UPLOAD_DIR) if n not in known] if os.path.isdir(UPLOAD_DIR) else []
rule(stray, "No stray files in the uploads folder", "Files in uploads that no document uses", "WARN")

print()
print("PASS %d   WARN %d   FAIL %d" % (levels.count("PASS"), levels.count("WARN"), levels.count("FAIL")))
sys.exit(1 if "FAIL" in levels else 0)
