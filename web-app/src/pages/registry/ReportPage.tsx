import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import {
  Banner,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  DataTable,
  StatCard,
  useToast,
  type Column,
} from '../../components/ui';
import { ApiError, registryService } from '../../services';
import { CASE_STATUS_LABELS, type CaseStatus } from '../../types';
import type { ReportDto } from '../../types/api';

export function ReportPage() {
  const { showToast } = useToast();
  const [report, setReport] = useState<ReportDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await registryService.report();
      setReport(res);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load registry report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleResetCases() {
    setResetting(true);
    try {
      await registryService.resetCases();
      setConfirmReset(false);
      showToast('Demo case data reset.', 'success');
      await load();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to reset cases.', 'error');
    } finally {
      setResetting(false);
    }
  }

  const judgeColumns: Column<ReportDto['judges'][number]>[] = [
    { key: 'name', header: 'Judge', render: (j) => <span className="font-semibold text-ce-navy">{j.name}</span> },
    { key: 'court', header: 'Court', render: (j) => j.court },
    { key: 'courtroom', header: 'Courtroom', render: (j) => j.courtroom },
    { key: 'open', header: 'Open Cases', align: 'right', render: (j) => <span className="font-bold">{j.open_cases}</span> },
    { key: 'closed', header: 'Closed Cases', align: 'right', render: (j) => j.closed_cases },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Registry · Analytics"
        title="Registry Report"
        subtitle="System-wide case volume, account totals, and judicial workload."
        backTo="/registry"
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={load} leftIcon={<RefreshCw className="h-4 w-4" />}>
              Refresh
            </Button>
            {import.meta.env.DEV && (
              <Button
                size="sm"
                variant="danger"
                leftIcon={<RotateCcw className="h-4 w-4" />}
                onClick={() => setConfirmReset(true)}
              >
                Reset demo cases
              </Button>
            )}
          </div>
        }
      />

      {error && <Banner variant="danger">{error}</Banner>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Cases" value={report?.total_cases ?? 0} loading={loading} tone="navy" />
        <StatCard label="Filed (Last 7d)" value={report?.filed_last_7_days ?? 0} loading={loading} tone="teal" />
        <StatCard label="Documents Filed" value={report?.documents_filed ?? 0} loading={loading} tone="default" />
        <StatCard label="Orders Issued" value={report?.orders_issued ?? 0} loading={loading} tone="amber" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Approved Judges" value={report?.approved_judges ?? 0} loading={loading} />
        <StatCard label="Approved Advocates" value={report?.approved_lawyers ?? 0} loading={loading} />
        <StatCard label="Pending Accounts" value={report?.pending_accounts ?? 0} loading={loading} />
        <StatCard label="Suspended Accounts" value={report?.suspended_accounts ?? 0} loading={loading} />
      </div>

      <Card>
        <CardHeader title="Cases by Status" />
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {(report?.by_status || []).map((s) => (
            <div key={s.status} className="rounded-xl bg-ce-surface-subtle border border-ce-border p-3 text-center">
              <p className="text-xl font-bold text-ce-navy tabular-nums">{s.count}</p>
              <p className="text-xs text-ce-muted mt-0.5">
                {CASE_STATUS_LABELS[s.status as CaseStatus] || s.status}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <div className="space-y-3">
        <h3 className="text-base font-bold text-ce-navy">Judge Workload</h3>
        <DataTable
          columns={judgeColumns}
          data={report?.judges || []}
          rowKey={(j) => `${j.name}-${j.courtroom}`}
          loading={loading}
          emptyTitle="No judges found"
        />
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={handleResetCases}
        title="Reset demo cases?"
        message="All cases, documents, and orders on the server will return to the starting demo dataset. User accounts remain."
        confirmLabel="Reset cases"
        danger
        loading={resetting}
      />
    </div>
  );
}
