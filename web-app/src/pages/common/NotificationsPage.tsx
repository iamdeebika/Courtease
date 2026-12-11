import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import {
  Badge,
  Banner,
  Button,
  Card,
  EmptyState,
  Skeleton,
  useToast,
} from '../../components/ui';
import { ApiError, notificationsService } from '../../services';
import { useAuth } from '../../store/AuthContext';
import type { NotifDto } from '../../types/api';
import { formatTimestamp } from '../../utils/caseHelpers';
import { cn } from '../../utils/cn';

export function NotificationsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<NotifDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await notificationsService.list();
      setItems(list);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleMarkAll() {
    setMarkingAll(true);
    try {
      await notificationsService.readAll();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      showToast('All notifications marked as read.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to update notifications.', 'error');
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleOpen(n: NotifDto) {
    if (!n.is_read) {
      notificationsService.readOne(n.id).catch(() => {});
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
    }
    if (!n.case_id || !user) return;
    if (user.role === 'registry') navigate(`/registry/scrutiny/${n.case_id}`);
    else if (user.role === 'judge') navigate(`/judge/cases/${n.case_id}`);
    else navigate(`/lawyer/cases/${n.case_id}`);
  }

  const unreadCount = items.filter((n) => !n.is_read).length;
  const visible = filter === 'unread' ? items.filter((n) => !n.is_read) : items;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Alerts"
        title="Notifications"
        subtitle={`${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}`}
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={filter === 'all' ? 'secondary' : 'outline'}
              onClick={() => setFilter('all')}
            >
              All ({items.length})
            </Button>
            <Button
              size="sm"
              variant={filter === 'unread' ? 'secondary' : 'outline'}
              onClick={() => setFilter('unread')}
            >
              Unread ({unreadCount})
            </Button>
            {unreadCount > 0 && (
              <Button
                size="sm"
                leftIcon={<CheckCheck className="h-4 w-4" />}
                loading={markingAll}
                onClick={handleMarkAll}
              >
                Mark all read
              </Button>
            )}
          </div>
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

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description="Case filings, allocations, orders, and team updates appear here."
        />
      ) : (
        <Card padding="none" className="divide-y divide-ce-border overflow-hidden">
          {visible.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => handleOpen(n)}
              className={cn(
                'w-full text-left px-5 py-4 flex items-start justify-between gap-4 transition-colors cursor-pointer',
                n.is_read ? 'bg-white hover:bg-ce-surface-subtle' : 'bg-ce-mint/35 hover:bg-ce-mint/55',
              )}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  {!n.is_read && <span className="h-2 w-2 rounded-full bg-ce-teal shrink-0" />}
                  <p className="text-sm font-bold text-ce-navy">{n.title}</p>
                  {!n.is_read && <Badge tone="mint">New</Badge>}
                </div>
                <p className="text-sm text-ce-muted">{n.body}</p>
                <p className="text-xs text-ce-muted">{formatTimestamp(n.created_at)}</p>
              </div>
              {n.case_id > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-ce-teal shrink-0 mt-1">
                  <span>Open</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </span>
              )}
            </button>
          ))}
        </Card>
      )}
    </div>
  );
}
