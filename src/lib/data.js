// Firestore access for one company. Screens use these helpers instead of raw paths.
import { useEffect, useState } from 'react';
import {
  addDoc, collection, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, updateDoc,
} from 'firebase/firestore';
import { db } from './firebase.js';

export const companyRef = (cid) => doc(db, 'companies', cid);
export const col = (cid, name) => collection(db, 'companies', cid, name);
export const docRef = (cid, name, id) => doc(db, 'companies', cid, name, id);

/** Live list of a company sub-collection. `constraints` = Firestore where/orderBy clauses. */
export function useCollection(cid, name, constraints = [], deps = []) {
  const [state, setState] = useState({ items: [], loading: true, error: null });
  useEffect(() => {
    if (!cid) { setState({ items: [], loading: false, error: null }); return undefined; }
    setState((s) => ({ ...s, loading: true }));
    return onSnapshot(
      query(col(cid, name), ...constraints),
      (snap) => setState({ items: snap.docs.map((d) => ({ id: d.id, ...d.data() })), loading: false, error: null }),
      (error) => { console.error(`[${name}]`, error); setState({ items: [], loading: false, error }); },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cid, name, ...deps]);
  return state;
}

/** Live single document. */
export function useDoc(ref, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  useEffect(() => {
    if (!ref) { setState({ data: null, loading: false, error: null }); return undefined; }
    return onSnapshot(
      ref,
      (snap) => setState({ data: snap.exists() ? { id: snap.id, ...snap.data() } : null, loading: false, error: null }),
      (error) => { console.error('[doc]', error); setState({ data: null, loading: false, error }); },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

/** Append-only audit entry; never blocks the main action if it fails. */
export async function audit(cid, actorUid, action, target, extra = {}) {
  try {
    await addDoc(col(cid, 'auditLog'), { actorUid, action, target, ...extra, at: serverTimestamp() });
  } catch (e) {
    console.warn('[audit]', e);
  }
}

/** Create (id = null) or update a settings document, with audit trail. */
export async function saveItem(cid, name, id, data, actorUid) {
  const payload = { ...data, updatedAt: serverTimestamp() };
  if (id) {
    await updateDoc(docRef(cid, name, id), payload);
    await audit(cid, actorUid, `${name}.update`, `${name}/${id}`);
    return id;
  }
  const ref = await addDoc(col(cid, name), { ...payload, status: data.status ?? 'active', createdAt: serverTimestamp() });
  await audit(cid, actorUid, `${name}.create`, `${name}/${ref.id}`);
  return ref.id;
}

export async function setItem(cid, name, id, data, actorUid) {
  await setDoc(docRef(cid, name, id), { ...data, updatedAt: serverTimestamp() }, { merge: true });
  await audit(cid, actorUid, `${name}.set`, `${name}/${id}`);
}

export async function getItem(cid, name, id) {
  const snap = await getDoc(docRef(cid, name, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/** Friendly message for common Firebase errors. */
export function errorText(e) {
  const code = e?.code ?? '';
  if (code.includes('permission-denied')) return 'مفيش صلاحية للعملية دي (أو الاشتراك منتهي).';
  if (code.includes('unavailable')) return 'مفيش اتصال بالإنترنت. جرّب تاني.';
  return e?.message ?? String(e);
}
