import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Download,
  ExternalLink,
  FileText,
  History,
  Play,
  RefreshCw,
  Scale,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import {
  Badge,
  Banner,
  Button,
  Card,
  CardHeader,
  Dialog,
  EmptyState,
  Skeleton,
  useToast,
} from '../../components/ui';
import { analysisService, ApiError } from '../../services';
import { useAuth } from '../../store/AuthContext';
import type {
  DocPagesDto,
  FlagsDto,
  HistoryDto,
  IssuesDto,
  PapersDto,
  ReadingDto,
  SummaryDto,
  TimelineDto,
} from '../../types/api';
import { formatTimestamp } from '../../utils/caseHelpers';
import { cn } from '../../utils/cn';

type TabKey = 'reading' | 'timeline' | 'issues' | 'flags' | 'report' | 'papers' | 'history';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'reading', label: 'Documents' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'issues', label: 'Issues' },
  { key: 'flags', label: 'Verify' },
  { key: 'report', label: 'Report' },
  { key: 'papers', label: 'Papers' },
  { key: 'history', label: 'History' },
];

export function AnalysisPage() {
  const { id } = useParams();
  const caseId = Number(id);
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<TabKey>('reading');
  const [summary, setSummary] = useState<SummaryDto | null>(null);
  const [reading, setReading] = useState<ReadingDto | null>(null);
  const [timeline, setTimeline] = useState<TimelineDto | null>(null);
  const [issues, setIssues] = useState<IssuesDto | null>(null);
  const [flags, setFlags] = useState<FlagsDto | null>(null);
  const [papers, setPapers] = useState<PapersDto | null>(null);
  const [history, setHistory] = useState<HistoryDto | null>(null);

  const [loading, setLoading] = useState(true);
  const [startingRead, setStartingRead] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [docPages, setDocPages] = useState<DocPagesDto | null>(null);

  const backPath = user?.role === 'judge' ? `/judge/cases/${caseId}` : `/lawyer/cases/${caseId}`;

  const loadSummaryAndTab = useCallback(
    async (activeTab: TabKey) => {
      setLoading(true);
      setError(null);
      try {
        const sum = await analysisService.getSummary(caseId);
        setSummary(sum);
        analysisService.markSeen(caseId).catch(() => {});

        if (activeTab === 'reading') setReading(await analysisService.getReading(caseId));
        else if (activeTab === 'timeline') setTimeline(await analysisService.getTimeline(caseId));
        else if (activeTab === 'issues') setIssues(await analysisService.getIssues(caseId));
        else if (activeTab === 'flags') setFlags(await analysisService.getFlags(caseId));
        else if (activeTab === 'papers') setPapers(await analysisService.getPapers(caseId));
        else if (activeTab === 'history') setHistory(await analysisService.getHistory(caseId));
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Unable to load analysis.');
      } finally {
        setLoading(false);
      }
    },
    [caseId],
  );

  useEffect(() => {
    loadSummaryAndTab(tab);
  }, [tab, loadSummaryAndTab]);

  async function handleStartReading(force = false) {
    setStartingRead(true);
    try {
      const res = await analysisService.startReading(caseId, force);
      setReading(res);
      showToast('Document reading started.', 'success');
      const sum = await analysisService.getSummary(caseId);
      setSummary(sum);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to start reading.', 'error');
    } finally {
      setStartingRead(false);
    }
  }

  async function handleOpenPages(docId: number) {
    try {
      const res = await analysisService.getDocPages(docId);
      setDocPages(res);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to load pages.', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Automated Case Analysis"
        title={`Case #${caseId} · Analysis`}
        subtitle="Everything runs on the CourtEase server. Verify every item against the source document."
        backTo={backPath}
      />

      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card padding="sm">
            <p className="text-xs text-ce-muted">Docs Analysed</p>
            <p className="text-xl font-bold text-ce-navy">{summary.docs_analysed}</p>
          </Card>
          <Card padding="sm">
            <p className="text-xs text-ce-muted">Dated Events</p>
            <p className="text-xl font-bold text-ce-navy">{summary.events}</p>
          </Card>
          <Card padding="sm">
            <p className="text-xs text-ce-muted">Issues (Disputed)</p>
            <p className="text-xl font-bold text-ce-navy">
              {summary.issues} ({summary.issues_disputed})
            </p>
          </Card>
          <Card padding="sm">
            <p className="text-xs text-ce-muted">Points to Verify</p>
            <p className="text-xl font-bold text-ce-amber-text">{summary.flags}</p>
          </Card>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-ce-border pb-3">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              'px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer',
              tab === t.key
                ? 'bg-ce-navy text-white'
                : 'bg-white border border-ce-border text-ce-muted hover:text-ce-navy',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <Banner variant="danger">{error}</Banner>}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
      ) : (
        <>
          {tab === 'reading' && reading && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ce-muted">
                  OCR status: <strong className="text-ce-navy">{reading.ocr_ready ? 'Ready' : 'Text-only'}</strong>
                  {reading.busy ? ' · Processing in background...' : ''}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                    onClick={() => loadSummaryAndTab('reading')}
                  >
                    Refresh
                  </Button>
                  <Button
                    size="sm"
                    loading={startingRead}
                    leftIcon={<Play className="h-3.5 w-3.5" />}
                    onClick={() => handleStartReading(false)}
                  >
                    Read documents
                  </Button>
                </div>
              </div>

              {reading.items.length === 0 ? (
                <EmptyState title="No documents to read" description="Upload a PDF or image document first." />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {reading.items.map((item) => (
                    <Card key={item.doc_id}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-ce-navy">{item.name}</p>
                          <p className="text-xs text-ce-muted">
                            {item.doc_type} · {item.side} · {item.pages_total} pages
                          </p>
                        </div>
                        <Badge tone={item.status === 'done' ? 'mint' : item.status === 'failed' ? 'red' : 'amber'}>
                          {item.status}
                        </Badge>
                      </div>
                      {item.message && <p className="text-xs text-ce-muted mt-2">{item.message}</p>}
                      {item.status === 'done' && (
                        <div className="mt-3 pt-3 border-t border-ce-border flex items-center justify-between text-xs">
                          <span className="text-ce-muted">
                            Text: {item.pages_text} · OCR: {item.pages_ocr}
                          </span>
                          <Button size="sm" variant="outline" onClick={() => handleOpenPages(item.doc_id)}>
                            Read text
                          </Button>
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'timeline' && timeline && (
            <div className="space-y-3">
              {timeline.events.length === 0 ? (
                <EmptyState icon={<Calendar className="h-5 w-5" />} title="No dated events found" description="Read the uploaded documents first to extract dates." />
              ) : (
                timeline.events.map((ev, i) => (
                  <Card key={i} padding="sm">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge tone="mint">{ev.date_text}</Badge>
                          <span className="text-xs font-bold text-ce-teal">{ev.label}</span>
                        </div>
                        <p className="text-sm text-ce-navy mt-1.5">{ev.sentence}</p>
                        <p className="text-xs text-ce-muted mt-1">
                          {ev.doc_name} · Page {ev.page}
                        </p>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}

          {tab === 'issues' && issues && (
            <div className="space-y-4">
              {issues.issues.length === 0 ? (
                <EmptyState icon={<Scale className="h-5 w-5" />} title="No issues identified yet" description="Upload and read pleadings to extract legal issues." />
              ) : (
                issues.issues.map((iss) => (
                  <Card key={iss.key}>
                    <CardHeader
                      title={iss.title}
                      subtitle={iss.description}
                      action={
                        <Badge tone={iss.disputed ? 'amber' : 'mint'}>
                          {iss.disputed ? 'Disputed' : 'Undisputed / Single side'}
                        </Badge>
                      }
                    />
                    <div className="space-y-2">
                      {iss.passages.map((p, idx) => (
                        <div key={idx} className="rounded-xl bg-ce-surface-subtle border border-ce-border p-3 text-sm">
                          <div className="flex items-center justify-between text-xs text-ce-muted mb-1">
                            <span className="font-semibold text-ce-navy capitalize">
                              {p.side} · {p.doc_name}
                            </span>
                            <span>Page {p.page}</span>
                          </div>
                          <p className="text-ce-navy">{p.sentence}</p>
                        </div>
                      ))}
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}

          {tab === 'flags' && flags && (
            <div className="space-y-4">
              {flags.flags.length === 0 ? (
                <EmptyState icon={<AlertTriangle className="h-5 w-5" />} title="No discrepancies flagged" description="No conflicting amounts, dates, or denials detected." />
              ) : (
                flags.flags.map((f, idx) => (
                  <Card key={idx}>
                    <CardHeader
                      title={f.title}
                      subtitle={f.summary}
                      action={<Badge tone="amber" className="uppercase">{f.kind}</Badge>}
                    />
                    <div className="space-y-2">
                      {f.passages.map((p, pIdx) => (
                        <div key={pIdx} className="rounded-xl bg-ce-surface-subtle border border-ce-border p-3 text-sm">
                          <p className="text-xs font-semibold text-ce-muted mb-1 capitalize">
                            {p.side} · {p.doc_name} (Page {p.page})
                          </p>
                          <p className="text-ce-navy">{p.sentence}</p>
                        </div>
                      ))}
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}

          {tab === 'report' && (
            <Card>
              <CardHeader
                title="Case Analysis PDF Report"
                subtitle="Download or view the compiled server-side analysis report."
              />
              <div className="flex flex-wrap gap-3">
                <Button
                  variant="outline"
                  leftIcon={<ExternalLink className="h-4 w-4" />}
                  onClick={() => analysisService.openReportPdf(caseId)}
                >
                  Open PDF
                </Button>
                <Button
                  leftIcon={<Download className="h-4 w-4" />}
                  onClick={() => analysisService.downloadReportPdf(caseId)}
                >
                  Download Report PDF
                </Button>
              </div>
            </Card>
          )}

          {tab === 'papers' && papers && (
            <div className="space-y-4">
              <Card>
                <CardHeader
                  title="Court Notice"
                  subtitle={papers.notice_note}
                  action={
                    papers.notice_available ? (
                      <Button
                        size="sm"
                        leftIcon={<Download className="h-3.5 w-3.5" />}
                        onClick={() => analysisService.downloadNoticePdf(caseId)}
                      >
                        Notice PDF
                      </Button>
                    ) : null
                  }
                />
              </Card>
              <Card>
                <CardHeader title="Orders" subtitle="Downloadable court orders" />
                {papers.orders.length === 0 ? (
                  <p className="text-sm text-ce-muted">No orders issued yet.</p>
                ) : (
                  <div className="divide-y divide-ce-border">
                    {papers.orders.map((o) => (
                      <div key={o.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-ce-navy">
                            {o.kind}: {o.title}
                          </p>
                          <p className="text-xs text-ce-muted">
                            {o.judge} · {o.date}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={<Download className="h-3.5 w-3.5" />}
                          onClick={() => analysisService.downloadOrderPdf(o.id)}
                        >
                          PDF
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}

          {tab === 'history' && history && (
            <Card>
              <CardHeader
                title="Case History"
                subtitle="Recorded lifecycle milestones"
                action={<History className="h-4 w-4 text-ce-teal" />}
              />
              {history.events.length === 0 ? (
                <p className="text-sm text-ce-muted">No recorded events yet.</p>
              ) : (
                <div className="divide-y divide-ce-border">
                  {history.events.map((ev, i) => (
                    <div key={i} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4 text-sm">
                      <div>
                        <p className="font-semibold text-ce-navy">{ev.text}</p>
                        <p className="text-xs text-ce-muted mt-0.5">
                          {ev.actor || 'System'} ({ev.role || 'system'})
                        </p>
                      </div>
                      <span className="text-xs text-ce-muted shrink-0">{formatTimestamp(ev.at)}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </>
      )}

      <Dialog
        open={Boolean(docPages)}
        onClose={() => setDocPages(null)}
        title={docPages?.name || 'Document Text'}
        subtitle={`Status: ${docPages?.status || ''}`}
        size="lg"
      >
        <div className="space-y-4">
          {docPages?.pages.map((p) => (
            <div key={p.page} className="rounded-xl bg-ce-surface-subtle border border-ce-border p-4">
              <div className="flex items-center justify-between text-xs text-ce-muted mb-2">
                <span className="font-bold text-ce-navy">Page {p.page}</span>
                <Badge tone="neutral">{p.method}</Badge>
              </div>
              <p className="text-sm text-ce-navy whitespace-pre-wrap leading-relaxed">{p.text}</p>
            </div>
          ))}
          {docPages?.pages.length === 0 && (
            <div className="flex items-center gap-2 text-sm text-ce-muted">
              <FileText className="h-4 w-4" />
              <span>No extracted text on this document.</span>
            </div>
          )}
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => setDocPages(null)}>
              Close
            </Button>
          </div>
        </div>
      </Dialog>

      <div className="flex items-center gap-2 text-xs text-ce-muted pt-2">
        <BookOpen className="h-3.5 w-3.5" />
        <span>Automated analysis assists review and does not constitute legal advice.</span>
      </div>
    </div>
  );
}
