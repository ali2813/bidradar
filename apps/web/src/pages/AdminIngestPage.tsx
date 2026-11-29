import { useCallback, useEffect, useState } from 'react';
import { api, type IngestRun } from '../api.ts';

const STATUS_LABEL: Record<IngestRun['status'], string> = {
  running: 'Running',
  success: 'Success',
  rate_limited: 'Rate limited',
  failed: 'Failed',
};

export function AdminIngestPage() {
  const [runs, setRuns] = useState<IngestRun[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api.ingestRuns().then((r) => setRuns(r.items)), []);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section>
      <div className="page-head row">
        <div>
          <h1>Feed health</h1>
          <p className="page-sub">Every SAM.gov ingest run, newest first.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await api.runIngest();
              await load();
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Running…' : 'Run ingest now'}
        </button>
      </div>
      {!runs && <p className="muted">Loading…</p>}
      {runs && (
        <div className="sheet table-wrap">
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
              {runs.map((r) => (
                <tr key={r.id}>
                  <td>{new Date(r.startedAt).toLocaleString()}</td>
                  <td>
                    <span className={`status status-${r.status}`}>{STATUS_LABEL[r.status]}</span>
                  </td>
                  <td className="n">{r.fetched}</td>
                  <td className="n">{r.created}</td>
                  <td className="n">{r.updated}</td>
                  <td className="n">{r.alertsSent}</td>
                  <td className="muted">{r.error ?? ''}</td>
                </tr>
              ))}
              {runs.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted">
                    No runs yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
