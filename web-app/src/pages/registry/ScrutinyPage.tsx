import { useMemo, useState } from 'react';
import { CheckCircle2, FileCheck2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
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
import { ApiError, registryService } from '../../services';
import { caseLabel, formatTimestamp } from '../../utils/caseHelpers';

export function ScrutinyPage() {
  const { id } = useParams();
  const caseId = Number(id);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { data, loading, error, reload } = useWorkspaceSync();

  const [confirmReg, setConfirmReg] = useState(false);
  const [busy, setBusy] = useState(false);

  const c = useMemo(() => data.cases.find((item) => item.id === caseId), [data.cases, caseId]);
  const docs = useMemo(
    () => (c ? data.docs.filter((d) => d.case_id === c.id && d.filed) : []),
    [c, data.docs],
  );

  const userName = useMemo(() => {
    const map = new Map<number, string>();
    data.users.forEach((u) => map.set(u.id, u.full_name));
    return (uid: number) => map.get(uid) || '-';
  }, [data.users]);

  async function handleRegister() {
    if (!c) return;
    setBusy(true);
    try {
      const updated = await registryService.registerCase(c.id);
      setConfirmReg(false);
      showToast(`Registered as ${updated.case_no}.`, 'success');
      await reload();
      navigate('/registry/allocation', { replace: true });
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to register case.', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <CardSkeleton />;
  if (error) return <Banner variant="danger">{error}</Banner>;
  if (!c) {
    return (
      <EmptyState
        title="Case not found"
        description="This filing could not be located."
        action={<Button onClick={() => navigate('/registry/queue')}>Back to Queue</Button>}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        eyebrow="Registry · Scrutiny"
        title={`${caseLabel(c)} · ${c.title}`}
        subtitle={`${c.case_type} · ${c.court}`}
        backTo="/registry/queue"
        actions={
          c.status === 'filed' ? (
            <Button leftIcon={<FileCheck2 className="h-4 w-4" />} onClick={() => setConfirmReg(true)}>
              Register & Assign Number
            </Button>
          ) : null
        }
      />

      <Card>
        <CardHeader title="Filing Details" action={<CaseStatusPill status={c.status} />} />
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs text-ce-muted">Claimant</dt>
            <dd className="font-semibold text-ce-navy">{c.claimant}</dd>
          </div>
          <div>
            <dt className="text-xs text-ce-muted">Respondent</dt>
            <dd className="font-semibold text-ce-navy">{c.respondent}</dd>
          </div>
          <div>
            <dt className="text-xs text-ce-muted">Claimant Lead Advocate</dt>
            <dd className="font-medium text-ce-navy">{userName(c.claimant_team[0] || 0)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ce-muted">Court Fee</dt>
            <dd className="font-medium text-ce-navy">
              ₹{c.fee_amount || '-'} · {c.fee_receipt || '-'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ce-muted">Filed At</dt>
            <dd className="text-ce-muted">{formatTimestamp(c.filed_at)}</dd>
          </div>
        </dl>
      </Card>

      <Card>
        <CardHeader
          title="Filed Documents (Metadata)"
          subtitle="The registry verifies document types without opening contents."
        />
        {docs.length === 0 ? (
          <p className="text-sm text-ce-muted">No filed documents listed.</p>
        ) : (
          <ul className="divide-y divide-ce-border text-sm">
            {docs.map((d) => (
              <li key={d.id} className="py-2.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-ce-teal shrink-0" />
                  <div>
                    <p className="font-semibold text-ce-navy">{d.name}</p>
                    <p className="text-xs text-ce-muted">
                      {d.doc_type} · {d.pages} page{d.pages === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
                <Badge tone="mint" className="capitalize">
                  {d.side}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={confirmReg}
        onClose={() => setConfirmReg(false)}
        onConfirm={handleRegister}
        title="Register this case?"
        message="This assigns an official OS case number and moves the case to Allocation."
        confirmLabel="Register case"
        loading={busy}
      />
    </div>
  );
}
