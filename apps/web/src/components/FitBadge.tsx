import type { CSSProperties } from 'react';
import type { Opportunity } from '../api.ts';

/**
 * The fit score as a marked-up number: a full highlighter stroke for strong fits, a thin pass
 * for middling ones, none for weak ones, and redline text when a set-aside rules you out.
 */
export function FitBadge({ fit, index = 0 }: { fit: Opportunity['fit']; index?: number }) {
  if (!fit.eligible) {
    return (
      <span className="badge badge-ineligible" aria-label="Not eligible">
        Not eligible
      </span>
    );
  }
  const tier = fit.score >= 75 ? 'high' : fit.score >= 40 ? 'mid' : 'low';
  return (
    <span
      className={`badge badge-${tier}`}
      aria-label={`Fit score ${fit.score}`}
      title="Fit score, 0 to 100"
      style={{ '--i': Math.min(index, 10) } as CSSProperties}
    >
      {fit.score}
    </span>
  );
}
