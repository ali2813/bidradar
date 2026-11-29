import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, ApiError, type Opportunity } from '../api.ts';
import { Countdown } from '../components/Deadline.tsx';
import { FitBadge } from '../components/FitBadge.tsx';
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

  return (
    <article className="detail">
      <Link to="/opportunities" className="back">
        ← All opportunities
      </Link>
      <div className="detail-head">
        <div>
          <h1>{opp.title}</h1>
          <p className="muted">{opp.agency}</p>
        </div>
        <FitBadge fit={opp.fit} />
      </div>

      <div className="detail-grid">
        <section className="panel" aria-labelledby="deadline-h">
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
            <p>No deadline listed</p>
          )}
          <Countdown deadline={opp.responseDeadline} />
        </section>

        <section className="panel" aria-labelledby="fit-h">
          <h2 id="fit-h">Why this score</h2>
          <ul className="reasons">
            {opp.fit.reasons.map((r) => (
              <li key={r.label}>
                <span>{r.label}</span>
                <strong>{r.points > 0 ? `+${r.points}` : r.points}</strong>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel" aria-labelledby="facts-h">
          <h2 id="facts-h">Notice details</h2>
          <dl className="facts">
            <dt>Solicitation #</dt>
            <dd>{opp.solicitationNumber ?? '—'}</dd>
            <dt>Notice type</dt>
            <dd>{opp.noticeType ?? '—'}</dd>
            <dt>Trade</dt>
            <dd>
              {opp.naicsCode} · {opp.naicsLabel}
            </dd>
            <dt>Set-aside</dt>
            <dd>{opp.setAsideDescription ?? setAsideLabel(opp.setAsideCode)}</dd>
            <dt>Location</dt>
            <dd>{[opp.placeCity, opp.placeState].filter(Boolean).join(', ') || '—'}</dd>
            <dt>Posted</dt>
            <dd>{formatDate(opp.postedDate)}</dd>
          </dl>
        </section>
      </div>

      <div className="actions">
        <SaveButton id={opp.id} saved={opp.saved} />
        {opp.uiLink && (
          <a className="btn btn-outline" href={opp.uiLink} target="_blank" rel="noreferrer">
            View on SAM.gov
          </a>
        )}
      </div>
    </article>
  );
}
