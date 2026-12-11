import { useMemo, useState, type FormEvent } from 'react';
import { Check, UserCheck, X } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import {
  AccountStatusPill,
  Badge,
  Banner,
  Button,
  DataTable,
  Dialog,
  Select,
  Textarea,
  useToast,
  type Column,
} from '../../components/ui';
import { useWorkspaceSync } from '../../hooks/useWorkspaceSync';
import { ApiError, registryService } from '../../services';
import type { UserDto } from '../../types/api';
import { formatTimestamp } from '../../utils/caseHelpers';
import { COURTS, COURT_ROOMS } from '../../utils/constants';

export function AccountRequestsPage() {
  const { showToast } = useToast();
  const { data, loading, error, reload } = useWorkspaceSync();

  const pending = useMemo(
    () => data.users.filter((u) => u.status === 'pending'),
    [data.users],
  );

  const [approveTarget, setApproveTarget] = useState<UserDto | null>(null);
  const [court, setCourt] = useState(COURTS[0]);
  const [courtroom, setCourtroom] = useState(COURT_ROOMS[COURTS[0]][0]);

  const [rejectTarget, setRejectTarget] = useState<UserDto | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  function openApprove(u: UserDto) {
    const initialCourt = COURTS.includes(u.council) ? u.council : COURTS[0];
    setCourt(initialCourt);
    setCourtroom(COURT_ROOMS[initialCourt][0]);
    setApproveTarget(u);
  }

  async function handleApprove(u: UserDto, selectedCourt = '', selectedRoom = '') {
    setBusy(true);
    try {
      const updated = await registryService.approveAccount(u.id, selectedCourt, selectedRoom);
      setApproveTarget(null);
      showToast(`Approved ${updated.full_name} (${updated.registry_id}).`, 'success');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to approve account.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleReject(e: FormEvent) {
    e.preventDefault();
    if (!rejectTarget) return;
    if (reason.trim().length < 3) {
      showToast('Enter a reason for rejecting this request.', 'error');
      return;
    }
    setBusy(true);
    try {
      await registryService.rejectAccount(rejectTarget.id, reason.trim());
      setRejectTarget(null);
      setReason('');
      showToast('Request rejected.', 'info');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to reject account.', 'error');
    } finally {
      setBusy(false);
    }
  }

  const columns: Column<UserDto>[] = [
    {
      key: 'name',
      header: 'Applicant',
      render: (u) => (
        <div>
          <p className="font-semibold text-ce-navy">{u.full_name}</p>
          <p className="text-xs text-ce-muted">
            {u.email} · {u.phone}
          </p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (u) => (
        <Badge tone={u.role === 'judge' ? 'navy' : 'mint'} className="capitalize">
          {u.role}
        </Badge>
      ),
    },
    {
      key: 'credentials',
      header: 'Bar / Employee ID',
      render: (u) => (
        <div className="text-xs">
          <p className="font-semibold text-ce-navy">{u.reg_no}</p>
          <p className="text-ce-muted">{u.council}</p>
        </div>
      ),
    },
    {
      key: 'requested',
      header: 'Requested',
      render: (u) => <span className="text-xs text-ce-muted">{formatTimestamp(u.created_at)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => <AccountStatusPill status={u.status} />,
    },
    {
      key: 'actions',
      header: 'Decision',
      align: 'right',
      render: (u) => (
        <div className="inline-flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            leftIcon={<X className="h-3.5 w-3.5 text-ce-red" />}
            onClick={() => {
              setRejectTarget(u);
              setReason('');
            }}
          >
            Reject
          </Button>
          <Button
            size="sm"
            leftIcon={<Check className="h-3.5 w-3.5" />}
            loading={busy && approveTarget?.id === u.id}
            onClick={() => (u.role === 'judge' ? openApprove(u) : handleApprove(u))}
          >
            Approve
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Registry · Accounts"
        title="Account Requests"
        subtitle={`${pending.length} pending request${pending.length === 1 ? '' : 's'} awaiting verification`}
        backTo="/registry"
      />

      {error && <Banner variant="danger">{error}</Banner>}

      <DataTable
        columns={columns}
        data={pending}
        rowKey={(u) => u.id}
        loading={loading}
        emptyTitle="No pending requests"
        emptyDescription="All judge and advocate account requests have been reviewed."
        emptyAction={<UserCheck className="h-5 w-5 text-ce-teal" />}
      />

      <Dialog
        open={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        title="Assign Judge Courtroom"
        subtitle={`Select court and courtroom for ${approveTarget?.full_name || ''}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setApproveTarget(null)}>
              Cancel
            </Button>
            <Button
              loading={busy}
              onClick={() => approveTarget && handleApprove(approveTarget, court, courtroom)}
            >
              Approve Judge
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="Court"
            value={court}
            onChange={(e) => {
              const next = e.target.value;
              setCourt(next);
              setCourtroom(COURT_ROOMS[next][0]);
            }}
            options={COURTS.map((c) => ({ label: c, value: c }))}
          />
          <Select
            label="Courtroom"
            value={courtroom}
            onChange={(e) => setCourtroom(e.target.value)}
            options={(COURT_ROOMS[court] || []).map((r) => ({ label: r, value: r }))}
          />
        </div>
      </Dialog>

      <Dialog
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Account Request"
        subtitle={`Provide a reason for rejecting ${rejectTarget?.full_name || ''}`}
        size="sm"
      >
        <form onSubmit={handleReject} className="space-y-4">
          <Textarea
            label="Rejection Reason"
            placeholder="e.g. Bar enrolment number could not be verified"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxChars={255}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={busy}>
              Reject request
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
