import os
from typing import Any, Dict, List, Optional

SCORING_VERSION = "1.0.0"

IMPORTANCE_WEIGHTS = {
    "critical": 3.0,
    "important": 2.0,
    "supporting": 1.0,
}

STATUS_CREDIT = {
    "SATISFIED": 1.0,
    "PARTIALLY_SATISFIED": 0.5,
    "MISSING": 0.0,
    "CONTRADICTED": 0.0,
}

SEVERITY_PENALTY = {
    "high": 20.0,
    "medium": 12.0,
    "low": 5.0,
}


def get_scoring_config() -> Dict[str, Any]:
    def _f(name: str, default: float) -> float:
        try:
            return float(os.getenv(name, str(default)))
        except ValueError:
            return default

    def _i(name: str, default: int) -> int:
        try:
            return int(os.getenv(name, str(default)))
        except ValueError:
            return default

    w_ev = _f("SCORING_WEIGHT_EVIDENCE", 0.40)
    w_pr = _f("SCORING_WEIGHT_PRECEDENT", 0.25)
    w_co = _f("SCORING_WEIGHT_CONSISTENCY", 0.20)
    w_rd = _f("SCORING_WEIGHT_PROCEDURAL", 0.15)
    total = w_ev + w_pr + w_co + w_rd
    if total <= 0:
        w_ev, w_pr, w_co, w_rd = 0.40, 0.25, 0.20, 0.15
        total = 1.0
    return {
        "weights": {
            "evidence_coverage": round(w_ev / total, 4),
            "precedent_alignment": round(w_pr / total, 4),
            "consistency": round(w_co / total, 4),
            "procedural_readiness": round(w_rd / total, 4),
        },
        "min_precedents": _i("OUTCOME_MIN_PRECEDENTS", 3),
        "min_assessed_ratio": _f("OUTCOME_MIN_ASSESSED_RATIO", 0.50),
        "max_precedents": _i("OUTCOME_MAX_PRECEDENTS", 10),
    }


def enforce_source_grounding(req: Dict[str, Any]) -> Dict[str, Any]:
    """
    A requirement can only remain SATISFIED if a real source document ID AND
    a page/paragraph reference AND a non-empty quoted passage are present.
    Otherwise downgrade it deterministically in code.
    """
    out = dict(req)
    status = str(out.get("status", "MISSING")).upper()
    if status not in STATUS_CREDIT:
        status = "MISSING"
    has_doc = out.get("source_document_id") is not None
    has_ref = bool(str(out.get("page_ref") or "").strip() or str(out.get("paragraph_ref") or "").strip())
    has_quote = bool(str(out.get("quoted_passage") or "").strip())

    if status == "SATISFIED" and not (has_doc and has_ref and has_quote):
        reason = str(out.get("reason") or "").strip()
        if has_doc:
            out["status"] = "PARTIALLY_SATISFIED"
            note = "Auto-downgraded: missing verifiable page/paragraph reference or quoted passage."
        else:
            out["status"] = "MISSING"
            note = "Auto-downgraded: no verifiable supporting document reference returned."
        out["reason"] = f"{reason} [{note}]".strip() if reason else note
    else:
        out["status"] = status
    return out


def _clamp(val: float) -> float:
    return round(max(0.0, min(100.0, val)), 1)


def compute_case_score(
    side: str,
    requirements: List[Dict[str, Any]],
    contradictions: List[Dict[str, Any]],
    precedents: List[Dict[str, Any]],
    success_patterns: List[Dict[str, Any]],
    doc_types_present: List[str],
    total_docs: int,
    config: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Deterministic case strength scoring. The LLM never outputs the score or band.
    """
    cfg = config or get_scoring_config()
    weights = cfg["weights"]
    min_precedents = cfg["min_precedents"]
    min_assessed_ratio = cfg["min_assessed_ratio"]

    grounded_reqs = [enforce_source_grounding(r) for r in requirements]
    total_reqs = len(grounded_reqs)
    assessed_reqs = sum(1 for r in grounded_reqs if str(r.get("reason") or "").strip())
    assessed_ratio = (assessed_reqs / total_reqs) if total_reqs > 0 else 0.0

    # 1. Evidence coverage sub-score
    if total_reqs == 0:
        ev_score = 0.0
        ev_explanation = "No evidence requirements template matched this case type."
    else:
        w_sum = 0.0
        earned = 0.0
        missing_critical = 0
        contradicted_count = 0
        for r in grounded_reqs:
            imp = str(r.get("importance", "important")).lower()
            w = IMPORTANCE_WEIGHTS.get(imp, 2.0)
            st = r["status"]
            w_sum += w
            earned += w * STATUS_CREDIT.get(st, 0.0)
            if st == "MISSING" and imp == "critical":
                missing_critical += 1
            if st == "CONTRADICTED":
                contradicted_count += 1
        base_ev = (earned / w_sum) * 100.0 if w_sum > 0 else 0.0
        penalty = min(35.0, missing_critical * 12.0) + min(30.0, contradicted_count * 15.0)
        ev_score = _clamp(base_ev - penalty)
        satisfied_n = sum(1 for r in grounded_reqs if r["status"] == "SATISFIED")
        partial_n = sum(1 for r in grounded_reqs if r["status"] == "PARTIALLY_SATISFIED")
        ev_explanation = (
            f"{satisfied_n} of {total_reqs} requirements satisfied, {partial_n} partially satisfied; "
            f"{missing_critical} critical missing, {contradicted_count} contradicted."
        )

    # 2. Precedent alignment sub-score (for the lawyer's represented side)
    target_outcome = "PLAINTIFF" if side == "claimant" else "DEFENDANT"
    if not precedents:
        pr_score = 0.0
        pr_explanation = "No analysed historical precedents available."
    else:
        if success_patterns:
            relevant_patterns = [
                p for p in success_patterns
                if int(p.get("present_in_success_count", 0)) >= int(p.get("present_in_failure_count", 0))
            ]
            if relevant_patterns:
                matched = sum(1 for p in relevant_patterns if p.get("present_in_current_case"))
                pattern_ratio = matched / len(relevant_patterns)
            else:
                pattern_ratio = 0.5
        else:
            pattern_ratio = 0.5

        sim_total = 0.0
        aligned_sim = 0.0
        for pr in precedents:
            sim = max(0.1, float(pr.get("similarity_score") or 0.5))
            sim_total += sim
            out = str(pr.get("outcome", "UNCLEAR")).upper()
            if out == target_outcome:
                aligned_sim += sim
            elif out == "PARTLY":
                aligned_sim += 0.5 * sim
        outcome_ratio = (aligned_sim / sim_total) if sim_total > 0 else 0.5
        pr_score = _clamp((0.65 * pattern_ratio + 0.35 * outcome_ratio) * 100.0)
        pr_explanation = (
            f"Based on {len(precedents)} analysed precedents (similarity-weighted alignment for "
            f"{'plaintiff/claimant' if side == 'claimant' else 'defendant/respondent'})."
        )

    # 3. Consistency sub-score
    if not contradictions:
        co_score = 100.0
        co_explanation = "No material inconsistencies detected across the uploaded documents."
    else:
        c_penalty = sum(SEVERITY_PENALTY.get(str(c.get("severity", "medium")).lower(), 12.0) for c in contradictions)
        co_score = _clamp(100.0 - c_penalty)
        co_explanation = f"{len(contradictions)} potential inconsistency/inconsistencies flagged across documents."

    # 4. Procedural readiness sub-score
    norm_types = {str(dt).strip().lower() for dt in doc_types_present if dt}
    has_pleading = bool(
        norm_types & ({"plaint", "petition", "application"} if side == "claimant" else {"written_statement", "reply", "counter"})
    )
    has_primary_doc = bool(norm_types & {"agreement", "contract", "deed", "sale_deed", "evidence", "invoice", "receipt"})
    has_notice = bool(norm_types & {"notice", "legal_notice", "correspondence"})
    rd_points = 0.0
    if total_docs > 0:
        rd_points += 25.0
    if has_pleading:
        rd_points += 35.0
    if has_primary_doc:
        rd_points += 25.0
    if has_notice:
        rd_points += 15.0
    rd_score = _clamp(rd_points)
    rd_explanation = (
        f"Pleading present: {'yes' if has_pleading else 'no'}; "
        f"primary instrument/evidence: {'yes' if has_primary_doc else 'no'}; "
        f"notice/correspondence: {'yes' if has_notice else 'no'}."
    )

    sub_scores = {
        "evidence_coverage": {"score": ev_score, "weight": weights["evidence_coverage"], "explanation": ev_explanation},
        "precedent_alignment": {"score": pr_score, "weight": weights["precedent_alignment"], "explanation": pr_explanation},
        "consistency": {"score": co_score, "weight": weights["consistency"], "explanation": co_explanation},
        "procedural_readiness": {"score": rd_score, "weight": weights["procedural_readiness"], "explanation": rd_explanation},
    }

    # Confidence calculation
    reqs_with_refs = sum(1 for r in grounded_reqs if r.get("source_document_id") is not None)
    ref_ratio = (reqs_with_refs / total_reqs) if total_reqs > 0 else 0.0
    if len(precedents) >= 5 and ref_ratio >= 0.75 and total_docs >= 3:
        confidence = "HIGH"
    elif len(precedents) >= 3 and assessed_ratio >= 0.50:
        confidence = "MEDIUM"
    else:
        confidence = "LOW"

    # Insufficient data guard
    insufficient_reasons: List[str] = []
    if len(precedents) < min_precedents:
        insufficient_reasons.append(
            f"Only {len(precedents)} precedent(s) analysed (minimum {min_precedents} required)."
        )
    if assessed_ratio < min_assessed_ratio:
        insufficient_reasons.append(
            f"Only {int(assessed_ratio * 100)}% of evidence requirements could be assessed (minimum {int(min_assessed_ratio * 100)}% required)."
        )

    if insufficient_reasons:
        return {
            "overall_score": None,
            "band": "INSUFFICIENT_DATA",
            "confidence": confidence,
            "readiness": "INSUFFICIENT_DATA",
            "sub_scores": sub_scores,
            "insufficient_reasons": insufficient_reasons,
            "scoring_version": SCORING_VERSION,
        }

    overall = _clamp(
        ev_score * weights["evidence_coverage"]
        + pr_score * weights["precedent_alignment"]
        + co_score * weights["consistency"]
        + rd_score * weights["procedural_readiness"]
    )

    if overall >= 72.0:
        band = "STRONG"
    elif overall >= 45.0:
        band = "MODERATE"
    else:
        band = "WEAK"

    missing_critical = sum(
        1 for r in grounded_reqs if r["status"] == "MISSING" and str(r.get("importance", "")).lower() == "critical"
    )
    high_contradictions = sum(1 for c in contradictions if str(c.get("severity", "")).lower() == "high")

    if overall >= 70.0 and missing_critical == 0 and high_contradictions == 0:
        readiness = "READY"
    elif overall >= 45.0 and missing_critical <= 1:
        readiness = "READY_WITH_GAPS"
    else:
        readiness = "NOT_READY"

    return {
        "overall_score": overall,
        "band": band,
        "confidence": confidence,
        "readiness": readiness,
        "sub_scores": sub_scores,
        "insufficient_reasons": [],
        "scoring_version": SCORING_VERSION,
    }
