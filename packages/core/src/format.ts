/** Bid deadlines are shown in Eastern time (where most federal offices post them) and local time. */
export const DEADLINE_TIME_ZONE = 'America/New_York';

export function formatInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date);
}

export function formatDeadlineET(date: Date | null): string {
  return date ? formatInTimeZone(date, DEADLINE_TIME_ZONE) : 'No deadline listed';
}

const SMALL_WORDS = new Set(['OF', 'THE', 'AND', 'FOR']);

/** Title-cases one word, keeping short acronyms (US, VA, PBS) upper case. */
function titleWord(word: string): string {
  const upper = word.toUpperCase();
  if (SMALL_WORDS.has(upper)) return upper.toLowerCase();
  if (/^[A-Z]{2,3}$/.test(word)) return word;
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/** "DEPT OF DEFENSE.DEPT OF THE ARMY.US ARMY CORPS OF ENGINEERS" → last two levels, title-cased. */
export function formatAgency(fullParentPathName: string | null): string {
  if (!fullParentPathName) return 'Unknown agency';
  const parts = fullParentPathName.split('.').filter(Boolean);
  return parts
    .slice(-2)
    .map((p) =>
      p
        .split(/(\s+)/)
        .map((w) => (w.trim() ? titleWord(w) : w))
        .join(''),
    )
    .join(' › ');
}
