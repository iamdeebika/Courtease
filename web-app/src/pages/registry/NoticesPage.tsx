import { useMemo, useState } from 'react';
import { BellRing, Download, RefreshCw, Send } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import {
  Banner,
  Button,
  CaseStatusPill,
  ConfirmDialog,
  DataTable,
  useToast,
  type Column,
} from '../../components/ui';
import { useWorkspaceSync } from '../../hooks/useWorkspaceSync';
import { analysisService, ApiError, registryService } from '../../services';
import type { CaseDto } from '../../types/api';
import { caseLabel, isCaseOverdue } from '../../utils/caseHelpers';

export function NoticesPage() {
  const { showToast } = useToast();
  const { data, loading, error, reload } = useWorkspaceSync();

  const [busyId, setBusyId] = useState<number | null>(null);
  const [reissueTarget, setReissueTarget] = useState<CaseDto | null>(null);
  const [runningReminders, setRunningReminders] = useState(false);

  const noticeCases = useMemo(
    () => data.cases.filter((c) => c.status === 'allocated' || c.status === 'notice'),
    [data.cases],
  );

  async function handleIssueNotice(c: CaseDto) {
    setBusyId(c.id);
    try {
      const updated = await registryService.issueNotice(c.id);
      showToast(`Notice issued (${updated.case_code}).`, 'success');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to issue notice.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleReissue() {
    if (!reissueTarget) return;
    setBusyId(reissueTarget.id);
    try {
      const updated = await registryService.reissueCode(reissueTarget.id);
      setReissueTarget(null);
      showToast(`New case code issued: ${updated.case_code}`, 'success');
      await reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to reissue code.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRunReminders() {
    setRunningReminders(true);
    try {
      const res = await registryService.runReminders();
      showToast(res.message || 'Reminders checked.', 'info');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to run reminders.', 'error');
    } finally {
      setRunningReminders(false);
    }
  }

  const columns: Column<CaseDto>[] = [
    {
      key: 'case_no',
      header: 'Case',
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
        </div>
      ),
    },
    {
      key: 'code',
      header: 'Case Code',
      render: (c) =>
        c.case_code ? (
          <span className="font-mono text-xs font-bold bg-ce-surface-subtle border border-ce-border rounded-lg px-2 py-1">
            {c.case_code}
          </span>
        ) : (
          <span className="text-xs text-ce-muted">-</span>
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
      header: 'Status',
      render: (c) => <CaseStatusPill status={c.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => (
        <div className="inline-flex items-center gap-2">
          {c.status === 'allocated' ? (
            <Button
              size="sm"
              loading={busyId === c.id}
              leftIcon={<Send className="h-3.5 w-3.5" />}
              onClick={() => handleIssueNotice(c)}
            >
              Issue notice
            </Button>
          ) : (
            <>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={() => analysisService.downloadNoticePdf(c.id)}
              >
                PDF
              </Button>
              {c.respondent_team.length === 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  loading={busyId === c.id}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={() => setReissueTarget(c)}
                >
                  Reissue code
                </Button>
              )}
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Registry · Notices"
        title="Notices & Reminders"
        subtitle="Issue 30-day appearance notices, download Notice PDFs, and trigger overdue reminders."
        backTo="/registry"
        actions={
          <Button
            variant="outline"
            loading={runningReminders}
            leftIcon={<BellRing className="h-4 w-4" />}
            onClick={handleRunReminders}
          >
            Run overdue reminders
          </Button>
        }
      />

      {error && <Banner variant="danger">{error}</Banner>}

      <DataTable
        columns={columns}
        data={noticeCases}
        rowKey={(c) => c.id}
        loading={loading}
        emptyTitle="No allocated or notice-stage cases"
        emptyDescription="Allocate registered cases first to issue notices."
      />
      <ConfirmDialog
        open={Boolean(reissueTarget)}
        onClose={() => setReissueTarget(null)}
        onConfirm={handleReissue}
        title="Reissue case code?"
        message={`This will generate a new CE-XXXXX code for ${reissueTarget ? caseLabel(reissueTarget) : ''} and invalidate the previous code.`}
        confirmLabel="Reissue code"
        loading={busyId !== null}
      />
    </div>
  );
}
