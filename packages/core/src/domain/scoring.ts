import { CERTIFICATION_LABELS, setAsideEligibility } from './certifications.ts';

export interface ScorableOpportunity {
  naicsCode: string | null;
  placeState: string | null;
  setAsideCode: string | null;
  responseDeadline: Date | null;
}

export interface ScoringProfile {
  naicsCodes: readonly string[];
  states: readonly string[];
  certifications: readonly string[];
}

/** Which part of the notice a reason is about, so the UI can mark that part (trade, place, set-aside). */
export type ScoreFactor = 'naics' | 'location' | 'setAside';

export interface ScoreReason {
  factor: ScoreFactor;
  label: string;
  points: number;
}

export interface FitScore {
  /** 0–100. 0 whenever the contractor is not eligible. */
  score: number;
  eligible: boolean;
  closed: boolean;
  reasons: ScoreReason[];
}

export const POINTS = {
  naicsExact: 50,
  naicsIndustryGroup: 30, // same first 4 digits
  naicsSubsector: 15, // same first 3 digits
  stateMatch: 25,
  setAsideMatch: 25,
  fullAndOpen: 10,
} as const;

/** The most a single factor can earn. Anything above 0 and below this is a partial match. */
export const FACTOR_MAX_POINTS: Record<ScoreFactor, number> = {
  naics: POINTS.naicsExact,
  location: POINTS.stateMatch,
  setAside: POINTS.setAsideMatch,
};

function naicsPoints(code: string | null, profileCodes: readonly string[]): ScoreReason {
  if (!code) return { factor: 'naics', label: 'No NAICS code on notice', points: 0 };
  if (profileCodes.includes(code))
    return { factor: 'naics', label: `NAICS ${code} exact match`, points: POINTS.naicsExact };
  if (profileCodes.some((c) => c.slice(0, 4) === code.slice(0, 4))) {
    return {
      factor: 'naics',
      label: `NAICS ${code} same industry group`,
      points: POINTS.naicsIndustryGroup,
    };
  }
  if (profileCodes.some((c) => c.slice(0, 3) === code.slice(0, 3))) {
    return {
      factor: 'naics',
      label: `NAICS ${code} same subsector`,
      points: POINTS.naicsSubsector,
    };
  }
  return { factor: 'naics', label: `NAICS ${code} not in your profile`, points: 0 };
}

/**
 * Explainable, deterministic fit score. Every point comes with a reason so
 * the UI can show "why", and so tests can assert on exact values.
 */
export function scoreOpportunity(
  opp: ScorableOpportunity,
  profile: ScoringProfile,
  now: Date = new Date(),
): FitScore {
  const closed = opp.responseDeadline !== null && opp.responseDeadline.getTime() <= now.getTime();
  const reasons: ScoreReason[] = [];

  const eligibility = setAsideEligibility(opp.setAsideCode, profile.certifications);
  if (eligibility.kind === 'ineligible') {
    return {
      score: 0,
      eligible: false,
      closed,
      reasons: [
        {
          factor: 'setAside',
          label: `Set-aside requires ${CERTIFICATION_LABELS[eligibility.requires]}`,
          points: 0,
        },
      ],
    };
  }

  reasons.push(naicsPoints(opp.naicsCode, profile.naicsCodes));

  if (opp.placeState && profile.states.includes(opp.placeState)) {
    reasons.push({
      factor: 'location',
      label: `Work location in ${opp.placeState}`,
      points: POINTS.stateMatch,
    });
  } else {
    reasons.push({
      factor: 'location',
      label: opp.placeState
        ? `Work location ${opp.placeState} outside your states`
        : 'No work location',
      points: 0,
    });
  }

  if (eligibility.kind === 'eligible') {
    reasons.push({
      factor: 'setAside',
      label: `You qualify for the ${CERTIFICATION_LABELS[eligibility.requires]} set-aside`,
      points: POINTS.setAsideMatch,
    });
  } else if (eligibility.kind === 'open') {
    reasons.push({
      factor: 'setAside',
      label: 'Full and open competition',
      points: POINTS.fullAndOpen,
    });
  } else {
    reasons.push({
      factor: 'setAside',
      label: `Unrecognized set-aside ${eligibility.code}`,
      points: 0,
    });
  }

  const score = Math.min(
    100,
    reasons.reduce((sum, r) => sum + r.points, 0),
  );
  return { score, eligible: true, closed, reasons };
}
