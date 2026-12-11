import type { CaseDto } from '../types/api';

export function caseLabel(c: Pick<CaseDto, 'id' | 'case_no' | 'status'>): string {
  if (c.case_no && c.case_no.trim()) return c.case_no;
  return c.status === 'draft' ? `Draft #${c.id}` : `Filing #${c.id}`;
}

export function sideOfCase(c: CaseDto, userId: number): 'claimant' | 'respondent' | null {
  if (c.claimant_team.includes(userId)) return 'claimant';
  if (c.respondent_team.includes(userId)) return 'respondent';
  return null;
}

export function isClaimantLead(c: CaseDto, userId: number): boolean {
  return c.claimant_team[0] === userId;
}

export function isCaseEditable(c: CaseDto): boolean {
  return c.status === 'draft' || c.status === 'returned';
}

export function isPastDateText(dateStr: string): boolean {
  if (!dateStr || !dateStr.trim()) return false;
  const parsed = new Date(dateStr.trim());
  if (Number.isNaN(parsed.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  parsed.setHours(0, 0, 0, 0);
  return parsed.getTime() < today.getTime();
}

export function isCaseOverdue(c: CaseDto): boolean {
  return (
    c.status === 'notice' &&
    c.respondent_team.length === 0 &&
    isPastDateText(c.response_due)
  );
}

export function judgeNeedsAttention(c: CaseDto): boolean {
  return c.status === 'pleadings' || c.status === 'review' || isCaseOverdue(c);
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatTodayLong(): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

export function formatTimestamp(ms: number): string {
  if (!ms) return '-';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}
