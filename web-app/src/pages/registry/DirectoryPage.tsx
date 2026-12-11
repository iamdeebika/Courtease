import { useMemo, useState, type FormEvent } from 'react';
import { Ban, RotateCcw, Search } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import {
  AccountStatusPill,
  Badge,
  Banner,
  Button,
  DataTable,
  Dialog,
  Input,
  Textarea,
  useToast,
  type Column,
} from '../../components/ui';
import { useDebounce } from '../../hooks/useDebounce';
import { useWorkspaceSync } from '../../hooks/useWorkspaceSync';
import { ApiError, registryService } from '../../services';
import type { UserDto } from '../../types/api';

export function DirectoryPage() {
  const { showToast } = useToast();
  const { data, loading, error, reload } = useWorkspaceSync();

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 200);
  const [roleFilter, setRoleFilter] = useState<'all' | 'lawyer' | 'judge'>('all');
  const [suspendTarget, setSuspendTarget] = useState<UserDto | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const users = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return data.users.filter((u) => {
      if (u.role === 'registry') return false;
      if (u.status !== 'approved' && u.status !== 'suspended') return false;
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.registry_id.toLowerCase().includes(q) ||
        u.reg_no.toLowerCase().includes(q)
      );
    });
  }, [data.users, debouncedQuery, roleFilter]);

  async function handleSuspend(e: FormEvent) {
    e.preventDefault();
    if (!suspendTarget || reason.trim().length < 3) {
      showToast('Enter a suspension reason.', 'error');
      return;
    }
    setBusy(true);
    try {
      await registryService.suspendAccount(suspendTarget.id, reason.trim());
      setSuspendTarget(null);
      setReason('');
      showToast('Account suspended.', 'info');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to suspend account.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleReinstate(u: UserDto) {
    setBusy(true);
    try {
      await registryService.reinstateAccount(u.id);
      showToast(`Reinstated ${u.full_name}.`, 'success');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to reinstate account.', 'error');
    } finally {
      setBusy(false);
    }
  }

  const columns: Column<UserDto>[] = [
    {
      key: 'name',
      header: 'User',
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
      key: 'registry_id',
      header: 'Registry ID',
      render: (u) => <span className="font-mono text-xs font-bold text-ce-navy">{u.registry_id || '-'}</span>,
    },
    {
      key: 'role',
      header: 'Role & Posting',
      render: (u) => (
        <div className="space-y-0.5">
          <Badge tone={u.role === 'judge' ? 'navy' : 'mint'} className="capitalize">
            {u.role}
          </Badge>
          <p className="text-xs text-ce-muted">
            {u.role === 'judge' ? `${u.court} · ${u.courtroom}` : u.council}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => <AccountStatusPill status={u.status} />,
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (u) =>
        u.status === 'approved' ? (
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Ban className="h-3.5 w-3.5 text-ce-red" />}
            onClick={() => {
              setSuspendTarget(u);
              setReason('');
            }}
          >
            Suspend
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            loading={busy}
            leftIcon={<RotateCcw className="h-3.5 w-3.5 text-ce-teal" />}
            onClick={() => handleReinstate(u)}
          >
            Reinstate
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Registry · Directory"
        title="User Directory"
        subtitle="Manage approved and suspended judges and advocates."
        backTo="/registry"
        actions={
          <div className="flex items-center gap-2">
            {(['all', 'lawyer', 'judge'] as const).map((r) => (
              <Button
                key={r}
                size="sm"
                variant={roleFilter === r ? 'secondary' : 'outline'}
                onClick={() => setRoleFilter(r)}
                className="capitalize"
              >
                {r}
              </Button>
            ))}
          </div>
        }
      />

      {error && <Banner variant="danger">{error}</Banner>}

      <div className="max-w-sm">
        <Input
          placeholder="Search name, email, or registry ID..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leftIcon={<Search className="h-4 w-4" />}
        />
      </div>

      <DataTable
        columns={columns}
        data={users}
        rowKey={(u) => u.id}
        loading={loading}
        emptyTitle="No matching users"
        emptyDescription="Try another search query or role filter."
      />

      <Dialog
        open={Boolean(suspendTarget)}
        onClose={() => setSuspendTarget(null)}
        title="Suspend Account"
        subtitle={`Suspend ${suspendTarget?.full_name || ''}?`}
        size="sm"
      >
        <form onSubmit={handleSuspend} className="space-y-4">
          <Textarea
            label="Reason"
            placeholder="Reason for suspension..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxChars={255}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSuspendTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={busy}>
              Suspend account
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
