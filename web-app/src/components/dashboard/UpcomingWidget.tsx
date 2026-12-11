import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { ApiError, notificationsService } from '../../services';
import type { UpcomingDto } from '../../types/api';
import { cn } from '../../utils/cn';
import { Banner, Button, Card, CardHeader, EmptyState, Skeleton } from '../ui';

export function UpcomingWidget({
  onOpenCase,
}: {
  onOpenCase?: (caseId: number) => void;
}) {
  const [data, setData] = useState<UpcomingDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await notificationsService.upcoming();
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load deadlines.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  return (
    <Card>
      <CardHeader
        title="Upcoming Deadlines"
        subtitle="Response due dates and assigned tasks"
        action={
          data && data.overdue > 0 ? (
            <span className="rounded-full bg-ce-red-bg text-ce-red border border-ce-red/20 px-2.5 py-0.5 text-xs font-bold">
              {data.overdue} overdue
            </span>
          ) : null
        }
      />

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : error ? (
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
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-5 w-5" />}
          title="Nothing due"
          description="Response dates and task deadlines appear here."
          className="py-8"
        />
      ) : (
        <div className="space-y-2.5">
          {(expanded ? data.items : data.items.slice(0, 5)).map((item, idx) => {
            const tone =
              item.days < 0
                ? 'text-ce-red'
                : item.days <= 2
                  ? 'text-ce-amber-text'
                  : 'text-ce-teal';

            return (
              <div
                key={`${item.kind}-${item.case_id}-${idx}`}
                onClick={onOpenCase ? () => onOpenCase(item.case_id) : undefined}
                className={cn(
                  'rounded-xl border border-ce-border bg-ce-surface-subtle p-3 transition-colors',
                  onOpenCase && 'cursor-pointer hover:bg-ce-mint/40 hover:border-ce-teal/40',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-ce-navy">{item.title}</p>
                  <span className={cn('text-xs font-bold shrink-0', tone)}>
                    {item.due_text}
                  </span>
                </div>
                <p className="text-xs text-ce-muted mt-0.5">{item.detail}</p>
                <p className="text-[11px] text-ce-muted mt-1">{item.date_text}</p>
              </div>
            );
          })}

          {data.items.length > 5 && (
            <Button
              variant="outline"
              size="sm"
              fullWidth
              onClick={() => setExpanded((v) => !v)}
              rightIcon={expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            >
              {expanded ? 'Show fewer' : `Show all (${data.total})`}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
