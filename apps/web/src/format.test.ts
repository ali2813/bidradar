import { describe, expect, it } from 'vitest';
import { countdown, setAsideLabel } from './format.ts';

const deadline = '2026-12-15T19:00:00.000Z';
const at = (msBefore: number) => Date.parse(deadline) - msBefore;
const H = 3_600_000;

describe('countdown', () => {
  it.each([
    [3 * 24 * H + 1, 'Closes in 3 days', false],
    [2 * 24 * H, 'Closes in 2 days', true],
    [24 * H, 'Closes in 1 day', true],
    [23 * H, 'Closes in 23 hours', true],
    [H, 'Closes in 1 hour', true],
    [59 * 60_000, 'Closes in under an hour', true],
    [0, 'Closed', false],
    [-1, 'Closed', false],
  ])('%i ms before → %s', (before, text, urgent) => {
    const c = countdown(deadline, at(before));
    expect(c.text).toBe(text);
    expect(c.urgent).toBe(urgent);
  });

  it('handles bids with no deadline', () => {
    expect(countdown(null, Date.now()).text).toBe('No deadline listed');
  });
});

describe('setAsideLabel', () => {
  it('labels known and unknown codes', () => {
    expect(setAsideLabel(null)).toBe('Full and open');
    expect(setAsideLabel('SDVOSBC')).toBe('SDVOSB');
    expect(setAsideLabel('NEW')).toBe('NEW');
  });
});
