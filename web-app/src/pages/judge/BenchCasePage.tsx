import { useMemo, useState, type FormEvent } from 'react';
import {
  Bookmark,
  Download,
  ExternalLink,
  FileSearch,
  Gavel,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserMinus,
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
  Dialog,
  EmptyState,
  Input,
  Select,
  Textarea,
  useToast,
} from '../../components/ui';
import { useWorkspaceSync } from '../../hooks/useWorkspaceSync';
import {
  analysisService,
  ApiError,
  documentsService,
  judgeService,
} from '../../services';
import { useAuth } from '../../store/AuthContext';
import type { IntegrityCheckDto } from '../../types/api';
import {
  caseLabel,
  formatTimestamp,
  isCaseOverdue,
} from '../../utils/caseHelpers';

export function BenchCasePage() {
  const { id } = useParams();
  const caseId = Number(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, loading, error, reload } = useWorkspaceSync();

  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const [reviewConfirm, setReviewConfirm] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  const [orderKind, setOrderKind] = useState('Order');
  const [orderTitle, setOrderTitle] = useState('');
  const [orderBody, setOrderBody] = useState('');

  const [closeOpen, setCloseOpen] = useState(false);
  const [closeReason, setCloseReason] = useState('');

  const [recuseOpen, setRecuseOpen] = useState(false);
  const [recuseReason, setRecuseReason] = useState('');

  const [integrity, setIntegrity] = useState<IntegrityCheckDto | null>(null);
  const [busy, setBusy] = useState(false);

  const me = user?.id ?? 0;
  const c = useMemo(
    () => data.cases.find((item) => item.id === caseId && item.judge_id === me),
    [data.cases, caseId, me],
  );

  const notes = useMemo(
    () => (c ? data.notes.filter((n) => n.case_id === c.id) : []),
    [c, data.notes],
  );

  const userName = useMemo(() => {
    const map = new Map<number, string>();
    data.users.forEach((u) => map.set(u.id, u.full_name));
    return (uid: number) => map.get(uid) || '-';
  }, [data.users]);

  const filedDocs = useMemo(
    () => (c ? data.docs.filter((d) => d.case_id === c.id && d.filed) : []),
    [c, data.docs],
  );

  const orders = useMemo(
    () => (c ? data.orders.filter((o) => o.case_id === c.id) : []),
    [c, data.orders],
  );

  async function handleStartReview() {
    if (!c) return;
    setBusy(true);
    try {
      await judgeService.startReview(c.id);
      setReviewConfirm(false);
      showToast('Bench review started.', 'success');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to start review.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleIssueOrder(e: FormEvent) {
    e.preventDefault();
    if (!c || !orderTitle.trim() || !orderBody.trim()) return;
    setBusy(true);
    try {
      await judgeService.issueOrder(c.id, {
        kind: orderKind,
        title: orderTitle.trim(),
        body: orderBody.trim(),
      });
      setOrderOpen(false);
      setOrderTitle('');
      setOrderBody('');
      showToast(`${orderKind} issued.`, 'success');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to issue order.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleCloseCase(e: FormEvent) {
    e.preventDefault();
    if (!c || closeReason.trim().length < 5) {
      showToast('Enter a closing reason (5+ characters).', 'error');
      return;
    }
    setBusy(true);
    try {
      await judgeService.closeCase(c.id, closeReason.trim());
      setCloseOpen(false);
      setCloseReason('');
      showToast('Case closed.', 'success');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to close case.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleRecuse(e: FormEvent) {
    e.preventDefault();
    if (!c || recuseReason.trim().length < 5) {
      showToast('Enter a reason for stepping aside (5+ characters).', 'error');
      return;
    }
    setBusy(true);
    try {
      await judgeService.recuse(c.id, recuseReason.trim());
      setRecuseOpen(false);
      showToast('Case returned to registry for re-allocation.', 'info');
      navigate('/judge', { replace: true });
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to recuse.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!c || !noteText.trim() || savingNote) return;
    setSavingNote(true);
    try {
      await judgeService.addNote(c.id, noteText.trim());
      setNoteText('');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to add note.', 'error');
    } finally {
      setSavingNote(false);
    }
  }

  async function handleDeleteNote(noteId: number) {
    try {
      await judgeService.deleteNote(noteId);
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to delete note.', 'error');
    }
  }

  if (loading) return <CardSkeleton />;
  if (error) return <Banner variant="danger">{error}</Banner>;
  if (!c) {
    return (
      <EmptyState
        title="Case not found"
        description="This case is not allocated to your courtroom."
        action={<Button onClick={() => navigate('/judge')}>Back to Bench</Button>}
      />
    );
  }

  const canStartReview = c.status === 'pleadings' || isCaseOverdue(c);
  const canIssueOrder = c.status === 'notice' || c.status === 'pleadings' || c.status === 'review';
  const canRecuse = ['allocated', 'notice', 'pleadings', 'review'].includes(c.status);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Bench View · ${caseLabel(c)}`}
        title={c.title}
        subtitle={`${c.case_type} · ${c.court}${c.courtroom ? `, ${c.courtroom}` : ''}`}
        backTo="/judge"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canStartReview && (
              <Button leftIcon={<Gavel className="h-4 w-4" />} onClick={() => setReviewConfirm(true)}>
                Start review
              </Button>
            )}
            {canIssueOrder && (
              <Button variant="secondary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setOrderOpen(true)}>
                Issue order
              </Button>
            )}
            {c.status !== 'closed' && (
              <Button variant="outline" onClick={() => setCloseOpen(true)}>
                Close case
              </Button>
            )}
            {canRecuse && (
              <Button
                variant="outline"
                leftIcon={<UserMinus className="h-4 w-4 text-ce-red" />}
                onClick={() => setRecuseOpen(true)}
              >
                Step aside
              </Button>
            )}
          </div>
        }
      />

      {isCaseOverdue(c) && (
        <Banner variant="warning" title="Response period ended">
          The respondent has not appeared by {c.response_due}. You may start the bench review.
        </Banner>
      )}

      <CaseProgress status={c.status} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <Card>
            <CardHeader title="Case Summary" action={<CaseStatusPill status={c.status} />} />
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-ce-muted">Claimant</dt>
                <dd className="font-semibold text-ce-navy">{c.claimant}</dd>
                <dd className="text-xs text-ce-muted">Advocate: {userName(c.claimant_team[0] || 0)}</dd>
              </div>
              <div>
                <dt className="text-xs text-ce-muted">Respondent</dt>
                <dd className="font-semibold text-ce-navy">{c.respondent}</dd>
                <dd className="text-xs text-ce-muted">
                  Advocate: {c.respondent_team[0] ? userName(c.respondent_team[0]) : 'Not yet appeared'}
                </dd>
              </div>
              {c.response_due && (
                <div>
                  <dt className="text-xs text-ce-muted">Response Due</dt>
                  <dd className="font-semibold text-ce-teal">{c.response_due}</dd>
                </div>
              )}
              {c.case_code && (
                <div>
                  <dt className="text-xs text-ce-muted">Notice Paper</dt>
                  <dd className="mt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<Download className="h-3.5 w-3.5" />}
                      onClick={() => analysisService.downloadNoticePdf(c.id)}
                    >
                      Download Notice PDF
                    </Button>
                  </dd>
                </div>
              )}
            </dl>
          </Card>

          <Card>
            <CardHeader title="Filed Documents" subtitle="Pleadings and evidence submitted to the court" />
            {filedDocs.length === 0 ? (
              <p className="text-sm text-ce-muted">No filed documents yet.</p>
            ) : (
              <div className="divide-y divide-ce-border">
                {filedDocs.map((d) => (
                  <div key={d.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-ce-navy">{d.name}</p>
                      <p className="text-xs text-ce-muted">
                        {d.doc_type} · {d.side} · {d.pages} page{d.pages === 1 ? '' : 's'}
                      </p>
                    </div>
                    {d.has_file && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => documentsService.openContent(d.id)}
                          leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
                        >
                          View
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            try {
                              setIntegrity(await documentsService.checkIntegrity(d.id));
                            } catch (err) {
                              showToast(err instanceof ApiError ? err.message : 'Check failed.', 'error');
                            }
                          }}
                          aria-label="Verify integrity"
                        >
                          <ShieldCheck className="h-4 w-4 text-ce-teal" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="Orders & Judgments" />
            {orders.length === 0 ? (
              <p className="text-sm text-ce-muted">No orders issued yet.</p>
            ) : (
              <div className="space-y-3">
                {orders.map((o) => (
                  <div key={o.id} className="rounded-xl border border-ce-border bg-ce-surface-subtle p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Badge tone="navy">{o.kind}</Badge>
                        <p className="font-bold text-ce-navy mt-1">{o.title}</p>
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
          <Card>
            <CardHeader title="Research & Analysis" subtitle="Automated tools & legal citations" />
            <div className="space-y-2.5">
              {[
                {
                  title: 'Case Analysis',
                  desc: 'Document reader, timeline, issues, verify & report',
                  icon: <FileSearch className="h-4 w-4 text-ce-teal" />,
                  to: `/cases/${c.id}/analysis`,
                },
                {
                  title: 'Law Search',
                  desc: 'Search Indian Kanoon.dev judgments & statutes',
                  icon: <Search className="h-4 w-4 text-ce-teal" />,
                  to: `/cases/${c.id}/law`,
                },
                {
                  title: 'Saved Precedents',
                  desc: 'Manage citations saved for this case',
                  icon: <Bookmark className="h-4 w-4 text-ce-teal" />,
                  to: `/cases/${c.id}/precedents`,
                },
              ].map((t) => (
                <button
                  key={t.to}
                  type="button"
                  onClick={() => navigate(t.to)}
                  className="w-full rounded-xl border border-ce-border bg-ce-surface-subtle hover:bg-ce-mint/45 hover:border-ce-teal/40 p-3.5 flex items-center gap-3 text-left transition-colors cursor-pointer"
                >
                  <div className="h-9 w-9 rounded-xl bg-white border border-ce-border flex items-center justify-center shrink-0">
                    {t.icon}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-ce-navy">{t.title}</p>
                    <p className="text-xs text-ce-muted">{t.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Private Bench Notes"
              subtitle="Visible only to you"
              action={<Lock className="h-4 w-4 text-ce-muted" />}
            />
            <form onSubmit={handleAddNote} className="space-y-2.5 mb-4">
              <Textarea
                placeholder="Write a private bench note..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                rows={3}
              />
              <div className="flex justify-end">
                <Button type="submit" size="sm" loading={savingNote}>
                  Save note
                </Button>
              </div>
            </form>

            <div className="space-y-2.5">
              {notes.length === 0 ? (
                <p className="text-xs text-ce-muted">No private notes yet.</p>
              ) : (
                notes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl bg-ce-surface-subtle border border-ce-border p-3 flex items-start justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm text-ce-navy whitespace-pre-line">{n.text}</p>
                      <p className="text-[11px] text-ce-muted mt-1">{formatTimestamp(n.created_at)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(n.id)}
                      aria-label="Delete note"
                      className="text-ce-muted hover:text-ce-red p-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={reviewConfirm}
        onClose={() => setReviewConfirm(false)}
        onConfirm={handleStartReview}
        title="Start bench review?"
        message="This moves the case to Under review and notifies both sides."
        confirmLabel="Start review"
        loading={busy}
      />

      <Dialog open={orderOpen} onClose={() => setOrderOpen(false)} title="Issue Order or Judgment" size="md">
        <form onSubmit={handleIssueOrder} className="space-y-4">
          <Select
            label="Order Type"
            value={orderKind}
            onChange={(e) => setOrderKind(e.target.value)}
            options={[
              { label: 'Order', value: 'Order' },
              { label: 'Interim order', value: 'Interim order' },
              ...(c.status === 'review' ? [{ label: 'Judgment', value: 'Judgment' }] : []),
            ]}
          />
          <Input
            label="Title"
            placeholder="e.g. Direction for production of records"
            value={orderTitle}
            onChange={(e) => setOrderTitle(e.target.value)}
            required
          />
          <Textarea
            label="Order Text"
            placeholder="Write the full order..."
            value={orderBody}
            onChange={(e) => setOrderBody(e.target.value)}
            rows={5}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOrderOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Issue {orderKind}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={closeOpen} onClose={() => setCloseOpen(false)} title="Close Case" size="sm">
        <form onSubmit={handleCloseCase} className="space-y-4">
          <Textarea
            label="Closing Reason"
            placeholder="e.g. Disposed of after final judgment"
            value={closeReason}
            onChange={(e) => setCloseReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCloseOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Close case
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={recuseOpen} onClose={() => setRecuseOpen(false)} title="Step Aside (Recuse)" size="sm">
        <form onSubmit={handleRecuse} className="space-y-4">
          <Textarea
            label="Reason"
            placeholder="Reason for stepping aside..."
            value={recuseReason}
            onChange={(e) => setRecuseReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRecuseOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={busy}>
              Step aside
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(integrity)}
        onClose={() => setIntegrity(null)}
        title="Document Integrity"
        size="sm"
      >
        {integrity && (
          <div className="space-y-3 text-sm">
            <Badge tone={integrity.status === 'verified' ? 'mint' : 'amber'}>
              {integrity.status.toUpperCase()}
            </Badge>
            <p className="text-ce-navy">{integrity.message}</p>
            {integrity.code && (
              <p className="font-mono text-xs bg-ce-surface-subtle p-3 rounded-xl border border-ce-border break-all">
                {integrity.code} · {integrity.sha256}
              </p>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
