import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  FileCheck2,
  Gavel,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DashHero } from '../../components/dashboard/DashHero';
import { UpcomingWidget } from '../../components/dashboard/UpcomingWidget';
import {
  Banner,
  Button,
  Card,
  CardHeader,
  CaseStatusPill,
  DataTable,
  Input,
  StatCard,
  type Column,
} from '../../components/ui';
import { useDebounce } from '../../hooks/useDebounce';
import { useWorkspaceSync } from '../../hooks/useWorkspaceSync';
import { useAuth } from '../../store/AuthContext';
import { CASE_STATUS_LABELS, type CaseStatus } from '../../types';
import type { CaseDto } from '../../types/api';
import {
  caseLabel,
  getGreeting,
  isCaseOverdue,
  judgeNeedsAttention,
} from '../../utils/caseHelpers';

export function JudgeDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data, loading, error, reload } = useWorkspaceSync();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 200);

  const myCases = useMemo(
    () => data.cases.filter((c) => c.judge_id === (user?.id ?? 0)),
    [data.cases, user?.id],
  );

  const openCases = useMemo(
    () => myCases.filter((c) => c.status !== 'closed'),
    [myCases],
  );

  const overdueCount = useMemo(
    () => openCases.filter(isCaseOverdue).length,
    [openCases],
  );

  const attentionAll = useMemo(
    () => openCases.filter(judgeNeedsAttention),
    [openCases],
  );

  const filteredOpen = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return openCases;
    return openCases.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        caseLabel(c).toLowerCase().includes(q) ||
        c.claimant.toLowerCase().includes(q) ||
        c.respondent.toLowerCase().includes(q),
    );
  }, [openCases, debouncedQuery]);

  const stageCounts = useMemo(() => {
    const counts = new Map<CaseStatus, number>();
    myCases.forEach((c) => counts.set(c.status, (counts.get(c.status) || 0) + 1));
    return Array.from(counts.entries());
  }, [myCases]);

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
      key: 'due',
      header: 'Response Due',
      render: (c) => (
        <span className={isCaseOverdue(c) ? 'text-xs font-bold text-ce-red' : 'text-xs text-ce-muted'}>
          {c.response_due || '-'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Stage',
      render: (c) => <CaseStatusPill status={c.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <DashHero
        eyebrow="Judge Chambers"
        greeting={`${getGreeting()}, ${user?.full_name || 'Your Honour'}`}
        subtitle={`${user?.registry_id || 'Judge'} · ${user?.courtroom || ''}${user?.court ? `, ${user.court}` : ''}`}
        actions={
          <Button
            variant="outline"
            className="bg-white/10 text-white border-white/20 hover:bg-white/20 hover:text-white"
            rightIcon={<ArrowRight className="h-4 w-4" />}
            onClick={() => navigate('/judge/cases')}
          >
            All assigned cases
          </Button>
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

      {overdueCount > 0 && (
        <Banner variant="warning" title={`Response overdue: ${overdueCount}`}>
          The respondent has not appeared by the due date. You can start the bench review.
        </Banner>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Open Cases"
          value={openCases.length}
          loading={loading}
          hint={`${myCases.length} total allocated`}
          tone="navy"
          icon={<Briefcase className="h-5 w-5" />}
        />
        <StatCard
          label="Need Review"
          value={attentionAll.length}
          loading={loading}
          hint="Pleadings, review or overdue"
          tone="amber"
          icon={<Gavel className="h-5 w-5" />}
        />
        <StatCard
          label="Overdue Responses"
          value={overdueCount}
          loading={loading}
          hint="Awaiting respondent"
          tone="default"
          icon={<AlertTriangle className="h-5 w-5" />}
        />
        <StatCard
          label="Orders Issued"
          value={data.orders.length}
          loading={loading}
          hint="Across your cases"
          tone="teal"
          icon={<FileCheck2 className="h-5 w-5" />}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          <div className="space-y-3">
            <h3 className="text-base font-bold text-ce-navy">Needs Your Attention</h3>
            <DataTable
              columns={columns}
              data={attentionAll}
              rowKey={(c) => c.id}
              loading={loading}
              onRowClick={(c) => navigate(`/judge/cases/${c.id}`)}
              emptyTitle="All clear"
              emptyDescription="No case is currently waiting for your review."
            />
          </div>

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-ce-navy">Open Cases</h3>
              <div className="w-full sm:w-72">
                <Input
                  placeholder="Search cases before the court..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  leftIcon={<Search className="h-4 w-4" />}
                />
              </div>
            </div>

            <DataTable
              columns={columns}
              data={filteredOpen}
              rowKey={(c) => c.id}
              loading={loading}
              onRowClick={(c) => navigate(`/judge/cases/${c.id}`)}
              emptyTitle={myCases.length === 0 ? 'No cases yet' : 'No matching open cases'}
              emptyDescription={
                myCases.length === 0
                  ? 'Cases appear here when the registry allocates them to your courtroom.'
                  : 'Try another search term.'
              }
            />
          </div>
        </div>

        <div className="xl:col-span-4 space-y-6">
          <Card>
            <CardHeader title="Caseload by Stage" subtitle="Your allocated docket distribution" />
            {stageCounts.length === 0 ? (
              <p className="text-sm text-ce-muted">No allocated cases yet.</p>
            ) : (
              <div className="space-y-3">
                {stageCounts.map(([status, count]) => {
                  const pct = myCases.length > 0 ? Math.round((count / myCases.length) * 100) : 0;
                  return (
                    <div key={status} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-ce-navy">{CASE_STATUS_LABELS[status]}</span>
                        <span className="text-ce-muted tabular-nums">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-ce-track overflow-hidden">
                        <div
                          className="h-full rounded-full bg-ce-teal transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <UpcomingWidget onOpenCase={(id) => navigate(`/judge/cases/${id}`)} />
        </div>
      </div>
    </div>
  );
}
