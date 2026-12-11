export type UserRole = 'registry' | 'judge' | 'lawyer';

export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type CaseStatus =
  | 'draft'
  | 'filed'
  | 'returned'
  | 'registered'
  | 'allocated'
  | 'notice'
  | 'pleadings'
  | 'review'
  | 'judgment'
  | 'closed';

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  draft: 'Draft',
  filed: 'Filed',
  returned: 'Returned',
  registered: 'Registered',
  allocated: 'Allocated',
  notice: 'Notice issued',
  pleadings: 'Pleadings',
  review: 'Under review',
  judgment: 'Judgment',
  closed: 'Closed',
};

export interface ApiMessage {
  message: string;
}
