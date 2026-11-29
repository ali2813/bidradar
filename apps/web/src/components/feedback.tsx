import { useEffect, useState, type ReactNode } from 'react';

/**
 * True once `active` has stayed true for `ms`. Loads that finish sooner show no loader at all,
 * so fast responses don't flash a placeholder.
 */
export function useDelayed(active: boolean, ms = 100): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!active) {
      setShown(false);
      return;
    }
    const t = setTimeout(() => setShown(true), ms);
    return () => clearTimeout(t);
  }, [active, ms]);
  return active && shown;
}

/** Placeholder rows with the same geometry as the bid ledger. Static: no shimmer. */
export function LedgerSkeleton({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <div className="sheet ledger" aria-busy="true">
      <p className="sr-only" role="status">
        {label}
      </p>
      {Array.from({ length: rows }, (_, i) => (
        <div className="bid skeleton" aria-hidden="true" key={i}>
          <div className="bid-score">
            <span className="sk sk-score" />
          </div>
          <div className="bid-body">
            <div className="bid-main">
              <span className="sk sk-title" />
              <span className="sk sk-line" />
              <span className="sk sk-line short" />
            </div>
            <div className="bid-due">
              <span className="sk sk-line short" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Placeholder for a page whose shape is a heading and a sheet. */
export function PageSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        {label}
      </p>
      <div aria-hidden="true">
        <span className="sk sk-heading" />
        <span className="sk sk-line" />
        <div className="sheet sk-sheet" />
      </div>
    </div>
  );
}

/**
 * A failed request: what happened and the next step in one or two sentences, a retry, and the
 * technical detail one click away for a support ticket instead of on screen.
 */
export function ErrorNotice({
  message,
  detail,
  onRetry,
}: {
  message: string;
  detail?: string;
  onRetry?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="notice notice-error" role="alert">
      <p>{message}</p>
      <div className="notice-actions">
        {onRetry && (
          <button type="button" className="btn" onClick={onRetry}>
            Try again
          </button>
        )}
        {detail && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(detail);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            Copy error details
          </button>
        )}
        {copied && (
          <span className="muted" role="status">
            Copied
          </span>
        )}
      </div>
    </div>
  );
}

/** Technical text for "Copy error details": never shown on screen. */
export function errorDetail(err: unknown, where: string): string {
  const e = err instanceof Error ? err : new Error(String(err));
  const status = (e as { status?: number }).status;
  return [
    `Where: ${where}`,
    `When: ${new Date().toISOString()}`,
    status ? `Status: ${status}` : null,
    `Message: ${e.message}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** An empty view: what belongs here, why it's worth filling, and the action that fills it. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p>{children}</p>
      <div className="empty-actions">{action}</div>
    </div>
  );
}
