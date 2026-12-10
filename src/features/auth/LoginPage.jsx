import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../../lib/firebase.js';
import { useSession } from '../../app/SessionContext.jsx';
import { t } from '../../lib/i18n.js';
import EmailLinkForm, { authErrorText } from './EmailLinkForm.jsx';

export default function LoginPage() {
  const { user, loading, startDemo } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

  const run = async (fn) => {
    setBusy(true); setError(''); setInfo('');
    try { await fn(); } catch (e) { setError(authErrorText(e)); } finally { setBusy(false); }
  };

  return (
    <div className="login-page d-flex align-items-center justify-content-center py-5">
      <div className="card shadow-sm login-card">
        <div className="card-body p-4">
          <h1 className="h4 fw-bold mb-1">{t('app.name')}</h1>
          <p className="text-muted mb-4">{t('app.tagline')}</p>

          <form onSubmit={(e) => { e.preventDefault(); run(() => signInWithEmailAndPassword(auth, email.trim(), password)); }}>
            <div className="mb-3">
              <label className="form-label" htmlFor="email">{t('auth.email')}</label>
              <input id="email" type="email" className="form-control" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="password">{t('auth.password')}</label>
              <input id="password" type="password" className="form-control" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <div className="alert alert-danger py-2">{error}</div>}
            {info && <div className="alert alert-info py-2">{info}</div>}
            <button type="submit" className="btn btn-primary w-100" disabled={busy}>{t('auth.login')}</button>
          </form>

          <button type="button" className="btn btn-link px-0 mt-2" disabled={busy || !email}
            onClick={() => run(async () => { await sendPasswordResetEmail(auth, email.trim()); setInfo(t('auth.checkEmail')); })}>
            {t('auth.forgot')}
          </button>

          <hr />
          <EmailLinkForm returnPath="/login" initialEmail={email} />
          <hr />
          <button type="button" className="btn btn-outline-secondary w-100 mb-2" disabled={busy}
            onClick={() => run(() => signInWithPopup(auth, new GoogleAuthProvider()))}>
            {t('auth.google')}
          </button>
          <button type="button" className="btn btn-outline-primary w-100" disabled={busy} onClick={() => run(startDemo)}>
            {t('auth.tryDemo')}
          </button>
        </div>
      </div>
    </div>
  );
}
