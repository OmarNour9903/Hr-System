// Firebase initialisation. The web config is public by design (security lives in firestore.rules).
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBKJ2ncDLkr_uF2ag9BXkioPDob7wHr1m0',
  authDomain: 'hr-system-82572.firebaseapp.com',
  projectId: 'hr-system-82572',
  storageBucket: 'hr-system-82572.firebasestorage.app',
  messagingSenderId: '731699557913',
  appId: '1:731699557913:web:37bd521e8847b4831a5c88',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// `npm run dev` + `npm run emulators` -> everything stays local and free.
if (import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS !== 'false') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
