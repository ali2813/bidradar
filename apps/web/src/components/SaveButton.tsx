import { useState } from 'react';
import { api } from '../api.ts';

export function SaveButton({
  id,
  saved,
  onChange,
  small = false,
}: {
  id: string;
  saved: boolean;
  onChange?: (saved: boolean) => void;
  small?: boolean;
}) {
  const [isSaved, setIsSaved] = useState(saved);
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      className={`btn ${isSaved ? 'btn-secondary' : 'btn-outline'}${small ? ' btn-small' : ''}`}
      aria-pressed={isSaved}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          if (isSaved) await api.unsave(id);
          else await api.save(id);
          setIsSaved(!isSaved);
          onChange?.(!isSaved);
        } finally {
          setBusy(false);
        }
      }}
    >
      {isSaved ? 'Saved' : 'Save'}
    </button>
  );
}
