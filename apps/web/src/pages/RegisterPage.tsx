import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { ApiError } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { EMAIL_PATTERN, TextField, useFieldErrors, type Rules } from '../components/fields.tsx';
import { clearDraft, readDraft, writeDraft } from '../drafts.ts';

type Field = 'email' | 'password' | 'confirm';
const RULES: Rules<Field> = {
  email: (v) =>
    !v.trim()
      ? 'Enter your email address.'
      : EMAIL_PATTERN.test(v.trim())
        ? null
        : 'Enter an email address like name@company.com.',
  password: (v) => (!v ? 'Enter a password.' : null),
  confirm: (v, all) =>
    !v
      ? 'Enter the password again.'
      : v === all.password
        ? null
        : 'Passwords don’t match. Enter the same password in both fields.',
};

/** Form (auth) pattern. Password length is checked by the server, which owns that rule. */
export function RegisterPage() {
  const { user, register } = useAuth();
  const [formError, setFormError] = useState<{ text: string; signIn?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [justRegistered, setJustRegistered] = useState(false);
  const { errors, field, setError, validateAll } = useFieldErrors(RULES);

  // One redirect, decided in one place: new accounts go to their profile, everyone else to the list.
  // (Calling navigate() after register() raced with this redirect and lost — a test caught it.)
  if (user)
    return <Navigate to={justRegistered ? '/profile?welcome=1' : '/opportunities'} replace />;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setFormError(null);
    const values = validateAll();
    if (!values) return;
    setBusy(true);
    setJustRegistered(true);
    try {
      await register(values.email.trim(), values.password);
      clearDraft('register-email');
    } catch (err) {
      setJustRegistered(false);
      if (err instanceof ApiError && err.status === 409) {
        setFormError({
          text: 'An account already uses this email. Sign in instead, or use a different email.',
          signIn: true,
        });
      } else if (err instanceof ApiError && err.issues.length > 0) {
        for (const issue of err.issues) {
          if (issue.path === 'email' || issue.path === 'password')
            setError(issue.path, issue.message);
        }
      } else {
        setFormError({
          text: 'BidRadar didn’t respond, so your account wasn’t created. Try again in a moment.',
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-card">
      <p className="auth-brand">BidRadar</p>
      <h1>Create your account</h1>
      <p className="muted">Next, you’ll tell us what you build and where.</p>
      <form onSubmit={onSubmit} noValidate>
        <TextField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={readDraft<string>('register-email') ?? ''}
          onChange={(e) => writeDraft('register-email', e.target.value)}
          error={errors.email}
          field={field('email')}
        />
        <TextField
          id="password"
          label="Password"
          help="At least 8 characters."
          type="password"
          autoComplete="new-password"
          required
          error={errors.password}
          field={field('password')}
        />
        <TextField
          id="confirm"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          required
          error={errors.confirm}
          field={field('confirm')}
        />
        {formError && (
          <p className="form-error" role="alert">
            {formError.text} {formError.signIn && <Link to="/login">Sign in</Link>}
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-block" aria-busy={busy || undefined}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="auth-alt">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </section>
  );
}
