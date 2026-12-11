import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from database import Base
from models import Case, CaseCounsel, Document, User
from reader import DocPage
from security import create_token, hash_secret
from services.outcome_insights.models import (
    AnalysisPrecedent,
    AnalysisRequirementResult,
    CaseAnalysis,
    EvidenceRequirementTemplate,
)
from services.outcome_insights.pipeline import mark_case_analyses_stale, run_analysis_pipeline
from services.outcome_insights.scoring import compute_case_score, enforce_source_grounding
from services.outcome_insights.templates_seed import seed_evidence_templates


class ScoringUnitTests(unittest.TestCase):
    def test_downgrade_requirement_without_source_refs(self):
        # Missing document id -> MISSING
        r1 = enforce_source_grounding({
            "status": "SATISFIED",
            "source_document_id": None,
            "page_ref": "Page 1",
            "quoted_passage": "Agreed to sell.",
            "reason": "Looks good",
        })
        self.assertEqual(r1["status"], "MISSING")

        # Has document id but missing page/paragraph ref -> PARTIALLY_SATISFIED
        r2 = enforce_source_grounding({
            "status": "SATISFIED",
            "source_document_id": 10,
            "page_ref": "",
            "paragraph_ref": "",
            "quoted_passage": "Agreed to sell.",
            "reason": "Found in agreement",
        })
        self.assertEqual(r2["status"], "PARTIALLY_SATISFIED")

        # Complete -> stays SATISFIED
        r3 = enforce_source_grounding({
            "status": "SATISFIED",
            "source_document_id": 10,
            "page_ref": "Page 2",
            "paragraph_ref": "Para 4",
            "quoted_passage": "Seller acknowledges receipt of Rs. 5,00,000.",
            "reason": "Verified in agreement",
        })
        self.assertEqual(r3["status"], "SATISFIED")

    def test_insufficient_data_when_few_precedents(self):
        reqs = [
            {"importance": "critical", "status": "SATISFIED", "source_document_id": 1, "page_ref": "Page 1", "quoted_passage": "x", "reason": "ok"},
            {"importance": "important", "status": "SATISFIED", "source_document_id": 1, "page_ref": "Page 2", "quoted_passage": "y", "reason": "ok"},
        ]
        res = compute_case_score(
            side="claimant",
            requirements=reqs,
            contradictions=[],
            precedents=[{"similarity_score": 0.8, "outcome": "PLAINTIFF"}],  # < 3
            success_patterns=[],
            doc_types_present=["plaint", "agreement", "notice"],
            total_docs=3,
        )
        self.assertIsNone(res["overall_score"])
        self.assertEqual(res["band"], "INSUFFICIENT_DATA")
        self.assertEqual(res["readiness"], "INSUFFICIENT_DATA")

    def test_strong_and_weak_sides(self):
        reqs = [
            {"importance": "critical", "status": "SATISFIED", "source_document_id": 1, "page_ref": "Page 1", "quoted_passage": "x", "reason": "ok"},
            {"importance": "critical", "status": "SATISFIED", "source_document_id": 2, "page_ref": "Page 1", "quoted_passage": "y", "reason": "ok"},
            {"importance": "important", "status": "SATISFIED", "source_document_id": 3, "page_ref": "Page 3", "quoted_passage": "z", "reason": "ok"},
        ]
        precs = [
            {"similarity_score": 0.9, "outcome": "PLAINTIFF"},
            {"similarity_score": 0.85, "outcome": "PLAINTIFF"},
            {"similarity_score": 0.75, "outcome": "PLAINTIFF"},
        ]
        pats = [
            {"present_in_success_count": 3, "present_in_failure_count": 0, "present_in_current_case": True},
        ]
        res_claimant = compute_case_score(
            side="claimant",
            requirements=reqs,
            contradictions=[],
            precedents=precs,
            success_patterns=pats,
            doc_types_present=["plaint", "agreement", "notice"],
            total_docs=3,
        )
        self.assertEqual(res_claimant["band"], "STRONG")
        self.assertEqual(res_claimant["readiness"], "READY")
        self.assertGreaterEqual(res_claimant["overall_score"], 72.0)

        # Same precedents analysed from respondent's perspective -> lower alignment
        res_resp = compute_case_score(
            side="respondent",
            requirements=reqs,
            contradictions=[{"severity": "high"}],
            precedents=precs,
            success_patterns=pats,
            doc_types_present=["agreement"],
            total_docs=1,
        )
        self.assertLess(res_resp["overall_score"], res_claimant["overall_score"])


class PipelineIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
        Base.metadata.create_all(bind=self.engine)
        self.Session = sessionmaker(bind=self.engine)

    def test_end_to_end_pipeline_and_stale_marking(self):
        db = self.Session()
        seed_evidence_templates(db)

        u = User(
            full_name="Test Advocate",
            email="testadv@example.com",
            phone="9999999999",
            role="lawyer",
            status="approved",
            password_hash=hash_secret("Pass#123"),
        )
        db.add(u)
        db.commit()
        db.refresh(u)

        c = Case(
            title="Arun vs Ravi",
            case_type="Specific performance",
            court="City Civil Court",
            claimant="Arun",
            respondent="Ravi",
            status="pleadings",
        )
        db.add(c)
        db.commit()
        db.refresh(c)

        db.add(CaseCounsel(case_id=c.id, user_id=u.id, side="claimant", position=0))
        d1 = Document(case_id=c.id, name="Agreement_for_Sale.pdf", doc_type="Agreement", side="claimant", filed=True, uploaded_by=u.id, pages=2)
        d2 = Document(case_id=c.id, name="Plaint.pdf", doc_type="Plaint", side="claimant", filed=True, uploaded_by=u.id, pages=2)
        d3 = Document(case_id=c.id, name="Legal_Notice.pdf", doc_type="Notice", side="claimant", filed=True, uploaded_by=u.id, pages=1)
        db.add_all([d1, d2, d3])
        db.commit()
        db.refresh(d1)
        db.refresh(d2)
        db.refresh(d3)

        db.add_all([
            DocPage(document_id=d1.id, page_no=1, method="text", text="Agreement for Sale dated 10 Jan 2024 for Rs. 50,00,000. Advance Rs. 10,00,000 paid."),
            DocPage(document_id=d2.id, page_no=1, method="text", text="Plaintiff Arun has always been ready and willing to pay balance Rs. 40,00,000."),
            DocPage(document_id=d3.id, page_no=1, method="text", text="Legal notice dated 15 Mar 2024 calling upon defendant Ravi to execute sale deed."),
        ])
        db.commit()

        job = CaseAnalysis(case_id=c.id, requested_by=u.id, side="claimant", status="QUEUED")
        db.add(job)
        db.commit()
        db.refresh(job)

        templates = list(db.scalars(select(EvidenceRequirementTemplate).where(EvidenceRequirementTemplate.case_type == "Specific performance")))

        def fake_llm(sys_p, usr_p):
            if "Evidence Requirements" in usr_p:
                return ({
                    "requirements": [
                        {
                            "template_id": t.id,
                            "status": "SATISFIED",
                            "source_document_id": d1.id,
                            "page_ref": "Page 1",
                            "paragraph_ref": "Para 1",
                            "quoted_passage": "Agreement for Sale dated 10 Jan 2024.",
                            "reason": "Supported by uploaded agreement.",
                            "reliability_note": "Uploaded document.",
                        }
                        for t in templates
                    ]
                }, "test", "stub-model")
            if "contradictions" in sys_p:
                return ({"contradictions": []}, "test", "stub-model")
            if "search queries" in sys_p:
                return ({"queries": ["specific performance readiness willingness section 16(c)"]}, "test", "stub-model")
            if "Historical Judgment" in usr_p:
                return ({
                    "similarity_score": 0.88,
                    "similarity_reason": "Both involve agreement to sell and Section 16(c) readiness.",
                    "relevance_type": "binding",
                    "outcome": "PLAINTIFF",
                    "relief": "Decree for specific performance granted.",
                    "deciding_factors": [{"factor": "Continuous readiness and willingness proved", "paragraph_ref": "Para 14", "excerpt": "Plaintiff proved bank balance."}],
                    "similar_facts": ["Advance paid under written agreement"],
                    "different_facts": ["Higher consideration"],
                    "similar_issues": ["Section 16(c) compliance"],
                    "different_issues": [],
                    "evidence_relied": ["Bank balance and legal notice"],
                    "evidence_lacking": [],
                    "statutory_provisions": ["Section 16(c) Specific Relief Act 1963"],
                    "applicability_note": "Directly applicable.",
                }, "test", "stub-model")
            return ({
                "case_overview": "Strong documentary basis for specific performance.",
                "strengths": ["Executed agreement and advance receipt on record."],
                "weaknesses": ["Bank balance statement not yet uploaded."],
                "outcome_scenarios": [{"scenario": "Favourable outcome", "why_possible": "Agreement and notice proved.", "supporting_evidence": ["Agreement"], "weakening_evidence": [], "legal_principles": ["Section 16(c)"], "uncertainties": ["Proof of funds"]}],
                "recommendations": [{"priority": "high", "rec_type": "EVIDENCE", "title": "Upload bank statement", "text": "File bank balance proof for Section 16(c).", "possible_source": "Plaintiff's bank", "basis_reference": {"issue": "readiness_willingness"}}],
            }, "test", "stub-model")

        fake_search_results = [
            {"source": "kanoon.dev", "source_doc_id": f"doc-{i}", "title": f"Judgment {i} v. State", "court": "Supreme Court of India", "decision_date": "2022-05-01", "citation": f"(2022) {i} SCC 10", "url": f"https://kanoon.dev/doc/{i}", "snippet": "Specific performance judgment."}
            for i in range(1, 4)
        ]

        with patch("services.outcome_insights.pipeline.call_llm_json", side_effect=fake_llm), \
             patch("services.outcome_insights.pipeline.kanoon_search", return_value=("ok", fake_search_results)), \
             patch("services.outcome_insights.pipeline.fetch_judgment_pages", return_value=("ok", "[Page 1]\nPara 14: Plaintiff proved continuous readiness and willingness.")):
            run_analysis_pipeline(db, job.id)

        db.refresh(job)
        self.assertEqual(job.status, "COMPLETED")
        self.assertEqual(job.band, "STRONG")
        self.assertGreaterEqual(job.overall_score, 72.0)
        self.assertFalse(job.is_stale)

        precs = list(db.scalars(select(AnalysisPrecedent).where(AnalysisPrecedent.analysis_id == job.id)))
        self.assertEqual(len(precs), 3)

        # Verify stale marking
        mark_case_analyses_stale(db, c.id)
        db.commit()
        db.refresh(job)
        self.assertTrue(job.is_stale)
        db.close()


class PermissionApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import main
        from database import SessionLocal
        cls.client = TestClient(main.app)
        db = SessionLocal()
        try:
            cls.judge = db.scalar(select(User).where(User.role == "judge", User.status == "approved"))
            cls.lawyer = db.scalar(select(User).where(User.role == "lawyer", User.status == "approved"))
            cls.other_lawyer = db.scalar(select(User).where(User.role == "lawyer", User.status == "approved", User.id != (cls.lawyer.id if cls.lawyer else 0)))
            cls.case = db.scalar(select(Case))
        finally:
            db.close()

    def test_judge_gets_403_and_unconfigured_ai_returns_503(self):
        if self.judge and self.case:
            j_tok = create_token(self.judge.id)
            r = self.client.post(
                f"/api/cases/{self.case.id}/outcome-analysis",
                headers={"Authorization": f"Bearer {j_tok}"},
            )
            self.assertEqual(r.status_code, 403)

            r2 = self.client.get(
                f"/api/cases/{self.case.id}/outcome-analysis",
                headers={"Authorization": f"Bearer {j_tok}"},
            )
            self.assertEqual(r2.status_code, 403)

        if self.lawyer and self.case:
            l_tok = create_token(self.lawyer.id)
            with patch.dict(os.environ, {"AI_API_KEY": "", "GEMINI_API_KEY": "", "OPENAI_API_KEY": ""}, clear=False):
                r3 = self.client.post(
                    f"/api/cases/{self.case.id}/outcome-analysis",
                    headers={"Authorization": f"Bearer {l_tok}"},
                )
                self.assertIn(r3.status_code, (403, 503))


class LawAndPrecedentsApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import main
        from database import SessionLocal
        cls.client = TestClient(main.app)
        db = SessionLocal()
        try:
            cls.counsel = db.scalar(select(CaseCounsel))
            cls.lawyer = db.get(User, cls.counsel.user_id) if cls.counsel else None
            cls.case = db.get(Case, cls.counsel.case_id) if cls.counsel else None
        finally:
            db.close()

    def test_requires_auth_and_both_outcome_route_prefixes_work(self):
        self.assertIn(self.client.get("/law/search", params={"q": "bail"}).status_code, (401, 403))
        self.assertIn(self.client.get("/precedents").status_code, (401, 403))

        if self.lawyer and self.case:
            tok = create_token(self.lawyer.id)
            h = {"Authorization": f"Bearer {tok}"}
            r1 = self.client.get(f"/api/cases/{self.case.id}/outcome-analysis", headers=h)
            r2 = self.client.get(f"/cases/{self.case.id}/outcome-analysis", headers=h)
            self.assertEqual(r1.status_code, 200)
            self.assertEqual(r2.status_code, 200)

    def test_saved_precedents_crud_and_duplicate_prevention(self):
        if not (self.lawyer and self.case):
            self.skipTest("No lawyer/case fixture in DB")
        tok = create_token(self.lawyer.id)
        h = {"Authorization": f"Bearer {tok}"}
        payload = {
            "case_id": self.case.id,
            "ref": "testdoc1234",
            "title": "Test Precedent for Verification",
            "court": "Supreme Court of India",
            "kind": "judgment",
            "date": "2024-01-10",
            "snippet": "Specific performance readiness and willingness.",
            "page": 1,
            "source_url": "https://indiankanoon.org/doc/1234/",
            "page_url": "https://indiankanoon.org/doc/1234/",
            "note": "Verification test note",
        }
        created = self.client.post("/precedents", json=payload, headers=h)
        self.assertEqual(created.status_code, 201)
        pid = created.json()["id"]
        try:
            dup = self.client.post("/precedents", json=payload, headers=h)
            self.assertEqual(dup.status_code, 400)

            listed = self.client.get("/precedents", params={"case_id": self.case.id}, headers=h)
            self.assertEqual(listed.status_code, 200)
            self.assertTrue(any(x["id"] == pid for x in listed.json()))
        finally:
            deleted = self.client.delete(f"/precedents/{pid}", headers=h)
            self.assertEqual(deleted.status_code, 200)


class GeminiConfigTests(unittest.TestCase):
    def test_placeholder_and_missing_key_rejected(self):
        from services.llm.ai_client import ai_ready

        with patch.dict(os.environ, {"GEMINI_API_KEY": "your_gemini_api_key_here", "AI_API_KEY": "", "OPENAI_API_KEY": ""}, clear=False):
            ok, msg = ai_ready()
            self.assertFalse(ok)
            self.assertIn("GEMINI_API_KEY", msg)

    def test_invalid_api_key_error_is_clean(self):
        from services.llm.ai_client import call_llm_json

        with patch.dict(os.environ, {"GEMINI_API_KEY": "AIzaSyFakeInvalidKey12345"}, clear=False), \
             patch("services.llm.ai_client._call_gemini_sdk_or_rest", side_effect=RuntimeError("400 API_KEY_INVALID: API key not valid")):
            with self.assertRaises(RuntimeError) as ctx:
                call_llm_json("sys", "usr", max_retries=1)
            self.assertIn("invalid or unauthorized", str(ctx.exception).lower())

    def test_verify_gemini_connectivity_error_classifications(self):
        from services.llm.ai_client import classify_gemini_error, verify_gemini_connectivity

        cases = [
            (RuntimeError("401 API_KEY_INVALID"), "invalid_api_key"),
            (RuntimeError("404 model not found / unsupported"), "unsupported_model"),
            (RuntimeError("429 RESOURCE_EXHAUSTED quota exceeded"), "quota_exceeded"),
            (RuntimeError("Request timed out / deadline exceeded"), "network_timeout"),
            (RuntimeError("503 service unavailable"), "service_unavailable"),
        ]
        for exc, expected in cases:
            code, _msg = classify_gemini_error(exc)
            self.assertEqual(code, expected)

        with patch.dict(os.environ, {"GEMINI_API_KEY": "", "AI_API_KEY": "", "OPENAI_API_KEY": ""}, clear=False):
            res = verify_gemini_connectivity()
            self.assertFalse(res["configured"])
            self.assertFalse(res["connected"])
            self.assertEqual(res["error_code"], "missing_api_key")

    def test_retry_backoff_retry_after_and_model_fallback(self):
        from services.llm.ai_client import call_llm_json

        calls = []
        sleeps = []

        class FakeResp:
            status_code = 503
            headers = {"Retry-After": "2"}

        def fake_gemini(api_key, model, sys_p, usr_p, timeout):
            calls.append(model)
            if model == "gemini-3.5-flash-lite":
                err = RuntimeError("503 UNAVAILABLE high demand")
                setattr(err, "response", FakeResp())
                raise err
            return '{"ok": true}'

        with patch.dict(os.environ, {"GEMINI_API_KEY": "AIzaSyValidTestKey123", "GEMINI_MODEL": "gemini-3.5-flash-lite", "GEMINI_FALLBACK_MODEL": "gemini-3.5-flash"}, clear=False), \
             patch("services.llm.ai_client._call_gemini_sdk_or_rest", side_effect=fake_gemini), \
             patch("services.llm.ai_client.time.sleep", side_effect=lambda s: sleeps.append(s)):
            parsed, provider, used_model = call_llm_json("sys", "usr", max_retries=2)
            self.assertTrue(parsed["ok"])
            self.assertEqual(provider, "gemini")
            self.assertEqual(used_model, "gemini-3.5-flash")
            # 1 initial + 2 retries on primary = 3 calls, then 1 call on fallback
            self.assertEqual(calls, ["gemini-3.5-flash-lite", "gemini-3.5-flash-lite", "gemini-3.5-flash-lite", "gemini-3.5-flash"])
            # Retry-After=2 respected on primary retries
            self.assertEqual(sleeps, [2.0, 2.0])


if __name__ == "__main__":
    unittest.main()
