import { useState } from 'react';
import { useSession } from '../../../app/SessionContext.jsx';
import { errorText, saveItem, useCollection } from '../../../lib/data.js';
import { SHIFT_TYPES, validateShift } from '../../../domain/shifts.js';
import StatusBadge from '../../../components/StatusBadge.jsx';
import { t } from '../../../lib/i18n.js';

const EMPTY = {
  id: null, name: '', type: 'fixed', start: '09:00', end: '17:00', latestStart: '', requiredHours: '',
  graceLateMin: 15, graceEarlyMin: 10, windowBeforeMin: 120, windowAfterMin: 240, overnight: false,
};

const fromDoc = (s) => ({
  ...EMPTY, ...s,
  latestStart: s.latestStart ?? '',
  requiredHours: s.requiredMinutes ? s.requiredMinutes / 60 : '',
});

function toDoc(f) {
  const num = (v) => (v === '' || v == null ? null : Number(v));
  return {
    name: f.name.trim(),
    type: f.type,
    start: f.type === 'free' ? null : f.start,
    end: f.type === 'free' ? null : f.end,
    latestStart: ['flexible', 'partial'].includes(f.type) && f.latestStart ? f.latestStart : null,
    requiredMinutes: ['flexible', 'partial'].includes(f.type) && f.requiredHours !== '' ? Math.round(Number(f.requiredHours) * 60) : null,
    graceLateMin: num(f.graceLateMin) ?? 0,
    graceEarlyMin: num(f.graceEarlyMin) ?? 0,
    windowBeforeMin: num(f.windowBeforeMin) ?? 0,
    windowAfterMin: num(f.windowAfterMin) ?? 0,
    overnight: !!f.overnight,
  };
}

function NumberField({ id, label, value, onChange, hint }) {
  return (
    <div className="col-sm-6">
      <label className="form-label" htmlFor={id}>{label}</label>
      <input id={id} type="number" min="0" className="form-control" value={value} onChange={(e) => onChange(e.target.value)} />
      {hint && <div className="form-text">{hint}</div>}
    </div>
  );
}

export default function ShiftsPage() {
  const { companyId: cid, user, isDemo } = useSession();
  const { items: shifts } = useCollection(cid, 'shifts');
  const { items: employees } = useCollection(cid, 'employees');
  const [form, setForm] = useState(EMPTY);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const isWindow = ['flexible', 'partial'].includes(form.type);

  async function save(e) {
    e.preventDefault();
    const data = toDoc(form);
    const errors = validateShift(data);
    if (errors.length) { setMsg({ type: 'danger', text: errors.map((k) => t(`settings.shifts.errors.${k}`)).join(' · ') }); return; }
    setBusy(true); setMsg(null);
    try {
      await saveItem(cid, 'shifts', form.id, data, user.uid);
      setForm(EMPTY);
      setMsg({ type: 'success', text: t('settings.saved') });
    } catch (err) { setMsg({ type: 'danger', text: errorText(err) }); } finally { setBusy(false); }
  }

  const toggle = (s) => saveItem(cid, 'shifts', s.id, { status: s.status === 'inactive' ? 'active' : 'inactive' }, user.uid)
    .catch((err) => setMsg({ type: 'danger', text: errorText(err) }));

  const schedule = (s) => {
    if (s.type === 'free') return t('settings.shifts.noSchedule');
    const base = `${s.start} – ${s.end}`;
    return s.requiredMinutes ? `${base} · ${s.requiredMinutes / 60} ${t('settings.shifts.hours')}` : base;
  };

  return (
    <div className="row g-3">
      <div className="col-lg-5">
        <form className="card shadow-sm" onSubmit={save}>
          <div className="card-body">
            <h2 className="h6 fw-bold">{form.id ? t('settings.edit') : t('settings.shifts.add')}</h2>
            <div className="mb-3">
              <label className="form-label" htmlFor="shname">{t('settings.shifts.name')}</label>
              <input id="shname" className="form-control" value={form.name} onChange={(e) => set('name')(e.target.value)} required />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="shtype">{t('settings.shifts.type')}</label>
              <select id="shtype" className="form-select" value={form.type} onChange={(e) => set('type')(e.target.value)}>
                {SHIFT_TYPES.map((ty) => <option key={ty} value={ty}>{t(`settings.shifts.types.${ty}`)}</option>)}
              </select>
              <div className="form-text">{t(`settings.shifts.typeHints.${form.type}`)}</div>
            </div>

            {form.type !== 'free' && (
              <div className="row g-3 mb-3">
                <div className="col-sm-6">
                  <label className="form-label" htmlFor="shstart">{t(isWindow ? 'settings.shifts.windowFrom' : 'settings.shifts.start')}</label>
                  <input id="shstart" type="time" className="form-control" value={form.start} onChange={(e) => set('start')(e.target.value)} required />
                </div>
                <div className="col-sm-6">
                  <label className="form-label" htmlFor="shend">{t(isWindow ? 'settings.shifts.windowTo' : 'settings.shifts.end')}</label>
                  <input id="shend" type="time" className="form-control" value={form.end} onChange={(e) => set('end')(e.target.value)} required />
                </div>
                {isWindow && (
                  <>
                    <div className="col-sm-6">
                      <label className="form-label" htmlFor="shreq">{t('settings.shifts.requiredHours')}</label>
                      <input id="shreq" type="number" min="0.5" step="0.5" className="form-control" value={form.requiredHours} onChange={(e) => set('requiredHours')(e.target.value)} required={form.type === 'partial'} />
                    </div>
                    <div className="col-sm-6">
                      <label className="form-label" htmlFor="shlatest">{t('settings.shifts.latestStart')}</label>
                      <input id="shlatest" type="time" className="form-control" value={form.latestStart} onChange={(e) => set('latestStart')(e.target.value)} />
                      <div className="form-text">{t('settings.shifts.latestStartHint')}</div>
                    </div>
                  </>
                )}
                <NumberField id="shgl" label={t('settings.shifts.graceLate')} value={form.graceLateMin} onChange={set('graceLateMin')} />
                <NumberField id="shge" label={t(isWindow ? 'settings.shifts.graceShort' : 'settings.shifts.graceEarly')} value={form.graceEarlyMin} onChange={set('graceEarlyMin')} />
                <NumberField id="shwb" label={t('settings.shifts.windowBefore')} value={form.windowBeforeMin} onChange={set('windowBeforeMin')} />
                <NumberField id="shwa" label={t('settings.shifts.windowAfter')} value={form.windowAfterMin} onChange={set('windowAfterMin')} hint={t('settings.shifts.windowAfterHint')} />
                <div className="col-12 form-check ms-2">
                  <input id="shnight" type="checkbox" className="form-check-input" checked={form.overnight} onChange={(e) => set('overnight')(e.target.checked)} />
                  <label className="form-check-label" htmlFor="shnight">{t('settings.shifts.overnight')}</label>
                </div>
              </div>
            )}

            {msg && <div className={`alert alert-${msg.type} py-2`}>{msg.text}</div>}
            <div className="d-flex gap-2">
              <button type="submit" className="btn btn-primary" disabled={busy || isDemo}>{t('common.save')}</button>
              {form.id && <button type="button" className="btn btn-outline-secondary" onClick={() => setForm(EMPTY)}>{t('common.cancel')}</button>}
            </div>
          </div>
        </form>
      </div>
      <div className="col-lg-7">
        <div className="card shadow-sm">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead><tr><th>{t('settings.shifts.name')}</th><th>{t('settings.shifts.type')}</th><th>{t('settings.shifts.schedule')}</th><th>{t('settings.shifts.employees')}</th><th>{t('settings.status')}</th><th /></tr></thead>
              <tbody>
                {shifts.length === 0 && <tr><td colSpan="6" className="text-muted">{t('settings.empty')}</td></tr>}
                {shifts.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}{s.overnight && <span className="badge text-bg-dark ms-1">{t('settings.shifts.night')}</span>}</td>
                    <td>{t(`settings.shifts.types.${s.type}`)}</td>
                    <td dir="ltr" className="text-end">{schedule(s)}</td>
                    <td>{employees.filter((e) => e.shiftId === s.id && e.status === 'active').length}</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td className="text-nowrap">
                      <button type="button" className="btn btn-sm btn-link" onClick={() => setForm(fromDoc(s))}>{t('settings.edit')}</button>
                      <button type="button" className="btn btn-sm btn-link text-secondary" disabled={isDemo} onClick={() => toggle(s)}>{t(s.status === 'inactive' ? 'settings.activate' : 'settings.deactivate')}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
