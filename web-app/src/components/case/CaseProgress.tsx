import { Check } from 'lucide-react';
import { CASE_STATUS_LABELS, type CaseStatus } from '../../types';
import { cn } from '../../utils/cn';

const STAGES: CaseStatus[] = [
  'draft',
  'filed',
  'registered',
  'allocated',
  'notice',
  'pleadings',
  'review',
  'judgment',
  'closed',
];

export function CaseProgress({ status }: { status: CaseStatus }) {
  const effectiveStatus: CaseStatus = status === 'returned' ? 'draft' : status;
  const activeIdx = Math.max(0, STAGES.indexOf(effectiveStatus));

  return (
    <div className="rounded-2xl bg-ce-surface border border-ce-border shadow-ce-card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-ce-navy">Case Progress</h3>
        <span className="text-xs font-semibold text-ce-teal">
          Stage {activeIdx + 1} of {STAGES.length} · {CASE_STATUS_LABELS[status]}
        </span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="flex items-center min-w-[640px]">
          {STAGES.map((stage, idx) => {
            const done = idx < activeIdx || status === 'closed';
            const current = idx === activeIdx && status !== 'closed';
            return (
              <div key={stage} className="flex-1 flex items-center">
                <div className="flex flex-col items-center text-center w-full">
                  <div className="flex items-center w-full">
                    <div
                      className={cn(
                        'h-0.5 flex-1',
                        idx === 0 ? 'bg-transparent' : idx <= activeIdx ? 'bg-ce-teal' : 'bg-ce-track',
                      )}
                    />
                    <div
                      className={cn(
                        'h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border transition-colors',
                        done
                          ? 'bg-ce-teal border-ce-teal text-white'
                          : current
                            ? 'bg-ce-mint border-ce-teal text-ce-teal ring-4 ring-ce-mint'
                            : 'bg-white border-ce-border text-ce-muted',
                      )}
                    >
                      {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                    </div>
                    <div
                      className={cn(
                        'h-0.5 flex-1',
                        idx === STAGES.length - 1
                          ? 'bg-transparent'
                          : idx < activeIdx
                            ? 'bg-ce-teal'
                            : 'bg-ce-track',
                      )}
                    />
                  </div>
                  <span
                    className={cn(
                      'text-[11px] mt-1.5 leading-tight px-1',
                      current ? 'font-bold text-ce-navy' : done ? 'font-medium text-ce-teal' : 'text-ce-muted',
                    )}
                  >
                    {CASE_STATUS_LABELS[stage]}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
