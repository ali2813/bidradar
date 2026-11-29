import { useCallback, useRef, useState, type InputHTMLAttributes } from 'react';

export type Rules<K extends string> = Record<
  K,
  (value: string, all: Record<K, string>) => string | null
>;

/**
 * Field validation that waits for the user: nothing is marked while they type into a fresh
 * field, a field is checked when they leave it, and its error clears as soon as they go back to
 * fix it. Submitting checks everything and moves focus to the first problem.
 */
export function useFieldErrors<K extends string>(rules: Rules<K>) {
  const [errors, setErrors] = useState<Partial<Record<K, string>>>({});
  const refs = useRef<Partial<Record<K, HTMLInputElement | null>>>({});

  const values = useCallback(() => {
    const out = {} as Record<K, string>;
    for (const k of Object.keys(rules) as K[]) out[k] = refs.current[k]?.value ?? '';
    return out;
  }, [rules]);

  const setError = useCallback((name: K, message: string | null) => {
    setErrors((prev) => {
      if ((prev[name] ?? null) === message) return prev;
      const next = { ...prev };
      if (message) next[name] = message;
      else delete next[name];
      return next;
    });
  }, []);

  /** Props for one input: register its ref and wire blur / focus / input. */
  const field = (name: K) => ({
    ref: (el: HTMLInputElement | null) => {
      refs.current[name] = el;
    },
    name,
    onBlur: () => setError(name, rules[name](refs.current[name]?.value ?? '', values())),
    onFocus: () => setError(name, null),
    onInput: () => setError(name, null),
  });

  /** Check every field. Returns the values, or null after focusing the first invalid field. */
  const validateAll = (): Record<K, string> | null => {
    const all = values();
    const next: Partial<Record<K, string>> = {};
    let first: K | null = null;
    for (const k of Object.keys(rules) as K[]) {
      const message = rules[k](all[k], all);
      if (message) {
        next[k] = message;
        first ??= k;
      }
    }
    setErrors(next);
    if (first) {
      const el = refs.current[first];
      el?.scrollIntoView({ block: 'center' });
      el?.focus({ preventScroll: true });
      // Focusing clears the error by design; put it back so it's announced and visible.
      setErrors(next);
      return null;
    }
    return all;
  };

  return { errors, field, setError, validateAll };
}

/** A labelled input with optional help text and an inline error, all wired for screen readers. */
export function TextField({
  id,
  label,
  help,
  error,
  field,
  ...input
}: {
  id: string;
  label: string;
  help?: string;
  error?: string;
  field: ReturnType<ReturnType<typeof useFieldErrors>['field']>;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'name'>) {
  const describedBy = [help ? `${id}-help` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {help && (
        <p className="help" id={`${id}-help`}>
          {help}
        </p>
      )}
      <input
        id={id}
        {...input}
        {...field}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
      />
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
