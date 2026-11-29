import { describe, expect, it } from 'vitest';
import {
  POINTS,
  scoreOpportunity,
  type ScorableOpportunity,
  type ScoringProfile,
} from './scoring.ts';

const now = new Date('2026-12-01T12:00:00Z');
const profile: ScoringProfile = {
  naicsCodes: ['238220'],
  states: ['NY'],
  certifications: ['SDVOSB'],
};
const opp = (o: Partial<ScorableOpportunity> = {}): ScorableOpportunity => ({
  naicsCode: '238220',
  placeState: 'NY',
  setAsideCode: null,
  responseDeadline: new Date('2026-12-15T19:00:00Z'),
  ...o,
});

describe('scoreOpportunity', () => {
  it('scores a perfect full-and-open match', () => {
    const fit = scoreOpportunity(opp(), profile, now);
    expect(fit.score).toBe(POINTS.naicsExact + POINTS.stateMatch + POINTS.fullAndOpen);
    expect(fit.eligible).toBe(true);
    expect(fit.closed).toBe(false);
  });

  it.each([
    ['238220', POINTS.naicsExact],
    ['238210', POINTS.naicsIndustryGroup],
    ['238160', POINTS.naicsSubsector],
    ['237310', 0],
  ])('NAICS %s earns %i points', (naicsCode, points) => {
    const fit = scoreOpportunity(opp({ naicsCode }), profile, now);
    expect(fit.reasons[0]?.points).toBe(points);
  });

  it('caps at 100', () => {
    const fit = scoreOpportunity(opp({ setAsideCode: 'SDVOSBC' }), profile, now);
    expect(fit.score).toBe(100);
  });

  it('set-asides you hold add points, implied ones count too', () => {
    // SDVOSB implies small business and veteran-owned
    for (const code of ['SDVOSBC', 'SBA', 'VSA']) {
      expect(
        scoreOpportunity(opp({ setAsideCode: code }), profile, now).reasons.at(-1)?.points,
      ).toBe(POINTS.setAsideMatch);
    }
  });

  it('a set-aside you do not hold zeroes the score', () => {
    const fit = scoreOpportunity(opp({ setAsideCode: '8A' }), profile, now);
    expect(fit).toEqual({
      score: 0,
      eligible: false,
      closed: false,
      reasons: [{ factor: 'setAside', label: 'Set-aside requires 8(a)', points: 0 }],
    });
  });

  it('unknown set-aside codes are flagged, not crashed on', () => {
    const fit = scoreOpportunity(opp({ setAsideCode: 'ISBEE' }), profile, now);
    expect(fit.eligible).toBe(true);
    expect(fit.reasons.at(-1)).toEqual({
      factor: 'setAside',
      label: 'Unrecognized set-aside ISBEE',
      points: 0,
    });
  });

  it('marks bids closed exactly at the deadline', () => {
    const deadline = new Date('2026-12-01T12:00:00Z');
    expect(scoreOpportunity(opp({ responseDeadline: deadline }), profile, now).closed).toBe(true);
    expect(
      scoreOpportunity(opp({ responseDeadline: new Date(deadline.getTime() + 1) }), profile, now)
        .closed,
    ).toBe(false);
    expect(scoreOpportunity(opp({ responseDeadline: null }), profile, now).closed).toBe(false);
  });

  it('an empty profile still gets a score, just a low one', () => {
    const fit = scoreOpportunity(opp(), { naicsCodes: [], states: [], certifications: [] }, now);
    expect(fit.score).toBe(POINTS.fullAndOpen);
  });
});
