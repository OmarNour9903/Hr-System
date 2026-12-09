// Shift evaluation: lateness, early leave, short hours and missing punch for one work day.
//
// Shift shape (Firestore companies/{cid}/shifts/{id}):
// {
//   type: 'fixed' | 'flexible' | 'partial' | 'free',
//   start: '09:00', end: '17:00',          // fixed: shift times; flexible/partial: window from/to
//   latestStart: '10:00' | null,          // flexible/partial: last on-time start
//   requiredMinutes: 480 | null,          // flexible/partial: required work time
//   graceLateMin: 15, graceEarlyMin: 10,
//   windowBeforeMin: 120,                 // how early a check-in is accepted
//   windowAfterMin: 240,                  // how long after the end a check-out is accepted
//   overnight: false,                     // ends the next calendar day
// }

import { DEFAULT_TZ, hhmmToMinutes, minutesFromWorkDate, dateKey, addDays, minutesOfDay } from './time.js';

export const SHIFT_TYPES = ['fixed', 'flexible', 'partial', 'free'];

/** Start/end of the shift window in minutes from work-date midnight (end may exceed 1440). */
export function shiftWindow(shift) {
  const start = hhmmToMinutes(shift.start) ?? 0;
  let end = hhmmToMinutes(shift.end) ?? 1440;
  if (shift.overnight || end <= start) end += 1440;
  return { start, end };
}

/**
 * Which work date a punch belongs to. For overnight shifts, a punch after midnight
 * but before the shift's next start (minus the early window) belongs to the previous day.
 */
export function workDateFor(date, shift, tz = DEFAULT_TZ) {
  const today = dateKey(date, tz);
  if (!shift || !shift.overnight) return today;
  const { start } = shiftWindow(shift);
  const earliest = start - (shift.windowBeforeMin ?? 0);
  return minutesOfDay(date, tz) < earliest ? addDays(today, -1) : today;
}

const minutesBetween = (a, b) => Math.max(0, Math.round((b - a) / 60000));

/**
 * Evaluate one work day for one employee.
 * Lateness is measured from the shift start (not from the end of the grace period);
 * grace only decides whether the lateness counts as a violation.
 *
 * @param {object} p
 * @param {object} p.shift
 * @param {string} p.workDate        "YYYY-MM-DD"
 * @param {Date|null} p.checkIn
 * @param {Date|null} p.checkOut
 * @param {Date} [p.now]             used to decide whether a missing check-out is final
 * @param {string} [p.tz]
 */
export function evaluateDay({ shift, workDate, checkIn, checkOut, now = new Date(), tz = DEFAULT_TZ }) {
  const result = {
    lateMinutes: 0, lateCounted: false,
    earlyMinutes: 0, earlyCounted: false,
    workedMinutes: 0, shortMinutes: 0,
    missingPunch: false, open: false,
  };
  if (!shift || shift.type === 'free' || !checkIn) {
    if (checkIn && checkOut) result.workedMinutes = minutesBetween(checkIn, checkOut);
    return result;
  }

  const { start, end } = shiftWindow(shift);
  const inMin = minutesFromWorkDate(checkIn, workDate, tz);
  const graceLate = shift.graceLateMin ?? 0;
  const graceEarly = shift.graceEarlyMin ?? 0;

  // Lateness
  let lateRef = null;
  if (shift.type === 'fixed') lateRef = start;
  else if (shift.latestStart) lateRef = hhmmToMinutes(shift.latestStart) + (shift.overnight && hhmmToMinutes(shift.latestStart) < start ? 1440 : 0);
  if (lateRef !== null) {
    result.lateMinutes = Math.max(0, Math.round(inMin - lateRef));
    result.lateCounted = result.lateMinutes > graceLate;
  }

  // Check-out related
  const closeAt = end + (shift.windowAfterMin ?? 0);
  if (!checkOut) {
    const nowMin = minutesFromWorkDate(now, workDate, tz);
    if (nowMin > closeAt) result.missingPunch = true;
    else result.open = true;
    return result;
  }

  const outMin = minutesFromWorkDate(checkOut, workDate, tz);
  result.workedMinutes = minutesBetween(checkIn, checkOut);

  if (shift.type === 'fixed') {
    result.earlyMinutes = Math.max(0, Math.round(end - outMin));
    result.earlyCounted = result.earlyMinutes > graceEarly;
  } else {
    // flexible & partial: judged on hours worked, never on the window end
    const required = shift.requiredMinutes ?? (end - start);
    result.shortMinutes = Math.max(0, required - result.workedMinutes);
    result.earlyMinutes = result.shortMinutes;
    result.earlyCounted = result.shortMinutes > graceEarly;
  }
  return result;
}

/** Validate a shift before saving. Returns a list of error keys (empty = valid). */
export function validateShift(shift) {
  const errors = [];
  if (!shift.name?.trim()) errors.push('name_required');
  if (!SHIFT_TYPES.includes(shift.type)) errors.push('type_invalid');
  if (shift.type !== 'free') {
    if (hhmmToMinutes(shift.start) === null) errors.push('start_required');
    if (hhmmToMinutes(shift.end) === null) errors.push('end_required');
  }
  if (shift.type === 'partial' && !(shift.requiredMinutes > 0)) errors.push('required_minutes_required');
  if (['flexible', 'partial'].includes(shift.type) && shift.requiredMinutes) {
    const { start, end } = shiftWindow(shift);
    if (shift.requiredMinutes > end - start) errors.push('required_exceeds_window');
  }
  for (const k of ['graceLateMin', 'graceEarlyMin', 'windowBeforeMin', 'windowAfterMin']) {
    if (shift[k] != null && (!Number.isFinite(shift[k]) || shift[k] < 0)) errors.push(`${k}_invalid`);
  }
  return errors;
}
