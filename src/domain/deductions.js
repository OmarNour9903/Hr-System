// Deduction rules as tiers ("شرائح").
//
// Rule shape (companies/{cid}/deductionRules/{kind}):
// {
//   kind: 'late' | 'early' | 'absence' | 'missingPunch' | 'remote',
//   unit: 'minutes' | 'count',
//   enabled: true,
//   tiers: [{ from: 1, to: 19, firstDays: 0, repeatDays: 0 }, { from: 20, to: 30, firstDays: 0.25, repeatDays: 0.5 }, { from: 61, to: null, ... }]
// }
// minutes-rules: value = minutes of that day's violation; "repeat" = this employee already had
//                a violation of the same kind earlier in the same month.
// count-rules:   value = the occurrence number this month (1st absence, 2nd, ...). For 'remote'
//                every remote day counts, so the tiers double as the monthly remote-days limit.

export const RULE_KINDS = ['late', 'early', 'absence', 'missingPunch', 'remote'];
export const RULE_UNITS = { late: 'minutes', early: 'minutes', absence: 'count', missingPunch: 'count', remote: 'count' };

export function findTier(rule, value) {
  if (!rule?.enabled || !Array.isArray(rule.tiers) || value <= 0) return null;
  return rule.tiers.find((t) => value >= t.from && (t.to == null || value <= t.to)) ?? null;
}

/**
 * Suggested deduction in days for one case.
 * @param {object} rule
 * @param {number} value          minutes (minutes-rules) or occurrence number (count-rules)
 * @param {number} priorCount     earlier violations of this kind this month (minutes-rules)
 */
export function suggestedDays(rule, value, priorCount = 0) {
  const tier = findTier(rule, value);
  if (!tier) return 0;
  const repeat = rule.unit === 'minutes' ? priorCount > 0 : value > 1;
  const days = repeat && tier.repeatDays != null ? tier.repeatDays : tier.firstDays;
  return Number(days) || 0;
}

/** Tiers must be sorted, non-overlapping, with non-negative values. Returns error keys. */
export function validateTiers(tiers) {
  const errors = [];
  const sorted = [...tiers].sort((a, b) => a.from - b.from);
  sorted.forEach((t, i) => {
    if (!(t.from >= 0)) errors.push(`tier_${i}_from_invalid`);
    if (t.to != null && t.to < t.from) errors.push(`tier_${i}_range_invalid`);
    if (t.firstDays < 0 || (t.repeatDays != null && t.repeatDays < 0)) errors.push(`tier_${i}_days_invalid`);
    const next = sorted[i + 1];
    if (next && (t.to == null || next.from <= t.to)) errors.push(`tier_${i}_overlap`);
  });
  return errors;
}

/** Manager decision on a case: ignore, apply the suggestion, or a custom penalty with a reason. */
export const DECISIONS = ['ignored', 'suggested', 'custom'];

export function buildDecision({ status, suggested, customDays, note }) {
  if (!DECISIONS.includes(status)) throw new Error('decision_invalid');
  if (status === 'ignored') return { status, days: 0, note: note ?? '' };
  if (status === 'suggested') return { status, days: suggested, note: note ?? '' };
  if (!(customDays >= 0)) throw new Error('custom_days_invalid');
  if (!note?.trim()) throw new Error('custom_note_required');
  return { status, days: customDays, note: note.trim() };
}

/** Sensible starting rules for a new company (owner edits them). */
export const DEFAULT_RULES = [
  { kind: 'late', unit: 'minutes', enabled: true, tiers: [
    { from: 1, to: 15, firstDays: 0, repeatDays: 0 },
    { from: 16, to: 30, firstDays: 0.25, repeatDays: 0.5 },
    { from: 31, to: 60, firstDays: 0.5, repeatDays: 0.75 },
    { from: 61, to: null, firstDays: 0.75, repeatDays: 1 },
  ] },
  { kind: 'early', unit: 'minutes', enabled: true, tiers: [
    { from: 1, to: 10, firstDays: 0, repeatDays: 0 },
    { from: 11, to: 30, firstDays: 0.25, repeatDays: 0.25 },
    { from: 31, to: null, firstDays: 0.5, repeatDays: 1 },
  ] },
  { kind: 'absence', unit: 'count', enabled: true, tiers: [
    { from: 1, to: 1, firstDays: 1, repeatDays: 1 },
    { from: 2, to: 3, firstDays: 2, repeatDays: 2 },
    { from: 4, to: null, firstDays: 3, repeatDays: 3 },
  ] },
  { kind: 'missingPunch', unit: 'count', enabled: true, tiers: [
    { from: 1, to: 2, firstDays: 0, repeatDays: 0 },
    { from: 3, to: null, firstDays: 0.25, repeatDays: 0.25 },
  ] },
  { kind: 'remote', unit: 'count', enabled: true, tiers: [
    { from: 1, to: 4, firstDays: 0, repeatDays: 0 },
    { from: 5, to: null, firstDays: 0.25, repeatDays: 0.25 },
  ] },
];
