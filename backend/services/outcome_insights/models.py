from datetime import datetime
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.mysql import LONGTEXT
from sqlalchemy.orm import Mapped, mapped_column

from database import Base
from models import utcnow


class EvidenceRequirementTemplate(Base):
    __tablename__ = "evidence_requirement_templates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    case_type: Mapped[str] = mapped_column(String(80), index=True)
    issue_key: Mapped[str] = mapped_column(String(60))
    issue_title: Mapped[str] = mapped_column(String(200))
    requirement_description: Mapped[str] = mapped_column(Text)
    legal_basis: Mapped[str] = mapped_column(String(255), default="")
    importance: Mapped[str] = mapped_column(String(20), default="important")  # critical, important, supporting
    typical_documents: Mapped[list] = mapped_column(JSON, default=list)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class PrecedentJudgment(Base):
    __tablename__ = "precedent_judgments"
    __table_args__ = (UniqueConstraint("source", "source_doc_id", name="uq_precedent_source_doc"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    source: Mapped[str] = mapped_column(String(40), default="kanoon.dev")
    source_doc_id: Mapped[str] = mapped_column(String(80), index=True)
    title: Mapped[str] = mapped_column(String(300))
    court: Mapped[str] = mapped_column(String(120), default="")
    decision_date: Mapped[str] = mapped_column(String(40), default="")
    citation: Mapped[str] = mapped_column(String(120), default="")
    url: Mapped[str] = mapped_column(String(600), default="")
    full_text: Mapped[str] = mapped_column(Text().with_variant(LONGTEXT, "mysql"), default="")
    fetched_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class CaseAnalysis(Base):
    __tablename__ = "case_analyses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    case_id: Mapped[int] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), index=True)
    requested_by: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    side: Mapped[str] = mapped_column(String(20))  # claimant / respondent
    status: Mapped[str] = mapped_column(String(20), default="QUEUED", index=True)  # QUEUED, RUNNING, COMPLETED, FAILED
    current_step: Mapped[str] = mapped_column(String(120), default="Queued")
    progress_percent: Mapped[int] = mapped_column(Integer, default=0)
    error_message: Mapped[str] = mapped_column(Text, default="")
    input_snapshot: Mapped[dict] = mapped_column(JSON, default=dict)
    overall_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    band: Mapped[str] = mapped_column(String(30), default="INSUFFICIENT_DATA")  # STRONG, MODERATE, WEAK, INSUFFICIENT_DATA
    confidence: Mapped[str] = mapped_column(String(20), default="LOW")  # HIGH, MEDIUM, LOW
    readiness: Mapped[str] = mapped_column(String(30), default="INSUFFICIENT_DATA")  # READY, READY_WITH_GAPS, NOT_READY, INSUFFICIENT_DATA
    sub_scores: Mapped[dict] = mapped_column(JSON, default=dict)
    case_overview: Mapped[str] = mapped_column(Text, default="")
    strengths: Mapped[list] = mapped_column(JSON, default=list)
    weaknesses: Mapped[list] = mapped_column(JSON, default=list)
    outcome_scenarios: Mapped[list] = mapped_column(JSON, default=list)
    precedent_status_note: Mapped[str] = mapped_column(Text, default="")
    lawyer_notes: Mapped[str] = mapped_column(Text, default="")
    scoring_version: Mapped[str] = mapped_column(String(20), default="1.0.0")
    is_stale: Mapped[bool] = mapped_column(Boolean, default=False)
    ai_provider: Mapped[str] = mapped_column(String(40), default="")
    ai_model: Mapped[str] = mapped_column(String(80), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class AnalysisRequirementResult(Base):
    __tablename__ = "analysis_requirement_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    analysis_id: Mapped[int] = mapped_column(ForeignKey("case_analyses.id", ondelete="CASCADE"), index=True)
    template_requirement_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("evidence_requirement_templates.id", ondelete="SET NULL"), nullable=True
    )
    issue_title: Mapped[str] = mapped_column(String(200))
    requirement_description: Mapped[str] = mapped_column(Text)
    legal_basis: Mapped[str] = mapped_column(String(255), default="")
    importance: Mapped[str] = mapped_column(String(20), default="important")
    status: Mapped[str] = mapped_column(String(30), default="MISSING")  # SATISFIED, PARTIALLY_SATISFIED, MISSING, CONTRADICTED
    reason: Mapped[str] = mapped_column(Text, default="")
    source_document_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    source_document_name: Mapped[str] = mapped_column(String(255), default="")
    page_ref: Mapped[str] = mapped_column(String(60), default="")
    paragraph_ref: Mapped[str] = mapped_column(String(60), default="")
    quoted_passage: Mapped[str] = mapped_column(Text, default="")
    reliability_note: Mapped[str] = mapped_column(String(255), default="")


class AnalysisContradiction(Base):
    __tablename__ = "analysis_contradictions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    analysis_id: Mapped[int] = mapped_column(ForeignKey("case_analyses.id", ondelete="CASCADE"), index=True)
    description: Mapped[str] = mapped_column(Text)
    severity: Mapped[str] = mapped_column(String(20), default="medium")  # high, medium, low
    doc_a_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    doc_a_name: Mapped[str] = mapped_column(String(255), default="")
    ref_a: Mapped[str] = mapped_column(String(120), default="")
    doc_b_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    doc_b_name: Mapped[str] = mapped_column(String(255), default="")
    ref_b: Mapped[str] = mapped_column(String(120), default="")


class AnalysisPrecedent(Base):
    __tablename__ = "analysis_precedents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    analysis_id: Mapped[int] = mapped_column(ForeignKey("case_analyses.id", ondelete="CASCADE"), index=True)
    precedent_judgment_id: Mapped[int] = mapped_column(ForeignKey("precedent_judgments.id", ondelete="CASCADE"), index=True)
    similarity_score: Mapped[float] = mapped_column(Float, default=0.0)
    similarity_reason: Mapped[str] = mapped_column(Text, default="")
    relevance_type: Mapped[str] = mapped_column(String(30), default="persuasive")  # binding, persuasive, distinguishable
    outcome: Mapped[str] = mapped_column(String(20), default="UNCLEAR")  # PLAINTIFF, DEFENDANT, PARTLY, REMANDED, UNCLEAR
    relief: Mapped[str] = mapped_column(Text, default="")
    deciding_factors: Mapped[list] = mapped_column(JSON, default=list)
    similar_facts: Mapped[list] = mapped_column(JSON, default=list)
    different_facts: Mapped[list] = mapped_column(JSON, default=list)
    similar_issues: Mapped[list] = mapped_column(JSON, default=list)
    different_issues: Mapped[list] = mapped_column(JSON, default=list)
    evidence_relied: Mapped[list] = mapped_column(JSON, default=list)
    evidence_lacking: Mapped[list] = mapped_column(JSON, default=list)
    statutory_provisions: Mapped[list] = mapped_column(JSON, default=list)
    applicability_note: Mapped[str] = mapped_column(Text, default="")


class AnalysisSuccessPattern(Base):
    __tablename__ = "analysis_success_patterns"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    analysis_id: Mapped[int] = mapped_column(ForeignKey("case_analyses.id", ondelete="CASCADE"), index=True)
    factor: Mapped[str] = mapped_column(String(300))
    present_in_success_count: Mapped[int] = mapped_column(Integer, default=0)
    present_in_failure_count: Mapped[int] = mapped_column(Integer, default=0)
    sample_size: Mapped[int] = mapped_column(Integer, default=0)
    present_in_current_case: Mapped[bool] = mapped_column(Boolean, default=False)
    explanation: Mapped[str] = mapped_column(Text, default="")


class AnalysisRecommendation(Base):
    __tablename__ = "analysis_recommendations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    analysis_id: Mapped[int] = mapped_column(ForeignKey("case_analyses.id", ondelete="CASCADE"), index=True)
    priority: Mapped[str] = mapped_column(String(20), default="medium")  # high, medium, low
    rec_type: Mapped[str] = mapped_column(String(30), default="EVIDENCE")  # EVIDENCE, CONTRADICTION, ARGUMENT, OPPOSING_ARGUMENT, PROCEDURAL
    title: Mapped[str] = mapped_column(String(255), default="")
    text: Mapped[str] = mapped_column(Text)
    possible_source: Mapped[str] = mapped_column(String(255), default="")
    basis_reference: Mapped[dict] = mapped_column(JSON, default=dict)
