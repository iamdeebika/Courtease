package com.simats.courtease.data.api

import com.google.gson.annotations.SerializedName

data class StartOutcomeAnalysisDto(
    @SerializedName("analysis_id") val analysisId: Int,
    val status: String,
    val duplicate: Boolean = false
)

data class OutcomeAnalysisStatusDto(
    @SerializedName("analysis_id") val analysisId: Int,
    @SerializedName("case_id") val caseId: Int,
    val status: String,
    @SerializedName("current_step") val currentStep: String = "",
    @SerializedName("progress_percent") val progressPercent: Int = 0,
    @SerializedName("error_message") val errorMessage: String = ""
)

data class OutcomeAnalysisSummaryItemDto(
    val id: Int,
    @SerializedName("case_id") val caseId: Int,
    @SerializedName("requested_by") val requestedBy: Int = 0,
    val side: String = "",
    val status: String = "",
    @SerializedName("current_step") val currentStep: String = "",
    @SerializedName("progress_percent") val progressPercent: Int = 0,
    @SerializedName("error_message") val errorMessage: String = "",
    @SerializedName("overall_score") val overallScore: Double? = null,
    val band: String = "INSUFFICIENT_DATA",
    val confidence: String = "LOW",
    val readiness: String = "INSUFFICIENT_DATA",
    @SerializedName("is_stale") val isStale: Boolean = false,
    @SerializedName("ai_provider") val aiProvider: String = "",
    @SerializedName("ai_model") val aiModel: String = "",
    @SerializedName("created_at") val createdAt: Long = 0L,
    @SerializedName("completed_at") val completedAt: Long = 0L
)

data class OutcomeAnalysisHistoryDto(
    val items: List<OutcomeAnalysisSummaryItemDto> = emptyList()
)

data class SubScoreDto(
    val score: Double = 0.0,
    val weight: Double = 0.0,
    val explanation: String = ""
)

data class OutcomeRequirementDto(
    val id: Int = 0,
    @SerializedName("template_requirement_id") val templateRequirementId: Int? = null,
    @SerializedName("issue_title") val issueTitle: String = "",
    @SerializedName("requirement_description") val requirementDescription: String = "",
    @SerializedName("legal_basis") val legalBasis: String = "",
    val importance: String = "important",
    val status: String = "MISSING",
    val reason: String = "",
    @SerializedName("source_document_id") val sourceDocumentId: Int? = null,
    @SerializedName("source_document_name") val sourceDocumentName: String = "",
    @SerializedName("page_ref") val pageRef: String = "",
    @SerializedName("paragraph_ref") val paragraphRef: String = "",
    @SerializedName("quoted_passage") val quotedPassage: String = "",
    @SerializedName("reliability_note") val reliabilityNote: String = ""
)

data class OutcomeContradictionDto(
    val id: Int = 0,
    val description: String = "",
    val severity: String = "medium",
    @SerializedName("doc_a_id") val docAId: Int? = null,
    @SerializedName("doc_a_name") val docAName: String = "",
    @SerializedName("ref_a") val refA: String = "",
    @SerializedName("doc_b_id") val docBId: Int? = null,
    @SerializedName("doc_b_name") val docBName: String = "",
    @SerializedName("ref_b") val refB: String = ""
)

data class DecidingFactorDto(
    val factor: String = "",
    @SerializedName("paragraph_ref") val paragraphRef: String = "",
    val excerpt: String = ""
)

data class OutcomePrecedentDto(
    val id: Int = 0,
    @SerializedName("precedent_judgment_id") val precedentJudgmentId: Int = 0,
    val source: String = "",
    @SerializedName("source_doc_id") val sourceDocId: String = "",
    val title: String = "",
    val court: String = "",
    @SerializedName("decision_date") val decisionDate: String = "",
    val citation: String = "",
    val url: String = "",
    @SerializedName("similarity_score") val similarityScore: Double = 0.0,
    @SerializedName("similarity_reason") val similarityReason: String = "",
    @SerializedName("relevance_type") val relevanceType: String = "persuasive",
    val outcome: String = "UNCLEAR",
    val relief: String = "",
    @SerializedName("deciding_factors") val decidingFactors: List<DecidingFactorDto> = emptyList(),
    @SerializedName("similar_facts") val similarFacts: List<String> = emptyList(),
    @SerializedName("different_facts") val differentFacts: List<String> = emptyList(),
    @SerializedName("similar_issues") val similarIssues: List<String> = emptyList(),
    @SerializedName("different_issues") val differentIssues: List<String> = emptyList(),
    @SerializedName("evidence_relied") val evidenceRelied: List<String> = emptyList(),
    @SerializedName("evidence_lacking") val evidenceLacking: List<String> = emptyList(),
    @SerializedName("statutory_provisions") val statutoryProvisions: List<String> = emptyList(),
    @SerializedName("applicability_note") val applicabilityNote: String = ""
)

data class OutcomeSuccessPatternDto(
    val id: Int = 0,
    val factor: String = "",
    @SerializedName("present_in_success_count") val presentInSuccessCount: Int = 0,
    @SerializedName("present_in_failure_count") val presentInFailureCount: Int = 0,
    @SerializedName("sample_size") val sampleSize: Int = 0,
    @SerializedName("present_in_current_case") val presentInCurrentCase: Boolean = false,
    val explanation: String = ""
)

data class OutcomeRecommendationDto(
    val id: Int = 0,
    val priority: String = "medium",
    @SerializedName("rec_type") val recType: String = "EVIDENCE",
    val title: String = "",
    val text: String = "",
    @SerializedName("possible_source") val possibleSource: String = ""
)

data class OutcomeScenarioDto(
    val scenario: String = "",
    @SerializedName("why_possible") val whyPossible: String = "",
    @SerializedName("supporting_evidence") val supportingEvidence: List<String> = emptyList(),
    @SerializedName("weakening_evidence") val weakeningEvidence: List<String> = emptyList(),
    @SerializedName("legal_principles") val legalPrinciples: List<String> = emptyList(),
    val uncertainties: List<String> = emptyList()
)

data class StartOutcomeAnalysisBody(
    @SerializedName("selected_precedent_ids") val selectedPrecedentIds: List<Int>? = null
)

data class DocumentAnalysisItemDto(
    @SerializedName("doc_id") val docId: Int = 0,
    val name: String = "",
    @SerializedName("doc_type") val docType: String = "",
    val side: String = "",
    val filed: Boolean = false,
    @SerializedName("extraction_status") val extractionStatus: String = "processed",
    val summary: String = "",
    @SerializedName("dates_and_events") val datesAndEvents: List<String> = emptyList(),
    @SerializedName("legal_issues") val legalIssues: List<String> = emptyList()
)

data class SavedPrecedentsSummaryDto(
    @SerializedName("saved_total") val savedTotal: Int = 0,
    @SerializedName("saved_with_kanoon_ref") val savedWithKanoonRef: Int = 0,
    @SerializedName("saved_snippet_only_not_full_text") val savedSnippetOnlyNotFullText: List<String> = emptyList(),
    @SerializedName("kanoon_search_retrieved") val kanoonSearchRetrieved: Int = 0
)

data class SimilarCourtCaseDto(
    @SerializedName("case_id") val caseId: Int = 0,
    @SerializedName("case_no") val caseNo: String = "",
    val title: String = "",
    @SerializedName("case_type") val caseType: String = "",
    val court: String = "",
    val status: String = "",
    @SerializedName("match_reason") val matchReason: String = ""
)

data class ArgumentComparisonDto(
    @SerializedName("plaintiff_arguments") val plaintiffArguments: List<String> = emptyList(),
    @SerializedName("defendant_arguments") val defendantArguments: List<String> = emptyList(),
    @SerializedName("undisputed_facts") val undisputedFacts: List<String> = emptyList(),
    @SerializedName("disputed_facts") val disputedFacts: List<String> = emptyList()
)

data class RiskAssessmentDto(
    @SerializedName("overall_risk") val overallRisk: String = "",
    @SerializedName("procedural_risk") val proceduralRisk: String = "",
    @SerializedName("plaintiff_risks") val plaintiffRisks: List<String> = emptyList(),
    @SerializedName("defendant_risks") val defendantRisks: List<String> = emptyList()
)

data class FutureEvidenceRecDto(
    @SerializedName("scenario_trigger") val scenarioTrigger: String = "",
    @SerializedName("recommended_document") val recommendedDocument: String = "",
    @SerializedName("legal_relevance") val legalRelevance: String = "",
    @SerializedName("available_vs_needed") val availableVsNeeded: String = ""
)

data class OutcomeAnalysisFullDto(
    val id: Int = 0,
    @SerializedName("case_id") val caseId: Int = 0,
    val side: String = "",
    val status: String = "",
    @SerializedName("current_step") val currentStep: String = "",
    @SerializedName("progress_percent") val progressPercent: Int = 0,
    @SerializedName("error_message") val errorMessage: String = "",
    @SerializedName("overall_score") val overallScore: Double? = null,
    val band: String = "INSUFFICIENT_DATA",
    val confidence: String = "LOW",
    val readiness: String = "INSUFFICIENT_DATA",
    @SerializedName("sub_scores") val subScores: Map<String, SubScoreDto> = emptyMap(),
    @SerializedName("case_overview") val caseOverview: String = "",
    val strengths: List<String> = emptyList(),
    val weaknesses: List<String> = emptyList(),
    @SerializedName("outcome_scenarios") val outcomeScenarios: List<OutcomeScenarioDto> = emptyList(),
    @SerializedName("precedent_status_note") val precedentStatusNote: String = "",
    @SerializedName("document_analyses") val documentAnalyses: List<DocumentAnalysisItemDto> = emptyList(),
    @SerializedName("saved_precedents_summary") val savedPrecedentsSummary: SavedPrecedentsSummaryDto? = null,
    @SerializedName("similar_court_cases") val similarCourtCases: List<SimilarCourtCaseDto> = emptyList(),
    @SerializedName("argument_comparison") val argumentComparison: ArgumentComparisonDto? = null,
    @SerializedName("risk_assessment") val riskAssessment: RiskAssessmentDto? = null,
    @SerializedName("future_evidence_recommendations") val futureEvidenceRecommendations: List<FutureEvidenceRecDto> = emptyList(),
    @SerializedName("version_number") val versionNumber: Int = 1,
    @SerializedName("lawyer_notes") val lawyerNotes: String = "",
    val disclaimer: String = "",
    @SerializedName("is_stale") val isStale: Boolean = false,
    @SerializedName("ai_provider") val aiProvider: String = "",
    @SerializedName("ai_model") val aiModel: String = "",
    @SerializedName("created_at") val createdAt: Long = 0L,
    @SerializedName("completed_at") val completedAt: Long = 0L,
    val requirements: List<OutcomeRequirementDto> = emptyList(),
    val contradictions: List<OutcomeContradictionDto> = emptyList(),
    val precedents: List<OutcomePrecedentDto> = emptyList(),
    @SerializedName("success_patterns") val successPatterns: List<OutcomeSuccessPatternDto> = emptyList(),
    val recommendations: List<OutcomeRecommendationDto> = emptyList()
)

data class LatestOutcomeAnalysisDto(
    val analysis: OutcomeAnalysisFullDto? = null
)

data class OutcomeNotesBody(
    @SerializedName("lawyer_notes") val lawyerNotes: String
)

data class OutcomeNotesUpdatedDto(
    val id: Int,
    @SerializedName("lawyer_notes") val lawyerNotes: String
)
