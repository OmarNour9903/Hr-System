// Turns raw punches into per-day status and deduction cases for one employee.
// Everything is computed on read (Spark plan: no Cloud Functions), from server timestamps.

import { DEFAULT_TZ } from './time.js';
import { evaluateDay } from './shifts.js';
import { isWorkingDay } from './calendar.js';
import { suggestedDays } from './deductions.js';

/** Group punches ({kind, at: Date, workDate, mode, remoteStatus, shiftSnapshot}) by workDate. */
export function groupByWorkDate(punches) {
  const days = new Map();
  for (const p of [...punches].sort((a, b) => a.at - b.at)) {
    if (!days.has(p.workDate)) days.set(p.workDate, []);
    days.get(p.workDate).push(p);
  }
  return days;
}

/** First "in" and last "out" of a day, plus where the day was worked. */
export function dayPunches(list = []) {
  const ins = list.filter((p) => p.kind === 'in');
  const outs = list.filter((p) => p.kind === 'out');
  const first = ins[0] ?? null;
  return {
    checkIn: first?.at ?? null,
    checkOut: outs.length ? outs[outs.length - 1].at : null,
    mode: first?.mode ?? null,
    remoteStatus: first?.remoteStatus ?? null,
    siteId: first?.siteId ?? null,
    shiftSnapshot: first?.shiftSnapshot ?? null,
  };
}

/**
 * Build the month for one employee.
 * @returns {{days: Array, cases: Array, totals: object}}
 *  days[i] = { date, working, status, ...evaluation }
 *  status: 'off' | 'absent' | 'present' | 'late' | 'open' | 'upcoming'
 *  cases[i] = { date, kind, value, suggestedDays }
 */
export function buildMonth({
  dateKeys, punches, shift, rules = [], tz = DEFAULT_TZ, now = new Date(),
  todayKey, companyWeekend, employeeWeekend, holidays,
}) {
  const byDate = groupByWorkDate(punches);
  const ruleByKind = Object.fromEntries(rules.map((r) => [r.kind, r]));
  const counters = { late: 0, early: 0, absence: 0, missingPunch: 0, remote: 0 };
  const days = [];
  const cases = [];

  const addCase = (date, kind, value) => {
    const rule = ruleByKind[kind];
    let days0 = 0;
    if (rule) {
      if (rule.unit === 'count') { counters[kind] += 1; days0 = suggestedDays(rule, counters[kind]); }
      else { days0 = suggestedDays(rule, value, counters[kind]); if (days0 > 0 || value > 0) counters[kind] += 1; }
    }
    cases.push({ date, kind, value: rule?.unit === 'count' ? counters[kind] : value, suggestedDays: days0 });
  };

  for (const date of dateKeys) {
    const working = isWorkingDay(date, { companyWeekend, employeeWeekend, holidays });
    const dp = dayPunches(byDate.get(date));
    const dayShift = dp.shiftSnapshot ?? shift;

    if (todayKey && date > todayKey) { days.push({ date, working, status: 'upcoming' }); continue; }
    if (!dp.checkIn) {
      const isFree = dayShift?.type === 'free';
      const absent = working && !isFree && date !== todayKey;
      days.push({ date, working, status: absent ? 'absent' : 'off' });
      if (absent) addCase(date, 'absence', 1);
      continue;
    }

    const ev = evaluateDay({ shift: dayShift, workDate: date, checkIn: dp.checkIn, checkOut: dp.checkOut, now, tz });
    let status = 'present';
    if (ev.open) status = 'open';
    if (ev.lateCounted) status = 'late';
    days.push({ date, working, status, mode: dp.mode, remoteStatus: dp.remoteStatus, ...ev, checkIn: dp.checkIn, checkOut: dp.checkOut });

    if (ev.lateCounted) addCase(date, 'late', ev.lateMinutes);
    if (ev.earlyCounted) addCase(date, 'early', ev.earlyMinutes);
    if (ev.missingPunch) addCase(date, 'missingPunch', 1);
    if (dp.mode === 'remote' && dp.remoteStatus !== 'rejected') addCase(date, 'remote', 1);
  }

  const totals = {
    present: days.filter((d) => ['present', 'late', 'open'].includes(d.status)).length,
    late: days.filter((d) => d.lateCounted).length,
    early: days.filter((d) => d.earlyCounted).length,
    missingPunch: days.filter((d) => d.missingPunch).length,
    absent: days.filter((d) => d.status === 'absent').length,
    remote: days.filter((d) => d.mode === 'remote').length,
    suggestedDays: cases.reduce((s, c) => s + c.suggestedDays, 0),
  };
  return { days, cases, totals };
}
