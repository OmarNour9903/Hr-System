import { NavLink, Outlet } from 'react-router-dom';
import { useSession } from './SessionContext.jsx';
import { t } from '../lib/i18n.js';

const LINKS = [
  { to: '/punch', label: 'nav.punch', roles: ['owner', 'hr', 'manager', 'employee'] },
  { to: '/me', label: 'nav.myAttendance', roles: ['owner', 'hr', 'manager', 'employee'] },
  { to: '/team', label: 'nav.team', roles: ['manager'] },
  { to: '/team/pending', label: 'nav.pending', roles: ['manager'] },
  { to: '/admin/today', label: 'nav.home', roles: ['owner', 'hr'] },
  { to: '/admin/cases', label: 'nav.cases', roles: ['owner', 'hr'] },
  { to: '/admin/employees', label: 'nav.employees', roles: ['owner', 'hr'] },
  { to: '/admin/settings', label: 'nav.settings', roles: ['owner', 'hr'] },
];

export default function Layout() {
  const { user, role, platformAdmin, isDemo, setDemoRole, logout, company } = useSession();
  const links = LINKS.filter((l) => role && l.roles.includes(role));

  return (
    <div className="app-shell">
      {isDemo && (
        <div className="demo-bar d-flex flex-wrap align-items-center gap-2 px-3 py-2">
          <span className="fw-semibold">{t('common.demoReadOnly')}</span>
          {['employee', 'manager', 'owner'].map((r) => (
            <button key={r} type="button" className={`btn btn-sm ${role === r ? 'btn-light' : 'btn-outline-light'}`} onClick={() => setDemoRole(r)}>
              {t(`roles.${r}`)}
            </button>
          ))}
        </div>
      )}
      <nav className="navbar navbar-expand-md navbar-dark app-navbar px-3">
        <span className="navbar-brand fw-bold">{company?.name ?? t('app.name')}</span>
        <button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-label="menu">
          <span className="navbar-toggler-icon" />
        </button>
        <div className="collapse navbar-collapse" id="mainNav">
          <ul className="navbar-nav me-auto">
            {links.map((l) => (
              <li className="nav-item" key={l.to}>
                <NavLink className="nav-link" to={l.to}>{t(l.label)}</NavLink>
              </li>
            ))}
            {platformAdmin && <li className="nav-item"><NavLink className="nav-link" to="/platform">{t('nav.platform')}</NavLink></li>}
          </ul>
          {user && (
            <div className="d-flex align-items-center gap-2 text-white-50 small">
              {role && <span className="badge text-bg-light">{t(`roles.${role}`)}</span>}
              <button type="button" className="btn btn-sm btn-outline-light" onClick={logout}>{t('nav.logout')}</button>
            </div>
          )}
        </div>
      </nav>
      <main className="container py-4">
        <Outlet />
      </main>
    </div>
  );
}
