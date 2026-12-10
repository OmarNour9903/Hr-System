// Employee profile rules shared by the screens (pure, testable).

export const WORK_MODES = ['office', 'hybrid', 'remote'];
export const ASSIGNABLE_ROLES = ['employee', 'manager', 'hr'];
export const EMPLOYEE_STATUSES = ['invited', 'active', 'suspended', 'left'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeEmail = (email) => String(email ?? '').trim().toLowerCase();

/**
 * Validates the editable part of an employee profile.
 * @returns {string[]} error keys (empty = valid)
 */
export function validateEmployee(form, { existingEmails = [], isNew = true } = {}) {
  const errors = [];
  if (!String(form.fullName ?? '').trim()) errors.push('name_required');
  const email = normalizeEmail(form.email);
  if (isNew) {
    if (!EMAIL_RE.test(email)) errors.push('email_invalid');
    else if (existingEmails.map(normalizeEmail).includes(email)) errors.push('email_taken');
  }
  if (!WORK_MODES.includes(form.workMode)) errors.push('workMode_invalid');
  if (form.role !== 'owner' && !ASSIGNABLE_ROLES.includes(form.role)) errors.push('role_invalid');
  if (form.workMode !== 'remote' && (!form.siteIds || form.siteIds.length === 0)) errors.push('site_required');
  if (form.customWeekend && (!form.weekendDays || form.weekendDays.length === 0)) errors.push('weekend_required');
  return errors;
}

/** Counter change when an employee moves between statuses ('left' does not count toward the plan). */
export function seatDelta(from, to) {
  const counts = (s) => s !== 'left';
  return (counts(to) ? 1 : 0) - (counts(from) ? 1 : 0);
}

/** Membership status that matches an employee status. */
export const memberStatusFor = (employeeStatus) => (employeeStatus === 'active' ? 'active' : 'suspended');
