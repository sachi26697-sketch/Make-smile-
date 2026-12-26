export type AdminRow = Record<string, unknown>;

export const adminResourceNames = [
  'users', 'templates', 'categories', 'versions', 'schemas', 'projects', 'designs',
  'websites', 'payments', 'orders', 'entitlements', 'plans', 'support', 'security',
  'logs', 'audit', 'assets', 'deletions',
] as const;
export type AdminResourceName = (typeof adminResourceNames)[number];

export type AdminPage = {
  items: AdminRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export type AdminMetrics = {
  users: number;
  projects: number;
  publishedSites: number;
  templates: number;
  orders: number;
  payments: number;
  support: number;
  admins: number;
  capturedRevenuePaise: number;
  auditEvents: number;
};

export type AdminOverview = {
  metrics: AdminMetrics;
  recentActivity: AdminRow[];
  recentProjects: AdminRow[];
  recentSupport: AdminRow[];
  orders: AdminRow[];
  payments: AdminRow[];
  entitlements: AdminRow[];
  projects: AdminRow[];
  deletionJobs: AdminRow[];
  plans: AdminRow[];
  categories: AdminRow[];
  generatedAt: string;
};

export type AdminActionResult = { ok: true; action: string; id?: string };
