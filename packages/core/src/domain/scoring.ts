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

export interface ScoreReason {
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

function naicsPoints(code: string | null, profileCodes: readonly string[]): ScoreReason {
  if (!code) return { label: 'No NAICS code on notice', points: 0 };
  if (profileCodes.includes(code))
    return { label: `NAICS ${code} exact match`, points: POINTS.naicsExact };
  if (profileCodes.some((c) => c.slice(0, 4) === code.slice(0, 4))) {
    return { label: `NAICS ${code} same industry group`, points: POINTS.naicsIndustryGroup };
  }
  if (profileCodes.some((c) => c.slice(0, 3) === code.slice(0, 3))) {
    return { label: `NAICS ${code} same subsector`, points: POINTS.naicsSubsector };
  }
  return { label: `NAICS ${code} not in your profile`, points: 0 };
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
          label: `Set-aside requires ${CERTIFICATION_LABELS[eligibility.requires]}`,
          points: 0,
        },
      ],
    };
  }

  reasons.push(naicsPoints(opp.naicsCode, profile.naicsCodes));

  if (opp.placeState && profile.states.includes(opp.placeState)) {
    reasons.push({ label: `Work location in ${opp.placeState}`, points: POINTS.stateMatch });
  } else {
    reasons.push({
      label: opp.placeState
        ? `Work location ${opp.placeState} outside your states`
        : 'No work location',
      points: 0,
    });
  }

  if (eligibility.kind === 'eligible') {
    reasons.push({
      label: `You qualify for the ${CERTIFICATION_LABELS[eligibility.requires]} set-aside`,
      points: POINTS.setAsideMatch,
    });
  } else if (eligibility.kind === 'open') {
    reasons.push({ label: 'Full and open competition', points: POINTS.fullAndOpen });
  } else {
    reasons.push({ label: `Unrecognized set-aside ${eligibility.code}`, points: 0 });
  }

  const score = Math.min(
    100,
    reasons.reduce((sum, r) => sum + r.points, 0),
  );
  return { score, eligible: true, closed, reasons };
}
