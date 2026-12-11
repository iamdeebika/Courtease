import type { HTMLAttributes, ReactNode } from 'react';
import { AlertTriangle, Info, ShieldAlert } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  hoverable?: boolean;
}

const paddingMap = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function Card({
  padding = 'md',
  hoverable = false,
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl bg-ce-surface border border-ce-border shadow-ce-card',
        paddingMap[padding],
        hoverable && 'transition-all duration-150 hover:border-ce-teal/40 hover:shadow-md',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}

export function CardHeader({ title, subtitle, action, className }: CardHeaderProps) {
  return (
    <div className={cn('flex items-start justify-between gap-4 mb-4', className)}>
      <div>
        <h3 className="text-base font-bold text-ce-navy">{title}</h3>
        {subtitle && <p className="text-sm text-ce-muted mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: 'default' | 'teal' | 'amber' | 'navy';
  loading?: boolean;
  onClick?: () => void;
}

const toneIconMap = {
  default: 'bg-ce-chip text-ce-navy',
  teal: 'bg-ce-mint text-ce-teal',
  amber: 'bg-ce-amber text-ce-amber-text',
  navy: 'bg-ce-navy text-ce-gold',
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'default',
  loading = false,
  onClick,
}: StatCardProps) {
  const interactive = Boolean(onClick);
  return (
    <Card
      hoverable={interactive}
      onClick={onClick}
      className={cn(interactive && 'cursor-pointer active:scale-[0.99]')}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-ce-muted truncate">{label}</p>
          {loading ? (
            <div className="h-8 w-16 rounded-lg bg-ce-track/70 animate-pulse my-0.5" />
          ) : (
            <p className="text-2xl font-bold text-ce-navy tabular-nums">{value}</p>
          )}
          {hint && <p className="text-xs text-ce-muted truncate">{hint}</p>}
        </div>
        {icon && (
          <div
            className={cn(
              'h-10 w-10 rounded-xl flex items-center justify-center shrink-0',
              toneIconMap[tone],
            )}
          >
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
}

export interface BannerProps {
  variant?: 'info' | 'warning' | 'danger';
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function Banner({
  variant = 'info',
  title,
  children,
  action,
  className,
}: BannerProps) {
  const styles = {
    info: {
      box: 'bg-ce-mint/70 border-ce-mint-deep text-ce-navy',
      icon: <Info className="h-4 w-4 text-ce-teal shrink-0 mt-0.5" />,
    },
    warning: {
      box: 'bg-ce-amber/70 border-ce-gold/40 text-ce-amber-text',
      icon: <AlertTriangle className="h-4 w-4 text-ce-amber-text shrink-0 mt-0.5" />,
    },
    danger: {
      box: 'bg-ce-red-bg border-ce-red/25 text-ce-red',
      icon: <ShieldAlert className="h-4 w-4 text-ce-red shrink-0 mt-0.5" />,
    },
  }[variant];

  return (
    <div
      className={cn(
        'rounded-xl border px-4 py-3 flex items-start justify-between gap-3 text-sm',
        styles.box,
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        {styles.icon}
        <div className="space-y-0.5">
          {title && <p className="font-bold">{title}</p>}
          <div className="leading-relaxed">{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
