import { useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  Edit3,
  FileSearch,
  FileText,
  Search,
  Send,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { CaseProgress } from '../../components/case/CaseProgress';
import { PageHeader } from '../../components/PageHeader';
import {
  Badge,
  Banner,
  Button,
  Card,
  CardHeader,
  CardSkeleton,
  CaseStatusPill,
  ConfirmDialog,
  EmptyState,
  useToast,
} from '../../components/ui';
import { useWorkspaceSync } from '../../hooks/useWorkspaceSync';
import { analysisService, ApiError, casesService } from '../../services';
import { useAuth } from '../../store/AuthContext';
import {
  caseLabel,
  formatTimestamp,
  isCaseEditable,
  isClaimantLead,
  sideOfCase,
} from '../../utils/caseHelpers';

export function LawyerCasePage() {
  const { id } = useParams();
  const caseId = Number(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, loading, error, reload } = useWorkspaceSync();

  const [confirmFile, setConfirmFile] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const me = user?.id ?? 0;
  const c = useMemo(() => data.cases.find((item) => item.id === caseId), [data.cases, caseId]);

  const userName = useMemo(() => {
    const map = new Map<number, string>();
    data.users.forEach((u) => map.set(u.id, u.full_name));
    return (uid: number) => map.get(uid) || '';
  }, [data.users]);

  const side = c ? sideOfCase(c, me) : null;
  const lead = c ? isClaimantLead(c, me) : false;
  const editable = c ? isCaseEditable(c) : false;

  const visibleDocs = useMemo(
    () =>
      c && side
        ? data.docs.filter((d) => d.case_id === c.id && (d.filed || d.side === side))
        : [],
    [c, side, data.docs],
  );

  const caseOrders = useMemo(
    () => (c ? data.orders.filter((o) => o.case_id === c.id) : []),
    [c, data.orders],
  );

  const scrutinyChecks = useMemo(() => {
    if (!c) return [];
    const claimantDocs = visibleDocs.filter((d) => d.side === 'claimant');
    return [
      { label: 'Case details complete', ok: Boolean(c.title.trim() && c.case_type.trim() && c.court.trim()) },
      { label: 'Both parties named', ok: Boolean(c.claimant.trim() && c.respondent.trim()) },
      { label: 'Plaint uploaded', ok: claimantDocs.some((d) => d.doc_type === 'Plaint') },
      { label: 'Vakalatnama uploaded', ok: claimantDocs.some((d) => d.doc_type === 'Vakalatnama') },
      { label: 'Court fee entered', ok: Boolean(c.fee_amount.trim() && c.fee_receipt.trim()) },
    ];
  }, [c, visibleDocs]);

  const readyToFile = scrutinyChecks.length > 0 && scrutinyChecks.every((s) => s.ok);

  async function handleFileCase() {
    if (!c) return;
    setBusy(true);
    try {
      await casesService.fileCase(c.id);
      setConfirmFile(false);
      showToast('Case filed to the court registry.', 'success');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to file case.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteDraft() {
    if (!c) return;
    setBusy(true);
    try {
      await casesService.remove(c.id);
      setConfirmDelete(false);
      showToast('Draft deleted.', 'info');
      navigate('/lawyer', { replace: true });
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to delete draft.', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (error) {
    return <Banner variant="danger">{error}</Banner>;
  }

  if (!c || !side) {
    return (
      <EmptyState
        title="Case not found"
        description="This case may have been removed, or you are not assigned to it."
        action={<Button onClick={() => navigate('/lawyer')}>Back to Dashboard</Button>}
      />
    );
  }

  const claimantLead = c.claimant_team[0] ? userName(c.claimant_team[0]) : '-';
  const respondentLead = c.respondent_team[0] ? userName(c.respondent_team[0]) : 'Not yet appeared';
  const judgeName = c.judge_id ? userName(c.judge_id) : '';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={side === 'claimant' ? "Claimant's Side" : "Respondent's Side"}
        title={`${caseLabel(c)} · ${c.title}`}
        subtitle={`${c.case_type} · ${c.court}`}
        backTo="/lawyer"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {lead && editable && (
              <>
                <Button
                  variant="outline"
                  leftIcon={<Edit3 className="h-4 w-4" />}
                  onClick={() => navigate(`/lawyer/cases/${c.id}/edit`)}
                >
                  Edit draft
                </Button>
                {c.status === 'draft' && (
                  <Button
                    variant="danger"
                    leftIcon={<Trash2 className="h-4 w-4" />}
                    onClick={() => setConfirmDelete(true)}
                  >
                    Delete draft
                  </Button>
                )}
                <Button
                  leftIcon={<Send className="h-4 w-4" />}
                  disabled={!readyToFile}
                  onClick={() => setConfirmFile(true)}
                >
                  File to court
                </Button>
              </>
            )}
          </div>
        }
      />

      {c.status === 'returned' && c.defects.length > 0 && (
        <Banner variant="warning" title="Returned by the registry">
          <ul className="list-disc pl-4 space-y-0.5 mt-1">
            {c.defects.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </Banner>
      )}

      <CaseProgress status={c.status} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <Card>
            <CardHeader
              title="Case Record"
              action={<CaseStatusPill status={c.status} />}
            />
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-ce-muted">Claimant</dt>
                <dd className="font-semibold text-ce-navy mt-0.5">{c.claimant}</dd>
              </div>
              <div>
                <dt className="text-xs text-ce-muted">Respondent</dt>
                <dd className="font-semibold text-ce-navy mt-0.5">{c.respondent}</dd>
              </div>
              <div>
                <dt className="text-xs text-ce-muted">Claimant's Advocate</dt>
                <dd className="font-medium text-ce-navy mt-0.5">{claimantLead || '-'}</dd>
              </div>
              <div>
                <dt className="text-xs text-ce-muted">Respondent's Advocate</dt>
                <dd className="font-medium text-ce-navy mt-0.5">{respondentLead}</dd>
              </div>
              {c.fee_amount && (
                <div>
                  <dt className="text-xs text-ce-muted">Court Fee</dt>
                  <dd className="font-medium text-ce-navy mt-0.5">
                    ₹{c.fee_amount} · {c.fee_receipt}
                  </dd>
                </div>
              )}
              {judgeName && (
                <div>
                  <dt className="text-xs text-ce-muted">Presiding Judge</dt>
                  <dd className="font-medium text-ce-navy mt-0.5">
                    {judgeName}
                    {c.courtroom ? `, ${c.courtroom}` : ''}
                  </dd>
                </div>
              )}
              {c.response_due && (
                <div>
                  <dt className="text-xs text-ce-muted">Response Due</dt>
                  <dd className="font-semibold text-ce-teal mt-0.5">{c.response_due}</dd>
                </div>
              )}
              {c.filed_at > 0 && (
                <div>
                  <dt className="text-xs text-ce-muted">Filed On</dt>
                  <dd className="text-ce-muted mt-0.5">{formatTimestamp(c.filed_at)}</dd>
                </div>
              )}
            </dl>
          </Card>

          {c.case_code && side === 'claimant' && (
            <Card>
              <CardHeader
                title="Notice Case Code"
                subtitle="Share this code with the respondent's advocate to appear"
                action={
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Copy className="h-3.5 w-3.5" />}
                    onClick={() => {
                      navigator.clipboard.writeText(c.case_code);
                      showToast('Case code copied.', 'success');
                    }}
                  >
                    Copy
                  </Button>
                }
              />
              <p className="font-mono text-2xl font-bold tracking-widest text-ce-navy bg-ce-surface-subtle border border-ce-border rounded-xl px-4 py-3 text-center">
                {c.case_code}
              </p>
            </Card>
          )}

          <Card>
            <CardHeader title="Court Orders" subtitle="Orders and judgments issued by the bench" />
            {caseOrders.length === 0 ? (
              <p className="text-sm text-ce-muted">No orders issued yet.</p>
            ) : (
              <div className="space-y-3">
                {caseOrders.map((o) => (
                  <div
                    key={o.id}
                    className="rounded-xl border border-ce-border bg-ce-surface-subtle p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Badge tone="navy">{o.kind}</Badge>
                        <p className="font-bold text-ce-navy mt-1.5">{o.title}</p>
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
                    <p className="text-sm text-ce-muted whitespace-pre-line">{o.body}</p>
                    <p className="text-xs text-ce-muted">{formatTimestamp(o.created_at)}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-6">
          {lead && editable && (
            <Card>
              <CardHeader
                title="Pre-Filing Checklist"
                subtitle="Complete all items before filing to the registry"
              />
              <ul className="space-y-2.5">
                {scrutinyChecks.map((item) => (
                  <li key={item.label} className="flex items-center gap-2.5 text-sm">
                    {item.ok ? (
                      <CheckCircle2 className="h-4 w-4 text-ce-teal shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-ce-muted shrink-0" />
                    )}
                    <span className={item.ok ? 'text-ce-navy font-medium' : 'text-ce-muted'}>
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <CardHeader title="Case Workspace" subtitle="Documents, team collaboration & research" />
            <div className="space-y-2.5">
              {[
                {
                  title: 'Documents',
                  desc: `${visibleDocs.length} visible document${visibleDocs.length === 1 ? '' : 's'}`,
                  icon: <FileText className="h-4 w-4 text-ce-teal" />,
                  to: `/lawyer/cases/${c.id}/docs`,
                },
                {
                  title: 'Team Workspace',
                  desc: 'Co-counsel invites, chat, notes & tasks',
                  icon: <Users className="h-4 w-4 text-ce-teal" />,
                  to: `/lawyer/cases/${c.id}/team`,
                },
                {
                  title: 'Case Analysis',
                  desc: 'Automated reader, timeline, issues & PDF report',
                  icon: <FileSearch className="h-4 w-4 text-ce-teal" />,
                  to: `/cases/${c.id}/analysis`,
                },
                {
                  title: 'Outcome Insights',
                  desc: 'Predictive strength, evidence gaps, precedents & strategy',
                  icon: <Sparkles className="h-4 w-4 text-ce-teal" />,
                  to: `/cases/${c.id}/outcome-insights`,
                },
                {
                  title: 'Law Search',
                  desc: 'Search Indian Kanoon.dev judgments & statutes',
                  icon: <Search className="h-4 w-4 text-ce-teal" />,
                  to: `/cases/${c.id}/law`,
                },
                {
                  title: 'Saved Precedents',
                  desc: 'Review saved and manual citations for this case',
                  icon: <Bookmark className="h-4 w-4 text-ce-teal" />,
                  to: `/cases/${c.id}/precedents`,
                },
              ].map((tool) => (
                <button
                  key={tool.to}
                  type="button"
                  onClick={() => navigate(tool.to)}
                  className="w-full rounded-xl border border-ce-border bg-ce-surface-subtle hover:bg-ce-mint/45 hover:border-ce-teal/40 p-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-xl bg-white border border-ce-border flex items-center justify-center shrink-0">
                      {tool.icon}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-ce-navy">{tool.title}</p>
                      <p className="text-xs text-ce-muted">{tool.desc}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmFile}
        onClose={() => setConfirmFile(false)}
        onConfirm={handleFileCase}
        title="File case to court?"
        message="All claimant draft documents will be locked and submitted to the court registry for scrutiny."
        confirmLabel="File case"
        loading={busy}
      />

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDeleteDraft}
        title="Delete draft case?"
        message="This will permanently remove the draft and its documents."
        confirmLabel="Delete draft"
        danger
        loading={busy}
      />
    </div>
  );
}
