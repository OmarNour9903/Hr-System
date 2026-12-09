// Run with: npm test   (uses Node's built-in test runner, no extra packages)
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { dateKey, minutesFromWorkDate, weekdayOfKey, addDays } from '../../src/domain/time.js';
import { distanceMeters, checkPosition, parseLocationInput } from '../../src/domain/geo.js';
import { evaluateDay, workDateFor, validateShift } from '../../src/domain/shifts.js';
import { suggestedDays, validateTiers, buildDecision, DEFAULT_RULES } from '../../src/domain/deductions.js';
import { isWorkingDay, formatCode, monthKeys } from '../../src/domain/calendar.js';
import { buildMonth } from '../../src/domain/attendance.js';

// Cairo is UTC+2 in December 2026.
const cairo = (key, hhmm) => new Date(`${key}T${hhmm}:00+02:00`);
const D = '2026-12-09'; // Wednesday

const fixed = { type: 'fixed', start: '09:00', end: '17:00', graceLateMin: 15, graceEarlyMin: 10, windowBeforeMin: 120, windowAfterMin: 240 };
const flexible = { type: 'flexible', start: '08:00', end: '20:00', latestStart: '10:00', requiredMinutes: 480, graceLateMin: 0, graceEarlyMin: 0, windowAfterMin: 60 };
const partial = { type: 'partial', start: '09:00', end: '23:00', requiredMinutes: 240, graceEarlyMin: 0, windowAfterMin: 60 };
const night = { type: 'fixed', start: '22:00', end: '06:00', overnight: true, graceLateMin: 0, graceEarlyMin: 0, windowBeforeMin: 60, windowAfterMin: 120 };

test('time helpers use Cairo time', () => {
  assert.equal(dateKey(new Date('2026-12-08T23:30:00Z')), '2026-12-09');
  assert.equal(minutesFromWorkDate(cairo('2026-12-10', '01:30'), D), 1530);
  assert.equal(weekdayOfKey('2026-12-11'), 'fri');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('fixed shift: lateness is measured from the start, grace only decides counting', () => {
  const within = evaluateDay({ shift: fixed, workDate: D, checkIn: cairo(D, '09:10'), checkOut: cairo(D, '17:00') });
  assert.equal(within.lateMinutes, 10);
  assert.equal(within.lateCounted, false);
  const late = evaluateDay({ shift: fixed, workDate: D, checkIn: cairo(D, '09:20'), checkOut: cairo(D, '17:00') });
  assert.equal(late.lateMinutes, 20); // not 5
  assert.equal(late.lateCounted, true);
});

test('fixed shift: early leave and missing punch', () => {
  const early = evaluateDay({ shift: fixed, workDate: D, checkIn: cairo(D, '09:00'), checkOut: cairo(D, '16:30') });
  assert.equal(early.earlyMinutes, 30);
  assert.equal(early.earlyCounted, true);
  const open = evaluateDay({ shift: fixed, workDate: D, checkIn: cairo(D, '09:00'), checkOut: null, now: cairo(D, '18:00') });
  assert.equal(open.open, true);
  const missing = evaluateDay({ shift: fixed, workDate: D, checkIn: cairo(D, '09:00'), checkOut: null, now: cairo(D, '21:01') });
  assert.equal(missing.missingPunch, true);
});

test('flexible shift: late after latest start, short hours instead of early leave', () => {
  const r = evaluateDay({ shift: flexible, workDate: D, checkIn: cairo(D, '10:30'), checkOut: cairo(D, '17:30') });
  assert.equal(r.lateMinutes, 30);
  assert.equal(r.workedMinutes, 420);
  assert.equal(r.shortMinutes, 60);
});

test('partial shift: 4 required hours, leaving early in the window is not early leave', () => {
  const r = evaluateDay({ shift: partial, workDate: D, checkIn: cairo(D, '10:00'), checkOut: cairo(D, '14:00') });
  assert.equal(r.lateMinutes, 0);
  assert.equal(r.shortMinutes, 0);
  assert.equal(r.earlyCounted, false);
  const short = evaluateDay({ shift: partial, workDate: D, checkIn: cairo(D, '10:00'), checkOut: cairo(D, '13:00') });
  assert.equal(short.shortMinutes, 60);
});

test('overnight shift: after-midnight punches belong to the previous day', () => {
  assert.equal(workDateFor(cairo('2026-12-10', '05:50'), night), D);
  assert.equal(workDateFor(cairo(D, '21:30'), night), D);
  const r = evaluateDay({ shift: night, workDate: D, checkIn: cairo(D, '22:10'), checkOut: cairo('2026-12-10', '05:00') });
  assert.equal(r.lateMinutes, 10);
  assert.equal(r.earlyMinutes, 60);
});

test('shift validation', () => {
  assert.deepEqual(validateShift({ name: 'Main', ...fixed }), []);
  assert.ok(validateShift({ name: 'P', type: 'partial', start: '09:00', end: '17:00' }).includes('required_minutes_required'));
  assert.ok(validateShift({ name: 'P', type: 'partial', start: '09:00', end: '11:00', requiredMinutes: 240 }).includes('required_exceeds_window'));
});

test('geo: distance, radius check, accuracy', () => {
  const office = { id: 'hq', lat: 30.0444, lng: 31.2357, radiusM: 150 };
  assert.ok(Math.abs(distanceMeters({ lat: 30.0444, lng: 31.2357 }, { lat: 30.0454, lng: 31.2357 }) - 111) < 2);
  assert.equal(checkPosition({ lat: 30.0450, lng: 31.2357, accuracy: 20 }, [office]).ok, true);
  assert.equal(checkPosition({ lat: 30.0500, lng: 31.2357, accuracy: 20 }, [office]).reason, 'outside');
  assert.equal(checkPosition({ lat: 30.0444, lng: 31.2357, accuracy: 300 }, [office]).reason, 'accuracy');
  assert.equal(checkPosition({ lat: 30, lng: 31 }, []).reason, 'no_sites');
});

test('geo: parse pasted coordinates and Google Maps links', () => {
  assert.deepEqual(parseLocationInput('30.0444, 31.2357'), { lat: 30.0444, lng: 31.2357 });
  assert.deepEqual(parseLocationInput('https://www.google.com/maps/@30.0444,31.2357,17z'), { lat: 30.0444, lng: 31.2357 });
  assert.deepEqual(parseLocationInput('https://www.google.com/maps/place/X/@30.1,31.1,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d30.0444!4d31.2357'), { lat: 30.0444, lng: 31.2357 });
  assert.deepEqual(parseLocationInput('https://maps.google.com/?q=30.0444,31.2357'), { lat: 30.0444, lng: 31.2357 });
  assert.equal(parseLocationInput('https://maps.app.goo.gl/abc123').error, 'short_link');
  assert.equal(parseLocationInput('hello').error, 'unrecognized');
});

test('deduction tiers: first time vs repeat', () => {
  const late = DEFAULT_RULES.find((r) => r.kind === 'late');
  assert.equal(suggestedDays(late, 10), 0);
  assert.equal(suggestedDays(late, 20), 0.25);
  assert.equal(suggestedDays(late, 20, 1), 0.5);
  assert.equal(suggestedDays(late, 90), 0.75);
  const remote = DEFAULT_RULES.find((r) => r.kind === 'remote');
  assert.equal(suggestedDays(remote, 4), 0);
  assert.equal(suggestedDays(remote, 5), 0.25);
  assert.deepEqual(validateTiers(late.tiers), []);
  assert.ok(validateTiers([{ from: 1, to: 20, firstDays: 0 }, { from: 15, to: null, firstDays: 1 }]).length > 0);
});

test('manager decision: ignore, suggested, custom needs a reason', () => {
  assert.deepEqual(buildDecision({ status: 'ignored', suggested: 0.5 }), { status: 'ignored', days: 0, note: '' });
  assert.equal(buildDecision({ status: 'suggested', suggested: 0.5 }).days, 0.5);
  assert.throws(() => buildDecision({ status: 'custom', customDays: 1, note: ' ' }), /custom_note_required/);
  assert.equal(buildDecision({ status: 'custom', customDays: 1, note: 'تكرار' }).days, 1);
});

test('calendar: company weekend, employee override, holidays, codes', () => {
  assert.equal(isWorkingDay('2026-12-11', { companyWeekend: ['fri'] }), false);
  assert.equal(isWorkingDay('2026-12-11', { companyWeekend: ['fri'], employeeWeekend: ['sat'] }), true);
  assert.equal(isWorkingDay('2026-12-12', { companyWeekend: ['fri'], employeeWeekend: ['sat'] }), false);
  assert.equal(isWorkingDay('2026-12-09', { holidays: ['2026-12-09'] }), false);
  assert.equal(formatCode({ prefix: 'CT-', digits: 4 }, 7), 'CT-0007');
  assert.equal(monthKeys(2026, 2).length, 28);
});

test('month build: absences, late cases with repeat, remote count', () => {
  const keys = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'];
  const p = (key, kind, hhmm, extra = {}) => ({ kind, at: cairo(key, hhmm), workDate: key, mode: 'office', ...extra });
  const punches = [
    p('2026-12-06', 'in', '09:20'), p('2026-12-06', 'out', '17:00'),
    p('2026-12-07', 'in', '09:25'), p('2026-12-07', 'out', '17:00'),
    p('2026-12-09', 'in', '09:00', { mode: 'remote', remoteStatus: 'pending' }), p('2026-12-09', 'out', '17:00'),
  ];
  const m = buildMonth({
    dateKeys: keys, punches, shift: fixed, rules: DEFAULT_RULES,
    todayKey: '2026-12-10', now: cairo('2026-12-10', '08:00'), companyWeekend: ['fri'],
  });
  assert.equal(m.days.find((d) => d.date === '2026-12-08').status, 'absent');
  assert.equal(m.days.find((d) => d.date === '2026-12-10').status, 'off'); // today, not yet absent
  assert.equal(m.days.find((d) => d.date === '2026-12-11').status, 'upcoming');
  const lates = m.cases.filter((c) => c.kind === 'late');
  assert.deepEqual(lates.map((c) => c.suggestedDays), [0.25, 0.5]); // second one is a repeat
  assert.equal(m.totals.absent, 1);
  assert.equal(m.totals.remote, 1);
  assert.equal(m.totals.suggestedDays, 0.25 + 0.5 + 1);
});
