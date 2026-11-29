import { describe, expect, it } from 'vitest';
import { buildAlertEmail } from './alerts.ts';
import type { Opportunity } from './db/schema.ts';

const opp = (o: Partial<Opportunity>): Opportunity =>
  ({
    id: 'id-1',
    title: 'Roof <Replacement> & Repair',
    agency: 'DEPT OF DEFENSE.US ARMY CORPS OF ENGINEERS',
    responseDeadline: new Date('2026-12-15T19:00:00Z'),
    ...o,
  }) as Opportunity;

describe('buildAlertEmail', () => {
  it('pluralizes the subject', () => {
    expect(buildAlertEmail([{ opp: opp({}), score: 90 }], 'http://app').subject).toBe(
      'BidRadar: 1 new bid matches your profile',
    );
    expect(
      buildAlertEmail(
        [
          { opp: opp({}), score: 90 },
          { opp: opp({ id: 'id-2' }), score: 80 },
        ],
        'http://app',
      ).subject,
    ).toBe('BidRadar: 2 new bids match your profile');
  });

  it('includes score, deadline in Eastern time and a link', () => {
    const { text } = buildAlertEmail([{ opp: opp({}), score: 90 }], 'http://app');
    expect(text).toContain('[90] Roof <Replacement> & Repair');
    expect(text).toContain('due Dec 15, 2026, 2:00 PM EST');
    expect(text).toContain('http://app/opportunities/id-1');
  });

  it('escapes HTML in titles', () => {
    const { html } = buildAlertEmail([{ opp: opp({}), score: 90 }], 'http://app');
    expect(html).toContain('Roof &#60;Replacement&#62; &#38; Repair');
    expect(html).not.toContain('<Replacement>');
  });
});
