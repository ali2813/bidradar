import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, type Opportunity } from '../api.ts';
import {
  EmptyState,
  ErrorNotice,
  errorDetail,
  LedgerSkeleton,
  useDelayed,
} from '../components/feedback.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { focusSearchOnSlash, Pager } from '../components/Pager.tsx';

const PAGE_SIZE = 20;

/** List / Index pattern over the bids you saved. The list is small, so search and paging run here. */
export function SavedPage() {
  const [items, setItems] = useState<Opportunity[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setError(null);
    api
      .saved()
      .then((r) => setItems(r.items))
      .catch(setError);
  }, [attempt]);

  useEffect(() => {
    const onKey = focusSearchOnSlash(() => searchRef.current);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const showSkeleton = useDelayed(!items && !error);
  const q = query.trim().toLowerCase();
  const matches = (items ?? []).filter(
    (o) =>
      !q ||
      [o.title, o.agency, o.solicitationNumber ?? ''].some((t) => t.toLowerCase().includes(q)),
  );
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = matches.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <section>
      <div className="page-head">
        <h1>Saved bids</h1>
        <p>Bids you saved to price, with their deadlines.</p>
      </div>

      <form
        className="toolbar"
        role="search"
        aria-label="Search saved bids"
        onSubmit={(e) => e.preventDefault()}
      >
        <div className="field toolbar-search">
          <label htmlFor="saved-q">Search by title, agency or solicitation number</label>
          <input
            id="saved-q"
            ref={searchRef}
            type="search"
            value={query}
            aria-keyshortcuts="/"
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </form>

      <div className="results-bar">
        {items && (
          <p className="result-count" role="status">
            {matches.length} saved {matches.length === 1 ? 'bid' : 'bids'}
          </p>
        )}
      </div>

      {error ? (
        <ErrorNotice
          message="Couldn’t load your saved bids. Nothing was removed; try again in a moment."
          detail={errorDetail(error, 'GET /api/saved')}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : null}

      {showSkeleton && <LedgerSkeleton label="Loading saved bids" rows={2} />}

      {items && (
        <div className="sheet ledger">
          {items.length === 0 ? (
            <EmptyState
              title="Nothing saved yet"
              action={
                <Link className="btn btn-primary" to="/opportunities">
                  Browse opportunities
                </Link>
              }
            >
              Save a bid from Opportunities to keep it here with its due date and countdown.
            </EmptyState>
          ) : shown.length === 0 ? (
            <EmptyState
              title="No saved bids match"
              action={
                <button type="button" className="btn btn-primary" onClick={() => setQuery('')}>
                  Clear search
                </button>
              }
            >
              Saved bids whose title, agency or solicitation number contain your search show up
              here.
            </EmptyState>
          ) : (
            shown.map((o, i) => (
              <OpportunityCard
                key={o.id}
                opp={o}
                index={i}
                onSavedChange={(saved) => {
                  if (!saved) setItems((prev) => prev?.filter((p) => p.id !== o.id) ?? null);
                }}
              />
            ))
          )}
        </div>
      )}

      {items && <Pager page={current} pages={pages} onPage={setPage} />}
    </section>
  );
}
