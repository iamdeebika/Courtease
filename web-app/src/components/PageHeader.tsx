import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  backTo?: string | number;
  actions?: ReactNode;
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  backTo,
  actions,
}: PageHeaderProps) {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
      <div className="space-y-1">
        {backTo !== undefined && (
          <button
            type="button"
            onClick={() => (typeof backTo === 'number' ? navigate(backTo) : navigate(backTo))}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ce-teal hover:text-ce-navy mb-1 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
        )}
        {eyebrow && (
          <p className="text-xs font-bold uppercase tracking-wider text-ce-teal">{eyebrow}</p>
        )}
        <h2 className="text-2xl font-bold text-ce-navy tracking-tight">{title}</h2>
        {subtitle && <p className="text-sm text-ce-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}
