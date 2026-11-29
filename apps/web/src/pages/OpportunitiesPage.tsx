import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api, type Meta, type Opportunity } from '../api.ts';
import {
  EmptyState,
  ErrorNotice,
  errorDetail,
  LedgerSkeleton,
  useDelayed,
} from '../components/feedback.tsx';
import { OpportunityCard } from '../components/OpportunityCard.tsx';
import { focusSearchOnSlash, Pager } from '../components/Pager.tsx';
import { SET_ASIDE_LABELS } from '../format.ts';

type Page = { items: Opportunity[]; total: number; page: number; pageSize: number };

/** URL keys the Filters panel owns. Search and sort sit in the toolbar. */
type FilterKey = 'state' | 'naics' | 'setAside' | 'matchesOnly' | 'includeClosed';

/**
 * List / Index pattern: heading, search + one Filters control + sort, active filters as chips,
 * the ledger in its frame, pagination. Filters live in the URL so a view can be bookmarked,
 * shared, or opened directly by a test.
 */
export function OpportunitiesPage() {
  const [params, setParams] = useSearchParams();
  // Controls read from a local copy that updates instantly. The router applies URL changes in a
  // transition, so controls bound straight to the URL briefly snapped back.
  const [draft, setDraft] = useState(() => params.toString());
  useEffect(() => setDraft(params.toString()), [params]);
  const view = new URLSearchParams(draft);

  const [meta, setMeta] = useState<Meta | null>(null);
  const [data, setData] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api
      .meta()
      .then(setMeta)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .listOpportunities(params)
      .then((d) => !cancelled && setData(d))
      .catch((e: unknown) => !cancelled && setError(e))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [params, attempt]);

  useEffect(() => {
    const onKey = focusSearchOnSlash(() => searchRef.current);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const apply = useCallback(
    (next: URLSearchParams) => {
      next.delete('page');
      setDraft(next.toString());
      setParams(next);
    },
    [setParams],
  );

  function update(key: string, value: string | null) {
    const next = new URLSearchParams(draft);
    if ((next.get(key) ?? null) === value) return;
    if (value) next.set(key, value);
    else next.delete(key);
    apply(next);
  }

  function clearAll() {
    const next = new URLSearchParams();
    const sort = view.get('sort');
    if (sort) next.set('sort', sort);
    apply(next);
  }

  const chips = activeChips(view, meta);
  const filtered = chips.length > 0 || !!view.get('q');
  const page = Number(params.get('page') ?? 1);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const showSkeleton = useDelayed(loading && !data);
  const showUpdating = useDelayed(loading && !!data);

  return (
    <section>
      <div className="page-head">
        <h1>Opportunities</h1>
        <p>Federal construction bids from SAM.gov, scored against your company profile.</p>
      </div>

      <form
        className="toolbar"
        role="search"
        aria-label="Filter opportunities"
        onSubmit={(e) => e.preventDefault()}
      >
        <div className="field toolbar-search">
          <label htmlFor="q">Search by title or solicitation number</label>
          <input
            id="q"
            ref={searchRef}
            type="search"
            // Remount when the URL's query changes (Clear all), so the box empties too.
            key={params.get('q') ?? ''}
            defaultValue={params.get('q') ?? ''}
            aria-keyshortcuts="/"
            onKeyDown={(e) => {
              if (e.key === 'Enter') update('q', e.currentTarget.value.trim() || null);
            }}
            onBlur={(e) => update('q', e.currentTarget.value.trim() || null)}
          />
        </div>

        <FiltersControl
          activeCount={chips.length}
          resultCount={data?.total ?? null}
          onClearAll={clearAll}
        >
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
        </FiltersControl>

        <div className="field toolbar-sort">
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
      </form>

      {chips.length > 0 && (
        <ul className="chips" aria-label="Active filters">
          {chips.map((c) => (
            <li key={c.key}>
              <button
                type="button"
                className="chip"
                aria-label={`Remove ${c.label}`}
                onClick={() => update(c.key, null)}
              >
                {c.label}
                <span aria-hidden="true" className="chip-x">
                  ×
                </span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="btn btn-ghost" onClick={clearAll}>
              Clear all
            </button>
          </li>
        </ul>
      )}

      <div className="results-bar">
        {data && (
          <p className="result-count" role="status">
            {data.total} {data.total === 1 ? 'opportunity' : 'opportunities'}
          </p>
        )}
        {showUpdating && (
          <p className="updating" aria-hidden="true">
            Updating…
          </p>
        )}
        <MarkLegend />
      </div>

      {error ? (
        <ErrorNotice
          message="Couldn’t load bids, so this list may be out of date. Try again in a moment."
          detail={errorDetail(error, `GET /api/opportunities?${params.toString()}`)}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : null}

      {showSkeleton && <LedgerSkeleton label="Loading bids" />}

      {data && (
        <div className="sheet ledger" aria-busy={loading || undefined}>
          {data.items.length === 0 ? (
            filtered ? (
              <EmptyState
                title="No matching bids"
                action={
                  <>
                    <button type="button" className="btn btn-primary" onClick={clearAll}>
                      Clear all filters
                    </button>
                    <Link className="btn" to="/profile">
                      Edit company profile
                    </Link>
                  </>
                }
              >
                Bids that match your search and filters show up here. Widen the search, or add
                trades and states to your profile.
              </EmptyState>
            ) : (
              <EmptyState
                title="No open bids right now"
                action={
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => update('includeClosed', 'true')}
                  >
                    Show closed bids
                  </button>
                }
              >
                New construction bids arrive with every feed update, scored against your profile.
              </EmptyState>
            )
          ) : (
            data.items.map((o, i) => <OpportunityCard key={o.id} opp={o} index={i} />)
          )}
        </div>
      )}

      {data && (
        <Pager
          page={page}
          pages={pages}
          onPage={(p) => {
            const next = new URLSearchParams(params);
            next.set('page', String(p));
            setParams(next);
          }}
        />
      )}
    </section>
  );
}

/**
 * The one Filters control: a non-modal panel under its button. Escape or a click outside closes
 * it and puts focus back on the button.
 */
function FiltersControl({
  activeCount,
  resultCount,
  onClearAll,
  children,
}: {
  activeCount: number;
  resultCount: number | null;
  onClearAll: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>('select, input')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close(true);
      }
    };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !buttonRef.current?.contains(t)) close(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [open, close]);

  return (
    <div className="filters-anchor">
      <button
        ref={buttonRef}
        type="button"
        className="btn"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        Filters
        {activeCount > 0 && (
          <span className="count">
            {activeCount}
            <span className="sr-only"> active</span>
          </span>
        )}
      </button>
      <div
        ref={panelRef}
        id={panelId}
        className="popover"
        role="group"
        aria-label="Filters"
        hidden={!open}
      >
        <div className="popover-body">{children}</div>
        <div className="popover-foot">
          <button type="button" className="btn btn-ghost" onClick={onClearAll}>
            Clear all
          </button>
          <button type="button" className="btn btn-primary" onClick={() => close(true)}>
            {resultCount === null
              ? 'Show bids'
              : `Show ${resultCount} ${resultCount === 1 ? 'bid' : 'bids'}`}
          </button>
        </div>
      </div>
    </div>
  );
}

function activeChips(view: URLSearchParams, meta: Meta | null) {
  const chips: { key: FilterKey; label: string }[] = [];
  const state = view.get('state');
  if (state) {
    const name = meta?.states.find((s) => s.code === state)?.name ?? state;
    chips.push({ key: 'state', label: `State: ${name}` });
  }
  const naics = view.get('naics');
  if (naics) {
    const label = meta?.naics.find((n) => n.code === naics)?.label;
    chips.push({ key: 'naics', label: `Trade: ${naics}${label ? ` ${label}` : ''}` });
  }
  const setAside = view.get('setAside');
  if (setAside) {
    const label =
      setAside === 'open'
        ? 'Full and open'
        : (SET_ASIDE_LABELS[setAside as keyof typeof SET_ASIDE_LABELS] ?? setAside);
    chips.push({ key: 'setAside', label: `Set-aside: ${label}` });
  }
  if (view.get('matchesOnly') === 'true')
    chips.push({ key: 'matchesOnly', label: 'Only my matches' });
  if (view.get('includeClosed') === 'true')
    chips.push({ key: 'includeClosed', label: 'Including closed' });
  return chips;
}

/** A drawing-style legend, so the marks on each row read without a tour. */
function MarkLegend() {
  return (
    <ul className="legend" aria-label="What the marks mean">
      <li>
        <span className="hl">Highlighted</span> matches your profile
      </li>
      <li>
        <span className="hl-part">Underlined</span> close match
      </li>
      <li>
        <span className="rl">Red wavy</span> rules you out
      </li>
    </ul>
  );
}
