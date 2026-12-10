import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '../../app/SessionContext.jsx';
import { errorText } from '../../lib/data.js';
import { t } from '../../lib/i18n.js';
import { PLATFORM_OWNER_EMAIL, becomePlatformAdmin, createCompany, seedDemo } from './provision.js';

function Step({ n, title, done, children }) {
  return (
    <section className={`card shadow-sm mb-3 ${done ? 'border-success' : ''}`}>
      <div className="card-body">
        <h2 className="h6 fw-bold d-flex align-items-center gap-2">
          <span className={`badge rounded-pill ${done ? 'text-bg-success' : 'text-bg-secondary'}`}>{done ? '✓' : n}</span>
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

export default function SetupPage() {
  const { user, isDemo, platformAdmin, companyId, company, role } = useSession();
  const [form, setForm] = useState({ name: 'CourseTopia', prefix: 'CT-', digits: 4, maxEmployees: 20, months: 12 });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const isOwnerEmail = user?.email?.toLowerCase() === PLATFORM_OWNER_EMAIL;
  const run = async (fn, successText, reload = true) => {
    setBusy(true); setMsg(null);
    try {
      await fn();
      setMsg({ type: 'success', text: successText });
      if (reload) setTimeout(() => window.location.reload(), 800);
    } catch (e) {
      setMsg({ type: 'danger', text: errorText(e) });
    } finally { setBusy(false); }
  };

  if (!user || isDemo) {
    return <div className="alert alert-info">{t('setup.needLogin')} <Link to="/login">{t('auth.login')}</Link></div>;
  }

  // Not the platform owner and not a member of any company.
  if (!isOwnerEmail && !platformAdmin) {
    return (
      <div className="alert alert-warning">
        <p className="mb-1">{t('auth.notMember')}</p>
        <p className="small mb-0">{user.email}</p>
      </div>
    );
  }

  return (
    <div className="row justify-content-center">
      <div className="col-lg-7">
        <h1 className="h4 mb-1">{t('setup.title')}</h1>
        <p className="text-muted">{t('setup.intro')}</p>
        {msg && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}

        <Step n={1} title={t('setup.step1')} done={platformAdmin}>
          {platformAdmin
            ? <p className="mb-0 text-success">{t('setup.step1Done', { email: user.email })}</p>
            : (
              <>
                <p className="small text-muted">{t('setup.step1Hint')}</p>
                <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => becomePlatformAdmin(user), t('setup.step1Done', { email: user.email }))}>
                  {t('setup.step1Button')}
                </button>
              </>
            )}
        </Step>

        <Step n={2} title={t('setup.step2')} done={!!companyId && role === 'owner'}>
          {companyId && role === 'owner' ? (
            <>
              <p className="text-success">{t('setup.step2Done', { name: company?.name ?? '' })}</p>
              <Link className="btn btn-outline-primary btn-sm" to="/admin/settings">{t('setup.goSettings')}</Link>
            </>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); run(() => createCompany(user, form), t('setup.step2Done', { name: form.name })); }}>
              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label" htmlFor="cn">{t('settings.company.name')}</label>
                  <input id="cn" className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="col-sm-6">
                  <label className="form-label" htmlFor="cp">{t('settings.company.codePrefix')}</label>
                  <input id="cp" className="form-control" dir="ltr" value={form.prefix} onChange={(e) => setForm({ ...form, prefix: e.target.value })} />
                </div>
                <div className="col-sm-6">
                  <label className="form-label" htmlFor="cd">{t('settings.company.codeDigits')}</label>
                  <input id="cd" type="number" min="1" max="8" className="form-control" value={form.digits} onChange={(e) => setForm({ ...form, digits: e.target.value })} />
                </div>
                <div className="col-sm-6">
                  <label className="form-label" htmlFor="cm">{t('setup.maxEmployees')}</label>
                  <input id="cm" type="number" min="1" className="form-control" value={form.maxEmployees} onChange={(e) => setForm({ ...form, maxEmployees: e.target.value })} />
                </div>
                <div className="col-sm-6">
                  <label className="form-label" htmlFor="cmo">{t('setup.months')}</label>
                  <input id="cmo" type="number" min="1" className="form-control" value={form.months} onChange={(e) => setForm({ ...form, months: e.target.value })} />
                </div>
              </div>
              <button type="submit" className="btn btn-primary mt-3" disabled={busy || !platformAdmin}>{t('setup.step2Button')}</button>
              {!platformAdmin && <p className="small text-muted mt-2 mb-0">{t('setup.needStep1')}</p>}
            </form>
          )}
        </Step>

        <Step n={3} title={t('setup.step3')} done={false}>
          <p className="small text-muted">{t('setup.step3Hint')}</p>
          <button type="button" className="btn btn-outline-primary" disabled={busy || !platformAdmin} onClick={() => run(seedDemo, t('setup.step3Done'), false)}>
            {t('setup.step3Button')}
          </button>
        </Step>
      </div>
    </div>
  );
}
