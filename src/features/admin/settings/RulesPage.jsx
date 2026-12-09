import { useEffect, useState } from 'react';
import { useSession } from '../../../app/SessionContext.jsx';
import { errorText, setItem, useCollection } from '../../../lib/data.js';
import { DEFAULT_RULES, RULE_KINDS, validateTiers } from '../../../domain/deductions.js';
import { t } from '../../../lib/i18n.js';

function RuleCard({ rule, onSave, disabled }) {
  const [draft, setDraft] = useState(rule);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraft(rule), [rule]);

  const unitLabel = t(`settings.rules.units.${draft.unit}`);
  const setTier = (i, key, value) => setDraft((d) => ({
    ...d,
    tiers: d.tiers.map((tier, j) => (j === i ? { ...tier, [key]: value === '' ? null : Number(value) } : tier)),
  }));
  const addTier = () => setDraft((d) => {
    const last = d.tiers[d.tiers.length - 1];
    const from = last ? (last.to ?? last.from) + 1 : 1;
    return { ...d, tiers: [...d.tiers, { from, to: null, firstDays: 0, repeatDays: 0 }] };
  });
  const removeTier = (i) => setDraft((d) => ({ ...d, tiers: d.tiers.filter((_, j) => j !== i) }));

  async function save() {
    const errors = validateTiers(draft.tiers);
    if (errors.length) { setMsg({ type: 'danger', text: t('settings.rules.invalid') }); return; }
    setBusy(true); setMsg(null);
    try {
      await onSave({ ...draft, tiers: [...draft.tiers].sort((a, b) => a.from - b.from) });
      setMsg({ type: 'success', text: t('settings.saved') });
    } catch (err) { setMsg({ type: 'danger', text: errorText(err) }); } finally { setBusy(false); }
  }

  return (
    <section className="card shadow-sm mb-3">
      <div className="card-body">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <div>
            <h2 className="h6 fw-bold mb-0">{t(`settings.rules.kinds.${draft.kind}`)}</h2>
            <p className="small text-muted mb-0">{t(`settings.rules.hints.${draft.kind}`)}</p>
          </div>
          <div className="form-check form-switch">
            <input id={`en-${draft.kind}`} type="checkbox" className="form-check-input" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} />
            <label className="form-check-label" htmlFor={`en-${draft.kind}`}>{t('settings.rules.enabled')}</label>
          </div>
        </div>
        <div className="table-responsive">
          <table className="table table-sm align-middle mb-2">
            <thead>
              <tr>
                <th>{t('settings.rules.from')} ({unitLabel})</th>
                <th>{t('settings.rules.to')} ({unitLabel})</th>
                <th>{t('settings.rules.firstDays')}</th>
                <th>{t('settings.rules.repeatDays')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {draft.tiers.map((tier, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <tr key={i}>
                  <td><input type="number" min="0" className="form-control form-control-sm" aria-label={t('settings.rules.from')} value={tier.from ?? ''} onChange={(e) => setTier(i, 'from', e.target.value)} /></td>
                  <td><input type="number" min="0" className="form-control form-control-sm" aria-label={t('settings.rules.to')} placeholder="∞" value={tier.to ?? ''} onChange={(e) => setTier(i, 'to', e.target.value)} /></td>
                  <td><input type="number" min="0" step="0.25" className="form-control form-control-sm" aria-label={t('settings.rules.firstDays')} value={tier.firstDays ?? 0} onChange={(e) => setTier(i, 'firstDays', e.target.value)} /></td>
                  <td><input type="number" min="0" step="0.25" className="form-control form-control-sm" aria-label={t('settings.rules.repeatDays')} value={tier.repeatDays ?? ''} onChange={(e) => setTier(i, 'repeatDays', e.target.value)} /></td>
                  <td><button type="button" className="btn btn-sm btn-link text-danger" onClick={() => removeTier(i)}>{t('settings.rules.remove')}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {msg && <div className={`alert alert-${msg.type} py-2`}>{msg.text}</div>}
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={addTier}>{t('settings.rules.addTier')}</button>
          <button type="button" className="btn btn-sm btn-primary" disabled={busy || disabled} onClick={save}>{t('common.save')}</button>
        </div>
      </div>
    </section>
  );
}

export default function RulesPage() {
  const { companyId: cid, user, isDemo } = useSession();
  const { items, loading } = useCollection(cid, 'deductionRules');
  if (loading) return <p className="text-muted">{t('common.loading')}</p>;

  const rules = RULE_KINDS.map((kind) => {
    const saved = items.find((r) => r.id === kind);
    const fallback = DEFAULT_RULES.find((r) => r.kind === kind);
    return saved ? { ...fallback, ...saved, kind } : fallback;
  });

  return (
    <>
      <p className="text-muted small">{t('settings.rules.intro')}</p>
      {rules.map((rule) => (
        <RuleCard
          key={rule.kind}
          rule={rule}
          disabled={isDemo}
          onSave={(r) => setItem(cid, 'deductionRules', r.kind, { kind: r.kind, unit: r.unit, enabled: r.enabled, tiers: r.tiers }, user.uid)}
        />
      ))}
    </>
  );
}
