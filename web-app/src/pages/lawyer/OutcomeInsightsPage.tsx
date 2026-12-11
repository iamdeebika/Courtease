import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck,
  Loader2,
  RefreshCw,
  Scale,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import {
  Badge,
  Banner,
  Button,
  Card,
  CardHeader,
  CardSkeleton,
  EmptyState,
  Textarea,
  useToast,
} from '../../components/ui';
import { ApiError, lawService, outcomeInsightsService } from '../../services';
import type {
  OutcomeAnalysisFullDto,
  OutcomeAnalysisStatusDto,
  OutcomeAnalysisSummaryItemDto,
  SavedPrecedentDto,
} from '../../types/api';
import { formatTimestamp } from '../../utils/caseHelpers';

type TabKey = 'overview' | 'evidence' | 'judgments' | 'strategy' | 'history';

export function OutcomeInsightsPage() {
  const { id } = useParams();
  const caseId = Number(id);
  const { showToast } = useToast();

  const [tab, setTab] = useState<TabKey>('overview');
  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState<OutcomeAnalysisFullDto | null>(null);
  const [history, setHistory] = useState<OutcomeAnalysisSummaryItemDto[]>([]);
  const [running, setRunning] = useState<OutcomeAnalysisStatusDto | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [savedPrecedents, setSavedPrecedents] = useState<SavedPrecedentDto[]>([]);
  const [selectedPrecIds, setSelectedPrecIds] = useState<number[]>([]);
  const [failedAnalysisId, setFailedAnalysisId] = useState<number | null>(null);

  const pollTimer = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimer.current !== null) {
      window.clearInterval(pollTimer.current);
      pollTimer.current = null;
    }
  }, []);

  const loadData = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    setErrorMsg(null);
    setServiceError(null);
    try {
      const [hist, latest, savedList] = await Promise.all([
        outcomeInsightsService.listHistory(caseId),
        outcomeInsightsService.getLatest(caseId).catch((e) => {
          if (e instanceof ApiError && e.status === 404) return null;
          throw e;
        }),
        lawService.listPrecedents(caseId).catch(() => []),
      ]);
      setSavedPrecedents(savedList);
      setSelectedPrecIds(savedList.filter((p) => Boolean(p.ref)).map((p) => p.id));
      setHistory(hist);
      const active = hist.find((h) => h.status === 'QUEUED' || h.status === 'RUNNING');
      if (active) {
        setRunning({
          analysis_id: active.id,
          case_id: caseId,
          status: active.status as 'QUEUED' | 'RUNNING',
          current_step: active.current_step,
          progress_percent: active.progress_percent,
          error_message: active.error_message,
        });
      } else {
        setRunning(null);
      }
      setAnalysis(latest);
      setNotesDraft(latest?.lawyer_notes ?? '');
      if (!latest && !active) {
        const latestFailed = hist.find((h) => h.status === 'FAILED');
        if (latestFailed?.error_message) {
          setFailedAnalysisId(latestFailed.id);
          setErrorMsg(latestFailed.error_message);
        } else {
          setFailedAnalysisId(null);
        }
      } else {
        setFailedAnalysisId(null);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setErrorMsg('Authentication required. Please sign in again.');
        } else if (err.status === 403) {
          setErrorMsg('Access denied. Only authorized counsel on this case may view Outcome Insights.');
        } else if (err.status === 503) {
          setServiceError(err.message);
        } else {
          setErrorMsg(err.message);
        }
      } else {
        setErrorMsg('Failed to load Outcome Insights.');
      }
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    loadData();
    return () => stopPolling();
  }, [loadData, stopPolling]);

  useEffect(() => {
    stopPolling();
    if (!running || (running.status !== 'QUEUED' && running.status !== 'RUNNING')) {
      return;
    }
    const aid = running.analysis_id;
    pollTimer.current = window.setInterval(async () => {
      try {
        const st = await outcomeInsightsService.getStatus(aid);
        setRunning(st);
        if (st.status === 'COMPLETED') {
          stopPolling();
          setRunning(null);
          const [full, hist] = await Promise.all([
            outcomeInsightsService.getFull(aid),
            outcomeInsightsService.listHistory(caseId),
          ]);
          setAnalysis(full);
          setNotesDraft(full.lawyer_notes || '');
          setHistory(hist);
          showToast('Case Outcome Insights completed.', 'success');
        } else if (st.status === 'FAILED') {
          stopPolling();
          setRunning(null);
          setFailedAnalysisId(aid);
          setErrorMsg(st.error_message || 'Analysis failed.');
          const hist = await outcomeInsightsService.listHistory(caseId);
          setHistory(hist);
        }
      } catch (err) {
        stopPolling();
        setRunning(null);
        setErrorMsg(err instanceof ApiError ? err.message : 'Lost connection while polling status.');
      }
    }, 3000);
    return () => stopPolling();
  }, [running?.analysis_id, running?.status, caseId, stopPolling, showToast]);

  async function handleRunAnalysis(retryId?: number | null) {
    setErrorMsg(null);
    setServiceError(null);
    try {
      const res = await outcomeInsightsService.start(caseId, selectedPrecIds, retryId ?? null);
      setFailedAnalysisId(null);
      setRunning({
        analysis_id: res.analysis_id,
        case_id: caseId,
        status: 'QUEUED',
        current_step: 'Queued',
        progress_percent: 5,
        error_message: '',
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) {
        setServiceError(err.message);
      } else {
        setErrorMsg(err instanceof ApiError ? err.message : 'Unable to start analysis.');
      }
    }
  }

  async function handleOpenRun(analysisId: number) {
    setLoading(true);
    try {
      const full = await outcomeInsightsService.getFull(analysisId);
      setAnalysis(full);
      setNotesDraft(full.lawyer_notes || '');
      setTab('overview');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not load analysis run.', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveNotes() {
    if (!analysis) return;
    setSavingNotes(true);
    try {
      await outcomeInsightsService.saveNotes(analysis.id, notesDraft);
      showToast('Working notes saved.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to save notes.', 'error');
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleDownloadPdf() {
    if (!analysis) return;
    setExportingPdf(true);
    try {
      await outcomeInsightsService.downloadPdf(analysis.id);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to export PDF.', 'error');
    } finally {
      setExportingPdf(false);
    }
  }

  const bandTone = (band: string): 'mint' | 'amber' | 'red' | 'navy' => {
    if (band === 'STRONG' || band === 'READY' || band === 'SATISFIED') return 'mint';
    if (band === 'MODERATE' || band === 'READY_WITH_GAPS' || band === 'PARTIALLY_SATISFIED') return 'amber';
    if (band === 'WEAK' || band === 'NOT_READY' || band === 'MISSING' || band === 'CONTRADICTED') return 'red';
    return 'navy';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Predictive Legal Intelligence"
        title="Case Outcome Insights"
        subtitle="Evidence sufficiency, cross-document consistency, historical judgment comparison & strategic readiness"
        backTo={`/lawyer/cases/${caseId}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {analysis && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Download className="h-4 w-4" />}
                loading={exportingPdf}
                onClick={handleDownloadPdf}
              >
                Download PDF
              </Button>
            )}
            <Button
              size="sm"
              leftIcon={<RefreshCw className="h-4 w-4" />}
              loading={Boolean(running)}
              onClick={() => handleRunAnalysis()}
            >
              {analysis?.is_stale ? 'Re-run Analysis' : analysis ? 'Run New Analysis' : 'Run Analysis'}
            </Button>
          </div>
        }
      />

      {serviceError && (
        <Banner variant="warning" title="AI Service Not Configured">
          {serviceError}
        </Banner>
      )}

      {errorMsg && (
        <Banner
          variant="danger"
          title="Gemini Service Notice"
          action={
            <Button
              size="sm"
              variant="outline"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => handleRunAnalysis(failedAnalysisId)}
            >
              Retry Analysis
            </Button>
          }
        >
          {errorMsg}
        </Banner>
      )}

      {running && (
        <Card>
          <div className="flex items-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-ce-teal shrink-0" />
            <div className="flex-1">
              <div className="flex items-center justify-between text-sm font-semibold text-ce-navy">
                <span>{running.current_step || 'Running analysis...'}</span>
                <span>{running.progress_percent}%</span>
              </div>
              <div className="mt-2 h-2 w-full rounded-full bg-ce-surface-subtle overflow-hidden">
                <div
                  className="h-full bg-ce-teal transition-all duration-300"
                  style={{ width: `${Math.max(5, running.progress_percent)}%` }}
                />
              </div>
            </div>
          </div>
        </Card>
      )}

      {analysis?.is_stale && (
        <Banner variant="warning" title="Analysis Outdated">
          New documents were uploaded after this analysis completed. Re-run analysis to include the latest case record.
        </Banner>
      )}

      {savedPrecedents.length > 0 && !running && (
        <Card>
          <CardHeader
            title="Saved Precedents for Analysis"
            subtitle="Select saved Indian Kanoon.dev judgments to include in your next Predictive Legal Intelligence run"
          />
          <div className="flex flex-wrap gap-2">
            {savedPrecedents.map((sp) => {
              const checked = selectedPrecIds.includes(sp.id);
              return (
                <label
                  key={sp.id}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs cursor-pointer ${
                    checked ? 'border-ce-teal bg-ce-mint/40 text-ce-navy font-semibold' : 'border-ce-border text-ce-muted'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!sp.ref}
                    onChange={(e) => {
                      setSelectedPrecIds((prev) =>
                        e.target.checked ? [...prev, sp.id] : prev.filter((x) => x !== sp.id),
                      );
                    }}
                  />
                  <span>{sp.title}</span>
                  {!sp.ref && <span className="text-[10px] opacity-75">(manual · snippet only)</span>}
                </label>
              );
            })}
          </div>
        </Card>
      )}

      {loading && !analysis ? (
        <div className="space-y-4">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : !analysis && !running ? (
        <Card>
          <EmptyState
            icon={<Sparkles className="h-7 w-7 text-ce-teal" />}
            title="No completed Outcome Insights yet"
            description="Upload and process your case documents first, then run Predictive Legal Intelligence to evaluate evidence sufficiency, inconsistencies, and similar historical judgments."
            action={
              <Button leftIcon={<Sparkles className="h-4 w-4" />} onClick={() => handleRunAnalysis()}>
                Run Analysis
              </Button>
            }
          />
        </Card>
      ) : analysis ? (
        <>
          <div className="flex flex-wrap gap-2 border-b border-ce-border pb-3">
            {(
              [
                ['overview', 'Overview'],
                ['evidence', `Evidence (${analysis.requirements.length})`],
                ['judgments', `Judgments (${analysis.precedents.length})`],
                ['strategy', 'Strategy & Scenarios'],
                ['history', `History (${history.length})`],
              ] as Array<[TabKey, string]>
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  tab === k
                    ? 'bg-ce-navy text-white'
                    : 'bg-white border border-ce-border text-ce-navy hover:bg-ce-surface-subtle'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <Card className="lg:col-span-5">
                  <CardHeader
                    title="Case Strength Assessment"
                    subtitle={`Side: ${analysis.side === 'claimant' ? 'Claimant / Plaintiff' : 'Respondent / Defendant'}`}
                  />
                  <div className="flex items-baseline gap-3">
                    <span className="text-4xl font-bold text-ce-navy">
                      {analysis.overall_score !== null ? `${Math.round(analysis.overall_score)}` : 'N/A'}
                    </span>
                    {analysis.overall_score !== null && <span className="text-ce-muted font-medium">/ 100</span>}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge tone={bandTone(analysis.band)}>{analysis.band}</Badge>
                    <Badge tone="navy">Confidence: {analysis.confidence}</Badge>
                    <Badge tone={bandTone(analysis.readiness)}>Readiness: {analysis.readiness.replace(/_/g, ' ')}</Badge>
                  </div>
                  {analysis.completed_at > 0 && (
                    <p className="mt-3 text-xs text-ce-muted">Analysed: {formatTimestamp(analysis.completed_at)}</p>
                  )}
                  <p className="mt-4 text-xs text-ce-muted border-t border-ce-border pt-3">{analysis.disclaimer}</p>
                </Card>

                <Card className="lg:col-span-7">
                  <CardHeader title="Sub-Score Breakdown" subtitle="Deterministic Python scoring across 4 dimensions" />
                  <div className="space-y-4">
                    {Object.entries(analysis.sub_scores).map(([k, sub]) => (
                      <div key={k} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold text-ce-navy capitalize">{k.replace(/_/g, ' ')}</span>
                          <span className="font-bold text-ce-teal">{Math.round(sub.score)} / 100</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-ce-surface-subtle overflow-hidden">
                          <div className="h-full bg-ce-teal" style={{ width: `${Math.min(100, Math.max(0, sub.score))}%` }} />
                        </div>
                        <p className="text-xs text-ce-muted">{sub.explanation}</p>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              {analysis.case_overview && (
                <Card>
                  <CardHeader title="Legal Position Overview" subtitle={analysis.version_number ? `Version ${analysis.version_number}` : undefined} />
                  <p className="text-sm text-ce-navy whitespace-pre-line">{analysis.case_overview}</p>
                  {analysis.changes_from_previous?.summary && (
                    <p className="mt-3 text-xs text-ce-teal font-medium border-t border-ce-border pt-2">
                      Reassessment delta: {analysis.changes_from_previous.summary}
                    </p>
                  )}
                </Card>
              )}

              {analysis.argument_comparison && (
                (analysis.argument_comparison.plaintiff_arguments?.length || analysis.argument_comparison.defendant_arguments?.length) ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card>
                      <CardHeader title="Plaintiff Arguments" />
                      <ul className="space-y-1.5 text-sm text-ce-navy list-disc pl-4">
                        {(analysis.argument_comparison.plaintiff_arguments || []).map((a, i) => <li key={i}>{a}</li>)}
                      </ul>
                    </Card>
                    <Card>
                      <CardHeader title="Defendant Arguments" />
                      <ul className="space-y-1.5 text-sm text-ce-navy list-disc pl-4">
                        {(analysis.argument_comparison.defendant_arguments || []).map((a, i) => <li key={i}>{a}</li>)}
                      </ul>
                    </Card>
                  </div>
                ) : null
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader title="Case Strengths" />
                  {analysis.strengths.length === 0 ? (
                    <p className="text-sm text-ce-muted">None recorded.</p>
                  ) : (
                    <ul className="space-y-2 text-sm text-ce-navy">
                      {analysis.strengths.map((s, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-ce-teal shrink-0 mt-0.5" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
                <Card>
                  <CardHeader title="Case Weaknesses & Risks" />
                  {analysis.weaknesses.length === 0 ? (
                    <p className="text-sm text-ce-muted">None recorded.</p>
                  ) : (
                    <ul className="space-y-2 text-sm text-ce-navy">
                      {analysis.weaknesses.map((w, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                          <span>{w}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </div>
          )}

          {tab === 'evidence' && (
            <div className="space-y-6">
              {analysis.document_analyses && analysis.document_analyses.length > 0 && (
                <Card>
                  <CardHeader
                    title="Case Document Analysis"
                    subtitle="Uploaded documents processed by OCR / PDF text extraction"
                  />
                  <div className="space-y-3">
                    {analysis.document_analyses.map((doc) => (
                      <div key={doc.doc_id} className="rounded-xl border border-ce-border bg-ce-surface-subtle p-4 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-sm text-ce-navy">
                            {doc.name} <span className="text-xs font-normal text-ce-muted">({doc.doc_type} · {doc.side})</span>
                          </span>
                          <Badge tone={doc.extraction_status === 'processed' ? 'mint' : 'red'}>
                            {doc.extraction_status === 'processed' ? 'Processed' : 'Needs Attention / Unreadable'}
                          </Badge>
                        </div>
                        <p className="text-sm text-ce-navy">{doc.summary}</p>
                        {doc.dates_and_events?.length > 0 && (
                          <p className="text-xs text-ce-muted">
                            <strong>Dates & Events:</strong> {doc.dates_and_events.join('; ')}
                          </p>
                        )}
                        {doc.legal_issues?.length > 0 && (
                          <p className="text-xs text-ce-teal">
                            <strong>Issues Addressed:</strong> {doc.legal_issues.join('; ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              <Card>
                <CardHeader
                  title="Issue-Wise Evidence Sufficiency"
                  subtitle="Every SATISFIED item is verified against uploaded document pages"
                />
                <div className="space-y-3">
                  {analysis.requirements.map((r) => (
                    <div key={r.id} className="rounded-xl border border-ce-border bg-ce-surface-subtle p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <FileCheck className="h-4 w-4 text-ce-teal" />
                          <span className="font-bold text-ce-navy text-sm">{r.issue_title}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone="navy">{r.importance}</Badge>
                          <Badge tone={bandTone(r.status)}>{r.status.replace(/_/g, ' ')}</Badge>
                        </div>
                      </div>
                      {r.legal_basis && <p className="text-xs font-medium text-ce-teal">{r.legal_basis}</p>}
                      <p className="text-sm text-ce-navy">{r.reason}</p>
                      {r.source_document_name && (
                        <p className="text-xs text-ce-muted">
                          Source: <strong className="text-ce-navy">{r.source_document_name}</strong>
                          {r.page_ref ? ` · ${r.page_ref}` : ''}
                          {r.paragraph_ref ? ` · ${r.paragraph_ref}` : ''}
                        </p>
                      )}
                      {r.quoted_passage && (
                        <blockquote className="text-xs italic text-ce-muted border-l-2 border-ce-teal pl-3">
                          “{r.quoted_passage}”
                        </blockquote>
                      )}
                    </div>
                  ))}
                </div>
              </Card>

              {analysis.mentioned_but_not_uploaded && analysis.mentioned_but_not_uploaded.length > 0 && (
                <Card>
                  <CardHeader
                    title="Documents Mentioned But Not Uploaded"
                    subtitle="Referenced in pleadings or correspondence but missing from the case folder"
                  />
                  <div className="space-y-2.5">
                    {analysis.mentioned_but_not_uploaded.map((m, idx) => (
                      <div key={idx} className="rounded-xl border border-ce-border bg-ce-surface-subtle p-3.5 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-ce-navy">{m.document_name}</span>
                          <Badge tone={m.priority === 'critical' || m.priority === 'high' ? 'red' : 'amber'}>{m.priority}</Badge>
                        </div>
                        <p className="text-xs text-ce-teal">Mentioned in: {m.mentioned_in} · Issue: {m.relevant_issue}</p>
                        <p className="text-sm text-ce-navy">{m.why_relevant}</p>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              <Card>
                <CardHeader
                  title="Potential Cross-Document Inconsistencies"
                  subtitle="Neutral flags requiring lawyer verification"
                />
                {analysis.contradictions.length === 0 ? (
                  <p className="text-sm text-ce-muted">No material inconsistencies detected.</p>
                ) : (
                  <div className="space-y-3">
                    {analysis.contradictions.map((con) => (
                      <div key={con.id} className="rounded-xl border border-ce-border bg-ce-surface-subtle p-4 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-ce-navy flex items-center gap-2">
                            <ShieldAlert className="h-4 w-4 text-red-600" />
                            Potential Inconsistency
                          </span>
                          <Badge tone={con.severity === 'high' ? 'red' : 'amber'}>{con.severity}</Badge>
                        </div>
                        <p className="text-sm text-ce-navy">{con.description}</p>
                        <p className="text-xs text-ce-muted">
                          {[
                            con.doc_a_name ? `${con.doc_a_name} (${con.ref_a})` : '',
                            con.doc_b_name ? `${con.doc_b_name} (${con.ref_b})` : '',
                          ]
                            .filter(Boolean)
                            .join(' vs ')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}

          {tab === 'judgments' && (
            <div className="space-y-6">
              {analysis.precedent_status_note && (
                <Banner variant="info" title="Legal Research Status">
                  <p>{analysis.precedent_status_note}</p>
                  {analysis.saved_precedents_summary && (
                    <p className="text-xs mt-1">
                      Saved precedents on case: <strong>{analysis.saved_precedents_summary.saved_total ?? 0}</strong>{' '}
                      ({analysis.saved_precedents_summary.saved_with_kanoon_ref ?? 0} with Kanoon.dev ID included in full-text analysis
                      {(analysis.saved_precedents_summary.saved_snippet_only_not_full_text?.length ?? 0) > 0
                        ? `; ${analysis.saved_precedents_summary.saved_snippet_only_not_full_text?.length} manual/snippet-only not full-text analysed`
                        : ''}).
                    </p>
                  )}
                </Banner>
              )}

              {analysis.success_patterns.length > 0 && (
                <Card>
                  <CardHeader title="Precedent Success Patterns" subtitle="Aggregated from analysed similar judgments" />
                  <div className="space-y-2.5">
                    {analysis.success_patterns.map((pat) => (
                      <div key={pat.id} className="rounded-xl border border-ce-border p-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-ce-navy">{pat.factor}</p>
                          <p className="text-xs text-ce-muted">{pat.explanation}</p>
                        </div>
                        <Badge tone={pat.present_in_current_case ? 'mint' : 'amber'}>
                          {pat.present_in_current_case ? 'Present in case' : 'Gap / Unverified'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {analysis.similar_court_cases && analysis.similar_court_cases.length > 0 && (
                <Card>
                  <CardHeader title="Similar CourtEase Case Records" subtitle="Authorized & concluded cases in the same dispute category" />
                  <div className="space-y-2.5">
                    {analysis.similar_court_cases.map((sc) => (
                      <div key={sc.case_id} className="rounded-xl border border-ce-border p-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-ce-navy">{sc.title} ({sc.case_no})</p>
                          <p className="text-xs text-ce-muted">{sc.court} · {sc.case_type} · {sc.match_reason}</p>
                        </div>
                        <Badge tone="navy">{sc.status}</Badge>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              <Card>
                <CardHeader title="Similar Historical Judgments" subtitle="Current case vs previous court decisions" />
                {analysis.precedents.length === 0 ? (
                  <p className="text-sm text-ce-muted">No historical judgments retrieved for this run.</p>
                ) : (
                  <div className="space-y-4">
                    {analysis.precedents.map((pr) => (
                      <div key={pr.id} className="rounded-xl border border-ce-border bg-ce-surface-subtle p-4 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-ce-navy flex items-center gap-2">
                              <BookOpen className="h-4 w-4 text-ce-teal shrink-0" />
                              {pr.title}
                            </p>
                            <p className="text-xs text-ce-muted mt-0.5">
                              {[pr.court, pr.decision_date, pr.citation].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge tone="mint">{Math.round(pr.similarity_score * 100)}% match</Badge>
                            <Badge tone="navy">{pr.outcome}</Badge>
                          </div>
                        </div>
                        <p className="text-sm text-ce-navy">{pr.similarity_reason}</p>
                        {pr.deciding_factors.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-xs font-bold uppercase text-ce-muted">Deciding Factors</p>
                            <ul className="space-y-1 text-xs text-ce-navy">
                              {pr.deciding_factors.map((df, i) => (
                                <li key={i}>
                                  • {df.factor} <span className="text-ce-teal font-semibold">[{df.paragraph_ref}]</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          {pr.similar_facts.length > 0 && (
                            <div className="bg-white rounded-lg p-2.5 border border-ce-border">
                              <p className="font-bold text-ce-navy mb-1">Similar Facts</p>
                              <ul className="list-disc pl-4 space-y-0.5 text-ce-muted">
                                {pr.similar_facts.map((f, i) => <li key={i}>{f}</li>)}
                              </ul>
                            </div>
                          )}
                          {pr.different_facts.length > 0 && (
                            <div className="bg-white rounded-lg p-2.5 border border-ce-border">
                              <p className="font-bold text-ce-navy mb-1">Distinguishing Facts</p>
                              <ul className="list-disc pl-4 space-y-0.5 text-ce-muted">
                                {pr.different_facts.map((f, i) => <li key={i}>{f}</li>)}
                              </ul>
                            </div>
                          )}
                        </div>
                        {pr.url && (
                          <a
                            href={pr.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ce-teal hover:underline"
                          >
                            Open original source <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}

          {tab === 'strategy' && (
            <div className="space-y-6">
              {analysis.risk_assessment && analysis.risk_assessment.overall_risk && (
                <Card>
                  <CardHeader
                    title="Litigation Risk Assessment"
                    action={<Badge tone={analysis.risk_assessment.overall_risk.toLowerCase() === 'high' ? 'red' : 'amber'}>Overall Risk: {analysis.risk_assessment.overall_risk}</Badge>}
                  />
                  {analysis.risk_assessment.procedural_risk && (
                    <p className="text-sm text-ce-navy mb-3"><strong>Procedural Risk:</strong> {analysis.risk_assessment.procedural_risk}</p>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="rounded-xl border border-ce-border p-3">
                      <p className="font-bold text-ce-navy mb-1">Plaintiff-Side Risks</p>
                      <ul className="list-disc pl-4 space-y-1 text-ce-muted">
                        {(analysis.risk_assessment.plaintiff_risks || []).map((r, i) => <li key={i}>{r}</li>)}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-ce-border p-3">
                      <p className="font-bold text-ce-navy mb-1">Defendant-Side Risks</p>
                      <ul className="list-disc pl-4 space-y-1 text-ce-muted">
                        {(analysis.risk_assessment.defendant_risks || []).map((r, i) => <li key={i}>{r}</li>)}
                      </ul>
                    </div>
                  </div>
                </Card>
              )}

              {analysis.future_evidence_recommendations && analysis.future_evidence_recommendations.length > 0 && (
                <Card>
                  <CardHeader title="Future Evidence Recommendation Engine" subtitle="Conditional preparation if opposing side disputes key facts" />
                  <div className="space-y-2.5">
                    {analysis.future_evidence_recommendations.map((fe, idx) => (
                      <div key={idx} className="rounded-xl border border-ce-border bg-ce-surface-subtle p-3.5 space-y-1">
                        <p className="text-sm font-bold text-ce-navy">{fe.recommended_document}</p>
                        <p className="text-xs text-ce-teal">Trigger: {fe.scenario_trigger}</p>
                        <p className="text-xs text-ce-navy">{fe.legal_relevance}</p>
                        <p className="text-xs text-ce-muted">Status: {fe.available_vs_needed}</p>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {analysis.outcome_assessment_by_relief && (analysis.outcome_assessment_by_relief.main_relief || analysis.outcome_assessment_by_relief.probability_note) && (
                <Card>
                  <CardHeader title="Outcome Assessment by Relief" subtitle="Qualitative assessment without invented win percentages" />
                  <div className="space-y-2 text-sm text-ce-navy">
                    {analysis.outcome_assessment_by_relief.main_relief && (
                      <p><strong>Main Relief:</strong> {analysis.outcome_assessment_by_relief.main_relief}</p>
                    )}
                    {analysis.outcome_assessment_by_relief.alternative_relief && (
                      <p><strong>Alternative Relief:</strong> {analysis.outcome_assessment_by_relief.alternative_relief}</p>
                    )}
                    {analysis.outcome_assessment_by_relief.interim_relief && (
                      <p><strong>Interim Relief:</strong> {analysis.outcome_assessment_by_relief.interim_relief}</p>
                    )}
                    {analysis.outcome_assessment_by_relief.procedural_risks && (
                      <p><strong>Procedural Risks:</strong> {analysis.outcome_assessment_by_relief.procedural_risks}</p>
                    )}
                    {analysis.outcome_assessment_by_relief.probability_note && (
                      <p className="text-xs text-ce-muted border-t border-ce-border pt-2">
                        {analysis.outcome_assessment_by_relief.probability_note}
                      </p>
                    )}
                  </div>
                </Card>
              )}

              {analysis.outcome_scenarios.length > 0 && (
                <Card>
                  <CardHeader title="Possible Outcome Scenarios" subtitle="Grounded scenarios without invented win probabilities" />
                  <div className="space-y-3">
                    {analysis.outcome_scenarios.map((sc, i) => (
                      <div key={i} className="rounded-xl border border-ce-border bg-ce-surface-subtle p-4 space-y-2">
                        <p className="font-bold text-ce-navy flex items-center gap-2">
                          <Scale className="h-4 w-4 text-ce-teal" />
                          {sc.scenario}
                        </p>
                        <p className="text-sm text-ce-navy">{sc.why_possible}</p>
                        {sc.uncertainties?.length > 0 && (
                          <p className="text-xs text-ce-muted">
                            <strong>Uncertainties:</strong> {sc.uncertainties.join('; ')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              <Card>
                <CardHeader title="Recommended Actions & Opposing Arguments" />
                <div className="space-y-3">
                  {analysis.recommendations.map((rec) => (
                    <div key={rec.id} className="rounded-xl border border-ce-border p-4 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-sm text-ce-navy">{rec.title || rec.rec_type}</span>
                        <div className="flex items-center gap-2">
                          <Badge tone="navy">{rec.rec_type}</Badge>
                          <Badge tone={rec.priority === 'high' ? 'red' : 'amber'}>{rec.priority}</Badge>
                        </div>
                      </div>
                      <p className="text-sm text-ce-navy">{rec.text}</p>
                      {rec.possible_source && (
                        <p className="text-xs text-ce-muted">Possible source: {rec.possible_source}</p>
                      )}
                    </div>
                  ))}
                </div>
              </Card>

              <Card>
                <CardHeader title="Lawyer Private Working Notes" subtitle="Visible only to your side's counsel" />
                <Textarea
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  rows={5}
                  placeholder="Add private hearing preparation or strategy notes..."
                />
                <div className="mt-3 flex justify-end">
                  <Button loading={savingNotes} onClick={handleSaveNotes}>
                    Save Working Notes
                  </Button>
                </div>
              </Card>
            </div>
          )}

          {tab === 'history' && (
            <Card>
              <CardHeader title="Analysis History" subtitle="Persisted runs for this case" />
              <div className="space-y-2.5">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-ce-border p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-bold text-sm text-ce-navy">
                        Run #{item.id} · {item.band} ({item.overall_score !== null ? `${Math.round(item.overall_score)}/100` : 'N/A'})
                      </p>
                      <p className="text-xs text-ce-muted">
                        Status: {item.status} · {item.created_at ? formatTimestamp(item.created_at) : ''}
                        {item.is_stale ? ' · Outdated' : ''}
                      </p>
                    </div>
                    {item.status === 'COMPLETED' && (
                      <Button size="sm" variant="outline" onClick={() => handleOpenRun(item.id)}>
                        View Run
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      ) : null}
    </div>
  );
}
