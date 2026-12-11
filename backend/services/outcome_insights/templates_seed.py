from typing import Dict, List
from sqlalchemy import select
from sqlalchemy.orm import Session

from services.outcome_insights.models import EvidenceRequirementTemplate

SEED_TEMPLATES: List[Dict] = [
    # 1. Specific performance
    {
        "case_type": "Specific performance",
        "issue_key": "valid_agreement",
        "issue_title": "Valid and enforceable agreement for sale",
        "requirement_description": "Executed written agreement specifying property identity, total consideration, and payment terms.",
        "legal_basis": "Section 10, Specific Relief Act, 1963; Section 17, Registration Act, 1908 (where applicable)",
        "importance": "critical",
        "typical_documents": ["Agreement for Sale", "Witnessed Contract", "Stamp Duty Receipt"],
    },
    {
        "case_type": "Specific performance",
        "issue_key": "advance_payment",
        "issue_title": "Proof of advance / earnest money payment",
        "requirement_description": "Verifiable receipt, bank transfer, or cheque clearance proof for consideration paid.",
        "legal_basis": "Section 10 & 20, Specific Relief Act, 1963",
        "importance": "critical",
        "typical_documents": ["Payment Receipt", "Bank Statement", "Cheque Copy / NEFT UTR"],
    },
    {
        "case_type": "Specific performance",
        "issue_key": "readiness_willingness",
        "issue_title": "Continuous readiness and willingness to perform",
        "requirement_description": "Pleading and financial/documentary proof of continuous readiness and willingness to pay balance consideration.",
        "legal_basis": "Section 16(c), Specific Relief Act, 1963",
        "importance": "critical",
        "typical_documents": ["Bank Balance Statement", "Loan Sanction Letter", "Legal Notice Offering Balance"],
    },
    {
        "case_type": "Specific performance",
        "issue_key": "defendant_breach",
        "issue_title": "Defendant's refusal or breach of obligation",
        "requirement_description": "Evidence of demand for execution and defendant's refusal, evasion, or failure to appear for registration.",
        "legal_basis": "Section 10 & 16, Specific Relief Act, 1963; Article 54, Limitation Act, 1963",
        "importance": "important",
        "typical_documents": ["Legal Notice", "Postal Tracking / Acknowledgment", "Sub-Registrar Attendance Proof"],
    },
    {
        "case_type": "Specific performance",
        "issue_key": "title_possession",
        "issue_title": "Title and possession status of suit property",
        "requirement_description": "Prior title deeds, encumbrance certificate, or possession records identifying the vendor's title.",
        "legal_basis": "Section 17, Specific Relief Act, 1963",
        "importance": "important",
        "typical_documents": ["Parent Sale Deed", "Encumbrance Certificate", "Patta / Khata Extract"],
    },
    # 2. Recovery of money
    {
        "case_type": "Recovery of money",
        "issue_key": "debt_contract",
        "issue_title": "Underlying loan, invoice, or contractual obligation",
        "requirement_description": "Document establishing the financial obligation, loan, or supply of goods/services.",
        "legal_basis": "Section 73, Indian Contract Act, 1872; Order XXXVII CPC (if summary)",
        "importance": "critical",
        "typical_documents": ["Loan Agreement", "Promissory Note", "Invoices & Purchase Orders"],
    },
    {
        "case_type": "Recovery of money",
        "issue_key": "disbursement_delivery",
        "issue_title": "Proof of disbursement or delivery",
        "requirement_description": "Bank transfer records, delivery challans, or signed acknowledgments proving performance.",
        "legal_basis": "Section 34, Indian Evidence Act, 1872 / Section 28, Bharatiya Sakshya Adhiniyam, 2023",
        "importance": "critical",
        "typical_documents": ["Bank Statement", "Delivery Challan", "Signed Ledger Account"],
    },
    {
        "case_type": "Recovery of money",
        "issue_key": "demand_notice",
        "issue_title": "Formal demand notice and computation of dues",
        "requirement_description": "Written demand showing principal, part-payments, interest rate, and balance due.",
        "legal_basis": "Interest Act, 1978; Section 34 CPC",
        "importance": "important",
        "typical_documents": ["Legal Demand Notice", "Statement of Accounts", "Postal Receipt"],
    },
    {
        "case_type": "Recovery of money",
        "issue_key": "limitation_ack",
        "issue_title": "Limitation period and acknowledgment of debt",
        "requirement_description": "Dates showing suit is within 3 years or extended by written acknowledgment/part payment.",
        "legal_basis": "Article 18/19 & Sections 18-19, Limitation Act, 1963",
        "importance": "important",
        "typical_documents": ["Written Acknowledgment", "Cheque Bounce Memo", "Part-Payment Receipt"],
    },
    # 3. Injunction
    {
        "case_type": "Injunction",
        "issue_key": "prima_facie_right",
        "issue_title": "Prima facie legal right or settled possession",
        "requirement_description": "Title deed, lease, or tax/utility records establishing lawful possession or right.",
        "legal_basis": "Order XXXIX Rules 1-2 CPC; Section 38, Specific Relief Act, 1963",
        "importance": "critical",
        "typical_documents": ["Sale Deed / Lease Deed", "Property Tax Receipt", "Utility Bills"],
    },
    {
        "case_type": "Injunction",
        "issue_key": "threat_interference",
        "issue_title": "Actual threat, trespass, or interference",
        "requirement_description": "Complaints, photographs, notices, or witness statements showing imminent infringement.",
        "legal_basis": "Section 38(3), Specific Relief Act, 1963",
        "importance": "critical",
        "typical_documents": ["Police Complaint / CSR", "Cease & Desist Notice", "Site Photographs"],
    },
    {
        "case_type": "Injunction",
        "issue_key": "balance_irreparable",
        "issue_title": "Balance of convenience and irreparable injury",
        "requirement_description": "Facts showing monetary compensation is inadequate and hardship weighs in applicant's favour.",
        "legal_basis": "Order XXXIX Rules 1-2 CPC",
        "importance": "important",
        "typical_documents": ["Affidavit of Possession", "Survey / Site Plan", "Valuation / Damage Report"],
    },
    # 4. Declaration
    {
        "case_type": "Declaration",
        "issue_key": "legal_character_title",
        "issue_title": "Proof of legal character or title to property",
        "requirement_description": "Primary title instrument, succession record, or statutory certificate proving right.",
        "legal_basis": "Section 34, Specific Relief Act, 1963",
        "importance": "critical",
        "typical_documents": ["Registered Title Deed", "Legal Heir Certificate", "Revenue Record"],
    },
    {
        "case_type": "Declaration",
        "issue_key": "denial_cloud",
        "issue_title": "Denial or cloud cast by defendant",
        "requirement_description": "Impugned deed, mutation entry, or notice whereby defendant denies the plaintiff's right.",
        "legal_basis": "Section 34, Specific Relief Act, 1963",
        "importance": "critical",
        "typical_documents": ["Impugned Document Copy", "Mutation Order", "Reply Notice"],
    },
    {
        "case_type": "Declaration",
        "issue_key": "consequential_relief",
        "issue_title": "Claim for consequential relief (if out of possession)",
        "requirement_description": "Prayer and supporting facts for possession or injunction alongside declaration.",
        "legal_basis": "Proviso to Section 34, Specific Relief Act, 1963",
        "importance": "important",
        "typical_documents": ["Plaint Prayer", "Possession Records"],
    },
    # 5. Partition
    {
        "case_type": "Partition",
        "issue_key": "genealogy_relationship",
        "issue_title": "Genealogy and co-ownership / heirship proof",
        "requirement_description": "Family tree, birth/death certificates, or legal heirship records establishing share.",
        "legal_basis": "Hindu Succession Act, 1956 / Applicable Personal Law; Order VII CPC",
        "importance": "critical",
        "typical_documents": ["Legal Heir Certificate", "Death Certificate", "Family Tree Affidavit"],
    },
    {
        "case_type": "Partition",
        "issue_key": "joint_property_schedule",
        "issue_title": "Joint family / co-owned property title and schedule",
        "requirement_description": "Title deeds and revenue records identifying properties available for partition.",
        "legal_basis": "Order XX Rule 18 CPC; Section 6, Hindu Succession Act, 1956",
        "importance": "critical",
        "typical_documents": ["Ancestral Sale Deed", "Patta / Khata", "Survey Extract"],
    },
    {
        "case_type": "Partition",
        "issue_key": "demand_refusal_partition",
        "issue_title": "Demand for partition and refusal",
        "requirement_description": "Notice or correspondence demanding amicable division and defendant's refusal or ouster.",
        "legal_basis": "Article 110, Limitation Act, 1963",
        "importance": "supporting",
        "typical_documents": ["Partition Notice", "Reply Notice"],
    },
    # 6. Property / title disputes
    {
        "case_type": "Property / title disputes",
        "issue_key": "chain_of_title",
        "issue_title": "Unbroken chain of registered title deeds",
        "requirement_description": "Registered conveyance deeds tracing ownership to the common/original owner.",
        "legal_basis": "Section 54, Transfer of Property Act, 1882; Section 17, Registration Act, 1908",
        "importance": "critical",
        "typical_documents": ["Registered Sale Deed", "Parent Deeds", "Encumbrance Certificate"],
    },
    {
        "case_type": "Property / title disputes",
        "issue_key": "revenue_possession",
        "issue_title": "Revenue mutation and continuous possession records",
        "requirement_description": "Patta/khata, tax receipts, and survey boundaries corroborating physical possession.",
        "legal_basis": "Section 110, Indian Evidence Act, 1872",
        "importance": "important",
        "typical_documents": ["Patta / Khata", "Property Tax Receipts", "FMB / Survey Sketch"],
    },
    {
        "case_type": "Property / title disputes",
        "issue_key": "boundary_survey",
        "issue_title": "Survey demarcation and encroachment identification",
        "requirement_description": "Official survey report or boundary measurements showing exact disputed extent.",
        "legal_basis": "Order XXVI Rule 9 CPC",
        "importance": "important",
        "typical_documents": ["Surveyor Report", "Approved Layout Plan"],
    },
    # 7. Contractual disputes (general)
    {
        "case_type": "Contractual disputes",
        "issue_key": "executed_contract",
        "issue_title": "Executed contract and agreed terms",
        "requirement_description": "Signed agreement, work order, or correspondence showing offer, acceptance, and consideration.",
        "legal_basis": "Sections 2 & 10, Indian Contract Act, 1872",
        "importance": "critical",
        "typical_documents": ["Executed Contract / MOU", "Work Order", "Email Acceptance"],
    },
    {
        "case_type": "Contractual disputes",
        "issue_key": "performance_breach",
        "issue_title": "Claimant's performance and counterparty's breach",
        "requirement_description": "Records of milestones completed and correspondence showing breach or repudiation.",
        "legal_basis": "Sections 39 & 55, Indian Contract Act, 1872",
        "importance": "critical",
        "typical_documents": ["Completion Certificate", "Breach Notice", "Project Correspondence"],
    },
    {
        "case_type": "Contractual disputes",
        "issue_key": "loss_quantification",
        "issue_title": "Quantification of damages or contractual sum",
        "requirement_description": "Invoices, bills, or mitigation records supporting claimed compensation.",
        "legal_basis": "Sections 73 & 74, Indian Contract Act, 1872",
        "importance": "important",
        "typical_documents": ["Statement of Loss", "Payment Vouchers", "CA Certificate"],
    },
]


def resolve_template_case_type(case_type: str) -> str:
    raw = (case_type or "").strip().lower()
    if "specific" in raw or "performance" in raw or "sale agreement" in raw:
        return "Specific performance"
    if "money" in raw or "recovery" in raw or "debt" in raw or "loan" in raw:
        return "Recovery of money"
    if "injunction" in raw or "restrain" in raw:
        return "Injunction"
    if "declaration" in raw or "declare" in raw:
        return "Declaration"
    if "partition" in raw or "succession" in raw or "inheritance" in raw:
        return "Partition"
    if "property" in raw or "title" in raw or "possession" in raw or "land" in raw or "eviction" in raw:
        return "Property / title disputes"
    return "Contractual disputes"


def seed_evidence_templates(db: Session) -> int:
    existing = db.execute(select(EvidenceRequirementTemplate.id).limit(1)).first()
    if existing is not None:
        return 0
    for item in SEED_TEMPLATES:
        db.add(EvidenceRequirementTemplate(**item))
    db.commit()
    return len(SEED_TEMPLATES)


def get_templates_for_case_type(db: Session, case_type: str) -> List[EvidenceRequirementTemplate]:
    resolved = resolve_template_case_type(case_type)
    rows = list(
        db.scalars(
            select(EvidenceRequirementTemplate)
            .where(
                EvidenceRequirementTemplate.case_type == resolved,
                EvidenceRequirementTemplate.is_active == True,
            )
            .order_by(EvidenceRequirementTemplate.id.asc())
        )
    )
    if not rows and resolved != "Contractual disputes":
        rows = list(
            db.scalars(
                select(EvidenceRequirementTemplate)
                .where(
                    EvidenceRequirementTemplate.case_type == "Contractual disputes",
                    EvidenceRequirementTemplate.is_active == True,
                )
                .order_by(EvidenceRequirementTemplate.id.asc())
            )
        )
    return rows
