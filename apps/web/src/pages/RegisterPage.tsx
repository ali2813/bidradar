import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { ApiError } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { ScoringKey } from '../components/ScoringKey.tsx';

export function RegisterPage() {
  const { user, register } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [justRegistered, setJustRegistered] = useState(false);

  // One redirect, decided in one place: new accounts go to their profile, everyone else to the list.
  // (Calling navigate() after register() raced with this redirect and lost — a test caught it.)
  if (user)
    return <Navigate to={justRegistered ? '/profile?welcome=1' : '/opportunities'} replace />;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get('password'));
    if (password !== String(form.get('confirm'))) {
      setError('Passwords do not match');
      return;
    }
    setBusy(true);
    setError(null);
    setJustRegistered(true);
    try {
      await register(String(form.get('email')), password);
    } catch (err) {
      setJustRegistered(false);
      setError(err instanceof ApiError ? err.message : 'Could not create account');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <section className="panel narrow">
        <h1>Create your account</h1>
        <p className="muted">Next, you’ll tell us what you build and where.</p>
        <form onSubmit={onSubmit} noValidate>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
          <p className="hint">At least 8 characters.</p>
          <label htmlFor="confirm">Confirm password</label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'}
          </button>
        </form>
        <p>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </section>
      <ScoringKey />
    </div>
  );
}
