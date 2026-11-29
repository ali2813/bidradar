import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { api, ApiError, type Meta, type Profile } from '../api.ts';

export function ProfilePage() {
  const [params] = useSearchParams();
  const [meta, setMeta] = useState<Meta | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.meta(), api.getProfile()]).then(([m, p]) => {
      setMeta(m);
      setProfile(p);
    });
  }, []);

  if (!meta || !profile) return <p className="muted">Loading…</p>;

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    setStatus(null);
    try {
      setProfile(await api.updateProfile(profile));
      setStatus({ kind: 'ok', text: 'Profile saved' });
    } catch (err) {
      setStatus({
        kind: 'error',
        text: err instanceof ApiError ? err.message : 'Could not save profile',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className="page-head">
        <h1>Company profile</h1>
        <p>Every bid is scored against what you build, where, and which set-asides you hold.</p>
        {params.get('welcome') && (
          <p className="callout">
            Welcome! Tell us what you build and where, and we’ll score every bid against it.
          </p>
        )}
      </div>

      <form className="sheet profile-sheet" onSubmit={onSubmit}>
        <div className="profile-section">
          <h2 className="section-title">Company</h2>
          <div className="section-body">
            <label htmlFor="companyName">Company name</label>
            <input
              id="companyName"
              value={profile.companyName}
              onChange={(e) => setProfile({ ...profile, companyName: e.target.value })}
            />
          </div>
        </div>

        <fieldset className="profile-section" aria-describedby="trades-help">
          <legend>Trades (NAICS)</legend>
          <p className="section-help" id="trades-help">
            Exact code matches score highest. Codes in the same industry group still count.
          </p>
          <div className="section-body check-grid">
            {meta.naics.map((n) => (
              <label key={n.code} className="check">
                <input
                  type="checkbox"
                  checked={profile.naicsCodes.includes(n.code)}
                  onChange={() =>
                    setProfile({ ...profile, naicsCodes: toggle(profile.naicsCodes, n.code) })
                  }
                />
                <span className="check-text">
                  <span className="code">{n.code}</span> {n.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="profile-section">
          <h2 className="section-title">Where you work</h2>
          <p className="section-help">Bids performed in these states score higher.</p>
          <div className="section-body">
            <label htmlFor="states">States you work in</label>
            <select
              id="states"
              multiple
              size={8}
              value={profile.states}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  states: Array.from(e.target.selectedOptions, (o) => o.value),
                })
              }
            >
              {meta.states.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
            <p className="hint hint-after">Hold Ctrl (Cmd on Mac) to pick more than one.</p>
          </div>
        </div>

        <fieldset className="profile-section" aria-describedby="certs-help">
          <legend>Certifications</legend>
          <p className="section-help" id="certs-help">
            A set-aside bid needs the matching certification. Without it, the bid shows as not
            eligible.
          </p>
          <div className="section-body check-grid">
            {meta.certifications.map((c) => (
              <label key={c.code} className="check">
                <input
                  type="checkbox"
                  checked={profile.certifications.includes(c.code)}
                  onChange={() =>
                    setProfile({
                      ...profile,
                      certifications: toggle(profile.certifications, c.code),
                    })
                  }
                />
                <span className="check-text">{c.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="profile-section" aria-describedby="alerts-help">
          <legend>Email alerts</legend>
          <p className="section-help" id="alerts-help">
            One email after each feed update that finds new bids at or above your minimum score.
          </p>
          <div className="section-body alert-fields">
            <label className="check">
              <input
                type="checkbox"
                checked={profile.alertsEnabled}
                onChange={(e) => setProfile({ ...profile, alertsEnabled: e.target.checked })}
              />
              Email me new matching bids
            </label>
            <div>
              <label htmlFor="alertMinScore">Minimum fit score for alerts</label>
              <input
                id="alertMinScore"
                type="number"
                min={0}
                max={100}
                value={profile.alertMinScore}
                onChange={(e) => setProfile({ ...profile, alertMinScore: Number(e.target.value) })}
              />
            </div>
          </div>
        </fieldset>

        <div className="profile-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save profile'}
          </button>
          {status && (
            <p
              className={status.kind === 'ok' ? 'success' : 'error'}
              role={status.kind === 'ok' ? 'status' : 'alert'}
            >
              {status.text}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
