import Fastify, { type FastifyInstance } from 'fastify';
import { deadlineAt2pmEastern, easternDay, FIXTURES, type FixtureTemplate } from './fixtures.ts';

/** One notice in SAM.gov Get Opportunities v2 response shape (the fields that matter). */
export interface SamNotice {
  noticeId: string;
  title: string;
  solicitationNumber: string | null;
  fullParentPathName: string | null;
  postedDate: string;
  type: string;
  baseType: string;
  archiveType: string;
  archiveDate: string | null;
  typeOfSetAsideDescription: string | null;
  typeOfSetAside: string | null;
  responseDeadLine: string | null;
  naicsCode: string | null;
  classificationCode: string | null;
  active: 'Yes' | 'No';
  award: null;
  pointOfContact: Array<{ type: string; fullName: string; email: string; phone: string | null }>;
  description: string;
  organizationType: string;
  placeOfPerformance: {
    city: { code: string; name: string };
    state: { code: string; name: string };
    zip: string | null;
    country: { code: string; name: string };
  } | null;
  additionalInfoLink: string | null;
  uiLink: string;
  links: Array<{ rel: string; href: string }>;
  resourceLinks: string[] | null;
}

export type FaultMode = 'http500' | 'timeout' | 'malformed' | 'not-json';

export interface MockSamOptions {
  apiKeys?: string[];
  dailyLimit?: number | null;
  publicUrl?: string;
  now?: () => Date;
  logger?: boolean;
}

const STATE_NAMES: Record<string, string> = {
  NY: 'New York',
  PA: 'Pennsylvania',
  OH: 'Ohio',
  VA: 'Virginia',
};

/** MM/dd/yyyy → Date (UTC midnight), or null if invalid. */
function parseSamDate(value: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[3]), Number(m[1]) - 1, Number(m[2])));
  return Number.isNaN(d.getTime()) ? null : d;
}

function randomNoticeId(): string {
  return crypto.randomUUID().replace(/-/g, '');
}

export function buildServer(opts: MockSamOptions = {}): FastifyInstance {
  const now = opts.now ?? (() => new Date());
  const apiKeys = new Set(opts.apiKeys ?? ['DEMO-KEY']);
  const publicUrl = (opts.publicUrl ?? 'http://localhost:4010').replace(/\/$/, '');
  const defaultLimit = opts.dailyLimit === undefined ? 1000 : opts.dailyLimit;

  const notices = new Map<string, SamNotice>();
  const quota = { limit: defaultLimit, day: '', used: new Map<string, number>() };
  let faults: { mode: FaultMode; remaining: number; delayMs: number } | null = null;
  const requestLog: Array<{ at: string; query: Record<string, string>; status: number }> = [];

  function fromTemplate(t: FixtureTemplate): SamNotice {
    const posted = new Date(now().getTime() - t.postedDaysAgo * 86_400_000);
    return {
      noticeId: t.noticeId,
      title: t.title,
      solicitationNumber: t.solicitationNumber,
      fullParentPathName: t.agencyPath,
      postedDate: easternDay(posted),
      type: t.type,
      baseType: t.type,
      archiveType: 'autocustom',
      archiveDate: null,
      typeOfSetAsideDescription: t.setAside?.description ?? null,
      typeOfSetAside: t.setAside?.code ?? null,
      responseDeadLine:
        t.deadlineInDays === null ? null : deadlineAt2pmEastern(now(), t.deadlineInDays),
      naicsCode: t.naicsCode,
      classificationCode: t.naicsCode.startsWith('23') ? 'Z2AA' : 'C1DA',
      active: 'Yes',
      award: null,
      pointOfContact: [
        {
          type: 'primary',
          fullName: 'Contracting Officer (synthetic)',
          email: 'contracting.officer@example.gov',
          phone: null,
        },
      ],
      description: `${publicUrl}/opportunities/v1/noticedesc?noticeid=${t.noticeId}`,
      organizationType: 'OFFICE',
      placeOfPerformance: {
        city: { code: t.city.toUpperCase().slice(0, 5), name: t.city },
        state: { code: t.state, name: STATE_NAMES[t.state] ?? t.state },
        zip: null,
        country: { code: 'USA', name: 'UNITED STATES' },
      },
      additionalInfoLink: null,
      uiLink: `${publicUrl}/opp/${t.noticeId}/view`,
      links: [{ rel: 'self', href: `${publicUrl}/opportunities/v2/search?noticeid=${t.noticeId}` }],
      resourceLinks: [],
    };
  }

  function reset() {
    notices.clear();
    for (const t of FIXTURES) notices.set(t.noticeId, fromTemplate(t));
    quota.limit = defaultLimit;
    quota.used.clear();
    faults = null;
    requestLog.length = 0;
  }
  reset();

  /** Admin-friendly input: any SAM field, plus relative-date helpers. */
  type NoticeInput = Partial<SamNotice> & {
    postedDaysAgo?: number;
    deadlineInDays?: number | null;
    city?: string;
    state?: string;
  };

  function applyInput(base: SamNotice, input: NoticeInput): SamNotice {
    const { postedDaysAgo, deadlineInDays, city, state, ...fields } = input;
    const next: SamNotice = { ...base, ...fields };
    if (postedDaysAgo !== undefined) {
      next.postedDate = easternDay(new Date(now().getTime() - postedDaysAgo * 86_400_000));
    }
    if (deadlineInDays !== undefined) {
      next.responseDeadLine =
        deadlineInDays === null ? null : deadlineAt2pmEastern(now(), deadlineInDays);
    }
    if (city || state) {
      const cityName = city ?? next.placeOfPerformance?.city.name ?? 'Buffalo';
      const stateCode = state ?? next.placeOfPerformance?.state.code ?? 'NY';
      next.placeOfPerformance = {
        city: { code: cityName.toUpperCase().slice(0, 5), name: cityName },
        state: { code: stateCode, name: STATE_NAMES[stateCode] ?? stateCode },
        zip: null,
        country: { code: 'USA', name: 'UNITED STATES' },
      };
    }
    next.uiLink = `${publicUrl}/opp/${next.noticeId}/view`;
    return next;
  }

  const app = Fastify({ logger: opts.logger ?? false });

  app.get('/health', async () => ({ ok: true }));

  app.get('/opportunities/v2/search', async (req, reply) => {
    const q = req.query as Record<string, string | undefined>;
    const logEntry = {
      at: now().toISOString(),
      query: Object.fromEntries(
        Object.entries(q).map(([k, v]) => [k, k === 'api_key' ? '***' : String(v ?? '')]),
      ),
      status: 200,
    };
    requestLog.push(logEntry);
    if (requestLog.length > 200) requestLog.shift();
    const send = (status: number, body: unknown) => {
      logEntry.status = status;
      return reply.code(status).send(body);
    };

    // api.data.gov-style key + quota checks
    if (!q.api_key) {
      return send(403, { error: { code: 'API_KEY_MISSING', message: 'No api_key was supplied.' } });
    }
    if (!apiKeys.has(q.api_key)) {
      return send(403, {
        error: { code: 'API_KEY_INVALID', message: 'An invalid api_key was supplied.' },
      });
    }
    const today = now().toISOString().slice(0, 10);
    if (quota.day !== today) {
      quota.day = today;
      quota.used.clear();
    }
    const used = quota.used.get(q.api_key) ?? 0;
    if (quota.limit !== null && used >= quota.limit) {
      return send(429, {
        error: {
          code: 'OVER_RATE_LIMIT',
          message: 'You have exceeded your rate limit. Try again later.',
        },
      });
    }
    quota.used.set(q.api_key, used + 1);

    // Injected faults, for resilience tests
    if (faults && faults.remaining > 0) {
      faults.remaining--;
      const mode = faults.mode;
      const delayMs = faults.delayMs;
      if (faults.remaining === 0) faults = null;
      if (mode === 'http500') return send(500, { error: 'Internal Server Error' });
      if (mode === 'timeout') {
        await new Promise((r) => setTimeout(r, delayMs));
        return send(504, { error: 'Gateway Timeout' });
      }
      if (mode === 'malformed') return send(200, { totalRecords: 'lots', results: [] });
      if (mode === 'not-json') {
        logEntry.status = 200;
        return reply.code(200).type('text/html').send('<html><body>Maintenance</body></html>');
      }
    }

    const from = parseSamDate(q.postedFrom);
    const to = parseSamDate(q.postedTo);
    if (!from || !to) {
      return send(400, {
        error: 'postedFrom and postedTo are required in MM/dd/yyyy format',
      });
    }
    const limit = Math.min(Math.max(Number(q.limit ?? 1) || 1, 1), 1000);
    // Like the real API, `offset` is a PAGE index: offset=1&limit=100 → records 100-199.
    const offset = Math.max(Number(q.offset ?? 0) || 0, 0);
    const fromDay = from.toISOString().slice(0, 10);
    const toDay = to.toISOString().slice(0, 10);

    const matched = [...notices.values()]
      .filter((n) => n.postedDate >= fromDay && n.postedDate <= toDay)
      .filter((n) => !q.ncode || n.naicsCode === q.ncode)
      .filter((n) => !q.state || n.placeOfPerformance?.state.code === q.state)
      .filter((n) => !q.typeOfSetAside || n.typeOfSetAside === q.typeOfSetAside)
      .sort((a, b) => (a.postedDate < b.postedDate ? 1 : a.postedDate > b.postedDate ? -1 : 0));

    return send(200, {
      totalRecords: matched.length,
      limit,
      offset,
      opportunitiesData: matched.slice(offset * limit, offset * limit + limit),
      links: [
        { rel: 'self', href: `${publicUrl}${req.url.replace(/api_key=[^&]*/, 'api_key=***')}` },
      ],
    });
  });

  app.get('/opportunities/v1/noticedesc', async (req) => {
    const { noticeid } = req.query as { noticeid?: string };
    const n = noticeid ? notices.get(noticeid) : undefined;
    return {
      description: n
        ? `Synthetic notice for testing BidRadar — not a real solicitation. Scope: ${n.title}.`
        : 'Description not found',
    };
  });

  app.get('/opp/:noticeId/view', async (req, reply) => {
    const { noticeId } = req.params as { noticeId: string };
    const n = notices.get(noticeId);
    if (!n) return reply.code(404).type('text/html').send('<h1>Notice not found</h1>');
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    return reply
      .type('text/html')
      .send(
        `<!doctype html><title>${esc(n.title)}</title><h1>${esc(n.title)}</h1>` +
          `<p>Mock SAM.gov notice ${esc(n.noticeId)} — synthetic data for testing.</p>`,
      );
  });

  // ---- Admin API (used by tests and for demos) ----
  app.post('/__admin/reset', async () => {
    reset();
    return { ok: true, notices: notices.size };
  });

  app.get('/__admin/state', async () => ({
    notices: notices.size,
    quota: { limit: quota.limit, used: Object.fromEntries(quota.used) },
    faults,
  }));

  app.get('/__admin/requests', async () => requestLog);

  app.post('/__admin/opportunities', async (req, reply) => {
    const body = req.body as NoticeInput | NoticeInput[];
    const inputs = Array.isArray(body) ? body : [body];
    const created = inputs.map((input) => {
      const noticeId = input.noticeId ?? randomNoticeId();
      const base = fromTemplate({
        noticeId,
        title: input.title ?? 'Synthetic Construction Notice',
        solicitationNumber:
          input.solicitationNumber ?? `BRM-TEST-${noticeId.slice(0, 6).toUpperCase()}`,
        agencyPath:
          input.fullParentPathName ??
          'DEPT OF DEFENSE.DEPT OF THE ARMY.US ARMY CORPS OF ENGINEERS.BUFFALO DISTRICT',
        type: input.type ?? 'Solicitation',
        setAside: null,
        naicsCode: input.naicsCode ?? '236220',
        postedDaysAgo: 0,
        deadlineInDays: 14,
        city: 'Buffalo',
        state: 'NY',
      });
      const notice = applyInput(base, { ...input, noticeId });
      notices.set(noticeId, notice);
      return notice;
    });
    return reply.code(201).send(Array.isArray(body) ? created : created[0]);
  });

  app.patch('/__admin/opportunities/:noticeId', async (req, reply) => {
    const { noticeId } = req.params as { noticeId: string };
    const existing = notices.get(noticeId);
    if (!existing) return reply.code(404).send({ error: 'not found' });
    const updated = applyInput(existing, { ...(req.body as NoticeInput), noticeId });
    notices.set(noticeId, updated);
    return updated;
  });

  app.delete('/__admin/opportunities/:noticeId', async (req, reply) => {
    const { noticeId } = req.params as { noticeId: string };
    return notices.delete(noticeId)
      ? reply.code(204).send()
      : reply.code(404).send({ error: 'not found' });
  });

  app.put('/__admin/quota', async (req) => {
    const { limit } = req.body as { limit: number | null };
    quota.limit = limit;
    quota.used.clear();
    return { limit: quota.limit };
  });

  app.post('/__admin/faults', async (req) => {
    const {
      mode,
      count = 1,
      delayMs = 15_000,
    } = req.body as {
      mode: FaultMode;
      count?: number;
      delayMs?: number;
    };
    faults = { mode, remaining: count, delayMs };
    return faults;
  });

  app.delete('/__admin/faults', async () => {
    faults = null;
    return { ok: true };
  });

  return app;
}
