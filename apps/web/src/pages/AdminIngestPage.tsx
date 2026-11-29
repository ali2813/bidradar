import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type IngestRun } from '../api.ts';
import { EmptyState, ErrorNotice, errorDetail, useDelayed } from '../components/feedback.tsx';
import { focusSearchOnSlash, Pager } from '../components/Pager.tsx';

const STATUS_LABEL: Record<IngestRun['status'], string> = {
  running: 'Running',
  success: 'Success',
  rate_limited: 'Rate limited',
  failed: 'Failed',
};

const PAGE_SIZE = 20;

/** List / Index pattern over ingest runs. The API returns the latest 50; search and paging run here. */
export function AdminIngestPage() {
  const [runs, setRuns] = useState<IngestRun[] | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [runError, setRunError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const searchRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    setLoadError(null);
    return api
      .ingestRuns()
      .then((r) => setRuns(r.items))
      .catch(setLoadError);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onKey = focusSearchOnSlash(() => searchRef.current);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  async function runNow() {
    if (busy) return;
    setBusy(true);
    setRunError(null);
    try {
      await api.runIngest();
      await load();
      setPage(1);
    } catch (e) {
      setRunError(e);
    } finally {
      setBusy(false);
    }
  }

  const showSkeleton = useDelayed(!runs && !loadError);
  const q = query.trim().toLowerCase();
  const matches = (runs ?? []).filter(
    (r) => !q || [STATUS_LABEL[r.status], r.error ?? ''].some((t) => t.toLowerCase().includes(q)),
  );
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = matches.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <section>
      <div className="page-head row">
        <div>
          <h1>Feed health</h1>
          <p>The latest SAM.gov ingest runs, newest first.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          aria-busy={busy || undefined}
          onClick={runNow}
        >
          {busy ? 'Running…' : 'Run ingest now'}
        </button>
      </div>

      {runError ? (
        <ErrorNotice
          message="The ingest run didn’t start, so no new bids came in. Try again in a moment."
          detail={errorDetail(runError, 'POST /api/admin/ingest')}
          onRetry={runNow}
        />
      ) : null}

      <form
        className="toolbar"
        role="search"
        aria-label="Search ingest runs"
        onSubmit={(e) => e.preventDefault()}
      >
        <div className="field toolbar-search">
          <label htmlFor="runs-q">Search by status or error</label>
          <input
            id="runs-q"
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
        {runs && (
          <p className="result-count" role="status">
            {matches.length} {matches.length === 1 ? 'run' : 'runs'}
          </p>
        )}
      </div>

      {loadError ? (
        <ErrorNotice
          message="Couldn’t load ingest runs, so feed status is unknown. Try again in a moment."
          detail={errorDetail(loadError, 'GET /api/admin/ingest-runs')}
          onRetry={() => void load()}
        />
      ) : null}

      {(runs || showSkeleton) && (
        <div className="sheet table-wrap" aria-busy={!runs || undefined}>
          <table>
            <caption className="sr-only">Ingest runs</caption>
            <thead>
              <tr>
                <th scope="col">Started</th>
                <th scope="col">Status</th>
                <th scope="col" className="n">
                  Fetched
                </th>
                <th scope="col" className="n">
                  New
                </th>
                <th scope="col" className="n">
                  Updated
                </th>
                <th scope="col" className="n">
                  Alerts
                </th>
                <th scope="col">Error</th>
              </tr>
            </thead>
            <tbody>
              {!runs &&
                [0, 1, 2].map((i) => (
                  <tr key={i} aria-hidden="true">
                    <td colSpan={7}>
                      <span className="sk sk-line" />
                    </td>
                  </tr>
                ))}
              {shown.map((r) => (
                <tr key={r.id} data-run-id={r.id}>
                  <td className="cell-time">{new Date(r.startedAt).toLocaleString()}</td>
                  <td>
                    <span className={`status status-${r.status}`}>{STATUS_LABEL[r.status]}</span>
                  </td>
                  <td className="n">{r.fetched}</td>
                  <td className="n">{r.created}</td>
                  <td className="n">{r.updated}</td>
                  <td className="n">{r.alertsSent}</td>
                  <td className="cell-error">{r.error ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {runs && runs.length === 0 && (
            <EmptyState
              title="No ingest runs yet"
              action={
                <button type="button" className="btn btn-primary" onClick={runNow}>
                  Start the first run
                </button>
              }
            >
              Each run pulls new construction notices from SAM.gov. The worker runs on a schedule,
              or you can start one now.
            </EmptyState>
          )}
          {runs && runs.length > 0 && shown.length === 0 && (
            <EmptyState
              title="No runs match"
              action={
                <button type="button" className="btn btn-primary" onClick={() => setQuery('')}>
                  Clear search
                </button>
              }
            >
              Runs whose status or error contains your search show up here.
            </EmptyState>
          )}
        </div>
      )}

      {runs && <Pager page={current} pages={pages} onPage={setPage} />}
    </section>
  );
}
