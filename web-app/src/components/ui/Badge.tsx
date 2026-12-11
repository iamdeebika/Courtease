import type { ReactNode } from 'react';
import { CASE_STATUS_LABELS, type AccountStatus, type CaseStatus } from '../../types';
import { cn } from '../../utils/cn';

export type BadgeTone = 'mint' | 'amber' | 'red' | 'neutral' | 'navy';

export interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  mint: 'bg-ce-mint text-ce-teal border-ce-mint-deep',
  amber: 'bg-ce-amber text-ce-amber-text border-ce-gold/40',
  red: 'bg-ce-red-bg text-ce-red border-ce-red/20',
  neutral: 'bg-ce-chip text-ce-muted border-ce-border',
  navy: 'bg-ce-chip text-ce-navy border-ce-border',
};

export function Badge({ children, tone = 'neutral', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function AccountStatusPill({ status }: { status: AccountStatus }) {
  const map: Record<AccountStatus, { label: string; tone: BadgeTone }> = {
    approved: { label: 'Approved', tone: 'mint' },
    pending: { label: 'Pending', tone: 'amber' },
    rejected: { label: 'Rejected', tone: 'red' },
    suspended: { label: 'Suspended', tone: 'neutral' },
  };
  const { label, tone } = map[status];
  return <Badge tone={tone}>{label}</Badge>;
}

export function CaseStatusPill({ status }: { status: CaseStatus }) {
  const tone: BadgeTone =
    status === 'draft'
      ? 'neutral'
      : status === 'filed'
        ? 'amber'
        : status === 'returned'
          ? 'red'
          : status === 'closed'
            ? 'navy'
            : 'mint';

  return <Badge tone={tone}>{CASE_STATUS_LABELS[status]}</Badge>;
}
