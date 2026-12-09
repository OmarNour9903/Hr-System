import { useState } from 'react';
import { useSession } from '../../../app/SessionContext.jsx';
import { errorText, saveItem, useCollection } from '../../../lib/data.js';
import StatusBadge from '../../../components/StatusBadge.jsx';
import { t } from '../../../lib/i18n.js';

const EMPTY = { id: null, name: '', managerEmployeeId: '' };

export default function DepartmentsPage() {
  const { companyId: cid, user, isDemo } = useSession();
  const { items: departments } = useCollection(cid, 'departments');
  const { items: employees } = useCollection(cid, 'employees');
  const [form, setForm] = useState(EMPTY);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const activeEmployees = employees.filter((e) => e.status !== 'left');
  const nameOf = (id) => employees.find((e) => e.id === id)?.fullName ?? '—';
  const membersOf = (deptId) => employees.filter((e) => e.departmentId === deptId && e.status === 'active').length;

  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await saveItem(cid, 'departments', form.id, { name: form.name.trim(), managerEmployeeId: form.managerEmployeeId || null }, user.uid);
      setForm(EMPTY);
      setMsg({ type: 'success', text: t('settings.saved') });
    } catch (err) { setMsg({ type: 'danger', text: errorText(err) }); } finally { setBusy(false); }
  }

  const toggle = (d) => saveItem(cid, 'departments', d.id, { status: d.status === 'inactive' ? 'active' : 'inactive' }, user.uid)
    .catch((err) => setMsg({ type: 'danger', text: errorText(err) }));

  return (
    <div className="row g-3">
      <div className="col-lg-4">
        <form className="card shadow-sm" onSubmit={save}>
          <div className="card-body">
            <h2 className="h6 fw-bold">{form.id ? t('settings.edit') : t('settings.departments.add')}</h2>
            <div className="mb-3">
              <label className="form-label" htmlFor="dname">{t('settings.departments.name')}</label>
              <input id="dname" className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="dmgr">{t('settings.departments.manager')}</label>
              <select id="dmgr" className="form-select" value={form.managerEmployeeId} onChange={(e) => setForm({ ...form, managerEmployeeId: e.target.value })}>
                <option value="">{t('settings.none')}</option>
                {activeEmployees.map((emp) => <option key={emp.id} value={emp.id}>{emp.fullName}</option>)}
              </select>
              <div className="form-text">{t('settings.departments.managerHint')}</div>
            </div>
            {msg && <div className={`alert alert-${msg.type} py-2`}>{msg.text}</div>}
            <div className="d-flex gap-2">
              <button type="submit" className="btn btn-primary" disabled={busy || isDemo}>{t('common.save')}</button>
              {form.id && <button type="button" className="btn btn-outline-secondary" onClick={() => setForm(EMPTY)}>{t('common.cancel')}</button>}
            </div>
          </div>
        </form>
      </div>
      <div className="col-lg-8">
        <div className="card shadow-sm">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead><tr><th>{t('settings.departments.name')}</th><th>{t('settings.departments.manager')}</th><th>{t('settings.departments.members')}</th><th>{t('settings.status')}</th><th /></tr></thead>
              <tbody>
                {departments.length === 0 && <tr><td colSpan="5" className="text-muted">{t('settings.empty')}</td></tr>}
                {departments.map((d) => (
                  <tr key={d.id}>
                    <td>{d.name}</td>
                    <td>{nameOf(d.managerEmployeeId)}</td>
                    <td>{membersOf(d.id)}</td>
                    <td><StatusBadge status={d.status} /></td>
                    <td className="text-nowrap">
                      <button type="button" className="btn btn-sm btn-link" onClick={() => setForm({ id: d.id, name: d.name, managerEmployeeId: d.managerEmployeeId ?? '' })}>{t('settings.edit')}</button>
                      <button type="button" className="btn btn-sm btn-link text-secondary" disabled={isDemo} onClick={() => toggle(d)}>{t(d.status === 'inactive' ? 'settings.activate' : 'settings.deactivate')}</button>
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
