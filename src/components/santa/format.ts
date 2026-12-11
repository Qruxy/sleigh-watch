/** Small formatting helpers for the tracker. */

export function timeIn(at: number, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(at));
  } catch {
    // Unknown zone name (very old browser): fall back to the viewer's clock.
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(at));
  }
}

export function dayIn(at: number, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone }).format(new Date(at));
  } catch {
    // Unknown zone name: use the viewer's own calendar.
    return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(at));
  }
}

export const fmtInt = (n: number) => Math.round(n).toLocaleString('en-US');

export function fromNow(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return 'less than a minute';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'}`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return rm ? `${h} hr ${rm} min` : `${h} hour${h === 1 ? '' : 's'}`;
}

export function countdownParts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}

/** "Maya's" / "James'" */
export const possessive = (name: string) => (name.endsWith('s') ? `${name}'` : `${name}'s`);

/** Compact countdown for tight spaces: "<1 min", "12 min", "2h 05m". */
export function shortIn(ms: number): string {
  const m = Math.round(Math.max(0, ms) / 60_000);
  if (m < 1) return '<1 min';
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}
