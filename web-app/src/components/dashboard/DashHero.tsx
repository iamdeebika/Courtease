import type { ReactNode } from 'react';

export interface DashHeroProps {
  eyebrow: string;
  greeting: string;
  subtitle: string;
  actions?: ReactNode;
}

export function DashHero({ eyebrow, greeting, subtitle, actions }: DashHeroProps) {
  return (
    <div className="rounded-2xl bg-ce-navy text-white p-6 sm:p-7 shadow-ce-card flex flex-col md:flex-row md:items-center md:justify-between gap-5">
      <div className="space-y-1.5">
        <p className="text-xs font-bold uppercase tracking-widest text-ce-gold">{eyebrow}</p>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{greeting}</h2>
        <p className="text-sm text-white/75">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}
