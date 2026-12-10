// Who is signed in, which company they belong to, and their role.
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInAnonymously, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase.js';

export const DEMO_COMPANY_ID = 'demo';
const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null, companyId: null, member: null, company: null, platformAdmin: false });
  const [demoRole, setDemoRole] = useState('owner');

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) { setState({ loading: false, user: null, companyId: null, member: null, company: null, platformAdmin: false }); return; }
    try {
      if (user.isAnonymous) {
        const company = await getDoc(doc(db, 'companies', DEMO_COMPANY_ID));
        setState({ loading: false, user, companyId: DEMO_COMPANY_ID, member: null, company: company.data() ?? null, platformAdmin: false });
        return;
      }
      const [profile, admin] = await Promise.all([
        getDoc(doc(db, 'users', user.uid)),
        getDoc(doc(db, 'platformAdmins', user.uid)),
      ]);
      const companyId = profile.data()?.companyId ?? null;
      let member = null; let company = null;
      if (companyId) {
        const [m, c] = await Promise.all([
          getDoc(doc(db, 'companies', companyId, 'members', user.uid)),
          getDoc(doc(db, 'companies', companyId)),
        ]);
        member = m.exists() ? m.data() : null;
        company = c.exists() ? c.data() : null;
      }
      setState({ loading: false, user, companyId, member, company, platformAdmin: admin.exists() });
    } catch (error) {
      console.error('[session]', error);
      setState({ loading: false, user, companyId: null, member: null, company: null, platformAdmin: false, error });
    }
  }), []);

  const value = useMemo(() => {
    const isDemo = !!state.user?.isAnonymous;
    // A suspended / left member keeps the document but loses access.
    const role = isDemo ? demoRole : (state.member?.status === 'active' ? state.member.role : null);
    return {
      ...state,
      isDemo,
      role,
      setDemoRole,
      isAdmin: role === 'owner' || role === 'hr',
      startDemo: () => signInAnonymously(auth),
      logout: () => signOut(auth),
    };
  }, [state, demoRole]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
