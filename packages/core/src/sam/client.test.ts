import { describe, expect, it, vi } from 'vitest';
import { createSamClient, formatSamDate, SamContractError, SamRateLimitError } from './client.ts';

const okBody = {
  totalRecords: 1,
  limit: 10,
  offset: 0,
  opportunitiesData: [{ noticeId: 'n1', title: 'T' }],
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function client(fetchImpl: typeof fetch, maxRetries = 2) {
  return createSamClient({
    baseUrl: 'http://sam.test',
    apiKey: 'KEY',
    timeoutMs: 1000,
    maxRetries,
    retryBaseMs: 100,
    fetchImpl,
    sleep: async () => undefined,
  });
}

const params = {
  postedFrom: new Date('2026-11-01T00:00:00Z'),
  postedTo: new Date('2026-11-28T00:00:00Z'),
  limit: 10,
  page: 0,
};

describe('SAM client', () => {
  it('formats dates the way SAM.gov expects', () => {
    expect(formatSamDate(new Date('2026-03-07T23:00:00Z'))).toBe('03/07/2026');
  });

  it('sends the right query string', async () => {
    const fetchImpl = vi.fn(async () => json(200, okBody));
    await client(fetchImpl as unknown as typeof fetch).search(params);
    const url = new URL(String((fetchImpl.mock.calls[0] as unknown[])[0]));
    expect(url.pathname).toBe('/opportunities/v2/search');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      api_key: 'KEY',
      postedFrom: '11/01/2026',
      postedTo: '11/28/2026',
      limit: '10',
      offset: '0',
    });
  });

  it('sends the page index as offset (SAM.gov paging is by page, not by record)', async () => {
    const fetchImpl = vi.fn(async () => json(200, okBody));
    await client(fetchImpl as unknown as typeof fetch).search({ ...params, limit: 100, page: 2 });
    const url = new URL(String((fetchImpl.mock.calls[0] as unknown[])[0]));
    expect(url.searchParams.get('offset')).toBe('2');
    expect(url.searchParams.get('limit')).toBe('100');
  });

  it('retries 5xx and network errors, then succeeds', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json(503, {}))
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(json(200, okBody));
    const res = await client(fetchImpl).search(params);
    expect(res.totalRecords).toBe(1);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('gives up after maxRetries', async () => {
    const fetchImpl = vi.fn(async () => json(500, {}));
    await expect(client(fetchImpl as unknown as typeof fetch, 2).search(params)).rejects.toThrow(
      'HTTP 500',
    );
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('does not retry a 429', async () => {
    const fetchImpl = vi.fn(async () => json(429, { error: { code: 'OVER_RATE_LIMIT' } }));
    await expect(
      client(fetchImpl as unknown as typeof fetch).search(params),
    ).rejects.toBeInstanceOf(SamRateLimitError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('rejects responses that break the contract', async () => {
    const fetchImpl = vi.fn(async () => json(200, { totalRecords: 'many', opportunitiesData: [] }));
    await expect(
      client(fetchImpl as unknown as typeof fetch).search(params),
    ).rejects.toBeInstanceOf(SamContractError);
  });

  it('tolerates extra fields it does not know about', async () => {
    const body = {
      ...okBody,
      brandNewField: true,
      opportunitiesData: [{ noticeId: 'n1', title: 'T', extra: 1 }],
    };
    const fetchImpl = vi.fn(async () => json(200, body));
    await expect(
      client(fetchImpl as unknown as typeof fetch).search(params),
    ).resolves.toMatchObject({ totalRecords: 1 });
  });
});
