import { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckSquare,
  FilePlus2,
  FileText,
  KeyRound,
  Mail,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DashHero } from '../../components/dashboard/DashHero';
import { UpcomingWidget } from '../../components/dashboard/UpcomingWidget';
import {
  Badge,
  Banner,
  Button,
  Card,
  CardHeader,
  CardSkeleton,
  CaseStatusPill,
  DataTable,
  EmptyState,
  Input,
  StatCard,
  useToast,
  type Column,
} from '../../components/ui';
import { useDebounce } from '../../hooks/useDebounce';
import { useWorkspaceSync } from '../../hooks/useWorkspaceSync';
import { ApiError, teamService } from '../../services';
import { useAuth } from '../../store/AuthContext';
import type { CaseDto } from '../../types/api';
import {
  caseLabel,
  formatTodayLong,
  getGreeting,
  isCaseEditable,
  isClaimantLead,
  sideOfCase,
} from '../../utils/caseHelpers';

export function LawyerDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { data, loading, error, reload } = useWorkspaceSync();

  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 200);
  const [respondingId, setRespondingId] = useState<number | null>(null);

  const me = user?.id ?? 0;

  const pendingInvites = useMemo(
    () =>
      data.team.invites.filter(
        (inv) =>
          inv.status === 'pending' &&
          inv.email.toLowerCase() === (user?.email || '').toLowerCase(),
      ),
    [data.team.invites, user?.email],
  );

  const filteredCases = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return data.cases;
    return data.cases.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        caseLabel(c).toLowerCase().includes(q) ||
        c.claimant.toLowerCase().includes(q) ||
        c.respondent.toLowerCase().includes(q),
    );
  }, [data.cases, debouncedQuery]);

  const needAction = useMemo(
    () => filteredCases.filter((c) => isCaseEditable(c) && isClaimantLead(c, me)),
    [filteredCases, me],
  );

  const openTasksCount = useMemo(
    () => data.team.tasks.filter((t) => !t.done && t.assignee_id === me).length,
    [data.team.tasks, me],
  );

  const userNameById = useMemo(() => {
    const map = new Map<number, string>();
    data.users.forEach((u) => map.set(u.id, u.full_name));
    return map;
  }, [data.users]);

  const caseById = useMemo(() => {
    const map = new Map<number, CaseDto>();
    data.cases.forEach((c) => map.set(c.id, c));
    return map;
  }, [data.cases]);

  async function handleRespondInvite(inviteId: number, accept: boolean) {
    setRespondingId(inviteId);
    try {
      await teamService.respondInvite(inviteId, accept);
      showToast(accept ? 'Joined the case team.' : 'Invitation declined.', accept ? 'success' : 'info');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to respond to invitation.', 'error');
    } finally {
      setRespondingId(null);
    }
  }

  const columns: Column<CaseDto>[] = [
    {
      key: 'label',
      header: 'Case',
      render: (c) => <span className="font-bold text-ce-navy whitespace-nowrap">{caseLabel(c)}</span>,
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
        </div>
      ),
    },
    {
      key: 'side',
      header: 'Your Side',
      render: (c) => {
        const side = sideOfCase(c, me);
        return (
          <Badge tone={side === 'claimant' ? 'mint' : 'navy'} className="capitalize">
            {side || '-'}
          </Badge>
        );
      },
    },
    {
      key: 'court',
      header: 'Court',
      render: (c) => <span className="text-ce-muted text-xs">{c.court}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <CaseStatusPill status={c.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <DashHero
        eyebrow="Advocate Workspace"
        greeting={`${getGreeting()}, ${user?.full_name || 'Advocate'}`}
        subtitle={`${user?.registry_id || 'Advocate'} · ${formatTodayLong()}`}
        actions={
          <>
            <Button
              variant="outline"
              className="bg-white/10 text-white border-white/20 hover:bg-white/20 hover:text-white"
              leftIcon={<KeyRound className="h-4 w-4" />}
              onClick={() => navigate('/lawyer/join')}
            >
              Join with code
            </Button>
            <Button
              leftIcon={<FilePlus2 className="h-4 w-4" />}
              onClick={() => navigate('/lawyer/cases/new')}
            >
              File a case
            </Button>
          </>
        }
      />

      {error && (
        <Banner
          variant="danger"
          action={
            <Button size="sm" variant="outline" onClick={reload} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
              Retry
            </Button>
          }
        >
          {error}
        </Banner>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="My Cases"
          value={data.cases.length}
          loading={loading}
          hint="Claimant & respondent"
          tone="teal"
          icon={<Briefcase className="h-5 w-5" />}
        />
        <StatCard
          label="Need Action"
          value={needAction.length + pendingInvites.length}
          loading={loading}
          hint="Drafts, returned & invites"
          tone="amber"
          icon={<FileText className="h-5 w-5" />}
        />
        <StatCard
          label="Visible Documents"
          value={data.docs.length}
          loading={loading}
          hint="Across your cases"
          tone="navy"
          icon={<FileText className="h-5 w-5" />}
        />
        <StatCard
          label="Open Tasks"
          value={openTasksCount}
          loading={loading}
          hint="Assigned to you"
          tone="default"
          icon={<CheckSquare className="h-5 w-5" />}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CardSkeleton />
              <CardSkeleton />
            </div>
          ) : (
            needAction.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-base font-bold text-ce-navy">Needs Your Action</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {needAction.map((c) => (
                    <Card
                      key={c.id}
                      hoverable
                      onClick={() => navigate(`/lawyer/cases/${c.id}`)}
                      className="cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <span className="text-xs font-bold text-ce-teal">{caseLabel(c)}</span>
                        <CaseStatusPill status={c.status} />
                      </div>
                      <p className="font-bold text-ce-navy">{c.title}</p>
                      <p className="text-xs text-ce-muted mt-1">
                        {c.claimant} vs {c.respondent}
                      </p>
                      <p className="text-xs text-ce-amber-text font-medium mt-2">
                        {c.status === 'returned' ? 'Returned for correction' : 'Draft ready to complete & file'}
                      </p>
                    </Card>
                  ))}
                </div>
              </div>
            )
          )}

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-ce-navy">My Cases</h3>
              <div className="w-full sm:w-72">
                <Input
                  placeholder="Search cases, parties, numbers..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  leftIcon={<Search className="h-4 w-4" />}
                />
              </div>
            </div>

            <DataTable
              columns={columns}
              data={filteredCases}
              rowKey={(c) => c.id}
              loading={loading}
              onRowClick={(c) => navigate(`/lawyer/cases/${c.id}`)}
              emptyTitle={data.cases.length === 0 ? 'No cases yet' : 'No matching cases'}
              emptyDescription={
                data.cases.length === 0
                  ? 'File a new civil case or join an existing case using a court notice code.'
                  : 'Try adjusting your search query.'
              }
              emptyAction={
                data.cases.length === 0 ? (
                  <Button size="sm" onClick={() => navigate('/lawyer/cases/new')}>
                    File a case
                  </Button>
                ) : undefined
              }
            />
          </div>
        </div>

        <div className="xl:col-span-4 space-y-6">
          <Card>
            <CardHeader
              title="Team Invitations"
              subtitle="Co-counsel requests sent to your email"
              action={
                pendingInvites.length > 0 ? (
                  <Badge tone="amber">{pendingInvites.length} pending</Badge>
                ) : null
              }
            />
            {pendingInvites.length === 0 ? (
              <EmptyState
                icon={<Mail className="h-5 w-5" />}
                title="No pending invitations"
                description="Invitations from lead advocates appear here."
                className="py-7"
              />
            ) : (
              <div className="space-y-3">
                {pendingInvites.map((inv) => {
                  const invCase = caseById.get(inv.case_id);
                  const fromName = userNameById.get(inv.invited_by) || 'Lead advocate';
                  const busy = respondingId === inv.id;
                  return (
                    <div
                      key={inv.id}
                      className="rounded-xl border border-ce-border bg-ce-surface-subtle p-3.5 space-y-2.5"
                    >
                      <div>
                        <p className="text-sm font-bold text-ce-navy">
                          {invCase?.title || `Case #${inv.case_id}`}
                        </p>
                        <p className="text-xs text-ce-muted mt-0.5">
                          {fromName} invited you to join the {inv.side}'s team
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          fullWidth
                          disabled={busy}
                          onClick={() => handleRespondInvite(inv.id, false)}
                        >
                          Decline
                        </Button>
                        <Button
                          size="sm"
                          fullWidth
                          loading={busy}
                          onClick={() => handleRespondInvite(inv.id, true)}
                        >
                          Accept
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <UpcomingWidget onOpenCase={(id) => navigate(`/lawyer/cases/${id}`)} />
        </div>
      </div>
    </div>
  );
}
