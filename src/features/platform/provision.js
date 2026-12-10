// First-time setup: platform admin, a real company with its owner, and the demo company.
import { Timestamp, collection, doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { db } from '../../lib/firebase.js';
import { DEFAULT_RULES } from '../../domain/deductions.js';
import { formatCode } from '../../domain/calendar.js';
import { addDays, dateKey, weekdayOfKey } from '../../domain/time.js';

export const PLATFORM_OWNER_EMAIL = 'omarnour992003@gmail.com';
export const DEMO_ID = 'demo';

const addMonths = (date, months) => { const d = new Date(date); d.setMonth(d.getMonth() + months); return d; };

export function becomePlatformAdmin(user) {
  return setDoc(doc(db, 'platformAdmins', user.uid), { email: user.email, createdAt: serverTimestamp() });
}

/** Creates a company, makes `user` its owner (with an employee record) and seeds default deduction rules. */
export async function createCompany(user, { name, prefix, digits, maxEmployees, months }) {
  const companyRef = doc(collection(db, 'companies'));
  const cid = companyRef.id;
  const employeeRef = doc(collection(db, 'companies', cid, 'employees'));
  const now = serverTimestamp();
  const batch = writeBatch(db);

  batch.set(companyRef, {
    name: name.trim(),
    timezone: 'Africa/Cairo',
    weekendDays: ['fri'],
    status: 'active',
    isDemo: false,
    codeFormat: { prefix: prefix.trim(), digits: Number(digits), next: 2 },
    plan: {
      name: 'manual',
      maxEmployees: Number(maxEmployees),
      features: { remote: true, requests: false, payroll: false },
      startsAt: now,
      endsAt: Timestamp.fromDate(addMonths(new Date(), Number(months))),
    },
    counters: { employees: 1 },
    createdAt: now,
    createdBy: user.uid,
  });
  batch.set(employeeRef, {
    code: formatCode({ prefix: prefix.trim(), digits: Number(digits) }, 1),
    fullName: user.displayName || user.email,
    email: user.email.toLowerCase(),
    phone: '',
    departmentId: null,
    shiftId: null,
    workMode: 'office',
    siteIds: [],
    weekendDays: null,
    status: 'active',
    uid: user.uid,
    joinDate: dateKey(new Date()),
    createdAt: now,
  });
  batch.set(doc(db, 'companies', cid, 'members', user.uid), { employeeId: employeeRef.id, role: 'owner', status: 'active', createdAt: now });
  for (const rule of DEFAULT_RULES) batch.set(doc(db, 'companies', cid, 'deductionRules', rule.kind), { ...rule, updatedAt: now });
  await batch.commit();

  // Separate write: the users rule checks that the membership already exists.
  await setDoc(doc(db, 'users', user.uid), { email: user.email, displayName: user.displayName ?? '', companyId: cid, updatedAt: now }, { merge: true });
  return cid;
}

// ---------- demo company ----------
const DEMO_SHIFTS = {
  main: { name: 'الوردية الأساسية', type: 'fixed', start: '09:00', end: '17:00', latestStart: null, requiredMinutes: null, graceLateMin: 15, graceEarlyMin: 10, windowBeforeMin: 120, windowAfterMin: 240, overnight: false, status: 'active' },
  part: { name: 'جزئية 4 ساعات', type: 'partial', start: '10:00', end: '20:00', latestStart: null, requiredMinutes: 240, graceLateMin: 0, graceEarlyMin: 10, windowBeforeMin: 60, windowAfterMin: 120, overnight: false, status: 'active' },
  flex: { name: 'مرنة 8 ساعات', type: 'flexible', start: '08:00', end: '20:00', latestStart: '10:00', requiredMinutes: 480, graceLateMin: 10, graceEarlyMin: 15, windowBeforeMin: 60, windowAfterMin: 120, overnight: false, status: 'active' },
};

const DEMO_EMPLOYEES = [
  { id: 'e1', fullName: 'أحمد سمير', departmentId: 'sales', shiftId: 'flex', workMode: 'hybrid', weekendDays: ['sat'] },
  { id: 'e2', fullName: 'منة خالد', departmentId: 'sales', shiftId: 'flex', workMode: 'office', weekendDays: null },
  { id: 'e3', fullName: 'يوسف عادل', departmentId: 'dev', shiftId: 'main', workMode: 'office', weekendDays: null },
  { id: 'e4', fullName: 'سارة محمود', departmentId: 'dev', shiftId: 'main', workMode: 'remote', weekendDays: null },
  { id: 'e5', fullName: 'مريم حسن', departmentId: 'dev', shiftId: 'part', workMode: 'office', weekendDays: null },
];

// Minutes after the reference start for each day index; null = absent.
const LATE_PATTERN = { e1: [0, 25, 0, 5, null, 0, 40, 0], e2: [0, 0, 12, 0, 0, 35, 0, 0], e3: [20, 0, 0, 70, 0, 0, 18, 0], e4: [0, 0, 0, 0, 0, 0, 0, 0], e5: [0, 0, null, 0, 0, 0, 0, 0] };

const at = (key, hhmm, plusMin = 0) => {
  const d = new Date(`${key}T${hhmm}:00+02:00`);
  return Timestamp.fromDate(new Date(d.getTime() + plusMin * 60000));
};

/** Creates or refreshes the read-only demo company with sample data. */
export async function seedDemo() {
  const now = serverTimestamp();
  const c = (name, id) => doc(db, 'companies', DEMO_ID, name, id);

  // The company must exist (with isDemo) BEFORE the batch: the punches rule checks isDemo
  // against the database as it was before the batch.
  await setDoc(doc(db, 'companies', DEMO_ID), {
    name: 'شركة تجريبية', timezone: 'Africa/Cairo', weekendDays: ['fri'], status: 'active', isDemo: true,
    codeFormat: { prefix: 'DM-', digits: 3, next: 6 },
    plan: { name: 'demo', maxEmployees: 10, features: { remote: true }, startsAt: now, endsAt: Timestamp.fromDate(addMonths(new Date(), 120)) },
    counters: { employees: DEMO_EMPLOYEES.length }, createdAt: now,
  });

  const batch = writeBatch(db);
  batch.set(c('departments', 'sales'), { name: 'المبيعات', managerEmployeeId: 'e1', status: 'active', createdAt: now });
  batch.set(c('departments', 'dev'), { name: 'البرمجة', managerEmployeeId: 'e3', status: 'active', createdAt: now });
  batch.set(c('sites', 'hq'), { name: 'المقر الرئيسي — القاهرة', lat: 30.0444, lng: 31.2357, radiusM: 150, status: 'active', createdAt: now });
  for (const [id, s] of Object.entries(DEMO_SHIFTS)) batch.set(c('shifts', id), { ...s, createdAt: now });
  for (const rule of DEFAULT_RULES) batch.set(c('deductionRules', rule.kind), { ...rule, updatedAt: now });

  DEMO_EMPLOYEES.forEach((e, i) => {
    batch.set(c('employees', e.id), {
      code: formatCode({ prefix: 'DM-', digits: 3 }, i + 1), fullName: e.fullName, email: `demo${i + 1}@example.com`, phone: '',
      departmentId: e.departmentId, shiftId: e.shiftId, workMode: e.workMode, siteIds: ['hq'], weekendDays: e.weekendDays,
      status: 'active', uid: null, joinDate: '2026-01-01', createdAt: now,
    });
  });

  // Last 8 working days (Fridays skipped) of sample punches.
  const days = [];
  for (let k = dateKey(new Date()); days.length < 8; k = addDays(k, -1)) {
    if (k !== dateKey(new Date()) && weekdayOfKey(k) !== 'fri') days.unshift(k);
  }
  for (const e of DEMO_EMPLOYEES) {
    const shift = DEMO_SHIFTS[e.shiftId];
    const ref = shift.type === 'fixed' ? shift.start : shift.latestStart ?? shift.start;
    days.forEach((key, i) => {
      const late = LATE_PATTERN[e.id][i];
      if (late === null) return;
      const mode = e.workMode === 'remote' || (e.workMode === 'hybrid' && i % 3 === 0) ? 'remote' : 'office';
      const workedMin = shift.requiredMinutes ?? 480;
      const early = e.id === 'e2' && i === 4 ? 45 : 0;
      const base = { employeeId: e.id, uid: null, departmentId: e.departmentId, workDate: key, mode, siteId: mode === 'office' ? 'hq' : null, remoteStatus: mode === 'remote' ? 'auto' : null, shiftSnapshot: shift };
      batch.set(c('punches', `${e.id}-${key}-in`), { ...base, kind: 'in', at: at(key, ref, late) });
      batch.set(c('punches', `${e.id}-${key}-out`), { ...base, kind: 'out', at: at(key, ref, late + workedMin - early) });
    });
  }
  await batch.commit();
}
