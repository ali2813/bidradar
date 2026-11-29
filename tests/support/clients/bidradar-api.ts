import type { APIRequestContext, APIResponse } from '@playwright/test';
import { API_URL } from '../env.ts';

export interface ProfileInput {
  companyName: string;
  naicsCodes: string[];
  states: string[];
  certifications: string[];
  alertsEnabled: boolean;
  alertMinScore: number;
}

export interface OpportunityDto {
  id: string;
  noticeId: string;
  title: string;
  solicitationNumber: string | null;
  naicsCode: string | null;
  placeState: string | null;
  setAsideCode: string | null;
  responseDeadline: string | null;
  saved: boolean;
  fit: {
    score: number;
    eligible: boolean;
    closed: boolean;
    reasons: { factor: 'naics' | 'location' | 'setAside'; label: string; points: number }[];
  };
}

export interface OpportunityList {
  items: OpportunityDto[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * Thin typed wrapper over the BidRadar HTTP API. Methods return the raw
 * APIResponse so tests can assert status codes; `json()` helpers parse bodies.
 * The cookie jar belongs to the APIRequestContext, so "who you are" is decided
 * by which context you pass in.
 */
export class BidRadarApi {
  readonly request: APIRequestContext;
  readonly baseUrl: string;

  constructor(request: APIRequestContext, baseUrl = API_URL) {
    this.request = request;
    this.baseUrl = baseUrl;
  }

  private url(path: string) {
    return `${this.baseUrl}${path}`;
  }

  health() {
    return this.request.get(this.url('/api/health'));
  }
  register(email: string, password: string) {
    return this.request.post(this.url('/api/auth/register'), { data: { email, password } });
  }
  login(email: string, password: string) {
    return this.request.post(this.url('/api/auth/login'), { data: { email, password } });
  }
  logout() {
    return this.request.post(this.url('/api/auth/logout'));
  }
  me() {
    return this.request.get(this.url('/api/auth/me'));
  }
  getProfile() {
    return this.request.get(this.url('/api/profile'));
  }
  updateProfile(profile: Partial<ProfileInput>) {
    return this.request.put(this.url('/api/profile'), { data: profile });
  }
  listOpportunities(params: Record<string, string | number | boolean> = {}) {
    return this.request.get(this.url('/api/opportunities'), { params });
  }
  getOpportunity(id: string) {
    return this.request.get(this.url(`/api/opportunities/${id}`));
  }
  save(id: string) {
    return this.request.put(this.url(`/api/opportunities/${id}/save`));
  }
  unsave(id: string) {
    return this.request.delete(this.url(`/api/opportunities/${id}/save`));
  }
  saved() {
    return this.request.get(this.url('/api/saved'));
  }
  ingestRuns() {
    return this.request.get(this.url('/api/admin/ingest-runs'));
  }

  /** All opportunities visible to this user (one big page, closed included). */
  async allOpportunities(
    params: Record<string, string | number | boolean> = {},
  ): Promise<OpportunityDto[]> {
    const res = await this.listOpportunities({ includeClosed: true, pageSize: 50, ...params });
    if (!res.ok()) throw new Error(`list failed: ${res.status()} ${await res.text()}`);
    return ((await res.json()) as OpportunityList).items;
  }

  /** Finds one opportunity by its SAM noticeId (stable across resets, unlike our UUIDs). */
  async byNoticeId(noticeId: string): Promise<OpportunityDto> {
    const found = (await this.allOpportunities()).find((o) => o.noticeId === noticeId);
    if (!found) throw new Error(`opportunity with noticeId ${noticeId} not found`);
    return found;
  }
}

export async function json<T>(res: APIResponse): Promise<T> {
  return (await res.json()) as T;
}
