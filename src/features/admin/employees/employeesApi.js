// Employees & invites. Spark plan has no server code, so invites are links the admin shares
// (WhatsApp / email); the invited person signs in with the invited email and accepts.
import { doc, increment, runTransaction, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { db } from '../../../lib/firebase.js';
import { audit, col, companyRef, docRef } from '../../../lib/data.js';
import { formatCode } from '../../../domain/calendar.js';
import { dateKey } from '../../../domain/time.js';
import { memberStatusFor, normalizeEmail, seatDelta } from '../../../domain/employees.js';
import { t } from '../../../lib/i18n.js';

export const inviteLink = (cid) => `${window.location.origin}/join/${cid}`;

const fail = (key) => Object.assign(new Error(t(`employees.errors.${key}`)), { code: key });

/** Profile fields the admin edits. */
function profile(form) {
  return {
    fullName: form.fullName.trim(),
    phone: (form.phone ?? '').trim(),
    departmentId: form.departmentId || null,
    shiftId: form.shiftId || null,
    workMode: form.workMode,
    siteIds: form.siteIds ?? [],
    weekendDays: form.customWeekend ? form.weekendDays : null,
    joinDate: form.joinDate || dateKey(new Date()),
  };
}

/** Creates the employee (status "invited"), the invite, and takes a seat + the next code. */
export async function inviteEmployee(cid, form, actorUid) {
  const email = normalizeEmail(form.email);
  const empRef = doc(col(cid, 'employees'));
  const inviteRef = docRef(cid, 'invites', email);

  const code = await runTransaction(db, async (tx) => {
    const companySnap = await tx.get(companyRef(cid));
    const company = companySnap.data();
    if ((company.counters?.employees ?? 0) >= company.plan.maxEmployees) throw fail('limit');
    if ((await tx.get(inviteRef)).exists()) throw fail('email_taken');

    const n = company.codeFormat?.next ?? 1;
    const newCode = formatCode(company.codeFormat ?? {}, n);
    const now = serverTimestamp();
    tx.set(empRef, { ...profile(form), code: newCode, email, role: form.role, status: 'invited', uid: null, createdAt: now, createdBy: actorUid });
    tx.set(inviteRef, { email, employeeId: empRef.id, role: form.role, companyName: company.name, createdAt: now, createdBy: actorUid });
    tx.update(companyRef(cid), { 'counters.employees': increment(1), 'codeFormat.next': n + 1 });
    return newCode;
  });
  await audit(cid, actorUid, 'employees.invite', `employees/${empRef.id}`, { email });
  return { id: empRef.id, code };
}

/** Saves profile changes; a role change is mirrored to the membership (or the pending invite). */
export async function updateEmployee(cid, employee, member, form, actorUid) {
  const batch = writeBatch(db);
  const changes = profile(form);
  const roleChanged = form.role !== 'owner' && form.role !== (member?.role ?? employee.role);
  if (form.role !== 'owner') changes.role = form.role;
  batch.update(docRef(cid, 'employees', employee.id), { ...changes, updatedAt: serverTimestamp() });
  if (roleChanged) {
    if (member) batch.update(docRef(cid, 'members', member.id), { role: form.role });
    else if (employee.status === 'invited') batch.update(docRef(cid, 'invites', employee.email), { role: form.role });
  }
  await batch.commit();
  await audit(cid, actorUid, 'employees.update', `employees/${employee.id}`, roleChanged ? { role: form.role } : {});
}

/** active / suspended / left. Suspended or left employees lose access; "left" frees a plan seat. */
export async function setEmployeeStatus(cid, employee, member, status, actorUid) {
  const delta = seatDelta(employee.status, status);
  await runTransaction(db, async (tx) => {
    if (delta > 0) {
      const company = (await tx.get(companyRef(cid))).data();
      if ((company.counters?.employees ?? 0) + delta > company.plan.maxEmployees) throw fail('limit');
    }
    tx.update(docRef(cid, 'employees', employee.id), { status, updatedAt: serverTimestamp() });
    if (member) tx.update(docRef(cid, 'members', member.id), { status: memberStatusFor(status) });
    if (delta !== 0) tx.update(companyRef(cid), { 'counters.employees': increment(delta) });
  });
  await audit(cid, actorUid, 'employees.status', `employees/${employee.id}`, { status });
}

/** Cancels an invite that was never accepted: removes the invite and the employee, frees the seat. */
export async function cancelInvite(cid, employee, actorUid) {
  const batch = writeBatch(db);
  batch.delete(docRef(cid, 'invites', employee.email));
  batch.delete(docRef(cid, 'employees', employee.id));
  batch.update(companyRef(cid), { 'counters.employees': increment(-1) });
  await batch.commit();
  await audit(cid, actorUid, 'employees.cancelInvite', `employees/${employee.id}`, { email: employee.email });
}

/** Run by the invited person after signing in with the invited email. */
export async function acceptInvite(cid, user, invite) {
  const now = serverTimestamp();
  const batch = writeBatch(db);
  batch.set(docRef(cid, 'members', user.uid), { employeeId: invite.employeeId, role: invite.role, status: 'active', createdAt: now });
  batch.update(docRef(cid, 'employees', invite.employeeId), { uid: user.uid, status: 'active', acceptedAt: now });
  batch.update(docRef(cid, 'invites', invite.email), { acceptedAt: now, acceptedUid: user.uid });
  await batch.commit();
  // Separate write: the users rule checks the membership exists.
  await setDoc(doc(db, 'users', user.uid), { email: user.email, displayName: user.displayName ?? '', companyId: cid, updatedAt: now }, { merge: true });
}
