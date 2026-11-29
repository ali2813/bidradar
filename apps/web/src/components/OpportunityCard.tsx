import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Opportunity, ScoreReason } from '../api.ts';
import { MARK_CLASS, MARK_TEXT, markFor } from '../fit.ts';
import { formatDueDay, setAsideLabel } from '../format.ts';
import { Countdown } from './Deadline.tsx';
import { FitBadge } from './FitBadge.tsx';
import { SaveButton } from './SaveButton.tsx';

/** One row of the bid ledger. `index` staggers the highlighter stroke on load. */
export function OpportunityCard({
  opp,
  index = 0,
  onSavedChange,
}: {
  opp: Opportunity;
  index?: number;
  onSavedChange?: (saved: boolean) => void;
}) {
  const place = [opp.placeCity, opp.placeState].filter(Boolean).join(', ');
  return (
    <article className="bid" aria-labelledby={`opp-${opp.id}`} data-notice-id={opp.noticeId}>
      <div className="bid-score">
        <FitBadge fit={opp.fit} index={index} />
      </div>
      <div className="bid-body">
        <div className="bid-main">
          <h2 className="bid-title" id={`opp-${opp.id}`}>
            <Link to={`/opportunities/${opp.id}`}>{opp.title}</Link>
          </h2>
          <p className="bid-agency">{opp.agency}</p>
          <ul className="facts-list" aria-label="Details">
            <Fact fit={opp.fit} factor="naics" code={opp.naicsCode}>
              {opp.naicsLabel}
            </Fact>
            <Fact fit={opp.fit} factor="location">
              {place || 'Location not listed'}
            </Fact>
            <Fact fit={opp.fit} factor="setAside">
              {setAsideLabel(opp.setAsideCode)}
            </Fact>
            {opp.noticeType && <li className="fact-type">{opp.noticeType}</li>}
          </ul>
        </div>
        <div className="bid-due">
          {opp.responseDeadline && (
            <p className="bid-date">Due {formatDueDay(opp.responseDeadline)}</p>
          )}
          <Countdown deadline={opp.responseDeadline} />
          <SaveButton id={opp.id} saved={opp.saved} onChange={onSavedChange} />
        </div>
      </div>
    </article>
  );
}

function Fact({
  fit,
  factor,
  code,
  children,
}: {
  fit: Opportunity['fit'];
  factor: ScoreReason['factor'];
  code?: string | null;
  children: ReactNode;
}) {
  const mark = markFor(fit, factor);
  const spoken = MARK_TEXT[mark];
  return (
    <li>
      {code && <span className="sr-only">NAICS {code}: </span>}
      <span className={MARK_CLASS[mark]}>{children}</span>
      {spoken && <span className="sr-only">, {spoken}</span>}
    </li>
  );
}
