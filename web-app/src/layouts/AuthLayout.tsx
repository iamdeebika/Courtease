import type { ReactNode } from 'react';
import { Scale } from 'lucide-react';

export interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-ce-bg grid lg:grid-cols-12">
      <section className="hidden lg:flex lg:col-span-5 lg:sticky lg:top-0 lg:h-screen bg-ce-navy text-white p-10 flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center text-ce-gold">
            <Scale className="h-6 w-6" />
          </div>
          <span className="text-xl font-bold tracking-tight">CourtEase</span>
        </div>

        <div className="space-y-4 max-w-md">
          <p className="text-xs font-bold uppercase tracking-widest text-ce-gold">
            Civil Court Digital Workspace
          </p>
          <h1 className="text-3xl font-bold leading-tight">
            Unified e-filing, scrutiny, bench review, and legal research.
          </h1>
          <p className="text-sm text-white/75 leading-relaxed">
            Built for advocates, presiding judges, and court registry staff to manage civil
            proceedings with clarity and auditability.
          </p>
        </div>

        <p className="text-xs text-white/50">CourtEase Web Portal</p>
      </section>

      <section className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-ce-navy flex items-center justify-center text-ce-gold">
              <Scale className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold text-ce-navy">CourtEase</span>
          </div>

          <div className="rounded-2xl bg-ce-surface border border-ce-border shadow-ce-card p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-ce-navy">{title}</h2>
              {subtitle && <p className="text-sm text-ce-muted mt-1">{subtitle}</p>}
            </div>
            {children}
          </div>
        </div>
      </section>
    </div>
  );
}
