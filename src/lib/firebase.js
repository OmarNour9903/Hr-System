// Firebase initialisation. The web config is public by design (security lives in firestore.rules).
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyCfQ0MRcoU4ltbT0cLWGEFE8z5m_LW2ABE',
  authDomain: 'hr-system-60879.firebaseapp.com',
  projectId: 'hr-system-60879',
  storageBucket: 'hr-system-60879.firebasestorage.app',
  messagingSenderId: '924604667382',
  appId: '1:924604667382:web:b5a71499e12aefe727a3d7',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// `npm run dev` + `npm run emulators` -> everything stays local and free.
if (import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS !== 'false') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
