import { useMemo, useState, type FormEvent } from 'react';
import { FolderCheck, Gavel } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import {
  Banner,
  Button,
  CaseStatusPill,
  DataTable,
  Dialog,
  Select,
  Textarea,
  useToast,
  type Column,
} from '../../components/ui';
import { useWorkspaceSync } from '../../hooks/useWorkspaceSync';
import { ApiError, registryService } from '../../services';
import type { CaseDto } from '../../types/api';
import { caseLabel } from '../../utils/caseHelpers';

export function AllocationPage() {
  const { showToast } = useToast();
  const { data, loading, error, reload } = useWorkspaceSync();

  const registeredCases = useMemo(
    () => data.cases.filter((c) => c.status === 'registered'),
    [data.cases],
  );

  const judges = useMemo(
    () => data.users.filter((u) => u.role === 'judge' && u.status === 'approved'),
    [data.users],
  );

  const openCountByJudge = useMemo(() => {
    const map = new Map<number, number>();
    data.cases.forEach((c) => {
      if (c.judge_id && c.status !== 'closed') {
        map.set(c.judge_id, (map.get(c.judge_id) || 0) + 1);
      }
    });
    return map;
  }, [data.cases]);

  const [target, setTarget] = useState<CaseDto | null>(null);
  const [selectedJudgeId, setSelectedJudgeId] = useState<string>('');
  const [suggestedId, setSuggestedId] = useState<number>(0);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  function openAllocate(c: CaseDto) {
    const courtJudges = judges.filter((j) => j.court === c.court);
    const pool = courtJudges.length > 0 ? courtJudges : judges;
    const best = pool.reduce<(typeof judges)[number] | null>((acc, j) => {
      if (!acc) return j;
      return (openCountByJudge.get(j.id) || 0) < (openCountByJudge.get(acc.id) || 0) ? j : acc;
    }, null);

    setSuggestedId(best?.id || 0);
    setSelectedJudgeId(String(best?.id || judges[0]?.id || ''));
    setReason('');
    setTarget(c);
  }

  async function handleAllocate(e: FormEvent) {
    e.preventDefault();
    if (!target) return;
    const jid = Number(selectedJudgeId);
    if (!jid) {
      showToast('Select a judge.', 'error');
      return;
    }
    if (suggestedId && jid !== suggestedId && !reason.trim()) {
      showToast('Give a reason for choosing a different judge than suggested.', 'error');
      return;
    }

    setBusy(true);
    try {
      await registryService.allocateCase(target.id, jid, reason.trim());
      setTarget(null);
      showToast('Case allocated to judge.', 'success');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to allocate case.', 'error');
    } finally {
      setBusy(false);
    }
  }

  const columns: Column<CaseDto>[] = [
    {
      key: 'case_no',
      header: 'Case No.',
      render: (c) => <span className="font-bold text-ce-navy">{caseLabel(c)}</span>,
    },
    {
      key: 'title',
      header: 'Title & Parties',
      render: (c) => (
        <div>
          <p className="font-semibold text-ce-navy">{c.title}</p>
          <p className="text-xs text-ce-muted">
            {c.claimant} vs {c.respondent}
          </p>
          {c.registry_note && (
            <p className="text-xs text-ce-amber-text mt-0.5">{c.registry_note}</p>
          )}
        </div>
      ),
    },
    {
      key: 'court',
      header: 'Court',
      render: (c) => <span className="text-xs text-ce-muted">{c.court}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <CaseStatusPill status={c.status} />,
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (c) => (
        <Button size="sm" leftIcon={<Gavel className="h-3.5 w-3.5" />} onClick={() => openAllocate(c)}>
          Allocate
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Registry · Allocation"
        title="Case Allocation"
        subtitle={`${registeredCases.length} registered case${registeredCases.length === 1 ? '' : 's'} awaiting a judge`}
        backTo="/registry"
      />

      {error && <Banner variant="danger">{error}</Banner>}

      <DataTable
        columns={columns}
        data={registeredCases}
        rowKey={(c) => c.id}
        loading={loading}
        emptyTitle="No cases awaiting allocation"
        emptyDescription="Registered cases appear here for judge assignment."
        emptyAction={<FolderCheck className="h-5 w-5 text-ce-teal" />}
      />

      <Dialog
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title="Allocate to Judge"
        subtitle={target ? `${caseLabel(target)} · ${target.court}` : ''}
        size="sm"
      >
        <form onSubmit={handleAllocate} className="space-y-4">
          <Select
            label="Presiding Judge"
            value={selectedJudgeId}
            onChange={(e) => setSelectedJudgeId(e.target.value)}
            options={judges.map((j) => {
              const count = openCountByJudge.get(j.id) || 0;
              const tag = j.id === suggestedId ? ' (Suggested)' : '';
              return {
                label: `${j.full_name} · ${j.court} (${count} open)${tag}`,
                value: String(j.id),
              };
            })}
          />
          <Textarea
            label={
              suggestedId && Number(selectedJudgeId) !== suggestedId
                ? 'Override Reason (Required)'
                : 'Allocation Note (Optional)'
            }
            placeholder="Reason for allocation..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxChars={200}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Allocate case
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
