export interface ScoreReason {
  factor: 'naics' | 'location' | 'setAside';
  label: string;
  points: number;
}

export interface Opportunity {
  id: string;
  noticeId: string;
  title: string;
  solicitationNumber: string | null;
  agency: string;
  noticeType: string | null;
  naicsCode: string | null;
  naicsLabel: string;
  setAsideCode: string | null;
  setAsideDescription: string | null;
  placeCity: string | null;
  placeState: string | null;
  postedDate: string | null;
  responseDeadline: string | null;
  uiLink: string | null;
  saved: boolean;
  fit: { score: number; eligible: boolean; closed: boolean; reasons: ScoreReason[] };
}

export interface Profile {
  companyName: string;
  naicsCodes: string[];
  states: string[];
  certifications: string[];
  alertsEnabled: boolean;
  alertMinScore: number;
}

export interface User {
  id: string;
  email: string;
  role: 'user' | 'admin';
}

export interface Meta {
  naics: { code: string; label: string }[];
  states: { code: string; name: string }[];
  certifications: { code: string; label: string }[];
  setAsideCodes: string[];
}

export interface IngestRun {
  id: string;
  startedAt: string;
  finishedAt: string | null;
  status: 'running' | 'success' | 'rate_limited' | 'failed';
  fetched: number;
  created: number;
  updated: number;
  alertsSent: number;
  error: string | null;
}

export class ApiError extends Error {
  status: number;
  issues: { path: string; message: string }[];
  constructor(status: number, message: string, issues: { path: string; message: string }[] = []) {
    super(message);
    this.status = status;
    this.issues = issues;
  }
}

async function request<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(path, {
    method: init.method ?? 'GET',
    credentials: 'same-origin',
    headers: init.body === undefined ? undefined : { 'content-type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => ({}))) as {
    message?: string;
    issues?: ApiError['issues'];
  };
  if (!res.ok)
    throw new ApiError(res.status, data.message ?? `Request failed (${res.status})`, data.issues);
  return data as T;
}

export const api = {
  me: () => request<{ user: User }>('/api/auth/me'),
  login: (email: string, password: string) =>
    request<{ user: User }>('/api/auth/login', { method: 'POST', body: { email, password } }),
  register: (email: string, password: string) =>
    request<{ user: User }>('/api/auth/register', { method: 'POST', body: { email, password } }),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  meta: () => request<Meta>('/api/meta'),
  getProfile: () => request<Profile>('/api/profile'),
  updateProfile: (p: Profile) => request<Profile>('/api/profile', { method: 'PUT', body: p }),
  listOpportunities: (params: URLSearchParams) =>
    request<{ items: Opportunity[]; total: number; page: number; pageSize: number }>(
      `/api/opportunities?${params.toString()}`,
    ),
  getOpportunity: (id: string) => request<Opportunity>(`/api/opportunities/${id}`),
  save: (id: string) => request<void>(`/api/opportunities/${id}/save`, { method: 'PUT' }),
  unsave: (id: string) => request<void>(`/api/opportunities/${id}/save`, { method: 'DELETE' }),
  saved: () => request<{ items: Opportunity[] }>('/api/saved'),
  ingestRuns: () => request<{ items: IngestRun[] }>('/api/admin/ingest-runs'),
  runIngest: () => request<unknown>('/api/admin/ingest', { method: 'POST' }),
};
