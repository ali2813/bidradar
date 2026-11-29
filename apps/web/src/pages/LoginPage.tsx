import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { ApiError } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { EMAIL_PATTERN, TextField, useFieldErrors, type Rules } from '../components/fields.tsx';
import { clearDraft, readDraft, writeDraft } from '../drafts.ts';

type Field = 'email' | 'password';
const RULES: Rules<Field> = {
  email: (v) =>
    !v.trim()
      ? 'Enter your email address.'
      : EMAIL_PATTERN.test(v.trim())
        ? null
        : 'Enter an email address like name@company.com.',
  password: (v) => (v ? null : 'Enter your password.'),
};

/** Form (auth) pattern: a centered card, one task, one primary action, a way out. */
export function LoginPage() {
  const { user, login } = useAuth();
  const [params] = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { errors, field, validateAll } = useFieldErrors(RULES);
  // Only follow same-site paths, so /login?next=https://evil.example can't bounce users off-site.
  const requested = params.get('next') ?? '';
  const next =
    requested.startsWith('/') && !requested.startsWith('//') ? requested : '/opportunities';

  // Signing in sets `user`, and this redirect takes them where they were going.
  if (user) return <Navigate to={next} replace />;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setFormError(null);
    const values = validateAll();
    if (!values) return;
    setBusy(true);
    try {
      await login(values.email.trim(), values.password);
      clearDraft('login-email');
    } catch (err) {
      setFormError(
        err instanceof ApiError && err.status === 401
          ? 'That email and password don’t match an account. Check both and try again.'
          : 'BidRadar didn’t respond, so you’re not signed in yet. Try again in a moment.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-card">
      <p className="auth-brand">BidRadar</p>
      <h1>Sign in</h1>
      <p className="muted">Find federal construction bids that fit your company.</p>
      <form onSubmit={onSubmit} noValidate>
        <TextField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={readDraft<string>('login-email') ?? ''}
          onChange={(e) => writeDraft('login-email', e.target.value)}
          error={errors.email}
          field={field('email')}
        />
        <TextField
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          error={errors.password}
          field={field('password')}
        />
        {formError && (
          <p className="form-error" role="alert">
            {formError}
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-block" aria-busy={busy || undefined}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="auth-alt">
        New here? <Link to="/register">Create an account</Link>
      </p>
    </section>
  );
}
