from typing import Any, Dict, List, Optional

from fastapi import Body, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from database import get_db
from models import Case, User, utcnow
from report import GREY, NAVY, RED, Report, TEAL, fonts_ready
from services.llm.ai_client import ai_ready, verify_gemini_connectivity
from services.outcome_insights.models import (
    AnalysisContradiction,
    AnalysisPrecedent,
    AnalysisRecommendation,
    AnalysisRequirementResult,
    AnalysisSuccessPattern,
    CaseAnalysis,
    PrecedentJudgment,
)
from services.outcome_insights.pipeline import DISCLAIMER
from services.outcome_insights.templates_seed import seed_evidence_templates
from services.outcome_insights.worker import enqueue_analysis, start_worker


class NotesUpdateIn(BaseModel):
    lawyer_notes: str = ""


class StartOutcomeIn(BaseModel):
    selected_precedent_ids: Optional[List[int]] = None
    retry_analysis_id: Optional[int] = None


def _require_case_lawyer(db: Session, m, case_id: int, user: User):
    c = db.get(Case, case_id)
    if c is None:
        raise HTTPException(status_code=404, detail="Case not found")
    side = m.side_of(db, c.id, user.id)
    if side is None:
        raise HTTPException(status_code=403, detail="You are not counsel in this case")
    return c, side


def _require_analysis_lawyer(db: Session, m, analysis_id: int, user: User):
    a = db.get(CaseAnalysis, analysis_id)
    if a is None:
        raise HTTPException(status_code=404, detail="Analysis not found")
    c, side = _require_case_lawyer(db, m, a.case_id, user)
    if a.side != side:
        raise HTTPException(status_code=403, detail="This analysis belongs to the opposing side")
    return a, c, side


def _ts(dt) -> int:
    return int(dt.timestamp() * 1000) if dt else 0


def _serialize_summary_item(a: CaseAnalysis) -> Dict[str, Any]:
    return {
        "id": a.id,
        "case_id": a.case_id,
        "requested_by": a.requested_by,
        "side": a.side,
        "status": a.status,
        "current_step": a.current_step,
        "progress_percent": a.progress_percent,
        "error_message": a.error_message,
        "overall_score": a.overall_score,
        "band": a.band,
        "confidence": a.confidence,
        "readiness": a.readiness,
        "is_stale": a.is_stale,
        "ai_provider": a.ai_provider,
        "ai_model": a.ai_model,
        "created_at": _ts(a.created_at),
        "completed_at": _ts(a.completed_at),
    }


def _serialize_full(db: Session, a: CaseAnalysis) -> Dict[str, Any]:
    reqs = list(
        db.scalars(
            select(AnalysisRequirementResult)
            .where(AnalysisRequirementResult.analysis_id == a.id)
            .order_by(AnalysisRequirementResult.id.asc())
        )
    )
    cons = list(
        db.scalars(
            select(AnalysisContradiction)
            .where(AnalysisContradiction.analysis_id == a.id)
            .order_by(AnalysisContradiction.id.asc())
        )
    )
    precs = list(
        db.execute(
            select(AnalysisPrecedent, PrecedentJudgment)
            .join(PrecedentJudgment, AnalysisPrecedent.precedent_judgment_id == PrecedentJudgment.id)
            .where(AnalysisPrecedent.analysis_id == a.id)
            .order_by(AnalysisPrecedent.similarity_score.desc())
        )
    )
    pats = list(
        db.scalars(
            select(AnalysisSuccessPattern)
            .where(AnalysisSuccessPattern.analysis_id == a.id)
            .order_by(AnalysisSuccessPattern.id.asc())
        )
    )
    recs = list(
        db.scalars(
            select(AnalysisRecommendation)
            .where(AnalysisRecommendation.analysis_id == a.id)
            .order_by(AnalysisRecommendation.id.asc())
        )
    )

    snap = a.input_snapshot or {}
    return {
        **_serialize_summary_item(a),
        "scoring_version": a.scoring_version,
        "input_snapshot": snap,
        "document_analyses": snap.get("document_analyses", []),
        "saved_precedents_summary": snap.get("saved_precedents_summary", {}),
        "similar_court_cases": snap.get("similar_court_cases", []),
        "argument_comparison": snap.get("argument_comparison", {}),
        "risk_assessment": snap.get("risk_assessment", {}),
        "mentioned_but_not_uploaded": snap.get("mentioned_but_not_uploaded", []),
        "future_evidence_recommendations": snap.get("future_evidence_recommendations", []),
        "outcome_assessment_by_relief": snap.get("outcome_assessment_by_relief", {}),
        "version_number": snap.get("version_number", 1),
        "changes_from_previous": snap.get("changes_from_previous", {}),
        "sub_scores": a.sub_scores or {},
        "case_overview": a.case_overview or "",
        "strengths": a.strengths or [],
        "weaknesses": a.weaknesses or [],
        "outcome_scenarios": a.outcome_scenarios or [],
        "precedent_status_note": a.precedent_status_note or "",
        "lawyer_notes": a.lawyer_notes or "",
        "disclaimer": DISCLAIMER,
        "requirements": [
            {
                "id": r.id,
                "template_requirement_id": r.template_requirement_id,
                "issue_title": r.issue_title,
                "requirement_description": r.requirement_description,
                "legal_basis": r.legal_basis,
                "importance": r.importance,
                "status": r.status,
                "reason": r.reason,
                "source_document_id": r.source_document_id,
                "source_document_name": r.source_document_name,
                "page_ref": r.page_ref,
                "paragraph_ref": r.paragraph_ref,
                "quoted_passage": r.quoted_passage,
                "reliability_note": r.reliability_note,
            }
            for r in reqs
        ],
        "contradictions": [
            {
                "id": c.id,
                "description": c.description,
                "severity": c.severity,
                "doc_a_id": c.doc_a_id,
                "doc_a_name": c.doc_a_name,
                "ref_a": c.ref_a,
                "doc_b_id": c.doc_b_id,
                "doc_b_name": c.doc_b_name,
                "ref_b": c.ref_b,
            }
            for c in cons
        ],
        "precedents": [
            {
                "id": ap.id,
                "precedent_judgment_id": pj.id,
                "source": pj.source,
                "source_doc_id": pj.source_doc_id,
                "title": pj.title,
                "court": pj.court,
                "decision_date": pj.decision_date,
                "citation": pj.citation,
                "url": pj.url,
                "similarity_score": ap.similarity_score,
                "similarity_reason": ap.similarity_reason,
                "relevance_type": ap.relevance_type,
                "outcome": ap.outcome,
                "relief": ap.relief,
                "deciding_factors": ap.deciding_factors or [],
                "similar_facts": ap.similar_facts or [],
                "different_facts": ap.different_facts or [],
                "similar_issues": ap.similar_issues or [],
                "different_issues": ap.different_issues or [],
                "evidence_relied": ap.evidence_relied or [],
                "evidence_lacking": ap.evidence_lacking or [],
                "statutory_provisions": ap.statutory_provisions or [],
                "applicability_note": ap.applicability_note,
            }
            for ap, pj in precs
        ],
        "success_patterns": [
            {
                "id": p.id,
                "factor": p.factor,
                "present_in_success_count": p.present_in_success_count,
                "present_in_failure_count": p.present_in_failure_count,
                "sample_size": p.sample_size,
                "present_in_current_case": p.present_in_current_case,
                "explanation": p.explanation,
            }
            for p in pats
        ],
        "recommendations": [
            {
                "id": rec.id,
                "priority": rec.priority,
                "rec_type": rec.rec_type,
                "title": rec.title,
                "text": rec.text,
                "possible_source": rec.possible_source,
                "basis_reference": rec.basis_reference or {},
            }
            for rec in recs
        ],
    }


def _build_outcome_pdf(c: Case, full: Dict[str, Any]) -> bytes:
    pdf = Report(c.case_no or f"Draft #{c.id}", c.title, fonts_ready())
    pdf.add_page()
    pdf.h1(f"Predictive Legal Intelligence: {c.title}")
    pdf.small(
        f"Case Type: {c.case_type} | Court: {c.court} | Side Analysed: "
        f"{'Claimant / Plaintiff' if full['side'] == 'claimant' else 'Respondent / Defendant'}"
    )
    pdf.body(full["disclaimer"], 9, RED)

    score_txt = f"{full['overall_score']}/100" if full["overall_score"] is not None else "Insufficient Data"
    pdf.h2(f"Overall Assessment: {full['band']} ({score_txt})")
    pdf.indent(
        f"Confidence: {full['confidence']} | Next-Stage Readiness: {full['readiness']} | "
        f"Stale: {'Yes (new documents uploaded)' if full['is_stale'] else 'No'}",
        9.5,
        NAVY,
        "B",
    )
    if full["case_overview"]:
        pdf.body(full["case_overview"], 9.5)

    if full["sub_scores"]:
        pdf.h2("Sub-Score Breakdown")
        for key, val in full["sub_scores"].items():
            if isinstance(val, dict):
                pdf.indent(
                    f"{key.replace('_', ' ').title()}: {val.get('score', 0)}/100 (weight {val.get('weight', 0)}) — {val.get('explanation', '')}",
                    9.5,
                    NAVY,
                )

    if full["requirements"]:
        pdf.h2(f"Evidence Sufficiency Checklist ({len(full['requirements'])})")
        for r in full["requirements"]:
            pdf.keep(22)
            pdf.h3(f"[{r['status']}] {r['issue_title']} ({r['importance']})")
            if r["legal_basis"]:
                pdf.indent(f"Legal basis: {r['legal_basis']}", 9, GREY)
            pdf.indent(r["reason"], 9.5)
            if r["source_document_name"]:
                ref = ", ".join(x for x in [r["source_document_name"], r["page_ref"], r["paragraph_ref"]] if x)
                pdf.indent(f"Source: {ref}", 8.5, TEAL)

    if full["contradictions"]:
        pdf.h2(f"Potential Inconsistencies ({len(full['contradictions'])})")
        for con in full["contradictions"]:
            pdf.indent(f"[{con['severity'].upper()}] {con['description']}", 9.5, RED)

    if full["precedents"]:
        pdf.h2(f"Similar Historical Judgments ({len(full['precedents'])})")
        for pr in full["precedents"]:
            pdf.keep(24)
            pdf.h3(f"{pr['title']} ({pr['outcome']})")
            meta = " · ".join(x for x in [pr["court"], pr["decision_date"], pr["citation"]] if x)
            if meta:
                pdf.indent(meta, 9, GREY)
            pdf.indent(f"Similarity: {int(pr['similarity_score'] * 100)}% — {pr['similarity_reason']}", 9.5)
            for df in pr.get("deciding_factors", [])[:4]:
                pdf.indent(f"- {df.get('factor', '')} (Ref: {df.get('paragraph_ref', '')})", 9, TEAL)

    if full["recommendations"]:
        pdf.h2("Strategic Recommendations & Next Actions")
        for rec in full["recommendations"]:
            pdf.indent(f"[{rec['priority'].upper()} · {rec['rec_type']}] {rec['title']}: {rec['text']}", 9.5)

    if full["lawyer_notes"]:
        pdf.h2("Lawyer Private Working Notes")
        pdf.body(full["lawyer_notes"], 9.5, NAVY)

    return bytes(pdf.output())


def install_outcome_insights(app, m) -> None:
    try:
        from database import SessionLocal

        db = SessionLocal()
        try:
            seed_evidence_templates(db)
        finally:
            db.close()
        start_worker()
    except Exception:
        pass

    @app.get("/api/ai/health")
    @app.get("/ai/health")
    def ai_health(user: User = Depends(m.approved_user)):
        return verify_gemini_connectivity()

    @app.post("/api/cases/{case_id}/outcome-analysis")
    @app.post("/api/cases/{case_id}/outcome-insights/analyse")
    @app.post("/cases/{case_id}/outcome-analysis")
    def start_outcome_analysis(
        case_id: int,
        body: Optional[StartOutcomeIn] = Body(default=None),
        user: User = Depends(m.lawyer_user),
        db: Session = Depends(get_db),
    ):
        c, side = _require_case_lawyer(db, m, case_id, user)
        ok, msg = ai_ready()
        if not ok:
            raise HTTPException(status_code=503, detail=msg)

        existing = db.scalar(
            select(CaseAnalysis)
            .where(
                CaseAnalysis.case_id == c.id,
                CaseAnalysis.side == side,
                CaseAnalysis.status.in_(["QUEUED", "RUNNING"]),
            )
            .order_by(CaseAnalysis.id.desc())
        )
        if existing is not None:
            return {"analysis_id": existing.id, "status": existing.status, "duplicate": True}

        snap = {}
        if body and body.selected_precedent_ids is not None:
            snap["selected_precedent_ids"] = body.selected_precedent_ids

        if body and body.retry_analysis_id:
            retry_job = db.get(CaseAnalysis, body.retry_analysis_id)
            if retry_job is not None and retry_job.case_id == c.id and retry_job.side == side and retry_job.status == "FAILED":
                retry_job.status = "QUEUED"
                retry_job.current_step = "Re-queued for retry"
                retry_job.progress_percent = 0
                retry_job.error_message = ""
                if snap:
                    retry_job.input_snapshot = snap
                m.audit(db, user.id, "outcome_analysis_retried", f"Case #{c.id} analysis #{retry_job.id} ({side})")
                db.commit()
                enqueue_analysis(retry_job.id)
                return {"analysis_id": retry_job.id, "status": retry_job.status, "duplicate": False}

        job = CaseAnalysis(
            case_id=c.id,
            requested_by=user.id,
            side=side,
            status="QUEUED",
            current_step="Queued",
            progress_percent=0,
            input_snapshot=snap,
        )
        db.add(job)
        db.commit()
        db.refresh(job)
        m.audit(db, user.id, "outcome_analysis_requested", f"Case #{c.id} analysis #{job.id} ({side})")
        db.commit()
        enqueue_analysis(job.id)
        return {"analysis_id": job.id, "status": job.status, "duplicate": False}

    @app.get("/api/outcome-analysis/{analysis_id}/status")
    @app.get("/outcome-analysis/{analysis_id}/status")
    def get_outcome_analysis_status(
        analysis_id: int,
        user: User = Depends(m.lawyer_user),
        db: Session = Depends(get_db),
    ):
        a, _c, _side = _require_analysis_lawyer(db, m, analysis_id, user)
        return {
            "analysis_id": a.id,
            "case_id": a.case_id,
            "status": a.status,
            "current_step": a.current_step,
            "progress_percent": a.progress_percent,
            "error_message": a.error_message,
        }

    @app.get("/api/outcome-analysis/{analysis_id}")
    @app.get("/outcome-analysis/{analysis_id}")
    def get_outcome_analysis(
        analysis_id: int,
        user: User = Depends(m.lawyer_user),
        db: Session = Depends(get_db),
    ):
        a, _c, _side = _require_analysis_lawyer(db, m, analysis_id, user)
        return _serialize_full(db, a)

    @app.patch("/api/outcome-analysis/{analysis_id}/notes")
    @app.patch("/outcome-analysis/{analysis_id}/notes")
    def update_outcome_analysis_notes(
        analysis_id: int,
        body: NotesUpdateIn,
        user: User = Depends(m.lawyer_user),
        db: Session = Depends(get_db),
    ):
        a, _c, _side = _require_analysis_lawyer(db, m, analysis_id, user)
        a.lawyer_notes = body.lawyer_notes[:15000]
        a.updated_at = utcnow()
        m.audit(db, user.id, "outcome_analysis_notes_updated", f"Analysis #{a.id}")
        db.commit()
        return {"id": a.id, "lawyer_notes": a.lawyer_notes}

    @app.get("/api/cases/{case_id}/outcome-analysis")
    @app.get("/api/cases/{case_id}/outcome-insights/history")
    @app.get("/cases/{case_id}/outcome-analysis")
    def list_outcome_analyses(
        case_id: int,
        user: User = Depends(m.lawyer_user),
        db: Session = Depends(get_db),
    ):
        c, side = _require_case_lawyer(db, m, case_id, user)
        rows = list(
            db.scalars(
                select(CaseAnalysis)
                .where(CaseAnalysis.case_id == c.id, CaseAnalysis.side == side)
                .order_by(CaseAnalysis.id.desc())
            )
        )
        return {"items": [_serialize_summary_item(r) for r in rows]}

    @app.get("/api/cases/{case_id}/outcome-analysis/latest")
    @app.get("/api/cases/{case_id}/outcome-insights/latest")
    @app.get("/cases/{case_id}/outcome-analysis/latest")
    def get_latest_outcome_analysis(
        case_id: int,
        user: User = Depends(m.lawyer_user),
        db: Session = Depends(get_db),
    ):
        c, side = _require_case_lawyer(db, m, case_id, user)
        latest = db.scalar(
            select(CaseAnalysis)
            .where(CaseAnalysis.case_id == c.id, CaseAnalysis.side == side, CaseAnalysis.status == "COMPLETED")
            .order_by(CaseAnalysis.id.desc())
        )
        if latest is None:
            return {"analysis": None}
        return {"analysis": _serialize_full(db, latest)}

    @app.get("/api/outcome-analysis/{analysis_id}/pdf")
    @app.get("/outcome-analysis/{analysis_id}/pdf")
    def export_outcome_analysis_pdf(
        analysis_id: int,
        user: User = Depends(m.lawyer_user),
        db: Session = Depends(get_db),
    ):
        a, c, _side = _require_analysis_lawyer(db, m, analysis_id, user)
        if a.status != "COMPLETED":
            raise HTTPException(status_code=400, detail="Analysis is not completed yet")
        full = _serialize_full(db, a)
        pdf_bytes = _build_outcome_pdf(c, full)
        m.audit(db, user.id, "outcome_analysis_pdf_exported", f"Case #{c.id} analysis #{a.id}")
        db.commit()
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="courtease_outcome_insights_{c.id}_{a.id}.pdf"'},
        )
