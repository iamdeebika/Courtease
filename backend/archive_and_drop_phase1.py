import json
import os
from datetime import datetime, timezone

from sqlalchemy import inspect, text

from database import engine

OBSOLETE_TABLES = [
    "hearing_preparation_notes",
    "judgment_summaries",
    "judgment_documents",
    "case_online_evidence",
    "online_research_results",
    "online_research_sources",
    "saved_precedents",
]


def main() -> None:
    archive_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data_archive")
    os.makedirs(archive_dir, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    out_path = os.path.join(archive_dir, f"phase1_archive_{stamp}.json")

    insp = inspect(engine)
    existing = set(insp.get_table_names())
    payload = {"archived_at_utc": stamp, "tables": {}}

    with engine.begin() as conn:
        for table in OBSOLETE_TABLES:
            if table not in existing:
                payload["tables"][table] = []
                continue
            rows = conn.execute(text(f"SELECT * FROM `{table}`")).mappings().all()
            payload["tables"][table] = [
                {k: (v.isoformat() if hasattr(v, "isoformat") else v) for k, v in dict(r).items()}
                for r in rows
            ]

        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, indent=2, ensure_ascii=False)
        print(f"Archived obsolete tables to {out_path}")

        for table in OBSOLETE_TABLES:
            if table in existing:
                conn.execute(text(f"DROP TABLE `{table}`"))
                print(f"Dropped table: {table}")


if __name__ == "__main__":
    main()
