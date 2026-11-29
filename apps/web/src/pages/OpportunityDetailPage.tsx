import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, ApiError, type Opportunity } from '../api.ts';
import { Countdown } from '../components/Deadline.tsx';
import { FitBadge } from '../components/FitBadge.tsx';
import { markFor } from '../fit.ts';
import { SaveButton } from '../components/SaveButton.tsx';
import { DEADLINE_TIME_ZONE, formatDate, formatInTimeZone, setAsideLabel } from '../format.ts';

export function OpportunityDetailPage() {
  const { id = '' } = useParams();
  const [opp, setOpp] = useState<Opportunity | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getOpportunity(id)
      .then(setOpp)
      .catch((e: unknown) =>
        setError(
          e instanceof ApiError && e.status === 404
            ? 'Opportunity not found'
            : 'Could not load opportunity',
        ),
      );
  }, [id]);

  if (error) {
    return (
      <section className="panel" role="alert">
        <h1>{error}</h1>
        <Link to="/opportunities">Back to opportunities</Link>
      </section>
    );
  }
  if (!opp) return <p className="muted">Loading…</p>;

  const fit = opp.fit;
  return (
    <article className="detail">
      <Link to="/opportunities" className="back">
        Back to opportunities
      </Link>
      <div className="detail-head">
        <div>
          <h1>{opp.title}</h1>
          <p className="detail-agency">{opp.agency}</p>
        </div>
        <div className="detail-score">
          <FitBadge fit={fit} />
          {fit.eligible && <span className="detail-score-label">Fit score</span>}
        </div>
      </div>

      <div className="sheet detail-sheet">
        <section className="takeoff" aria-labelledby="fit-h">
          <h2 id="fit-h">Why this score</h2>
          <ul className="reasons">
            {fit.reasons.map((r) => {
              const mark = markFor(fit, r.factor);
              return (
                <li key={r.label} className={r.points === 0 ? 'zero' : undefined}>
                  <span className={mark === 'blocker' ? 'rl' : undefined}>{r.label}</span>
                  <span className="leader" aria-hidden="true" />
                  <strong>{r.points > 0 ? `+${r.points}` : r.points}</strong>
                </li>
              );
            })}
          </ul>
          <p className={`reasons-total${fit.eligible ? '' : ' ineligible'}`}>
            <span>{fit.eligible ? 'Fit score' : 'Result'}</span>
            <span className="leader" aria-hidden="true" />
            <strong>{fit.eligible ? fit.score : 'Not eligible'}</strong>
          </p>
        </section>

        <section className="due" aria-labelledby="deadline-h">
          <h2 id="deadline-h">Response deadline</h2>
          {opp.responseDeadline ? (
            <>
              <p className="deadline-main" data-testid="deadline-et">
                {formatInTimeZone(opp.responseDeadline, DEADLINE_TIME_ZONE)}
              </p>
              <p className="muted" data-testid="deadline-local">
                Your time: {formatInTimeZone(opp.responseDeadline)}
              </p>
            </>
          ) : (
            <p className="deadline-main">No deadline listed</p>
          )}
          {opp.responseDeadline && <Countdown deadline={opp.responseDeadline} />}
          <div className="actions">
            <SaveButton id={opp.id} saved={opp.saved} />
            {opp.uiLink && (
              <a className="btn btn-outline" href={opp.uiLink} target="_blank" rel="noreferrer">
                View on SAM.gov
              </a>
            )}
          </div>
        </section>

        <section className="titleblock" aria-labelledby="facts-h">
          <h2 id="facts-h">Notice details</h2>
          <dl className="facts">
            <div>
              <dt>Solicitation number</dt>
              <dd className="num">{opp.solicitationNumber ?? 'Not listed'}</dd>
            </div>
            <div>
              <dt>Notice type</dt>
              <dd>{opp.noticeType ?? 'Not listed'}</dd>
            </div>
            <div>
              <dt>Posted</dt>
              <dd>{formatDate(opp.postedDate)}</dd>
            </div>
            <div>
              <dt>Trade</dt>
              <dd>
                {opp.naicsCode && <span className="code">{opp.naicsCode}</span>}
                {opp.naicsLabel}
              </dd>
            </div>
            <div>
              <dt>Set-aside</dt>
              <dd>{opp.setAsideDescription ?? setAsideLabel(opp.setAsideCode)}</dd>
            </div>
            <div>
              <dt>Place of performance</dt>
              <dd>{[opp.placeCity, opp.placeState].filter(Boolean).join(', ') || 'Not listed'}</dd>
            </div>
          </dl>
        </section>
      </div>
    </article>
  );
}
