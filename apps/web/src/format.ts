export const DEADLINE_TIME_ZONE = 'America/New_York';

const fmtCache = new Map<string, Intl.DateTimeFormat>();

export function formatInTimeZone(iso: string, timeZone?: string): string {
  const key = timeZone ?? 'local';
  let fmt = fmtCache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    });
    fmtCache.set(key, fmt);
  }
  return fmt.format(new Date(iso));
}

export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeZone: DEADLINE_TIME_ZONE,
  }).format(new Date(iso));
}

/** "Closes in 3 days" style countdown. Pure, so tests and page.clock agree. */
export function countdown(
  deadlineIso: string | null,
  nowMs: number,
): { text: string; urgent: boolean; closed: boolean } {
  if (!deadlineIso) return { text: 'No deadline listed', urgent: false, closed: false };
  const ms = Date.parse(deadlineIso) - nowMs;
  if (ms <= 0) return { text: 'Closed', urgent: false, closed: true };
  const days = Math.floor(ms / 86_400_000);
  if (days >= 1)
    return {
      text: `Closes in ${days} day${days === 1 ? '' : 's'}`,
      urgent: days < 3,
      closed: false,
    };
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 1)
    return {
      text: `Closes in ${hours} hour${hours === 1 ? '' : 's'}`,
      urgent: true,
      closed: false,
    };
  return { text: 'Closes in under an hour', urgent: true, closed: false };
}

export const SET_ASIDE_LABELS: Record<string, string> = {
  SBA: 'Total small business',
  SBP: 'Partial small business',
  '8A': '8(a)',
  '8AN': '8(a) sole source',
  HZC: 'HUBZone',
  HZS: 'HUBZone sole source',
  SDVOSBC: 'SDVOSB',
  SDVOSBS: 'SDVOSB sole source',
  VSA: 'Veteran-owned (VA)',
  VSS: 'Veteran-owned sole source (VA)',
  WOSB: 'Women-owned (WOSB)',
  WOSBSS: 'WOSB sole source',
  EDWOSB: 'EDWOSB',
  EDWOSBSS: 'EDWOSB sole source',
};

export function setAsideLabel(code: string | null): string {
  if (!code) return 'Full and open';
  return SET_ASIDE_LABELS[code] ?? code;
}

/** "Dec 9", in Eastern time like every SAM.gov deadline. */
export function formatDueDay(iso: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: DEADLINE_TIME_ZONE,
  }).format(new Date(iso));
}
