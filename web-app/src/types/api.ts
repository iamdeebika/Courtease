import type { AccountStatus, CaseStatus, UserRole } from './index';

export interface UserDto {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  reg_no: string;
  council: string;
  registry_id: string;
  court: string;
  courtroom: string;
  reject_reason: string;
  created_at: number;
}

export interface TokenDto {
  access_token: string;
  token_type: string;
  user: UserDto;
}

export interface SignupPayload {
  full_name: string;
  email: string;
  phone: string;
  role: 'judge' | 'lawyer';
  reg_no: string;
  council: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ResetPasswordPayload {
  email: string;
  phone: string;
  new_password: string;
}

export interface ProfilePayload {
  full_name: string;
  phone: string;
}

export interface PasswordChangePayload {
  current_password: string;
  new_password: string;
}

export interface NotifDto {
  id: number;
  title: string;
  body: string;
  case_id: number;
  created_at: number;
  is_read: boolean;
}

export interface AuditDto {
  id: number;
  user_name: string;
  action: string;
  detail: string;
  created_at: number;
}

export interface CaseDto {
  id: number;
  case_no: string;
  title: string;
  case_type: string;
  court: string;
  claimant: string;
  respondent: string;
  status: CaseStatus;
  claimant_team: number[];
  respondent_team: number[];
  fee_amount: string;
  fee_receipt: string;
  judge_id: number;
  courtroom: string;
  case_code: string;
  response_due: string;
  defects: string[];
  registry_note: string;
  filed_at: number;
}

export interface CaseSavePayload {
  title: string;
  case_type: string;
  court: string;
  claimant: string;
  respondent: string;
  fee_amount?: string;
  fee_receipt?: string;
}

export interface PreviewDto {
  id: number;
  case_no: string;
  title: string;
  case_type: string;
  court: string;
  claimant: string;
  respondent: string;
  response_due: string;
}

export interface JoinPayload {
  code: string;
  file_name: string;
  pages?: number;
}

export interface DocDto {
  id: number;
  case_id: number;
  name: string;
  doc_type: string;
  side: 'claimant' | 'respondent';
  filed: boolean;
  uploaded_by: number;
  pages: number;
  has_file: boolean;
  size: number;
  created_at: number;
}

export interface DocCreatePayload {
  name: string;
  doc_type: string;
  pages?: number;
}

export interface OrderDto {
  id: number;
  case_id: number;
  judge_id: number;
  kind: string;
  title: string;
  body: string;
  created_at: number;
}

export interface OrderCreatePayload {
  kind: string;
  title: string;
  body: string;
}

export interface NoteDto {
  id: number;
  case_id: number;
  user_id: number;
  text: string;
  created_at: number;
}

export interface SyncCasesDto {
  cases: CaseDto[];
  docs: DocDto[];
  orders: OrderDto[];
  notes: NoteDto[];
}

export interface InviteDto {
  id: number;
  case_id: number;
  side: 'claimant' | 'respondent';
  email: string;
  invited_by: number;
  status: 'pending' | 'accepted' | 'declined';
}

export interface TextDto {
  id: number;
  case_id: number;
  side: 'claimant' | 'respondent';
  user_id: number;
  text: string;
  created_at: number;
}

export interface TaskDto {
  id: number;
  case_id: number;
  side: 'claimant' | 'respondent';
  creator_id: number;
  assignee_id: number;
  title: string;
  due: string;
  done: boolean;
}

export interface TeamSyncDto {
  invites: InviteDto[];
  messages: TextDto[];
  notes: TextDto[];
  tasks: TaskDto[];
}

export interface ReportDto {
  pending_accounts: number;
  approved_judges: number;
  approved_lawyers: number;
  suspended_accounts: number;
  total_cases: number;
  filed_last_7_days: number;
  awaiting_scrutiny: number;
  awaiting_allocation: number;
  awaiting_notice: number;
  overdue_responses: number;
  documents_filed: number;
  orders_issued: number;
  by_status: Array<{ status: string; count: number }>;
  judges: Array<{
    name: string;
    court: string;
    courtroom: string;
    open_cases: number;
    closed_cases: number;
  }>;
}

export interface IntegrityCheckDto {
  doc_id: number;
  status: 'verified' | 'mismatch' | 'missing' | 'unrecorded' | 'nofile';
  message: string;
  code: string;
  sha256: string;
  origin: string;
  recorded_at: number;
  size: number;
}

export interface ReadItemDto {
  doc_id: number;
  name: string;
  doc_type: string;
  side: string;
  filed: boolean;
  status: 'new' | 'reading' | 'done' | 'failed' | 'nofile';
  pages_total: number;
  pages_text: number;
  pages_ocr: number;
  pages_blank: number;
  pages_none: number;
  message: string;
}

export interface ReadingDto {
  items: ReadItemDto[];
  ocr_ready: boolean;
  busy: boolean;
}

export interface DocPagesDto {
  doc_id: number;
  name: string;
  status: string;
  pages: Array<{ page: number; method: string; text: string }>;
}

export interface TimelineDto {
  events: Array<{
    date_iso: string;
    date_text: string;
    label: string;
    sentence: string;
    doc_id: number;
    doc_name: string;
    doc_type: string;
    side: string;
    filed: boolean;
    page: number;
    method: string;
    amounts: string[];
  }>;
  unread: Array<{ doc_id: number; name: string; status: string }>;
}

export interface IssuesDto {
  issues: Array<{
    key: string;
    title: string;
    description: string;
    disputed: boolean;
    claimant_count: number;
    respondent_count: number;
    passages: Array<{
      doc_id: number;
      doc_name: string;
      doc_type: string;
      side: string;
      filed: boolean;
      page: number;
      sentence: string;
    }>;
  }>;
  unread: Array<{ doc_id: number; name: string; status: string }>;
}

export interface FlagsDto {
  flags: Array<{
    kind: string;
    topic: string;
    title: string;
    summary: string;
    passages: Array<{
      side: string;
      doc_id: number;
      doc_name: string;
      doc_type: string;
      filed: boolean;
      page: number;
      sentence: string;
    }>;
  }>;
  unread: Array<{ doc_id: number; name: string; status: string }>;
}

export interface SummaryDto {
  scope: string;
  docs_analysed: number;
  docs_unread: number;
  ocr_pages: number;
  events: number;
  issues: number;
  issues_disputed: number;
  flags: number;
  flags_by_kind: Array<{ kind: string; count: number }>;
  have_plaint: boolean;
  have_written_statement: boolean;
  ever_reviewed: boolean;
  last_reviewed: number;
  stale: boolean;
  changes: string[];
}

export interface PapersDto {
  notice_available: boolean;
  notice_note: string;
  orders: Array<{
    id: number;
    kind: string;
    title: string;
    date: string;
    judge: string;
  }>;
}

export interface HistoryDto {
  events: Array<{
    kind: string;
    text: string;
    actor: string;
    role: string;
    at: number;
    recorded: boolean;
  }>;
  incomplete: boolean;
}

export interface UpcomingDto {
  items: Array<{
    kind: 'response' | 'task';
    title: string;
    detail: string;
    case_id: number;
    case_label: string;
    date_iso: string;
    date_text: string;
    days: number;
    due_text: string;
  }>;
  overdue: number;
  total: number;
}

export interface PushSettingsDto {
  enabled: boolean;
  options: Array<{
    key: string;
    label: string;
    detail: string;
    enabled: boolean;
  }>;
}

export interface StartOutcomeAnalysisDto {
  analysis_id: number;
  status: string;
  duplicate: boolean;
}

export interface OutcomeAnalysisStatusDto {
  analysis_id: number;
  case_id: number;
  status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  current_step: string;
  progress_percent: number;
  error_message: string;
}

export interface OutcomeAnalysisSummaryItemDto {
  id: number;
  case_id: number;
  requested_by: number;
  side: string;
  status: string;
  current_step: string;
  progress_percent: number;
  error_message: string;
  overall_score: number | null;
  band: string;
  confidence: string;
  readiness: string;
  is_stale: boolean;
  ai_provider: string;
  ai_model: string;
  created_at: number;
  completed_at: number;
}

export interface OutcomeSubScoreDto {
  score: number;
  weight: number;
  explanation: string;
}

export interface OutcomeRequirementDto {
  id: number;
  template_requirement_id: number | null;
  issue_title: string;
  requirement_description: string;
  legal_basis: string;
  importance: string;
  status: 'SATISFIED' | 'PARTIALLY_SATISFIED' | 'MISSING' | 'CONTRADICTED';
  reason: string;
  source_document_id: number | null;
  source_document_name: string;
  page_ref: string;
  paragraph_ref: string;
  quoted_passage: string;
  reliability_note: string;
}

export interface OutcomeContradictionDto {
  id: number;
  description: string;
  severity: 'high' | 'medium' | 'low';
  doc_a_id: number | null;
  doc_a_name: string;
  ref_a: string;
  doc_b_id: number | null;
  doc_b_name: string;
  ref_b: string;
}

export interface OutcomePrecedentDto {
  id: number;
  precedent_judgment_id: number;
  source: string;
  source_doc_id: string;
  title: string;
  court: string;
  decision_date: string;
  citation: string;
  url: string;
  similarity_score: number;
  similarity_reason: string;
  relevance_type: string;
  outcome: string;
  relief: string;
  deciding_factors: Array<{ factor: string; paragraph_ref: string; excerpt: string }>;
  similar_facts: string[];
  different_facts: string[];
  similar_issues: string[];
  different_issues: string[];
  evidence_relied: string[];
  evidence_lacking: string[];
  statutory_provisions: string[];
  applicability_note: string;
}

export interface OutcomeSuccessPatternDto {
  id: number;
  factor: string;
  present_in_success_count: number;
  present_in_failure_count: number;
  sample_size: number;
  present_in_current_case: boolean;
  explanation: string;
}

export interface OutcomeRecommendationDto {
  id: number;
  priority: string;
  rec_type: string;
  title: string;
  text: string;
  possible_source: string;
  basis_reference: Record<string, unknown>;
}

export interface OutcomeScenarioDto {
  scenario: string;
  why_possible: string;
  supporting_evidence: string[];
  weakening_evidence: string[];
  legal_principles: string[];
  uncertainties: string[];
}

export interface DocumentAnalysisItemDto {
  doc_id: number;
  name: string;
  doc_type: string;
  side: string;
  filed: boolean;
  pages?: number;
  extraction_status: 'processed' | 'unreadable_or_empty';
  summary: string;
  dates_and_events: string[];
  legal_issues: string[];
}

export interface OutcomeAnalysisFullDto extends OutcomeAnalysisSummaryItemDto {
  scoring_version: string;
  document_analyses?: DocumentAnalysisItemDto[];
  similar_court_cases?: Array<{
    case_id: number;
    case_no: string;
    title: string;
    case_type: string;
    court: string;
    status: string;
    match_reason: string;
  }>;
  argument_comparison?: {
    plaintiff_arguments?: string[];
    defendant_arguments?: string[];
    undisputed_facts?: string[];
    disputed_facts?: string[];
    issues_requiring_verification?: string[];
  };
  risk_assessment?: {
    overall_risk?: string;
    procedural_risk?: string;
    plaintiff_risks?: string[];
    defendant_risks?: string[];
    unresolved_issues?: string[];
  };
  mentioned_but_not_uploaded?: Array<{
    document_name: string;
    mentioned_in: string;
    relevant_issue: string;
    priority: string;
    why_relevant: string;
  }>;
  future_evidence_recommendations?: Array<{
    scenario_trigger: string;
    recommended_document: string;
    legal_relevance: string;
    available_vs_needed: string;
    priority?: string;
    when_to_obtain?: string;
  }>;
  outcome_assessment_by_relief?: {
    main_relief?: string;
    alternative_relief?: string;
    interim_relief?: string;
    procedural_risks?: string;
    probability_note?: string;
  };
  version_number?: number;
  changes_from_previous?: {
    previous_analysis_id?: number;
    previous_band?: string;
    previous_score?: number | null;
    new_documents_added?: string[];
    score_delta?: number | null;
    summary?: string;
  };
  sub_scores: Record<string, OutcomeSubScoreDto>;
  case_overview: string;
  strengths: string[];
  weaknesses: string[];
  outcome_scenarios: OutcomeScenarioDto[];
  precedent_status_note: string;
  saved_precedents_summary?: {
    saved_total?: number;
    saved_with_kanoon_ref?: number;
    saved_snippet_only_not_full_text?: string[];
    kanoon_search_retrieved?: number;
  };
  lawyer_notes: string;
  disclaimer: string;
  requirements: OutcomeRequirementDto[];
  contradictions: OutcomeContradictionDto[];
  precedents: OutcomePrecedentDto[];
  success_patterns: OutcomeSuccessPatternDto[];
  recommendations: OutcomeRecommendationDto[];
}

export interface LawResultDto {
  ref: string;
  title: string;
  court: string;
  kind: string;
  date: string;
  snippet: string;
  page: number;
  source_url: string;
  page_url: string;
}

export interface LawSearchDto {
  status: string;
  message: string;
  results: LawResultDto[];
  next_offset: number;
  retry_after: number;
  fallback_url: string;
}

export interface LawPagesDto {
  status: string;
  message: string;
  pages: Array<{ page: number; text: string }>;
  next_after: number;
  retry_after: number;
}

export interface SavedPrecedentDto {
  id: number;
  case_id: number;
  ref: string;
  title: string;
  court: string;
  kind: string;
  date: string;
  snippet: string;
  page: number;
  source_url: string;
  page_url: string;
  note: string;
  created_at: number;
}
