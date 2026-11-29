import { useEffect, useState } from 'react';
import { countdown } from '../format.ts';

/** Live countdown. Re-renders every minute; Playwright's page.clock can control it. */
export function Countdown({ deadline }: { deadline: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const c = countdown(deadline, now);
  return (
    <span
      className={`countdown${c.urgent ? ' countdown-urgent' : ''}${c.closed ? ' countdown-closed' : ''}`}
      data-testid="countdown"
    >
      {c.text}
    </span>
  );
}
