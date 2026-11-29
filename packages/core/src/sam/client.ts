import { SamSearchResponseSchema, type SamSearchResponse } from './types.ts';

export class SamRateLimitError extends Error {
  override name = 'SamRateLimitError';
}

export class SamContractError extends Error {
  override name = 'SamContractError';
}

export class SamHttpError extends Error {
  override name = 'SamHttpError';
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface SamClientOptions {
  baseUrl: string;
  apiKey: string;
  timeoutMs: number;
  maxRetries: number;
  retryBaseMs: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

export interface SamSearchParams {
  postedFrom: Date;
  postedTo: Date;
  limit: number;
  /**
   * Page index, starting at 0. SAM.gov's `offset` is a PAGE number, not a record number:
   * offset=1 with limit=100 returns records 100-199. (We first got this wrong; see docs/testing.md.)
   */
  page: number;
}

/** SAM.gov wants dates as MM/dd/yyyy. */
export function formatSamDate(d: Date): string {
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${mm}/${dd}/${d.getUTCFullYear()}`;
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Minimal SAM.gov client with the behavior a real integration needs:
 * timeouts, retry with exponential backoff on 5xx/network errors,
 * no retry on 429 (the daily quota won't reset by retrying), and response
 * validation so an upstream contract change is caught, not silently ingested.
 */
export function createSamClient(opts: SamClientOptions) {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const sleep = opts.sleep ?? defaultSleep;

  async function search(params: SamSearchParams): Promise<SamSearchResponse> {
    const url = new URL('/opportunities/v2/search', opts.baseUrl);
    url.searchParams.set('api_key', opts.apiKey);
    url.searchParams.set('postedFrom', formatSamDate(params.postedFrom));
    url.searchParams.set('postedTo', formatSamDate(params.postedTo));
    url.searchParams.set('limit', String(params.limit));
    url.searchParams.set('offset', String(params.page));

    let lastError: unknown;
    for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
      if (attempt > 0) await sleep(opts.retryBaseMs * 2 ** (attempt - 1));
      let res: Response;
      try {
        res = await fetchImpl(url, { signal: AbortSignal.timeout(opts.timeoutMs) });
      } catch (err) {
        lastError = err; // network error or timeout → retry
        continue;
      }

      if (res.status === 429) {
        throw new SamRateLimitError('SAM.gov daily request quota exceeded (HTTP 429)');
      }
      if (res.status >= 500) {
        lastError = new SamHttpError(res.status, `SAM.gov returned HTTP ${res.status}`);
        continue;
      }
      if (!res.ok) {
        throw new SamHttpError(
          res.status,
          `SAM.gov returned HTTP ${res.status}: ${await res.text()}`,
        );
      }

      let body: unknown;
      try {
        body = await res.json();
      } catch {
        throw new SamContractError('SAM.gov response was not valid JSON');
      }
      const parsed = SamSearchResponseSchema.safeParse(body);
      if (!parsed.success) {
        const first = parsed.error.issues[0];
        throw new SamContractError(
          `SAM.gov response did not match the expected shape at ${first?.path.join('.') ?? '?'}: ${first?.message ?? ''}`,
        );
      }
      return parsed.data;
    }
    throw lastError instanceof Error ? lastError : new Error('SAM.gov request failed');
  }

  return { search };
}

export type SamClient = ReturnType<typeof createSamClient>;
