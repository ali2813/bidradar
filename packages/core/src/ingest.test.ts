import { describe, expect, it } from 'vitest';
import { normalizeOpportunity } from './ingest.ts';

describe('normalizeOpportunity', () => {
  const base = {
    noticeId: 'abc',
    title: '  Roof Replacement  ',
    solicitationNumber: '',
    fullParentPathName: 'DEPT.OFFICE',
    postedDate: '2026-11-20',
    type: 'Solicitation',
    typeOfSetAside: 'SBA',
    typeOfSetAsideDescription: 'Total Small Business',
    responseDeadLine: '2026-12-15T14:00:00-05:00',
    naicsCode: '238160',
    active: 'Yes',
    placeOfPerformance: { city: { name: 'Buffalo' }, state: { code: 'NY' } },
    uiLink: 'https://sam.gov/opp/abc/view',
  };

  it('maps SAM fields to our columns', () => {
    const row = normalizeOpportunity(base);
    expect(row).toMatchObject({
      noticeId: 'abc',
      title: 'Roof Replacement',
      solicitationNumber: null,
      setAsideCode: 'SBA',
      naicsCode: '238160',
      placeCity: 'Buffalo',
      placeState: 'NY',
      active: true,
    });
    expect(row.responseDeadline?.toISOString()).toBe('2026-12-15T19:00:00.000Z');
    expect(row.raw).toBe(base);
  });

  it('treats NONE / empty set-asides as full and open', () => {
    expect(normalizeOpportunity({ ...base, typeOfSetAside: 'NONE' }).setAsideCode).toBeNull();
    expect(normalizeOpportunity({ ...base, typeOfSetAside: ' ' }).setAsideCode).toBeNull();
  });

  it('survives missing and garbage dates', () => {
    const row = normalizeOpportunity({
      ...base,
      responseDeadLine: 'TBD',
      postedDate: null,
      placeOfPerformance: null,
    });
    expect(row.responseDeadline).toBeNull();
    expect(row.postedDate).toBeNull();
    expect(row.placeState).toBeNull();
  });

  it('inactive notices are flagged', () => {
    expect(normalizeOpportunity({ ...base, active: 'No' }).active).toBe(false);
  });
});
