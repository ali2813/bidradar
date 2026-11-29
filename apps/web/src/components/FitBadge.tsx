import type { Opportunity } from '../api.ts';

export function FitBadge({ fit }: { fit: Opportunity['fit'] }) {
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
      title="Fit score (0–100)"
    >
      {fit.score}
    </span>
  );
}
