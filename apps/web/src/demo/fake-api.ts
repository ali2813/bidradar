/**
 * Demo mode: the whole BidRadar API, faked inside the browser.
 *
 * Built only with `vite build --mode demo`. It intercepts fetch('/api/...') and answers
 * from memory using the SAME fixtures as the mock SAM.gov and the SAME scoring code as
 * the real API, so the demo scores bids exactly like the full stack does. Nothing leaves
 * the browser and nothing is persisted: a reload starts fresh.
 */
import {
  CERTIFICATION_LABELS,
  CERTIFICATIONS,
  CONSTRUCTION_NAICS,
  isConstructionNaics,
  isUsState,
  naicsLabel,
  scoreOpportunity,
  SET_ASIDE_REQUIREMENT,
  US_STATES,
  type ScoringProfile,
} from '@bidradar/core/domain';
import { formatAgency } from '@bidradar/core/format';
import { deadlineAt2pmEastern, easternDay, FIXTURES } from '@bidradar/mock-sam/fixtures';
import type { IngestRun, Profile, User } from '../api.ts';

interface DemoOpportunity {
  id: string;
  noticeId: string;
  title: string;
  solicitationNumber: string;
  agencyPath: string;
  noticeType: string;
  naicsCode: string;
  setAsideCode: string | null;
  setAsideDescription: string | null;
  placeCity: string;
  placeState: string;
  postedDate: string;
  responseDeadline: string | null;
  /** Real notices link to SAM.gov; synthetic ones have nowhere to go. */
  uiLink?: string | null;
}

/** What the demo is showing, for the banner (read from window by the Layout). */
export interface DemoInfo {
  source: 'sam.gov' | 'synthetic';
  generatedAt: string | null;
  count: number;
}

interface DemoUser extends User {
  password: string;
  profile: Profile;
  saved: Set<string>;
}

export const DEMO_ACCOUNTS = {
  contractor: { email: 'demo@bidradar.dev', password: 'demo1234' },
  admin: { email: 'admin@bidradar.dev', password: 'demo1234' },
};

const now = () => new Date();
const toIso = (samDate: string) => new Date(samDate).toISOString();

let opportunities: DemoOpportunity[] = FIXTURES.filter((f) => isConstructionNaics(f.naicsCode)).map(
  (f) => ({
    id: f.noticeId,
    noticeId: f.noticeId,
    title: f.title,
    solicitationNumber: f.solicitationNumber,
    agencyPath: f.agencyPath,
    noticeType: f.type,
    naicsCode: f.naicsCode,
    setAsideCode: f.setAside?.code ?? null,
    setAsideDescription: f.setAside?.description ?? null,
    placeCity: f.city,
    placeState: f.state,
    postedDate: toIso(
      `${easternDay(new Date(now().getTime() - f.postedDaysAgo * 86_400_000))}T12:00:00Z`,
    ),
    responseDeadline:
      f.deadlineInDays === null ? null : toIso(deadlineAt2pmEastern(now(), f.deadlineInDays)),
  }),
);

function profile(p: Partial<Profile> = {}): Profile {
  return {
    companyName: '',
    naicsCodes: [],
    states: [],
    certifications: [],
    alertsEnabled: true,
    alertMinScore: 50,
    ...p,
  };
}

const users = new Map<string, DemoUser>([
  [
    DEMO_ACCOUNTS.contractor.email,
    {
      id: 'demo-contractor',
      email: DEMO_ACCOUNTS.contractor.email,
      password: DEMO_ACCOUNTS.contractor.password,
      role: 'user',
      profile: profile({
        companyName: 'Lakeshore Mechanical LLC',
        naicsCodes: ['238220', '236220'],
        states: ['NY', 'PA', 'OH'],
        certifications: ['SDVOSB'],
      }),
      saved: new Set(),
    },
  ],
  [
    DEMO_ACCOUNTS.admin.email,
    {
      id: 'demo-admin',
      email: DEMO_ACCOUNTS.admin.email,
      password: DEMO_ACCOUNTS.admin.password,
      role: 'admin',
      profile: profile({ companyName: 'BidRadar Ops' }),
      saved: new Set(),
    },
  ],
]);

// Start signed in as the contractor so the demo opens on scored bids.
let currentEmail: string | null = DEMO_ACCOUNTS.contractor.email;

const minutesAgo = (m: number) => new Date(now().getTime() - m * 60_000).toISOString();
let runs: IngestRun[] = [
  {
    id: 'r3',
    startedAt: minutesAgo(12),
    finishedAt: minutesAgo(12),
    status: 'success',
    fetched: 22,
    created: 1,
    updated: 19,
    alertsSent: 1,
    error: null,
  },
  {
    id: 'r2',
    startedAt: minutesAgo(72),
    finishedAt: minutesAgo(72),
    status: 'rate_limited',
    fetched: 0,
    created: 0,
    updated: 0,
    alertsSent: 0,
    error: 'SAM.gov daily request quota exceeded (HTTP 429)',
  },
  {
    id: 'r1',
    startedAt: minutesAgo(132),
    finishedAt: minutesAgo(131),
    status: 'success',
    fetched: 22,
    created: 19,
    updated: 0,
    alertsSent: 0,
    error: null,
  },
];

class HttpError extends Error {
  status: number;
  body: object;
  constructor(status: number, body: { error: string; message: string }) {
    super(body.message);
    this.status = status;
    this.body = body;
  }
}

const fail = (status: number, error: string, message: string): never => {
  throw new HttpError(status, { error, message });
};

function me(): DemoUser {
  const u = currentEmail ? users.get(currentEmail) : undefined;
  return u ?? fail(401, 'unauthorized', 'Sign in required');
}

function publicUser(u: DemoUser): User {
  return { id: u.id, email: u.email, role: u.role };
}

function serialize(o: DemoOpportunity, u: DemoUser) {
  const scoring: ScoringProfile = u.profile;
  return {
    id: o.id,
    noticeId: o.noticeId,
    title: o.title,
    solicitationNumber: o.solicitationNumber,
    agency: formatAgency(o.agencyPath),
    noticeType: o.noticeType,
    naicsCode: o.naicsCode,
    naicsLabel: naicsLabel(o.naicsCode),
    setAsideCode: o.setAsideCode,
    setAsideDescription: o.setAsideDescription,
    placeCity: o.placeCity,
    placeState: o.placeState,
    postedDate: o.postedDate,
    responseDeadline: o.responseDeadline,
    uiLink: o.uiLink ?? null,
    saved: u.saved.has(o.id),
    fit: scoreOpportunity(
      { ...o, responseDeadline: o.responseDeadline ? new Date(o.responseDeadline) : null },
      scoring,
    ),
  };
}

function credentials(body: unknown) {
  const { email, password } = (body ?? {}) as { email?: string; password?: string };
  const e = String(email ?? '')
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    fail(400, 'validation_error', 'Enter a valid email address');
  if (String(password ?? '').length < 8)
    fail(400, 'validation_error', 'Password must be at least 8 characters');
  return { email: e, password: String(password) };
}

function list(params: URLSearchParams) {
  const u = me();
  const q = params.get('q')?.toLowerCase();
  const naics = params.get('naics');
  const state = params.get('state');
  const setAside = params.get('setAside');
  const includeClosed = params.get('includeClosed') === 'true';
  const matchesOnly = params.get('matchesOnly') === 'true';
  const sort = params.get('sort') ?? 'score';
  const page = Math.max(1, Number(params.get('page') ?? 1));
  const pageSize = Math.min(50, Math.max(1, Number(params.get('pageSize') ?? 20)));
  const t = now().getTime();

  let items = opportunities
    .filter(
      (o) =>
        !q || o.title.toLowerCase().includes(q) || o.solicitationNumber.toLowerCase().includes(q),
    )
    .filter((o) => !naics || o.naicsCode.startsWith(naics))
    .filter((o) => !state || o.placeState === state)
    .filter(
      (o) =>
        !setAside || (setAside === 'open' ? o.setAsideCode === null : o.setAsideCode === setAside),
    )
    .filter((o) => includeClosed || !o.responseDeadline || Date.parse(o.responseDeadline) > t)
    .sort((a, b) => (a.postedDate < b.postedDate ? 1 : -1))
    .map((o) => serialize(o, u));
  if (matchesOnly) items = items.filter((i) => i.fit.eligible && i.fit.score > 0);
  const dl = (d: string | null) => (d ? Date.parse(d) : Number.POSITIVE_INFINITY);
  if (sort === 'score')
    items.sort(
      (a, b) => b.fit.score - a.fit.score || dl(a.responseDeadline) - dl(b.responseDeadline),
    );
  if (sort === 'deadline') items.sort((a, b) => dl(a.responseDeadline) - dl(b.responseDeadline));
  const start = (page - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), total: items.length, page, pageSize };
}

function updateProfile(body: unknown): Profile {
  const u = me();
  const p = body as Profile;
  for (const code of p.naicsCodes) {
    if (!/^\d{6}$/.test(code)) fail(400, 'validation_error', 'NAICS codes are 6 digits');
    if (!isConstructionNaics(code))
      fail(400, 'validation_error', 'Only construction NAICS codes (23xxxx) are supported');
  }
  for (const s of p.states) if (!isUsState(s)) fail(400, 'validation_error', 'Unknown state code');
  if (!Number.isInteger(p.alertMinScore) || p.alertMinScore < 0 || p.alertMinScore > 100) {
    fail(400, 'validation_error', 'Minimum score must be between 0 and 100');
  }
  u.profile = {
    companyName: p.companyName.trim(),
    naicsCodes: [...new Set(p.naicsCodes)],
    states: [...new Set(p.states)],
    certifications: [...new Set(p.certifications)],
    alertsEnabled: p.alertsEnabled,
    alertMinScore: p.alertMinScore,
  };
  return u.profile;
}

function route(
  method: string,
  path: string,
  params: URLSearchParams,
  body: unknown,
): [number, unknown] {
  if (method === 'GET' && path === '/api/health') return [200, { ok: true, db: 'demo' }];
  if (method === 'GET' && path === '/api/meta') {
    return [
      200,
      {
        naics: Object.entries(CONSTRUCTION_NAICS).map(([code, label]) => ({ code, label })),
        states: Object.entries(US_STATES).map(([code, name]) => ({ code, name })),
        certifications: CERTIFICATIONS.map((code) => ({ code, label: CERTIFICATION_LABELS[code] })),
        setAsideCodes: Object.keys(SET_ASIDE_REQUIREMENT),
      },
    ];
  }
  if (method === 'GET' && path === '/api/auth/me') return [200, { user: publicUser(me()) }];
  if (method === 'POST' && path === '/api/auth/login') {
    const { email, password } = credentials(body);
    const u = users.get(email);
    if (!u || u.password !== password)
      fail(401, 'invalid_credentials', 'Invalid email or password');
    currentEmail = email;
    return [200, { user: publicUser(u!) }];
  }
  if (method === 'POST' && path === '/api/auth/register') {
    const { email, password } = credentials(body);
    if (users.has(email)) fail(409, 'email_taken', 'An account with that email already exists');
    const u: DemoUser = {
      id: `demo-${users.size + 1}`,
      email,
      password,
      role: 'user',
      profile: profile(),
      saved: new Set(),
    };
    users.set(email, u);
    currentEmail = email;
    return [201, { user: publicUser(u) }];
  }
  if (method === 'POST' && path === '/api/auth/logout') {
    currentEmail = null;
    return [204, null];
  }
  if (method === 'GET' && path === '/api/profile') return [200, me().profile];
  if (method === 'PUT' && path === '/api/profile') return [200, updateProfile(body)];
  if (method === 'GET' && path === '/api/opportunities') return [200, list(params)];
  if (method === 'GET' && path === '/api/saved') {
    const u = me();
    return [
      200,
      { items: opportunities.filter((o) => u.saved.has(o.id)).map((o) => serialize(o, u)) },
    ];
  }
  if (method === 'GET' && path === '/api/admin/ingest-runs') {
    if (me().role !== 'admin') fail(403, 'forbidden', 'Admins only');
    return [200, { items: runs }];
  }
  if (method === 'POST' && path === '/api/admin/ingest') {
    if (me().role !== 'admin') fail(403, 'forbidden', 'Admins only');
    const at = now().toISOString();
    runs.unshift({
      id: `r${runs.length + 1}`,
      startedAt: at,
      finishedAt: at,
      status: 'success',
      fetched: 22,
      created: 0,
      updated: 20,
      alertsSent: 0,
      error: null,
    });
    return [200, { status: 'success' }];
  }

  const m = /^\/api\/opportunities\/([^/]+)(\/save)?$/.exec(path);
  if (m) {
    const u = me();
    const opp =
      opportunities.find((o) => o.id === m[1]) ?? fail(404, 'not_found', 'Opportunity not found');
    if (!m[2] && method === 'GET') return [200, serialize(opp, u)];
    if (m[2] && method === 'PUT') {
      u.saved.add(opp.id);
      return [204, null];
    }
    if (m[2] && method === 'DELETE') {
      u.saved.delete(opp.id);
      return [204, null];
    }
  }
  return fail(404, 'not_found', 'Route not found');
}

/** Replaces window.fetch for /api/* calls; everything else passes through untouched. */
interface Snapshot {
  source: 'sam.gov';
  generatedAt: string;
  fetched: number;
  items: DemoOpportunity[];
}

/**
 * Uses real SAM.gov bids when CI shipped a snapshot (demo-data.json next to index.html,
 * see packages/core/scripts/snapshot-sam.ts); otherwise keeps the synthetic fixtures.
 */
async function loadSnapshot(realFetch: typeof fetch): Promise<DemoInfo> {
  try {
    const res = await realFetch('./demo-data.json', { cache: 'no-store' });
    if (res.ok) {
      const snap = (await res.json()) as Snapshot;
      if (snap.source === 'sam.gov' && Array.isArray(snap.items) && snap.items.length > 0) {
        opportunities = snap.items;
        runs = [
          {
            id: 'snapshot',
            startedAt: snap.generatedAt,
            finishedAt: snap.generatedAt,
            status: 'success',
            fetched: snap.fetched,
            created: snap.items.length,
            updated: 0,
            alertsSent: 0,
            error: null,
          },
        ];
        return { source: 'sam.gov', generatedAt: snap.generatedAt, count: snap.items.length };
      }
    }
  } catch {
    // No snapshot (local build, artifact host, quota day): fall through to synthetic data.
  }
  return { source: 'synthetic', generatedAt: null, count: opportunities.length };
}

export async function installFakeApi(): Promise<DemoInfo> {
  const realFetch = window.fetch.bind(window);
  const info = await loadSnapshot(realFetch);
  (window as unknown as { __BIDRADAR_DEMO__: DemoInfo }).__BIDRADAR_DEMO__ = info;
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(raw, window.location.href);
    if (!url.pathname.startsWith('/api/')) return realFetch(input, init);

    await new Promise((r) => setTimeout(r, 120)); // feel like a network call
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    try {
      const [status, data] = route(method, url.pathname, url.searchParams, body);
      return status === 204
        ? new Response(null, { status })
        : new Response(JSON.stringify(data), {
            status,
            headers: { 'content-type': 'application/json' },
          });
    } catch (err) {
      if (err instanceof HttpError) {
        return new Response(JSON.stringify(err.body), {
          status: err.status,
          headers: { 'content-type': 'application/json' },
        });
      }
      throw err;
    }
  };
  return info;
}
