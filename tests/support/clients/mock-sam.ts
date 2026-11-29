import type { APIRequestContext } from '@playwright/test';
import { MOCK_SAM_URL } from '../env.ts';

export interface NoticeInput {
  noticeId?: string;
  title?: string;
  solicitationNumber?: string;
  naicsCode?: string;
  typeOfSetAside?: string | null;
  typeOfSetAsideDescription?: string | null;
  type?: string;
  postedDaysAgo?: number;
  deadlineInDays?: number | null;
  city?: string;
  state?: string;
  active?: 'Yes' | 'No';
}

export interface SamNotice {
  noticeId: string;
  title: string;
  solicitationNumber: string;
  responseDeadLine: string | null;
}

export type FaultMode = 'http500' | 'timeout' | 'malformed' | 'not-json';

/** Drives the mock SAM.gov admin API: inject notices, break things, inspect traffic. */
export class MockSam {
  readonly request: APIRequestContext;
  constructor(request: APIRequestContext) {
    this.request = request;
  }

  private async call<T>(
    method: 'get' | 'post' | 'put' | 'patch' | 'delete',
    path: string,
    data?: unknown,
  ): Promise<T> {
    const res = await this.request[method](
      `${MOCK_SAM_URL}${path}`,
      data === undefined ? {} : { data },
    );
    if (!res.ok())
      throw new Error(
        `mock-sam ${method.toUpperCase()} ${path} → ${res.status()} ${await res.text()}`,
      );
    return (res.status() === 204 ? undefined : await res.json()) as T;
  }

  reset() {
    return this.call<{ ok: true; notices: number }>('post', '/__admin/reset');
  }
  addNotice(input: NoticeInput) {
    return this.call<SamNotice>('post', '/__admin/opportunities', input);
  }
  addNotices(inputs: NoticeInput[]) {
    return this.call<SamNotice[]>('post', '/__admin/opportunities', inputs);
  }
  updateNotice(noticeId: string, input: NoticeInput) {
    return this.call<SamNotice>('patch', `/__admin/opportunities/${noticeId}`, input);
  }
  removeNotice(noticeId: string) {
    return this.call<void>('delete', `/__admin/opportunities/${noticeId}`);
  }
  setDailyQuota(limit: number | null) {
    return this.call<{ limit: number | null }>('put', '/__admin/quota', { limit });
  }
  injectFault(mode: FaultMode, count = 1, delayMs?: number) {
    return this.call('post', '/__admin/faults', { mode, count, delayMs });
  }
  clearFaults() {
    return this.call('delete', '/__admin/faults');
  }
  requests() {
    return this.call<Array<{ at: string; query: Record<string, string>; status: number }>>(
      'get',
      '/__admin/requests',
    );
  }
}
