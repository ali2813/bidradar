import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { POINTS } from '@bidradar/core/domain';
import { api, ApiError, type Meta, type Profile } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { ErrorNotice, errorDetail, PageSkeleton, useDelayed } from '../components/feedback.tsx';
import { LeaveGuard } from '../components/LeaveGuard.tsx';
import { clearDraft, readDraft, writeDraft } from '../drafts.ts';

const sorted = (xs: string[]) => [...xs].sort();
function sameProfile(a: Profile, b: Profile) {
  return (
    JSON.stringify({
      ...a,
      naicsCodes: sorted(a.naicsCodes),
      states: sorted(a.states),
      certifications: sorted(a.certifications),
    }) ===
    JSON.stringify({
      ...b,
      naicsCodes: sorted(b.naicsCodes),
      states: sorted(b.states),
      certifications: sorted(b.certifications),
    })
  );
}

function minScoreError(value: number): string | null {
  return Number.isInteger(value) && value >= 0 && value <= 100
    ? null
    : 'Enter a whole number from 0 to 100.';
}

/**
 * Form (page) pattern: one narrow column, labels above fields, Save and Discard in a sticky bar.
 * Unsaved changes are kept as a draft on this device, and leaving with changes asks first.
 */
export function ProfilePage() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const draftKey = `profile:${user?.id ?? 'anon'}`;
  const [meta, setMeta] = useState<Meta | null>(null);
  const [saved, setSaved] = useState<Profile | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [restored, setRestored] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [scoreError, setScoreError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const scoreRef = useRef<HTMLInputElement>(null);
  const showSkeleton = useDelayed(!profile && !loadError);

  useEffect(() => {
    setLoadError(null);
    Promise.all([api.meta(), api.getProfile()])
      .then(([m, p]) => {
        setMeta(m);
        setSaved(p);
        const draft = readDraft<Profile>(draftKey);
        if (draft && !sameProfile(draft, p)) {
          setProfile(draft);
          setRestored(true);
        } else {
          setProfile(p);
        }
      })
      .catch(setLoadError);
  }, [draftKey, attempt]);

  const dirty = !!profile && !!saved && !sameProfile(profile, saved);

  useEffect(() => {
    if (!profile || !saved) return;
    if (dirty) writeDraft(draftKey, profile);
    else clearDraft(draftKey);
  }, [profile, saved, dirty, draftKey]);

  if (loadError) {
    return (
      <ErrorNotice
        message="Couldn’t load your company profile, so it can’t be edited yet. Try again in a moment."
        detail={errorDetail(loadError, 'GET /api/profile')}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  }
  if (!meta || !profile || !saved) {
    return showSkeleton ? <PageSkeleton label="Loading your company profile" /> : null;
  }

  const change = (next: Profile) => {
    setProfile(next);
    setStatus(null);
  };
  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  function discard() {
    setProfile(saved);
    setRestored(false);
    setScoreError(null);
    setStatus(null);
    clearDraft(draftKey);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile || busy) return;
    const problem = minScoreError(profile.alertMinScore);
    if (problem) {
      setScoreError(problem);
      scoreRef.current?.scrollIntoView({ block: 'center' });
      scoreRef.current?.focus();
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const next = await api.updateProfile(profile);
      setSaved(next);
      setProfile(next);
      setRestored(false);
      clearDraft(draftKey);
      setStatus({ kind: 'ok', text: 'Profile saved' });
    } catch (err) {
      const issue =
        err instanceof ApiError ? err.issues.find((i) => i.path === 'alertMinScore') : null;
      if (issue) setScoreError(issue.message);
      setStatus({
        kind: 'error',
        text:
          err instanceof ApiError && err.status < 500
            ? `${err.message}. Fix it and save again.`
            : 'Your profile didn’t save, so scores still use the old one. Try again in a moment.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="form-page">
      <LeaveGuard when={dirty && !busy} what="profile" />
      <div className="page-head">
        <h1>Company profile</h1>
        <p>Every bid is scored against what you build, where, and which set-asides you hold.</p>
        {params.get('welcome') && (
          <p className="callout">
            Welcome! Tell us what you build and where, and we’ll score every bid against it.
          </p>
        )}
        {restored && (
          <div className="callout callout-row" role="status">
            <span>Restored the changes you hadn’t saved.</span>
            <button type="button" className="btn btn-ghost" onClick={discard}>
              Discard changes
            </button>
          </div>
        )}
      </div>

      <form className="sheet form-sheet" onSubmit={onSubmit} noValidate>
        <div className="form-section">
          <label htmlFor="companyName">
            Company name <span className="optional">(optional)</span>
          </label>
          <input
            id="companyName"
            autoComplete="organization"
            value={profile.companyName}
            onChange={(e) => change({ ...profile, companyName: e.target.value })}
          />
        </div>

        <fieldset className="form-section" aria-describedby="trades-help">
          <legend>
            Trades (NAICS) <span className="optional">(optional)</span>
          </legend>
          <p className="help" id="trades-help">
            An exact code match adds {POINTS.naicsExact} points, a code in the same industry group{' '}
            {POINTS.naicsIndustryGroup}, and the same subsector {POINTS.naicsSubsector}.
          </p>
          <div className="check-grid">
            {meta.naics.map((n) => (
              <label key={n.code} className="check">
                <input
                  type="checkbox"
                  checked={profile.naicsCodes.includes(n.code)}
                  onChange={() =>
                    change({ ...profile, naicsCodes: toggle(profile.naicsCodes, n.code) })
                  }
                />
                <span className="check-text">
                  <span className="code">{n.code}</span> {n.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="form-section">
          <label htmlFor="states">
            States you work in <span className="optional">(optional)</span>
          </label>
          <p className="help" id="states-help">
            A bid performed in one of these states adds {POINTS.stateMatch} points. Hold Ctrl (Cmd
            on a Mac) to pick more than one.
          </p>
          <select
            id="states"
            multiple
            size={8}
            aria-describedby="states-help"
            value={profile.states}
            onChange={(e) =>
              change({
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
        </div>

        <fieldset className="form-section" aria-describedby="certs-help">
          <legend>
            Certifications <span className="optional">(optional)</span>
          </legend>
          <p className="help" id="certs-help">
            A set-aside bid you’re certified for adds {POINTS.setAsideMatch} points. Without the
            certification, it shows as not eligible.
          </p>
          <div className="check-grid">
            {meta.certifications.map((c) => (
              <label key={c.code} className="check">
                <input
                  type="checkbox"
                  checked={profile.certifications.includes(c.code)}
                  onChange={() =>
                    change({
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

        <fieldset className="form-section" aria-describedby="alerts-help">
          <legend>Email alerts</legend>
          <p className="help" id="alerts-help">
            One email after each feed update that finds new bids at or above your minimum score.
          </p>
          <label className="check">
            <input
              type="checkbox"
              checked={profile.alertsEnabled}
              onChange={(e) => change({ ...profile, alertsEnabled: e.target.checked })}
            />
            Email me new matching bids
          </label>
          <div className="field">
            <label htmlFor="alertMinScore">Minimum fit score for alerts</label>
            <p className="help" id="alertMinScore-help">
              From 0 to 100.
            </p>
            <input
              id="alertMinScore"
              ref={scoreRef}
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              required
              aria-invalid={scoreError ? true : undefined}
              aria-describedby={
                scoreError ? 'alertMinScore-help alertMinScore-error' : 'alertMinScore-help'
              }
              value={Number.isNaN(profile.alertMinScore) ? '' : profile.alertMinScore}
              onChange={(e) => {
                setScoreError(null);
                change({ ...profile, alertMinScore: e.target.valueAsNumber });
              }}
              onFocus={() => setScoreError(null)}
              onBlur={() => setScoreError(minScoreError(profile.alertMinScore))}
            />
            {scoreError && (
              <p className="field-error" id="alertMinScore-error">
                {scoreError}
              </p>
            )}
          </div>
        </fieldset>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" aria-busy={busy || undefined}>
            {busy ? 'Saving…' : 'Save profile'}
          </button>
          {dirty && (
            <button type="button" className="btn btn-ghost" onClick={discard}>
              Discard changes
            </button>
          )}
          {status && (
            <p
              className={status.kind === 'ok' ? 'success' : 'form-error'}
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
