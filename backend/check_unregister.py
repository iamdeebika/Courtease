import sys
import time

import httpx
from sqlalchemy import func, select

from database import SessionLocal
from push import DeviceToken

client = httpx.Client(base_url="http://127.0.0.1:8000", timeout=60)
results = []
stamp = time.strftime("%m%d%H%M%S")


def check(name, ok, detail=""):
    results.append(bool(ok))
    line = ("PASS  " if ok else "FAIL  ") + name
    if not ok and detail != "":
        line += "   -> " + str(detail)[:240]
    print(line)


def rows(token):
    db = SessionLocal()
    n = db.scalar(select(func.count()).select_from(DeviceToken).where(DeviceToken.token == token))
    db.close()
    return n


r = client.post("/auth/login", json={"email": "lawyer1@courtease.in", "password": "Lawyer#2026"})
if r.status_code != 200:
    sys.exit("Could not sign in as lawyer1: %s" % r.status_code)
h = {"Authorization": "Bearer " + r.json()["access_token"]}
a = "unreg-a-%s-" % stamp + "a" * 60
b = "unreg-b-%s-" % stamp + "b" * 60
check("Phone A registered", client.post("/devices/register", headers=h, json={"token": a}).status_code == 200 and rows(a) == 1)
check("Phone B registered", client.post("/devices/register", headers=h, json={"token": b}).status_code == 200 and rows(b) == 1)
r = client.post("/devices/unregister", json={"token": "no-such-token-" + stamp + "z" * 60})
check("An unknown token is answered like any other", r.status_code == 200, r.text)
check("An unknown token removes nothing", rows(a) == 1 and rows(b) == 1)
r = client.post("/devices/unregister", json={"token": a})
check("Phone A is removed without a login", r.status_code == 200 and rows(a) == 0, r.text)
check("Phone B is not touched", rows(b) == 1)
check("The answer holds nothing but a message", set(r.json().keys()) == {"message"}, r.text)
r = client.post("/devices/unregister", json={"token": a})
check("Removing it again gives the same answer", r.status_code == 200, r.text)
client.post("/devices/unregister", json={"token": b})
check("The test entries were removed", rows(a) == 0 and rows(b) == 0)
print()
print("PASS %d   FAIL %d" % (sum(results), len(results) - sum(results)))
sys.exit(0 if all(results) else 1)
