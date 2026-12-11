import type { ReactNode } from 'react';
import { FolderOpen } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'rounded-2xl bg-ce-surface border border-dashed border-ce-border px-6 py-12 text-center flex flex-col items-center justify-center',
        className,
      )}
    >
      <div className="h-12 w-12 rounded-2xl bg-ce-chip text-ce-muted flex items-center justify-center mb-3">
        {icon || <FolderOpen className="h-6 w-6" />}
      </div>
      <h3 className="text-base font-bold text-ce-navy">{title}</h3>
      {description && <p className="text-sm text-ce-muted mt-1 max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
