import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import {
  Banner,
  Button,
  CaseStatusPill,
  DataTable,
  Input,
  type Column,
} from '../../components/ui';
import { useDebounce } from '../../hooks/useDebounce';
import { useWorkspaceSync } from '../../hooks/useWorkspaceSync';
import { useAuth } from '../../store/AuthContext';
import type { CaseDto } from '../../types/api';
import {
  caseLabel,
  isCaseOverdue,
  judgeNeedsAttention,
} from '../../utils/caseHelpers';

type FilterTab = 'all' | 'open' | 'attention' | 'closed';

export function JudgeCasesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data, loading, error } = useWorkspaceSync();

  const [tab, setTab] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 200);

  const myCases = useMemo(
    () => data.cases.filter((c) => c.judge_id === (user?.id ?? 0)),
    [data.cases, user?.id],
  );

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return myCases.filter((c) => {
      if (tab === 'open' && c.status === 'closed') return false;
      if (tab === 'attention' && !judgeNeedsAttention(c)) return false;
      if (tab === 'closed' && c.status !== 'closed') return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        caseLabel(c).toLowerCase().includes(q) ||
        c.claimant.toLowerCase().includes(q) ||
        c.respondent.toLowerCase().includes(q)
      );
    });
  }, [myCases, tab, debouncedQuery]);

  const columns: Column<CaseDto>[] = [
    {
      key: 'label',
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
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Judicial Bench"
        title="Assigned Cases"
        subtitle={`${myCases.length} total case${myCases.length === 1 ? '' : 's'} allocated to your courtroom`}
        backTo="/judge"
        actions={
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'open', label: 'Open' },
                { id: 'attention', label: 'Needs Attention' },
                { id: 'closed', label: 'Closed' },
              ] as const
            ).map((t) => (
              <Button
                key={t.id}
                size="sm"
                variant={tab === t.id ? 'secondary' : 'outline'}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </Button>
            ))}
          </div>
        }
      />

      {error && <Banner variant="danger">{error}</Banner>}

      <div className="max-w-sm">
        <Input
          placeholder="Search case number, title, or party..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leftIcon={<Search className="h-4 w-4" />}
        />
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        rowKey={(c) => c.id}
        loading={loading}
        onRowClick={(c) => navigate(`/judge/cases/${c.id}`)}
        emptyTitle="No matching cases"
        emptyDescription="Try another filter or search query."
      />
    </div>
  );
}
