import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { t } from '../../../lib/i18n.js';
import CompanySettings from './CompanySettings.jsx';
import DepartmentsPage from './DepartmentsPage.jsx';
import SitesPage from './SitesPage.jsx';
import ShiftsPage from './ShiftsPage.jsx';
import RulesPage from './RulesPage.jsx';

const TABS = [
  { to: 'company', label: 'settings.tabs.company' },
  { to: 'departments', label: 'settings.tabs.departments' },
  { to: 'sites', label: 'settings.tabs.sites' },
  { to: 'shifts', label: 'settings.tabs.shifts' },
  { to: 'rules', label: 'settings.tabs.rules' },
];

export default function SettingsLayout() {
  return (
    <>
      <h1 className="h4 mb-3">{t('nav.settings')}</h1>
      <ul className="nav nav-tabs mb-3">
        {TABS.map((tab) => (
          <li className="nav-item" key={tab.to}>
            <NavLink className="nav-link" to={tab.to}>{t(tab.label)}</NavLink>
          </li>
        ))}
      </ul>
      <Routes>
        <Route index element={<Navigate to="company" replace />} />
        <Route path="company" element={<CompanySettings />} />
        <Route path="departments" element={<DepartmentsPage />} />
        <Route path="sites" element={<SitesPage />} />
        <Route path="shifts" element={<ShiftsPage />} />
        <Route path="rules" element={<RulesPage />} />
      </Routes>
    </>
  );
}
