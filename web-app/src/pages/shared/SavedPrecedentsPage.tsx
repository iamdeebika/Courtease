import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Bookmark, ExternalLink, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardSkeleton,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Input,
  Textarea,
  useToast,
} from '../../components/ui';
import { ApiError, lawService } from '../../services';
import { useAuth } from '../../store/AuthContext';
import type { SavedPrecedentDto } from '../../types/api';
import { formatTimestamp } from '../../utils/caseHelpers';

export function SavedPrecedentsPage() {
  const { id } = useParams();
  const caseId = Number(id) || 0;
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<SavedPrecedentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<SavedPrecedentDto | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [manualOpen, setManualOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [citation, setCitation] = useState('');
  const [court, setCourt] = useState('');
  const [date, setDate] = useState('');
  const [summary, setSummary] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [note, setNote] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  const backTo = user?.role === 'judge' ? `/judge/cases/${caseId}` : `/lawyer/cases/${caseId}`;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await lawService.listPrecedents(caseId);
      setItems(list);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load saved precedents.', 'error');
    } finally {
      setLoading(false);
    }
  }, [caseId, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await lawService.deletePrecedent(deleteTarget.id);
      setItems((prev) => prev.filter((x) => x.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast('Precedent removed.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not remove precedent.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  async function handleSaveManual(e: FormEvent) {
    e.preventDefault();
    setSavingManual(true);
    try {
      const created = await lawService.saveManualPrecedent({
        case_id: caseId,
        title,
        citation,
        court,
        date,
        summary,
        source_url: sourceUrl,
        note,
      });
      setItems((prev) => [created, ...prev]);
      setManualOpen(false);
      setTitle('');
      setCitation('');
      setCourt('');
      setDate('');
      setSummary('');
      setSourceUrl('');
      setNote('');
      showToast('Manual precedent added.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not save manual precedent.', 'error');
    } finally {
      setSavingManual(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Legal Research"
        title="Saved Precedents"
        subtitle="Citations saved for this case from Indian Kanoon.dev or added manually"
        backTo={caseId ? backTo : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Search className="h-4 w-4" />}
              onClick={() => navigate(`/cases/${caseId}/law`)}
            >
              Search Kanoon
            </Button>
            {user?.role === 'lawyer' && caseId > 0 && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Sparkles className="h-4 w-4" />}
                onClick={() => navigate(`/cases/${caseId}/outcome-insights`)}
              >
                Outcome Insights
              </Button>
            )}
            <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setManualOpen(true)}>
              Add Manual
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="space-y-4">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Bookmark className="h-7 w-7 text-ce-teal" />}
            title="No saved precedents yet"
            description="Search Indian Kanoon.dev and save relevant judgments, or add a manual citation for this case."
            action={
              <Button leftIcon={<Search className="h-4 w-4" />} onClick={() => navigate(`/cases/${caseId}/law`)}>
                Search Indian Kanoon
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((p) => (
            <Card key={p.id}>
              <CardHeader
                title={p.title}
                subtitle={[p.court, p.date, p.page ? `Page ${p.page}` : ''].filter(Boolean).join(' · ')}
                action={
                  <div className="flex items-center gap-2">
                    <Badge tone={p.ref ? 'mint' : 'navy'}>{p.ref ? 'Kanoon.dev' : 'Manual'}</Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                      onClick={() => setDeleteTarget(p)}
                    >
                      Remove
                    </Button>
                  </div>
                }
              />
              {p.snippet && <p className="text-sm text-ce-navy mb-2">{p.snippet}</p>}
              {p.note && <p className="text-xs text-ce-teal font-medium mb-2">Note: {p.note}</p>}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ce-muted pt-2 border-t border-ce-border">
                <span>Saved {p.created_at ? formatTimestamp(p.created_at) : ''}</span>
                {(p.page_url || p.source_url) && (
                  <a
                    href={p.page_url || p.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-ce-teal hover:underline"
                  >
                    Open Original Source <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={manualOpen} onClose={() => setManualOpen(false)} title="Add Manual Precedent">
        <form onSubmit={handleSaveManual} className="space-y-3">
          <Input label="Case name *" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Citation" value={citation} onChange={(e) => setCitation(e.target.value)} placeholder="e.g. (2022) 4 SCC 10" />
            <Input label="Date" value={date} onChange={(e) => setDate(e.target.value)} placeholder="e.g. 2022-04-12" />
          </div>
          <Input label="Court" value={court} onChange={(e) => setCourt(e.target.value)} placeholder="e.g. Supreme Court of India" />
          <Input label="Source URL" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://..." />
          <Textarea label="Key holding / summary" rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} />
          <Input label="Private note" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setManualOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingManual}>
              Save Precedent
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Remove saved precedent?"
        message={`Remove "${deleteTarget?.title ?? ''}" from your saved precedents?`}
        confirmLabel="Remove"
        danger
        loading={deleting}
      />
    </div>
  );
}
