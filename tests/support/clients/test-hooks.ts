import type { APIRequestContext } from '@playwright/test';
import { API_URL } from '../env.ts';
import type { ProfileInput } from './bidradar-api.ts';

export interface CreatedUser {
  id: string;
  email: string;
  password: string;
  role: 'user' | 'admin';
}

export interface IngestResult {
  runId: string;
  status: 'success' | 'rate_limited' | 'failed';
  fetched: number;
  created: number;
  updated: number;
  alertsSent: number;
  newOpportunityIds: string[];
  error?: string;
}

/** Client for /api/test/* — only available when the API runs with TEST_HOOKS=true. */
export class TestHooks {
  readonly request: APIRequestContext;
  constructor(request: APIRequestContext) {
    this.request = request;
  }

  private async post<T>(path: string, data?: unknown): Promise<T> {
    const res = await this.request.post(`${API_URL}${path}`, { data: data ?? {} });
    if (!res.ok()) {
      throw new Error(
        `${path} failed with ${res.status()}. Is the API running with TEST_HOOKS=true? ${await res.text()}`,
      );
    }
    return (await res.json()) as T;
  }

  reset() {
    return this.post<{ ok: true }>('/api/test/reset');
  }
  ingest() {
    return this.post<IngestResult>('/api/test/ingest');
  }
  createUser(
    input: {
      email?: string;
      password?: string;
      role?: 'user' | 'admin';
      profile?: Partial<ProfileInput>;
    } = {},
  ) {
    return this.post<CreatedUser>('/api/test/users', input);
  }
}
