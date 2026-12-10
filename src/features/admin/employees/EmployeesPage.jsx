import { useMemo, useState } from 'react';
import { useSession } from '../../../app/SessionContext.jsx';
import { errorText, useCollection } from '../../../lib/data.js';
import { t } from '../../../lib/i18n.js';
import { WEEKDAYS } from '../../../domain/time.js';
import { ASSIGNABLE_ROLES, WORK_MODES, validateEmployee } from '../../../domain/employees.js';
import { cancelInvite, inviteEmployee, inviteLink, setEmployeeStatus, updateEmployee } from './employeesApi.js';

const EMPTY = {
  id: null, fullName: '', email: '', phone: '', departmentId: '', shiftId: '', workMode: 'office',
  siteIds: [], role: 'employee', customWeekend: false, weekendDays: [], joinDate: '',
};

const STATUS_CLASS = { invited: 'text-bg-warning', active: 'text-bg-success', suspended: 'text-bg-secondary', left: 'text-bg-dark' };

function InviteShare({ cid, email, name }) {
  const link = inviteLink(cid);
  const text = t('employees.share.message', { name, link, email });
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setCopied(false); }
  };
  return (
    <div className="alert alert-info">
      <p className="mb-2">{t('employees.share.intro', { email })}</p>
      <div className="input-group input-group-sm mb-2" dir="ltr">
        <input className="form-control" readOnly value={link} aria-label={t('employees.share.link')} />
        <button type="button" className="btn btn-outline-primary" onClick={copy}>{copied ? t('employees.share.copied') : t('employees.share.copy')}</button>
      </div>
      <div className="d-flex gap-2 flex-wrap">
        <a className="btn btn-sm btn-success" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">{t('employees.share.whatsapp')}</a>
        <a className="btn btn-sm btn-outline-secondary" href={`mailto:${email}?subject=${encodeURIComponent(t('employees.share.subject'))}&body=${encodeURIComponent(text)}`}>{t('employees.share.email')}</a>
      </div>
    </div>
  );
}

export default function EmployeesPage() {
  const { companyId: cid, company, user, isDemo, role: myRole } = useSession();
  const { items: employees, loading } = useCollection(cid, 'employees');
  const { items: members } = useCollection(cid, 'members');
  const { items: departments } = useCollection(cid, 'departments');
  const { items: shifts } = useCollection(cid, 'shifts');
  const { items: sites } = useCollection(cid, 'sites');

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState([]);
  const [msg, setMsg] = useState(null);
  const [shared, setShared] = useState(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState({ q: '', departmentId: '', status: 'current' });

  const memberOf = useMemo(() => {
    const map = {};
    for (const m of members) map[m.employeeId] = m;
    return map;
  }, [members]);
  const roleOf = (e) => memberOf[e.id]?.role ?? e.role ?? 'employee';
  const nameIn = (list, id) => list.find((x) => x.id === id)?.name ?? '—';

  const used = employees.filter((e) => e.status !== 'left').length;
  const max = company?.plan?.maxEmployees ?? 0;

  const visible = employees
    .filter((e) => (filter.status === 'current' ? e.status !== 'left' : e.status === filter.status))
    .filter((e) => !filter.departmentId || e.departmentId === filter.departmentId)
    .filter((e) => {
      const q = filter.q.trim().toLowerCase();
      return !q || [e.fullName, e.email, e.code, e.phone].some((v) => String(v ?? '').toLowerCase().includes(q));
    })
    .sort((a, b) => String(a.code).localeCompare(String(b.code)));

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const toggleIn = (key, value) => setForm((f) => ({
    ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value],
  }));

  const edit = (e) => {
    setMsg(null); setErrors([]); setShared(null);
    setForm({
      id: e.id, fullName: e.fullName ?? '', email: e.email ?? '', phone: e.phone ?? '',
      departmentId: e.departmentId ?? '', shiftId: e.shiftId ?? '', workMode: e.workMode ?? 'office',
      siteIds: e.siteIds ?? [], role: roleOf(e), customWeekend: !!e.weekendDays?.length,
      weekendDays: e.weekendDays ?? [], joinDate: e.joinDate ?? '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  async function save(ev) {
    ev.preventDefault();
    const isNew = !form.id;
    const errs = validateEmployee(form, { isNew, existingEmails: employees.map((e) => e.email) });
    setErrors(errs); setMsg(null); setShared(null);
    if (errs.length) return;
    setBusy(true);
    try {
      if (isNew) {
        await inviteEmployee(cid, form, user.uid);
        setShared({ email: form.email.trim().toLowerCase(), name: form.fullName.trim() });
      } else {
        const emp = employees.find((e) => e.id === form.id);
        await updateEmployee(cid, emp, memberOf[emp.id] ?? null, form, user.uid);
        setMsg({ type: 'success', text: t('settings.saved') });
      }
      setForm(EMPTY);
    } catch (err) { setMsg({ type: 'danger', text: errorText(err) }); } finally { setBusy(false); }
  }

  const act = async (fn, okText) => {
    setMsg(null);
    try { await fn(); if (okText) setMsg({ type: 'success', text: okText }); } catch (err) { setMsg({ type: 'danger', text: errorText(err) }); }
  };
  const changeStatus = (e, status) => act(() => setEmployeeStatus(cid, e, memberOf[e.id] ?? null, status, user.uid), t('settings.saved'));
  const cancel = (e) => {
    if (!window.confirm(t('employees.confirmCancel', { name: e.fullName }))) return;
    act(() => cancelInvite(cid, e, user.uid), t('employees.cancelled'));
  };

  const isOwnerRow = (e) => roleOf(e) === 'owner';
  const canEditRole = (e) => !isOwnerRow(e) && (myRole === 'owner' || roleOf(e) !== 'hr');
  const editing = form.id ? employees.find((e) => e.id === form.id) : null;
  const activeDepartments = departments.filter((d) => d.status !== 'inactive');
  const activeShifts = shifts.filter((s) => s.status !== 'inactive');
  const activeSites = sites.filter((s) => s.status !== 'inactive');

  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="h4 mb-0">{t('nav.employees')}</h1>
        <span className={`badge ${used >= max ? 'text-bg-danger' : 'text-bg-light border'}`}>{t('employees.seats', { used, max })}</span>
      </div>

      <div className="row g-3">
        <div className="col-lg-4">
          <form className="card shadow-sm" onSubmit={save} noValidate>
            <div className="card-body">
              <h2 className="h6 fw-bold">{form.id ? t('employees.editTitle', { name: editing?.fullName ?? '' }) : t('employees.add')}</h2>
              {!form.id && <p className="small text-muted">{t('employees.addHint')}</p>}

              <div className="mb-2">
                <label className="form-label" htmlFor="efull">{t('employees.fullName')}</label>
                <input id="efull" className="form-control" value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} />
              </div>
              <div className="mb-2">
                <label className="form-label" htmlFor="eemail">{t('auth.email')}</label>
                <input id="eemail" type="email" dir="ltr" className="form-control" value={form.email} disabled={!!form.id} onChange={(e) => set({ email: e.target.value })} />
                {form.id && <div className="form-text">{t('employees.emailLocked')}</div>}
              </div>
              <div className="mb-2">
                <label className="form-label" htmlFor="ephone">{t('employees.phone')}</label>
                <input id="ephone" dir="ltr" className="form-control" value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
              </div>
              <div className="row g-2 mb-2">
                <div className="col-6">
                  <label className="form-label" htmlFor="edept">{t('employees.department')}</label>
                  <select id="edept" className="form-select" value={form.departmentId} onChange={(e) => set({ departmentId: e.target.value })}>
                    <option value="">{t('settings.none')}</option>
                    {activeDepartments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div className="col-6">
                  <label className="form-label" htmlFor="eshift">{t('employees.shift')}</label>
                  <select id="eshift" className="form-select" value={form.shiftId} onChange={(e) => set({ shiftId: e.target.value })}>
                    <option value="">{t('settings.none')}</option>
                    {activeShifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="row g-2 mb-2">
                <div className="col-6">
                  <label className="form-label" htmlFor="emode">{t('employees.workMode')}</label>
                  <select id="emode" className="form-select" value={form.workMode} onChange={(e) => set({ workMode: e.target.value })}>
                    {WORK_MODES.map((m) => <option key={m} value={m}>{t(`employees.modes.${m}`)}</option>)}
                  </select>
                </div>
                <div className="col-6">
                  <label className="form-label" htmlFor="erole">{t('employees.role')}</label>
                  <select id="erole" className="form-select" value={form.role} disabled={editing ? !canEditRole(editing) : false} onChange={(e) => set({ role: e.target.value })}>
                    {form.role === 'owner' && <option value="owner">{t('roles.owner')}</option>}
                    {ASSIGNABLE_ROLES.filter((r) => r !== 'hr' || myRole === 'owner' || form.role === 'hr').map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-text mb-2">{t(`employees.modeHints.${form.workMode}`)}</div>
              {form.role === 'manager' && <div className="form-text mb-2">{t('employees.managerHint')}</div>}

              <fieldset className="mb-2">
                <legend className="form-label fs-6 mb-1">{t('employees.sites')}</legend>
                {activeSites.length === 0 && <div className="small text-muted">{t('employees.noSites')}</div>}
                {activeSites.map((s) => (
                  <div className="form-check form-check-inline" key={s.id}>
                    <input className="form-check-input" type="checkbox" id={`es-${s.id}`} checked={form.siteIds.includes(s.id)} onChange={() => toggleIn('siteIds', s.id)} />
                    <label className="form-check-label" htmlFor={`es-${s.id}`}>{s.name}</label>
                  </div>
                ))}
              </fieldset>

              <div className="form-check form-switch mb-1">
                <input className="form-check-input" type="checkbox" id="ewk" checked={form.customWeekend} onChange={(e) => set({ customWeekend: e.target.checked })} />
                <label className="form-check-label" htmlFor="ewk">{t('employees.customWeekend')}</label>
              </div>
              {form.customWeekend ? (
                <div className="mb-2">
                  {WEEKDAYS.map((d) => (
                    <div className="form-check form-check-inline" key={d}>
                      <input className="form-check-input" type="checkbox" id={`ewd-${d}`} checked={form.weekendDays.includes(d)} onChange={() => toggleIn('weekendDays', d)} />
                      <label className="form-check-label" htmlFor={`ewd-${d}`}>{t(`weekdays.${d}`)}</label>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="form-text mb-2">{t('employees.companyWeekend', { days: (company?.weekendDays ?? []).map((d) => t(`weekdays.${d}`)).join('، ') })}</div>
              )}

              <div className="mb-3">
                <label className="form-label" htmlFor="ejoin">{t('employees.joinDate')}</label>
                <input id="ejoin" type="date" className="form-control" value={form.joinDate} onChange={(e) => set({ joinDate: e.target.value })} />
              </div>

              {errors.length > 0 && (
                <div className="alert alert-danger py-2">
                  {errors.map((k) => <div key={k}>{t(`employees.errors.${k}`)}</div>)}
                </div>
              )}
              {msg && <div className={`alert alert-${msg.type} py-2`}>{msg.text}</div>}
              {shared && <InviteShare cid={cid} email={shared.email} name={shared.name} />}

              <div className="d-flex gap-2">
                <button type="submit" className="btn btn-primary" disabled={busy || isDemo}>{form.id ? t('common.save') : t('employees.sendInvite')}</button>
                {form.id && <button type="button" className="btn btn-outline-secondary" onClick={() => { setForm(EMPTY); setErrors([]); }}>{t('common.cancel')}</button>}
              </div>
            </div>
          </form>
        </div>

        <div className="col-lg-8">
          <div className="card shadow-sm">
            <div className="card-body border-bottom">
              <div className="row g-2">
                <div className="col-md-5">
                  <input className="form-control form-control-sm" placeholder={t('employees.search')} aria-label={t('employees.search')} value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
                </div>
                <div className="col-6 col-md-4">
                  <select className="form-select form-select-sm" aria-label={t('employees.department')} value={filter.departmentId} onChange={(e) => setFilter({ ...filter, departmentId: e.target.value })}>
                    <option value="">{t('employees.allDepartments')}</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div className="col-6 col-md-3">
                  <select className="form-select form-select-sm" aria-label={t('settings.status')} value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
                    <option value="current">{t('employees.filterCurrent')}</option>
                    {['invited', 'active', 'suspended', 'left'].map((s) => <option key={s} value={s}>{t(`employees.statuses.${s}`)}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>{t('employees.code')}</th><th>{t('employees.fullName')}</th><th>{t('employees.department')}</th>
                    <th>{t('employees.shift')}</th><th>{t('employees.role')}</th><th>{t('settings.status')}</th><th />
                  </tr>
                </thead>
                <tbody>
                  {loading && <tr><td colSpan="7" className="text-muted">{t('common.loading')}</td></tr>}
                  {!loading && visible.length === 0 && <tr><td colSpan="7" className="text-muted">{t('settings.empty')}</td></tr>}
                  {visible.map((e) => {
                    const missing = [!e.shiftId && t('employees.missing.shift'), e.workMode !== 'remote' && !(e.siteIds?.length) && t('employees.missing.site')].filter(Boolean);
                    return (
                      <tr key={e.id}>
                        <td dir="ltr" className="text-nowrap">{e.code}</td>
                        <td>
                          <div className="fw-semibold">{e.fullName}</div>
                          <div className="small text-muted" dir="ltr">{e.email}</div>
                          {missing.length > 0 && e.status !== 'left' && <div className="small text-danger">{t('employees.missing.label', { items: missing.join('، ') })}</div>}
                        </td>
                        <td>{nameIn(departments, e.departmentId)}</td>
                        <td>
                          {nameIn(shifts, e.shiftId)}
                          <div className="small text-muted">{t(`employees.modes.${e.workMode ?? 'office'}`)}</div>
                        </td>
                        <td>{t(`roles.${roleOf(e)}`)}</td>
                        <td><span className={`badge ${STATUS_CLASS[e.status] ?? 'text-bg-light'}`}>{t(`employees.statuses.${e.status}`)}</span></td>
                        <td className="text-nowrap">
                          <button type="button" className="btn btn-sm btn-link" onClick={() => edit(e)}>{t('settings.edit')}</button>
                          {!isDemo && e.status === 'invited' && (
                            <>
                              <button type="button" className="btn btn-sm btn-link" onClick={() => { setShared({ email: e.email, name: e.fullName }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>{t('employees.resend')}</button>
                              <button type="button" className="btn btn-sm btn-link text-danger" onClick={() => cancel(e)}>{t('employees.cancelInvite')}</button>
                            </>
                          )}
                          {!isDemo && !isOwnerRow(e) && e.uid && e.uid !== user?.uid && (
                            <>
                              {e.status === 'active' && <button type="button" className="btn btn-sm btn-link text-secondary" onClick={() => changeStatus(e, 'suspended')}>{t('employees.suspend')}</button>}
                              {e.status !== 'active' && <button type="button" className="btn btn-sm btn-link text-success" onClick={() => changeStatus(e, 'active')}>{t('settings.activate')}</button>}
                              {e.status !== 'left' && <button type="button" className="btn btn-sm btn-link text-danger" onClick={() => window.confirm(t('employees.confirmLeft', { name: e.fullName })) && changeStatus(e, 'left')}>{t('employees.markLeft')}</button>}
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
