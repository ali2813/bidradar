import { Link } from 'react-router';
import type { Opportunity } from '../api.ts';
import { setAsideLabel } from '../format.ts';
import { Countdown } from './Deadline.tsx';
import { FitBadge } from './FitBadge.tsx';
import { SaveButton } from './SaveButton.tsx';

export function OpportunityCard({
  opp,
  onSavedChange,
}: {
  opp: Opportunity;
  onSavedChange?: (saved: boolean) => void;
}) {
  return (
    <article className="card" aria-labelledby={`opp-${opp.id}`} data-notice-id={opp.noticeId}>
      <div className="card-score">
        <FitBadge fit={opp.fit} />
      </div>
      <div className="card-body">
        <h2 className="card-title" id={`opp-${opp.id}`}>
          <Link to={`/opportunities/${opp.id}`}>{opp.title}</Link>
        </h2>
        <p className="muted">{opp.agency}</p>
        <ul className="tags" aria-label="Details">
          <li title={opp.naicsCode ?? ''}>{opp.naicsLabel}</li>
          <li>{[opp.placeCity, opp.placeState].filter(Boolean).join(', ') || 'Location TBD'}</li>
          <li>{setAsideLabel(opp.setAsideCode)}</li>
          {opp.noticeType && <li>{opp.noticeType}</li>}
        </ul>
      </div>
      <div className="card-side">
        <Countdown deadline={opp.responseDeadline} />
        <SaveButton id={opp.id} saved={opp.saved} onChange={onSavedChange} />
      </div>
    </article>
  );
}
