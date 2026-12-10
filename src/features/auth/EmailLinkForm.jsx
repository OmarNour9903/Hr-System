import { useEffect, useState } from 'react';
import { completeLoginLink, hasEmailLink, sendLoginLink, storedEmail } from '../../lib/emailLink.js';
import { t } from '../../lib/i18n.js';

export function authErrorText(e) {
  const key = `auth.errors.${e?.code}`;
  const text = t(key);
  return text === key ? (e?.code ?? e?.message ?? String(e)) : text;
}

/** "Send me a sign-in link" + finishing the sign-in when the page is opened from that link. */
export default function EmailLinkForm({ returnPath, initialEmail = '' }) {
  const fromLink = hasEmailLink();
  const [email, setEmail] = useState(initialEmail || storedEmail());
  const [state, setState] = useState({ busy: false, error: '', info: '' });

  const run = async (fn, info = '') => {
    setState({ busy: true, error: '', info: '' });
    try { await fn(); setState({ busy: false, error: '', info }); } catch (e) { setState({ busy: false, error: authErrorText(e), info: '' }); }
  };

  // Opened from the email on the same device: finish automatically.
  useEffect(() => {
    if (fromLink && storedEmail()) run(() => completeLoginLink(storedEmail()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <form onSubmit={(e) => { e.preventDefault(); run(fromLink ? () => completeLoginLink(email) : () => sendLoginLink(email, returnPath), fromLink ? '' : t('auth.checkEmail')); }}>
      <label className="form-label" htmlFor="linkEmail">{fromLink ? t('auth.confirmEmail') : t('auth.email')}</label>
      <input id="linkEmail" type="email" dir="ltr" className="form-control mb-2" value={email} onChange={(e) => setEmail(e.target.value)} required />
      {state.error && <div className="alert alert-danger py-2">{state.error}</div>}
      {state.info && <div className="alert alert-info py-2">{state.info}</div>}
      <button type="submit" className="btn btn-outline-primary w-100" disabled={state.busy || !email}>
        {fromLink ? t('auth.finishLink') : t('auth.sendLink')}
      </button>
    </form>
  );
}
