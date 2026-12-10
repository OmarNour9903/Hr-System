// Passwordless sign-in by email link (free on Spark; also verifies the email, which invites require).
import { isSignInWithEmailLink, sendSignInLinkToEmail, signInWithEmailLink } from 'firebase/auth';
import { auth } from './firebase.js';

const KEY = 'hr.emailForSignIn';

export const hasEmailLink = () => isSignInWithEmailLink(auth, window.location.href);

export const storedEmail = () => {
  try { return window.localStorage.getItem(KEY) ?? ''; } catch { return ''; }
};

export async function sendLoginLink(email, returnPath = '/login') {
  const clean = email.trim().toLowerCase();
  await sendSignInLinkToEmail(auth, clean, { url: `${window.location.origin}${returnPath}`, handleCodeInApp: true });
  try { window.localStorage.setItem(KEY, clean); } catch { /* private mode: user retypes the email */ }
}

export async function completeLoginLink(email) {
  const result = await signInWithEmailLink(auth, email.trim().toLowerCase(), window.location.href);
  try { window.localStorage.removeItem(KEY); } catch { /* ignore */ }
  window.history.replaceState(null, '', window.location.pathname);
  return result;
}
