import { useEffect, useState } from 'react';
import { serverTimestamp, updateDoc } from 'firebase/firestore';
import { useSession } from '../../../app/SessionContext.jsx';
import { audit, companyRef, errorText } from '../../../lib/data.js';
import { WEEKDAYS } from '../../../domain/time.js';
import { formatCode } from '../../../domain/calendar.js';
import { t } from '../../../lib/i18n.js';

export default function CompanySettings() {
  const { companyId: cid, company, user, isDemo } = useSession();
  const [form, setForm] = useState({ name: '', weekendDays: ['fri'], prefix: '', digits: 4 });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!company) return;
    setForm({
      name: company.name ?? '',
      weekendDays: company.weekendDays ?? ['fri'],
      prefix: company.codeFormat?.prefix ?? '',
      digits: company.codeFormat?.digits ?? 4,
    });
  }, [company]);

  const toggleDay = (d) => setForm((f) => ({
    ...f,
    weekendDays: f.weekendDays.includes(d) ? f.weekendDays.filter((x) => x !== d) : [...f.weekendDays, d],
  }));

  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await updateDoc(companyRef(cid), {
        name: form.name.trim(),
        weekendDays: form.weekendDays,
        'codeFormat.prefix': form.prefix.trim(),
        'codeFormat.digits': Number(form.digits),
        updatedAt: serverTimestamp(),
      });
      await audit(cid, user.uid, 'company.update', `companies/${cid}`);
      setMsg({ type: 'success', text: t('settings.saved') });
    } catch (err) {
      setMsg({ type: 'danger', text: errorText(err) });
    } finally { setBusy(false); }
  }

  return (
    <form className="card shadow-sm" onSubmit={save}>
      <div className="card-body">
        <div className="mb-3">
          <label className="form-label" htmlFor="cname">{t('settings.company.name')}</label>
          <input id="cname" className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </div>

        <fieldset className="mb-3">
          <legend className="form-label fs-6">{t('settings.company.weekend')}</legend>
          <div className="d-flex flex-wrap gap-3">
            {WEEKDAYS.map((d) => (
              <div className="form-check" key={d}>
                <input id={`wd-${d}`} type="checkbox" className="form-check-input" checked={form.weekendDays.includes(d)} onChange={() => toggleDay(d)} />
                <label className="form-check-label" htmlFor={`wd-${d}`}>{t(`weekdays.${d}`)}</label>
              </div>
            ))}
          </div>
          <div className="form-text">{t('settings.company.weekendHint')}</div>
        </fieldset>

        <div className="row g-3 mb-3">
          <div className="col-sm-6">
            <label className="form-label" htmlFor="prefix">{t('settings.company.codePrefix')}</label>
            <input id="prefix" className="form-control" dir="ltr" value={form.prefix} onChange={(e) => setForm({ ...form, prefix: e.target.value })} />
          </div>
          <div className="col-sm-6">
            <label className="form-label" htmlFor="digits">{t('settings.company.codeDigits')}</label>
            <input id="digits" type="number" min="1" max="8" className="form-control" value={form.digits} onChange={(e) => setForm({ ...form, digits: e.target.value })} />
          </div>
          <div className="col-12 form-text">{t('settings.company.codeExample', { code: formatCode({ prefix: form.prefix, digits: Number(form.digits) || 1 }, 1) })}</div>
        </div>

        <p className="small text-muted">{t('settings.company.timezone')}: <span dir="ltr">{company?.timezone ?? 'Africa/Cairo'}</span></p>
        {msg && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}
        <button type="submit" className="btn btn-primary" disabled={busy || isDemo}>{t('common.save')}</button>
      </div>
    </form>
  );
}
