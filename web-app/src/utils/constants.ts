export const COURT_ROOMS: Record<string, string[]> = {
  'Civil Court, Chennai': ['Court Hall 1', 'Court Hall 2', 'Court Hall 3'],
  'Civil Court, Bengaluru': ['Court Hall 1', 'Court Hall 2'],
  'District Court, Madurai': ['Court Hall 1', 'Court Hall 2', 'Court Hall 3'],
  'District Court, Coimbatore': ['Court Hall 1', 'Court Hall 2'],
};

export const COURTS = Object.keys(COURT_ROOMS);

export const CASE_TYPES = [
  'Civil · Contract dispute',
  'Civil · Property dispute',
  'Civil · Lease / tenancy',
  'Civil · Recovery suit',
  'Civil · Partition / inheritance',
  'Civil · Injunction',
];

export const DOC_TYPES = [
  'Plaint',
  'Vakalatnama',
  'Written statement',
  'Evidence',
  'Annexure',
  'Other',
];
