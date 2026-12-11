import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  ClipboardCheck,
  FolderCheck,
  History,
  RefreshCw,
  Send,
  UserCheck,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DashHero } from '../../components/dashboard/DashHero';
import { UpcomingWidget } from '../../components/dashboard/UpcomingWidget';
import {
  Banner,
  Button,
  Card,
  CardHeader,
  Skeleton,
  StatCard,
} from '../../components/ui';
import { ApiError, registryService } from '../../services';
import { useAuth } from '../../store/AuthContext';
import { CASE_STATUS_LABELS, type CaseStatus } from '../../types';
import type { AuditDto, ReportDto } from '../../types/api';
import { formatTimestamp, formatTodayLong, getGreeting } from '../../utils/caseHelpers';

export function RegistryDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [report, setReport] = useState<ReportDto | null>(null);
  const [audit, setAudit] = useState<AuditDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [rep, aud] = await Promise.all([
        registryService.report(),
        registryService.auditLog(),
      ]);
      setReport(rep);
      setAudit(aud);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load registry overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const maxStatusCount = Math.max(1, ...(report?.by_status.map((s) => s.count) || [1]));
  const maxJudgeCases = Math.max(
    1,
    ...(report?.judges.map((j) => j.open_cases + j.closed_cases) || [1]),
  );

  const quickLinks = [
    {
      label: 'Account Requests',
      meta: `${report?.pending_accounts ?? 0} waiting`,
      to: '/registry/accounts',
      icon: <UserCheck className="h-4 w-4 text-ce-teal" />,
    },
    {
      label: 'User Directory',
      meta: `${(report?.approved_judges ?? 0) + (report?.approved_lawyers ?? 0)} approved`,
      to: '/registry/directory',
      icon: <Users className="h-4 w-4 text-ce-teal" />,
    },
    {
      label: 'Filing Queue',
      meta: `${report?.awaiting_scrutiny ?? 0} to scrutinise`,
      to: '/registry/queue',
      icon: <ClipboardCheck className="h-4 w-4 text-ce-teal" />,
    },
    {
      label: 'Case Allocation',
      meta: `${report?.awaiting_allocation ?? 0} awaiting judge`,
      to: '/registry/allocation',
      icon: <FolderCheck className="h-4 w-4 text-ce-teal" />,
    },
    {
      label: 'Notices',
      meta: `${report?.awaiting_notice ?? 0} ready to issue`,
      to: '/registry/notices',
      icon: <Send className="h-4 w-4 text-ce-teal" />,
    },
    {
      label: 'Reports & Stats',
      meta: `${report?.total_cases ?? 0} total cases`,
      to: '/registry/report',
      icon: <BarChart3 className="h-4 w-4 text-ce-teal" />,
    },
    {
      label: 'Audit Log',
      meta: `${audit.length} recent events`,
      to: '/registry/audit',
      icon: <History className="h-4 w-4 text-ce-teal" />,
    },
  ];

  return (
    <div className="space-y-6">
      <DashHero
        eyebrow="Court Registry"
        greeting={`${getGreeting()}, ${user?.full_name || 'Registry'}`}
        subtitle={formatTodayLong()}
        actions={
          <>
            <Button
              variant="outline"
              className="bg-white/10 text-white border-white/20 hover:bg-white/20 hover:text-white"
              onClick={() => navigate('/registry/accounts')}
            >
              Account requests
            </Button>
            <Button onClick={() => navigate('/registry/queue')}>Filing queue</Button>
          </>
        }
      />

      {error && (
        <Banner
          variant="danger"
          action={
            <Button size="sm" variant="outline" onClick={load} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
              Retry
            </Button>
          }
        >
          {error}
        </Banner>
      )}

      {report && report.overdue_responses > 0 && (
        <Banner variant="warning" title={`Response overdue: ${report.overdue_responses}`}>
          The 30-day notice period ended with no respondent appearance.
        </Banner>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Account Requests"
          value={report?.pending_accounts ?? 0}
          loading={loading}
          hint="Pending approval"
          tone="amber"
          icon={<UserCheck className="h-5 w-5" />}
          onClick={() => navigate('/registry/accounts')}
        />
        <StatCard
          label="Pending Scrutiny"
          value={report?.awaiting_scrutiny ?? 0}
          loading={loading}
          hint={`${report?.filed_last_7_days ?? 0} filed in 7 days`}
          tone="teal"
          icon={<ClipboardCheck className="h-5 w-5" />}
          onClick={() => navigate('/registry/queue')}
        />
        <StatCard
          label="To Allocate"
          value={report?.awaiting_allocation ?? 0}
          loading={loading}
          hint="Registered cases"
          tone="navy"
          icon={<FolderCheck className="h-5 w-5" />}
          onClick={() => navigate('/registry/allocation')}
        />
        <StatCard
          label="To Issue Notice"
          value={report?.awaiting_notice ?? 0}
          loading={loading}
          hint="Allocated to judge"
          tone="default"
          icon={<Send className="h-5 w-5" />}
          onClick={() => navigate('/registry/notices')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Case Pipeline by Stage" subtitle="Live distribution across court stages" />
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-4/5" />
              <Skeleton className="h-6 w-3/5" />
            </div>
          ) : !report || report.by_status.length === 0 ? (
            <p className="text-sm text-ce-muted">No filed cases in the system yet.</p>
          ) : (
            <div className="space-y-3">
              {report.by_status.map((item) => {
                const widthPct = Math.round((item.count / maxStatusCount) * 100);
                const label = CASE_STATUS_LABELS[item.status as CaseStatus] || item.status;
                return (
                  <div key={item.status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ce-navy">{label}</span>
                      <span className="text-ce-muted tabular-nums">{item.count}</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-ce-track overflow-hidden">
                      <div
                        className="h-full rounded-full bg-ce-teal transition-all duration-300"
                        style={{ width: `${Math.max(widthPct, item.count > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Judge Workload" subtitle="Open vs closed cases per judge" />
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : !report || report.judges.length === 0 ? (
            <p className="text-sm text-ce-muted">No approved judges registered yet.</p>
          ) : (
            <div className="space-y-3.5">
              {report.judges.map((j) => {
                const total = j.open_cases + j.closed_cases;
                const openPct = Math.round((j.open_cases / maxJudgeCases) * 100);
                const closedPct = Math.round((j.closed_cases / maxJudgeCases) * 100);
                return (
                  <div key={`${j.name}-${j.courtroom}`} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-ce-navy truncate">
                        {j.name} · <span className="text-ce-muted font-normal">{j.courtroom}</span>
                      </span>
                      <span className="text-ce-muted tabular-nums shrink-0">
                        {j.open_cases} open / {j.closed_cases} closed ({total})
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-ce-track overflow-hidden flex">
                      <div
                        className="h-full bg-ce-navy"
                        style={{ width: `${openPct}%` }}
                        title={`Open: ${j.open_cases}`}
                      />
                      <div
                        className="h-full bg-ce-teal-light"
                        style={{ width: `${closedPct}%` }}
                        title={`Closed: ${j.closed_cases}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-4 space-y-3">
          <Card>
            <CardHeader title="Registry Operations" subtitle="Quick navigation" />
            <div className="space-y-2">
              {quickLinks.map((item) => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => navigate(item.to)}
                  className="w-full rounded-xl border border-ce-border bg-ce-surface-subtle hover:bg-ce-mint/40 hover:border-ce-teal/40 px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    {item.icon}
                    <span className="text-sm font-semibold text-ce-navy">{item.label}</span>
                  </div>
                  <span className="text-xs text-ce-muted">{item.meta}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>

        <div className="xl:col-span-4">
          <Card>
            <CardHeader
              title="Recent Activity"
              subtitle="Latest audit log events"
              action={
                <Button size="sm" variant="ghost" onClick={() => navigate('/registry/audit')}>
                  View all
                </Button>
              }
            />
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : audit.length === 0 ? (
              <p className="text-sm text-ce-muted">No recent audit events.</p>
            ) : (
              <div className="divide-y divide-ce-border">
                {audit.slice(0, 7).map((entry) => (
                  <div key={entry.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-ce-navy">{entry.action}</span>
                      <span className="text-[11px] text-ce-muted shrink-0">
                        {formatTimestamp(entry.created_at)}
                      </span>
                    </div>
                    <p className="text-xs text-ce-muted mt-0.5 truncate">
                      {entry.user_name}
                      {entry.detail ? ` · ${entry.detail}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="xl:col-span-4">
          <UpcomingWidget />
        </div>
      </div>
    </div>
  );
}
