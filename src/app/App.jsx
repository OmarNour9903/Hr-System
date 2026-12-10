import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SessionProvider, useSession } from './SessionContext.jsx';
import Layout from './Layout.jsx';
import LoginPage from '../features/auth/LoginPage.jsx';
import Placeholder from '../components/Placeholder.jsx';
import PunchPage from '../features/punch/PunchPage.jsx';
import SettingsLayout from '../features/admin/settings/SettingsLayout.jsx';
import SetupPage from '../features/platform/SetupPage.jsx';
import EmployeesPage from '../features/admin/employees/EmployeesPage.jsx';
import JoinPage from '../features/auth/JoinPage.jsx';
import { t } from '../lib/i18n.js';

// Which roles may open which page.
const ROLE_ACCESS = {
  employee: ['owner', 'hr', 'manager', 'employee'],
  manager: ['owner', 'hr', 'manager'],
  admin: ['owner', 'hr'],
};

function Guard({ allow, children }) {
  const { loading, user, role, platformAdmin } = useSession();
  if (loading) return <div className="p-5 text-center text-muted">{t('common.loading')}</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (allow === 'signedIn') return children;
  if (allow === 'platform') return platformAdmin ? children : <Navigate to="/" replace />;
  if (!role) return <Navigate to="/setup" replace />;
  return ROLE_ACCESS[allow].includes(role) ? children : <Navigate to="/" replace />;
}

function Home() {
  const { role } = useSession();
  if (!role) return <Navigate to="/setup" replace />;
  if (role === 'owner' || role === 'hr') return <Navigate to="/admin/today" replace />;
  return <Navigate to="/punch" replace />;
}

export default function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/join/:cid" element={<JoinPage />} />
          <Route element={<Layout />}>
            <Route index element={<Guard allow="signedIn"><Home /></Guard>} />
            <Route path="setup" element={<Guard allow="signedIn"><SetupPage /></Guard>} />
            <Route path="punch" element={<Guard allow="employee"><PunchPage /></Guard>} />
            <Route path="me" element={<Guard allow="employee"><Placeholder title={t('nav.myAttendance')} /></Guard>} />
            <Route path="team" element={<Guard allow="manager"><Placeholder title={t('nav.team')} /></Guard>} />
            <Route path="team/pending" element={<Guard allow="manager"><Placeholder title={t('nav.pending')} /></Guard>} />
            <Route path="admin/today" element={<Guard allow="admin"><Placeholder title={t('nav.home')} /></Guard>} />
            <Route path="admin/cases" element={<Guard allow="admin"><Placeholder title={t('nav.cases')} /></Guard>} />
            <Route path="admin/employees" element={<Guard allow="admin"><EmployeesPage /></Guard>} />
            <Route path="admin/settings/*" element={<Guard allow="admin"><SettingsLayout /></Guard>} />
            <Route path="platform/*" element={<Guard allow="platform"><Placeholder title={t('nav.platform')} /></Guard>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </SessionProvider>
  );
}
