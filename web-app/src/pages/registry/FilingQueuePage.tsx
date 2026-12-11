import { useMemo } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import { Banner, CaseStatusPill, DataTable, type Column } from '../../components/ui';
import { useWorkspaceSync } from '../../hooks/useWorkspaceSync';
import type { CaseDto } from '../../types/api';
import { caseLabel, formatTimestamp } from '../../utils/caseHelpers';

export function FilingQueuePage() {
  const navigate = useNavigate();
  const { data, loading, error } = useWorkspaceSync();

  const filedCases = useMemo(
    () => data.cases.filter((c) => c.status === 'filed'),
    [data.cases],
  );

  const columns: Column<CaseDto>[] = [
    {
      key: 'label',
      header: 'Filing',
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
      key: 'court',
      header: 'Court',
      render: (c) => <span className="text-xs text-ce-muted">{c.court}</span>,
    },
    {
      key: 'filed_at',
      header: 'Filed On',
      render: (c) => <span className="text-xs text-ce-muted">{formatTimestamp(c.filed_at)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => <CaseStatusPill status={c.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Registry · Scrutiny"
        title="Filing Queue"
        subtitle={`${filedCases.length} filed case${filedCases.length === 1 ? '' : 's'} awaiting registration`}
        backTo="/registry"
      />

      {error && <Banner variant="danger">{error}</Banner>}

      <DataTable
        columns={columns}
        data={filedCases}
        rowKey={(c) => c.id}
        loading={loading}
        onRowClick={(c) => navigate(`/registry/scrutiny/${c.id}`)}
        emptyTitle="Filing queue is clear"
        emptyDescription="No filed cases are waiting for scrutiny."
        emptyAction={<ClipboardCheck className="h-5 w-5 text-ce-teal" />}
      />
    </div>
  );
}
