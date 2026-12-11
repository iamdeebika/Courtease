import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { Banner, Button, DataTable, Input, type Column } from '../../components/ui';
import { useDebounce } from '../../hooks/useDebounce';
import { ApiError, registryService } from '../../services';
import type { AuditDto } from '../../types/api';
import { formatTimestamp } from '../../utils/caseHelpers';

export function AuditLogPage() {
  const [rows, setRows] = useState<AuditDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 200);

  const load = useCallback(async () => {
    try {
      const list = await registryService.auditLog();
      setRows(list);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load audit log.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.action.toLowerCase().includes(q) ||
        r.user_name.toLowerCase().includes(q) ||
        r.detail.toLowerCase().includes(q),
    );
  }, [rows, debouncedQuery]);

  const columns: Column<AuditDto>[] = [
    {
      key: 'time',
      header: 'Timestamp',
      render: (r) => <span className="text-xs text-ce-muted whitespace-nowrap">{formatTimestamp(r.created_at)}</span>,
    },
    {
      key: 'actor',
      header: 'User',
      render: (r) => <span className="font-semibold text-ce-navy">{r.user_name}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      render: (r) => <span className="font-medium text-ce-teal">{r.action}</span>,
    },
    {
      key: 'detail',
      header: 'Detail',
      render: (r) => <span className="text-xs text-ce-muted">{r.detail || '-'}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Registry · Governance"
        title="Audit Log"
        subtitle="Latest 200 account, filing, allocation, and bench events."
        backTo="/registry"
        actions={
          <Button size="sm" variant="outline" onClick={load} leftIcon={<RefreshCw className="h-4 w-4" />}>
            Refresh
          </Button>
        }
      />

      {error && <Banner variant="danger">{error}</Banner>}

      <div className="max-w-sm">
        <Input
          placeholder="Filter by action, user, or detail..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leftIcon={<Search className="h-4 w-4" />}
        />
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        rowKey={(r) => r.id}
        loading={loading}
        emptyTitle="No audit events"
        emptyDescription="System events will appear here."
      />
    </div>
  );
}
