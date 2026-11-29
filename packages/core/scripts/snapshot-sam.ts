/**
 * Snapshot of REAL SAM.gov construction bids for the static demo.
 *
 * Runs in CI (.github/workflows/pages.yml) where SAM_API_KEY is a secret. Writes a small
 * JSON file that the demo build serves next to index.html, so the browser gets real bids
 * without ever seeing the key. Quota-friendly: at most SNAPSHOT_MAX_PAGES requests (default 3)
 * of 1,000 notices each; a personal key gets 10 requests a day.
 *
 *   node packages/core/scripts/snapshot-sam.ts [outFile]
 *
 * Without SAM_API_KEY it writes nothing and exits 0; the demo then uses synthetic data.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  createSamClient,
  isConstructionNaics,
  normalizeOpportunity,
  SamRateLimitError,
  type SamOpportunity,
} from '../src/index.ts';

const outFile = process.argv[2] ?? 'apps/web/public/demo-data.json';
const apiKey = process.env.SAM_API_KEY;
if (!apiKey) {
  console.log('SAM_API_KEY not set: no snapshot written; the demo will use synthetic data.');
  process.exit(0);
}

const lookbackDays = Number(process.env.SNAPSHOT_LOOKBACK_DAYS ?? 7);
const maxPages = Number(process.env.SNAPSHOT_MAX_PAGES ?? 3);
const pageSize = 1000;

const sam = createSamClient({
  baseUrl: process.env.SAM_API_BASE_URL ?? 'https://api.sam.gov',
  apiKey,
  timeoutMs: 60_000,
  maxRetries: 1,
  retryBaseMs: 5_000,
});

const now = new Date();
const postedFrom = new Date(now.getTime() - lookbackDays * 86_400_000);
const notices: SamOpportunity[] = [];
let fetched = 0;
let requests = 0;

try {
  for (let page = 0; page < maxPages; page++) {
    const res = await sam.search({
      postedFrom,
      postedTo: now,
      limit: pageSize,
      offset: page * pageSize,
    });
    requests++;
    fetched += res.opportunitiesData.length;
    notices.push(...res.opportunitiesData.filter((o) => isConstructionNaics(o.naicsCode)));
    if (res.opportunitiesData.length < pageSize || (page + 1) * pageSize >= res.totalRecords) break;
  }
} catch (err) {
  if (err instanceof SamRateLimitError && notices.length > 0) {
    console.warn('SAM.gov quota hit mid-snapshot; publishing what was fetched.');
  } else {
    throw err;
  }
}

// De-duplicate (a notice can be re-posted as an amendment) and keep the shape the demo needs.
const byId = new Map<string, ReturnType<typeof toDemo>>();
function toDemo(o: SamOpportunity) {
  const n = normalizeOpportunity(o);
  return {
    id: n.noticeId,
    noticeId: n.noticeId,
    title: n.title,
    solicitationNumber: n.solicitationNumber ?? '',
    agencyPath: n.agency ?? '',
    noticeType: n.noticeType ?? '',
    naicsCode: n.naicsCode ?? '',
    setAsideCode: n.setAsideCode ?? null,
    setAsideDescription: n.setAsideDescription ?? null,
    placeCity: n.placeCity ?? '',
    placeState: n.placeState ?? '',
    postedDate: n.postedDate?.toISOString() ?? now.toISOString(),
    responseDeadline: n.responseDeadline?.toISOString() ?? null,
    uiLink: n.uiLink ?? null,
  };
}
for (const o of notices) if (o.active !== 'No') byId.set(o.noticeId, toDemo(o));

const snapshot = {
  source: 'sam.gov',
  generatedAt: now.toISOString(),
  lookbackDays,
  fetched,
  requests,
  items: [...byId.values()],
};

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(snapshot));
console.log(
  `Wrote ${snapshot.items.length} construction bids (of ${fetched} notices, ${requests} request(s)) to ${outFile}`,
);
