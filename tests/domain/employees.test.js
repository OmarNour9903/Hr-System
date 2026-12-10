import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateEmployee, seatDelta, normalizeEmail, memberStatusFor } from '../../src/domain/employees.js';

const base = { fullName: 'منة', email: 'Mena@Example.com ', workMode: 'office', role: 'employee', siteIds: ['hq'], customWeekend: false, weekendDays: [] };

test('valid new employee', () => {
  assert.deepEqual(validateEmployee(base), []);
  assert.equal(normalizeEmail(base.email), 'mena@example.com');
});

test('duplicate email is caught regardless of case', () => {
  assert.deepEqual(validateEmployee(base, { existingEmails: ['MENA@example.com'] }), ['email_taken']);
});

test('office worker needs a site, remote worker does not', () => {
  assert.ok(validateEmployee({ ...base, siteIds: [] }).includes('site_required'));
  assert.deepEqual(validateEmployee({ ...base, siteIds: [], workMode: 'remote' }), []);
});

test('custom weekend needs at least one day; owner role cannot be assigned but is accepted as-is', () => {
  assert.ok(validateEmployee({ ...base, customWeekend: true }).includes('weekend_required'));
  assert.ok(validateEmployee({ ...base, role: 'admin' }).includes('role_invalid'));
  assert.deepEqual(validateEmployee({ ...base, role: 'owner' }, { isNew: false }), []);
});

test('email is not re-validated on edit', () => {
  assert.deepEqual(validateEmployee({ ...base, email: '' }, { isNew: false }), []);
});

test('seat counting: left frees a seat, coming back takes one', () => {
  assert.equal(seatDelta('active', 'left'), -1);
  assert.equal(seatDelta('left', 'active'), 1);
  assert.equal(seatDelta('active', 'suspended'), 0);
  assert.equal(memberStatusFor('suspended'), 'suspended');
  assert.equal(memberStatusFor('active'), 'active');
});
