import { describe, expect, it } from 'vitest';
import { effectiveCertifications, setAsideEligibility } from './certifications.ts';

describe('effectiveCertifications', () => {
  it('expands implied certifications', () => {
    expect([...effectiveCertifications(['SDVOSB'])].sort()).toEqual([
      'SDVOSB',
      'SMALL_BUSINESS',
      'VOSB',
    ]);
    expect([...effectiveCertifications(['EDWOSB'])].sort()).toEqual([
      'EDWOSB',
      'SMALL_BUSINESS',
      'WOSB',
    ]);
  });

  it('ignores unknown values', () => {
    expect([...effectiveCertifications(['NOPE'])]).toEqual([]);
  });
});

describe('setAsideEligibility', () => {
  it.each([
    [null, [], 'open'],
    ['NONE', [], 'open'],
    ['SBA', ['SMALL_BUSINESS'], 'eligible'],
    ['SBA', ['8A'], 'eligible'],
    ['WOSB', ['EDWOSB'], 'eligible'],
    ['EDWOSB', ['WOSB'], 'ineligible'], // WOSB does not imply EDWOSB
    ['HZC', ['SDVOSB'], 'ineligible'],
    ['XYZ', [], 'unknown'],
  ] as const)('%s with %j → %s', (code, held, kind) => {
    expect(setAsideEligibility(code, held).kind).toBe(kind);
  });
});
