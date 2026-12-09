// Working-day rules: company weekend, per-employee weekend override, public holidays.

import { weekdayOfKey } from './time.js';

/**
 * @param {string} key "YYYY-MM-DD"
 * @param {object} o
 * @param {string[]} o.companyWeekend   e.g. ['fri']
 * @param {string[]|null} [o.employeeWeekend]  overrides the company weekend when set (e.g. ['sat'])
 * @param {Set<string>|string[]} [o.holidays]   holiday date keys
 */
export function isWorkingDay(key, { companyWeekend = ['fri'], employeeWeekend = null, holidays = [] } = {}) {
  const holidaySet = holidays instanceof Set ? holidays : new Set(holidays);
  if (holidaySet.has(key)) return false;
  const weekend = employeeWeekend && employeeWeekend.length ? employeeWeekend : companyWeekend;
  return !weekend.includes(weekdayOfKey(key));
}

/** All date keys of a month: monthKeys(2026, 12) -> ['2026-12-01', ...]. */
export function monthKeys(year, month) {
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: days }, (_, i) => `${year}-${String(month).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`);
}

/** Employee code from the company format: formatCode({prefix:'CT-', digits:4}, 7) -> 'CT-0007'. */
export function formatCode({ prefix = '', digits = 4 } = {}, n) {
  return `${prefix}${String(n).padStart(digits, '0')}`;
}
