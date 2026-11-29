import type { APIRequestContext } from '@playwright/test';
import { MAILPIT_URL } from '../env.ts';

export interface MailSummary {
  ID: string;
  Subject: string;
  To: { Name: string; Address: string }[];
  Created: string;
  Snippet: string;
}

export interface MailMessage extends MailSummary {
  Text: string;
  HTML: string;
}

/** Reads the inbox of Mailpit (https://mailpit.axllent.org/docs/api-v1/). */
export class Mailpit {
  readonly request: APIRequestContext;
  constructor(request: APIRequestContext) {
    this.request = request;
  }

  async isAvailable(): Promise<boolean> {
    try {
      return (await this.request.get(`${MAILPIT_URL}/api/v1/info`, { timeout: 2_000 })).ok();
    } catch {
      return false;
    }
  }

  /** Messages addressed to one recipient. Unique emails per test keep this parallel-safe. */
  async messagesTo(address: string): Promise<MailSummary[]> {
    const res = await this.request.get(`${MAILPIT_URL}/api/v1/search`, {
      params: { query: `to:"${address}"` },
    });
    if (!res.ok()) throw new Error(`mailpit search failed: ${res.status()}`);
    return ((await res.json()) as { messages: MailSummary[] }).messages;
  }

  async message(id: string): Promise<MailMessage> {
    const res = await this.request.get(`${MAILPIT_URL}/api/v1/message/${id}`);
    if (!res.ok()) throw new Error(`mailpit message failed: ${res.status()}`);
    return (await res.json()) as MailMessage;
  }
}
