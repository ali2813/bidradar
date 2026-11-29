import { POINTS } from '@bidradar/core/domain';

const ROWS: [label: string, points: number][] = [
  ['Your exact trade (NAICS) code', POINTS.naicsExact],
  ['A code in the same industry group', POINTS.naicsIndustryGroup],
  ['A code in the same subsector', POINTS.naicsSubsector],
  ['Work in one of your states', POINTS.stateMatch],
  ['A set-aside you’re certified for', POINTS.setAsideMatch],
  ['Full and open competition', POINTS.fullAndOpen],
];

/** The scoring rules, shown before sign-in so a first-time visitor knows what the number means. */
export function ScoringKey() {
  return (
    <aside className="scoring-key" aria-labelledby="scoring-key-h">
      <h2 id="scoring-key-h">How every bid is scored</h2>
      <p>Each notice is checked against your company profile and earns points for:</p>
      <ul className="reasons">
        {ROWS.map(([label, points]) => (
          <li key={label}>
            <span>{label}</span>
            <span className="leader" aria-hidden="true" />
            <strong>+{points}</strong>
          </li>
        ))}
        <li>
          <span className="rl">A set-aside you don’t hold</span>
          <span className="leader" aria-hidden="true" />
          <strong className="redline-text">Not eligible</strong>
        </li>
      </ul>
      <p className="reasons-total">
        <span>Best possible fit</span>
        <span className="leader" aria-hidden="true" />
        <strong>100</strong>
      </p>
    </aside>
  );
}
