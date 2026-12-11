import queue
import threading
import time
from typing import Optional

from sqlalchemy import select, update

from database import SessionLocal
from services.outcome_insights.models import CaseAnalysis
from services.outcome_insights.pipeline import run_analysis_pipeline

_job_queue: "queue.Queue[int]" = queue.Queue()
_worker_started = False
_worker_lock = threading.Lock()


def enqueue_analysis(analysis_id: int) -> None:
    start_worker()
    _job_queue.put(analysis_id)


def recover_pending_jobs() -> int:
    """Re-queues any RUNNING or QUEUED jobs found in DB on server startup."""
    db = SessionLocal()
    try:
        db.execute(
            update(CaseAnalysis)
            .where(CaseAnalysis.status == "RUNNING")
            .values(status="QUEUED", current_step="Re-queued after server restart")
        )
        db.commit()
        pending_ids = list(
            db.scalars(
                select(CaseAnalysis.id)
                .where(CaseAnalysis.status == "QUEUED")
                .order_by(CaseAnalysis.id.asc())
            )
        )
        for aid in pending_ids:
            _job_queue.put(aid)
        return len(pending_ids)
    finally:
        db.close()


def _worker_loop() -> None:
    while True:
        try:
            aid: Optional[int] = _job_queue.get(timeout=5.0)
        except queue.Empty:
            continue
        db = SessionLocal()
        try:
            run_analysis_pipeline(db, aid)
        except Exception:
            pass
        finally:
            db.close()
            _job_queue.task_done()


def start_worker() -> None:
    global _worker_started
    with _worker_lock:
        if _worker_started:
            return
        _worker_started = True
        recover_pending_jobs()
        t = threading.Thread(target=_worker_loop, name="outcome-insights-worker", daemon=True)
        t.start()
