import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { getDoc } from 'firebase/firestore';
import { auth } from '../../lib/firebase.js';
import { docRef, errorText } from '../../lib/data.js';
import { useSession } from '../../app/SessionContext.jsx';
import { t } from '../../lib/i18n.js';
import { acceptInvite } from '../admin/employees/employeesApi.js';
import EmailLinkForm from './EmailLinkForm.jsx';

/** /join/:cid — the link the admin shares with a new employee. */
export default function JoinPage() {
  const { cid } = useParams();
  const { loading, user, companyId } = useSession();
  const [invite, setInvite] = useState({ loading: true, data: null });
  const [state, setState] = useState({ busy: false, error: '' });

  const signedIn = user && !user.isAnonymous;
  const email = user?.email?.toLowerCase() ?? '';

  useEffect(() => {
    if (!signedIn) { setInvite({ loading: false, data: null }); return; }
    setInvite({ loading: true, data: null });
    getDoc(docRef(cid, 'invites', email))
      .then((snap) => setInvite({ loading: false, data: snap.exists() ? snap.data() : null }))
      .catch(() => setInvite({ loading: false, data: null }));
  }, [cid, email, signedIn]);

  const run = async (fn) => {
    setState({ busy: true, error: '' });
    try { await fn(); } catch (e) { setState({ busy: false, error: errorText(e) }); return; }
    setState({ busy: false, error: '' });
  };

  const google = () => run(async () => {
    if (user?.isAnonymous) await signOut(auth);
    await signInWithPopup(auth, new GoogleAuthProvider());
  });

  const accept = () => run(async () => {
    await acceptInvite(cid, user, invite.data);
    window.location.assign('/');
  });

  let body;
  if (loading || (signedIn && invite.loading)) {
    body = <p className="text-muted">{t('common.loading')}</p>;
  } else if (!signedIn) {
    body = (
      <>
        <p>{t('join.intro')}</p>
        <button type="button" className="btn btn-outline-secondary w-100 mb-3" disabled={state.busy} onClick={google}>{t('auth.google')}</button>
        <EmailLinkForm returnPath={`/join/${cid}`} />
      </>
    );
  } else if (companyId === cid || invite.data?.acceptedUid === user.uid) {
    body = (
      <>
        <div className="alert alert-success">{t('join.already')}</div>
        <Link className="btn btn-primary w-100" to="/">{t('join.open')}</Link>
      </>
    );
  } else if (!invite.data) {
    body = (
      <>
        <div className="alert alert-warning">{t('join.noInvite', { email })}</div>
        <button type="button" className="btn btn-outline-secondary w-100" onClick={() => signOut(auth)}>{t('join.otherAccount')}</button>
      </>
    );
  } else if (!user.emailVerified) {
    body = <div className="alert alert-warning">{t('auth.verifyEmail')}</div>;
  } else {
    body = (
      <>
        <p className="mb-1">{t('join.invitedTo')}</p>
        <p className="h5 fw-bold">{invite.data.companyName}</p>
        <p className="text-muted">{t('join.as', { role: t(`roles.${invite.data.role}`), email })}</p>
        <button type="button" className="btn btn-primary w-100 mb-2" disabled={state.busy} onClick={accept}>{t('join.accept')}</button>
        <button type="button" className="btn btn-link w-100" onClick={() => signOut(auth)}>{t('join.otherAccount')}</button>
      </>
    );
  }

  return (
    <div className="login-page d-flex align-items-center justify-content-center py-5">
      <div className="card shadow-sm login-card">
        <div className="card-body p-4">
          <h1 className="h4 fw-bold mb-3">{t('join.title')}</h1>
          {state.error && <div className="alert alert-danger py-2">{state.error}</div>}
          {body}
        </div>
      </div>
    </div>
  );
}
