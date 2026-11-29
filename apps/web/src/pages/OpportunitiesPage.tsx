import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, type Meta, type Opportunity } from '../api.ts';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { SET_ASIDE_LABELS } from '../format.ts';

/** Filters live in the URL so a filtered view can be bookmarked, shared or opened directly by a test. */
export function OpportunitiesPage() {
  const [params, setParams] = useSearchParams();
  // Form controls read from a local copy that updates instantly. The router applies URL
  // changes in a transition, so controls bound straight to the URL briefly snapped back
  // (a checkbox click "didn't stick" — the UI test for "Include closed" caught it).
  const [draft, setDraft] = useState(() => params.toString());
  useEffect(() => setDraft(params.toString()), [params]);
  const view = new URLSearchParams(draft);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [data, setData] = useState<{
    items: Opportunity[];
    total: number;
    page: number;
    pageSize: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .meta()
      .then(setMeta)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    api
      .listOpportunities(params)
      .then((d) => !cancelled && setData(d))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [params]);

  function update(key: string, value: string | null) {
    const next = new URLSearchParams(draft);
    if ((next.get(key) ?? null) === value) return;
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setDraft(next.toString());
    setParams(next);
  }

  const page = Number(params.get('page') ?? 1);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <section>
      <div className="page-head">
        <h1>Opportunities</h1>
        <p>Federal construction bids from SAM.gov, scored against your company profile.</p>
      </div>

      <div className="board">
        <div className="rail">
          <form
            className="filters"
            role="search"
            aria-label="Filter opportunities"
            onSubmit={(e) => e.preventDefault()}
          >
            <div className="field grow">
              <label htmlFor="q">Search</label>
              <input
                id="q"
                type="search"
                placeholder="Title or solicitation #"
                defaultValue={params.get('q') ?? ''}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') update('q', e.currentTarget.value.trim() || null);
                }}
                onBlur={(e) => update('q', e.currentTarget.value.trim() || null)}
              />
            </div>
            <div className="field">
              <label htmlFor="state">State</label>
              <select
                id="state"
                value={view.get('state') ?? ''}
                onChange={(e) => update('state', e.target.value || null)}
              >
                <option value="">Any</option>
                {meta?.states.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="naics">Trade (NAICS)</label>
              <select
                id="naics"
                value={view.get('naics') ?? ''}
                onChange={(e) => update('naics', e.target.value || null)}
              >
                <option value="">Any construction</option>
                {meta?.naics.map((n) => (
                  <option key={n.code} value={n.code}>
                    {n.code} {n.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="setAside">Set-aside</label>
              <select
                id="setAside"
                value={view.get('setAside') ?? ''}
                onChange={(e) => update('setAside', e.target.value || null)}
              >
                <option value="">Any</option>
                <option value="open">Full and open</option>
                {Object.entries(SET_ASIDE_LABELS).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="sort">Sort by</label>
              <select
                id="sort"
                value={view.get('sort') ?? 'score'}
                onChange={(e) => update('sort', e.target.value)}
              >
                <option value="score">Best fit</option>
                <option value="deadline">Deadline soonest</option>
                <option value="posted">Newest</option>
              </select>
            </div>
            <div className="checks">
              <label className="check">
                <input
                  type="checkbox"
                  checked={view.get('matchesOnly') === 'true'}
                  onChange={(e) => update('matchesOnly', e.target.checked ? 'true' : null)}
                />
                Only my matches
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={view.get('includeClosed') === 'true'}
                  onChange={(e) => update('includeClosed', e.target.checked ? 'true' : null)}
                />
                Include closed
              </label>
            </div>
          </form>
          <MarkLegend />
        </div>

        <div className="results">
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {!data && !error && <p className="muted">Loading…</p>}
          {data && (
            <>
              <div className="results-bar">
                <p className="result-count" role="status">
                  {data.total} {data.total === 1 ? 'opportunity' : 'opportunities'}
                </p>
              </div>
              {data.items.length === 0 ? (
                <div className="panel empty">
                  <h2>No matching bids</h2>
                  <p className="muted">
                    <Link to="/opportunities">Clear the filters</Link>, or add trades and states to
                    your <Link to="/profile">company profile</Link>.
                  </p>
                </div>
              ) : (
                <div className="sheet ledger">
                  {data.items.map((o, i) => (
                    <OpportunityCard key={o.id} opp={o} index={i} />
                  ))}
                </div>
              )}
              {pages > 1 && (
                <nav className="pager" aria-label="Pagination">
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={page <= 1}
                    onClick={() => {
                      const next = new URLSearchParams(params);
                      next.set('page', String(page - 1));
                      setParams(next);
                    }}
                  >
                    Previous
                  </button>
                  <span>
                    Page {page} of {pages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={page >= pages}
                    onClick={() => {
                      const next = new URLSearchParams(params);
                      next.set('page', String(page + 1));
                      setParams(next);
                    }}
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** A drawing-style legend, so the marks on each row read without a tour. */
function MarkLegend() {
  return (
    <div className="legend">
      <h2>Marks</h2>
      <ul>
        <li>
          <span className="mark">
            <span className="hl">Aa</span>
          </span>
          Matches your profile
        </li>
        <li>
          <span className="mark">
            <span className="hl-part">Aa</span>
          </span>
          Close match
        </li>
        <li>
          <span className="mark">
            <span className="rl">Aa</span>
          </span>
          Rules you out
        </li>
      </ul>
    </div>
  );
}
