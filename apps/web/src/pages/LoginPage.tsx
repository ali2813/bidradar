import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { ApiError } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { ScoringKey } from '../components/ScoringKey.tsx';

export function LoginPage() {
  const { user, login } = useAuth();
  const [params] = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Only follow same-site paths, so /login?next=https://evil.example can't bounce users off-site.
  const requested = params.get('next') ?? '';
  const next =
    requested.startsWith('/') && !requested.startsWith('//') ? requested : '/opportunities';

  // Signing in sets `user`, and this redirect takes them where they were going.
  if (user) return <Navigate to={next} replace />;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await login(String(form.get('email')), String(form.get('password')));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not sign in');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <section className="panel narrow">
        <h1>Sign in</h1>
        <p className="muted">Find federal construction bids that fit your company.</p>
        <form onSubmit={onSubmit} noValidate>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p>
          New here? <Link to="/register">Create an account</Link>
        </p>
      </section>
      <ScoringKey />
    </div>
  );
}
