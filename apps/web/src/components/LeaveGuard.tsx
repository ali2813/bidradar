import { useEffect, useId, useRef } from 'react';
import { useBlocker } from 'react-router';

/**
 * Asks before an in-app navigation leaves a form with unsaved changes. A native modal <dialog>
 * keeps focus inside, closes on Escape (which keeps you on the page), and returns focus to the
 * link you clicked.
 */
export function LeaveGuard({ when, what }: { when: boolean; what: string }) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when && currentLocation.pathname !== nextLocation.pathname,
  );
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (blocker.state === 'blocked' && !dialog.open) dialog.showModal();
    if (blocker.state !== 'blocked' && dialog.open) dialog.close();
  }, [blocker.state]);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        blocker.reset?.();
      }}
    >
      <h2 id={titleId}>Leave with unsaved changes?</h2>
      <p>
        Your {what} changes aren’t saved yet. They stay on this device as a draft until you save or
        discard them.
      </p>
      <div className="dialog-actions">
        <button
          type="button"
          className="btn btn-primary"
          autoFocus
          onClick={() => blocker.reset?.()}
        >
          Stay on this page
        </button>
        <button type="button" className="btn" onClick={() => blocker.proceed?.()}>
          Leave page
        </button>
      </div>
    </dialog>
  );
}
