// Time helpers that work in the company's time zone (default Africa/Cairo).
// Pure functions: no Firebase, no DOM — safe to reuse later in Cloud Functions.

export const DEFAULT_TZ = 'Africa/Cairo';

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

/** "09:30" -> 570 */
export function hhmmToMinutes(hhmm) {
  if (hhmm == null || hhmm === '') return null;
  const [h, m] = String(hhmm).split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) throw new Error(`Invalid time: ${hhmm}`);
  return h * 60 + m;
}

/** 570 -> "09:30" (wraps past midnight) */
export function minutesToHhmm(total) {
  const m = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Calendar parts of an instant as seen in `tz`. */
export function zonedParts(date, tz = DEFAULT_TZ) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23', weekday: 'short',
  });
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return {
    year: Number(p.year), month: Number(p.month), day: Number(p.day),
    hour: Number(p.hour), minute: Number(p.minute), second: Number(p.second),
    weekday: p.weekday.toLowerCase().slice(0, 3),
  };
}

/** "YYYY-MM-DD" of an instant in `tz`. */
export function dateKey(date, tz = DEFAULT_TZ) {
  const p = zonedParts(date, tz);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** Minutes since local midnight in `tz`. */
export function minutesOfDay(date, tz = DEFAULT_TZ) {
  const p = zonedParts(date, tz);
  return p.hour * 60 + p.minute + p.second / 60;
}

/** Add days to a "YYYY-MM-DD" key (calendar arithmetic, tz independent). */
export function addDays(key, days) {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/** Weekday code ("sun".."sat") of a "YYYY-MM-DD" key. */
export function weekdayOfKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** Whole days between two keys (b - a). */
export function daysBetween(a, b) {
  const toUtc = (k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((toUtc(b) - toUtc(a)) / 86400000);
}

/**
 * Minutes of `date` measured from midnight of `workDate` (in tz).
 * A punch at 01:30 the next day for an overnight shift returns 1530.
 */
export function minutesFromWorkDate(date, workDate, tz = DEFAULT_TZ) {
  const offsetDays = daysBetween(workDate, dateKey(date, tz));
  return offsetDays * 1440 + minutesOfDay(date, tz);
}

export { WEEKDAYS };
