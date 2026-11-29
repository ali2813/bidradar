import { useState } from 'react';
import { api } from '../api.ts';

/**
 * A toggle: the label stays "Save" and `aria-pressed` carries the state, so screen readers hear
 * "Save, pressed" and the visible fill and check mark say the same thing.
 */
export function SaveButton({
  id,
  saved,
  onChange,
}: {
  id: string;
  saved: boolean;
  onChange?: (saved: boolean) => void;
}) {
  const [isSaved, setIsSaved] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <span className="save">
      <button
        type="button"
        className={`btn${isSaved ? ' btn-primary' : ''}`}
        aria-pressed={isSaved}
        aria-busy={busy || undefined}
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          setFailed(false);
          try {
            if (isSaved) await api.unsave(id);
            else await api.save(id);
            setIsSaved(!isSaved);
            onChange?.(!isSaved);
          } catch {
            setFailed(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        {isSaved && (
          <span className="check-glyph" aria-hidden="true">
            ✓
          </span>
        )}
        Save
      </button>
      {failed && (
        <span className="save-error" role="alert">
          Not saved. Try again.
        </span>
      )}
    </span>
  );
}
