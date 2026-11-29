/**
 * Contract check against the REAL SAM.gov API.
 *
 * The mock SAM.gov keeps the test suite fast and deterministic, but we own it, so it can
 * drift from the real thing. This script calls the real API once and validates the response
 * with the same Zod schema the ingest uses. Run weekly in CI (.github/workflows/sam-contract.yml).
 *
 * Needs SAM_API_KEY. Without it, it skips (exit 0) so forks and fresh clones don't fail.
 */
import { createSamClient, SamContractError, SamRateLimitError } from '../src/index.ts';

const apiKey = process.env.SAM_API_KEY;
if (!apiKey) {
  console.log('SAM_API_KEY not set: skipping the real SAM.gov contract check.');
  process.exit(0);
}

const sam = createSamClient({
  baseUrl: process.env.SAM_API_BASE_URL ?? 'https://api.sam.gov',
  apiKey,
  timeoutMs: 30_000,
  maxRetries: 2,
  retryBaseMs: 2_000,
});

const now = new Date();
const range = { postedFrom: new Date(now.getTime() - 3 * 86_400_000), postedTo: now, limit: 5 };
try {
  // 1. Shape: the response still matches the schema the ingest relies on.
  const first = await sam.search({ ...range, page: 0 });
  const sample = first.opportunitiesData[0];
  console.log(
    `✅ SAM.gov response matches our schema: ${first.totalRecords} notices in the last 3 days.`,
  );
  if (sample)
    console.log(
      `   e.g. ${sample.noticeId} · ${sample.title} · NAICS ${sample.naicsCode ?? 'n/a'}`,
    );

  // 2. Behavior: paging. `offset` is a page index; page 1 must be the NEXT 5 notices.
  // (A schema check alone missed that we once treated offset as a record index.)
  if (first.totalRecords > range.limit) {
    const second = await sam.search({ ...range, page: 1 });
    const firstIds = new Set(first.opportunitiesData.map((o) => o.noticeId));
    const overlap = second.opportunitiesData.filter((o) => firstIds.has(o.noticeId)).length;
    if (second.opportunitiesData.length === 0 || overlap > 0) {
      throw new SamContractError(
        `paging changed: page 1 returned ${second.opportunitiesData.length} notices, ${overlap} repeated from page 0`,
      );
    }
    console.log(`✅ Paging: page 1 returned the next ${second.opportunitiesData.length} notices.`);
  }
} catch (err) {
  if (err instanceof SamRateLimitError) {
    // A personal key without a SAM.gov role gets 10 requests/day; don't fail the build for that.
    console.warn('⚠️  SAM.gov quota exhausted (HTTP 429); try again tomorrow.');
    process.exit(0);
  }
  if (err instanceof SamContractError) {
    console.error(`❌ SAM.gov contract changed: ${err.message}`);
    console.error(
      '   Update packages/core/src/sam/types.ts and the mock in apps/mock-sam to match.',
    );
    process.exit(1);
  }
  throw err;
}
