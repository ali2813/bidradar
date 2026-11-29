import { FACTOR_MAX_POINTS } from '@bidradar/core/domain';
import type { Opportunity, ScoreReason } from './api.ts';

/**
 * How one part of a notice (trade, place, set-aside) relates to the contractor's profile.
 * The UI marks it like an estimator marks a plan set: highlight what's yours, redline what
 * rules you out.
 */
export type Mark = 'match' | 'partial' | 'blocker' | 'none';

export function markFor(fit: Opportunity['fit'], factor: ScoreReason['factor']): Mark {
  const reason = fit.reasons.find((r) => r.factor === factor);
  if (!reason) return 'none';
  if (!fit.eligible) return 'blocker';
  if (reason.points >= FACTOR_MAX_POINTS[factor]) return 'match';
  return reason.points > 0 ? 'partial' : 'none';
}

export const MARK_CLASS: Record<Mark, string | undefined> = {
  match: 'hl',
  partial: 'hl-part',
  blocker: 'rl',
  none: undefined,
};

/** Spoken after the marked text, so the marks aren't color-only. */
export const MARK_TEXT: Record<Mark, string | null> = {
  match: 'matches your profile',
  partial: 'close match',
  blocker: 'rules you out',
  none: null,
};
