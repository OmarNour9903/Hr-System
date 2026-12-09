import { useEffect, useMemo, useState } from 'react';
import { addDoc, serverTimestamp, where } from 'firebase/firestore';
import { useSession } from '../../app/SessionContext.jsx';
import { col, docRef, errorText, useCollection, useDoc } from '../../lib/data.js';
import { getPosition } from '../../lib/geolocation.js';
import { checkPosition } from '../../domain/geo.js';
import { evaluateDay, workDateFor } from '../../domain/shifts.js';
import { DEFAULT_TZ } from '../../domain/time.js';
import { t } from '../../lib/i18n.js';
import LocationMismatch from './LocationMismatch.jsx';

const SHIFT_FIELDS = ['name', 'type', 'start', 'end', 'latestStart', 'requiredMinutes', 'graceLateMin', 'graceEarlyMin', 'windowBeforeMin', 'windowAfterMin', 'overnight'];
const snapshotOf = (shift) => (shift ? Object.fromEntries(SHIFT_FIELDS.map((k) => [k, shift[k] ?? null])) : null);
const toDate = (ts) => (ts?.toDate ? ts.toDate() : ts instanceof Date ? ts : null);

function useClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(id); }, []);
  return now;
}

export default function PunchPage() {
  const { companyId: cid, user, member, isDemo, company } = useSession();
  const tz = company?.timezone ?? DEFAULT_TZ;
  const now = useClock();
  const employeeId = member?.employeeId ?? null;

  const { data: employee, loading } = useDoc(employeeId ? docRef(cid, 'employees', employeeId) : null, [cid, employeeId]);
  const { data: shift } = useDoc(employee?.shiftId ? docRef(cid, 'shifts', employee.shiftId) : null, [cid, employee?.shiftId]);
  const { items: allSites } = useCollection(cid, 'sites');
  const sites = useMemo(
    () => allSites.filter((s) => s.status !== 'inactive' && (employee?.siteIds ?? []).includes(s.id)),
    [allSites, employee?.siteIds],
  );

  const workDate = workDateFor(now, shift, tz);
  const { items: todays } = useCollection(
    cid, 'punches',
    user && !isDemo ? [where('uid', '==', user.uid), where('workDate', '==', workDate)] : [where('uid', '==', '__none__')],
    [user?.uid, workDate, isDemo],
  );
  const punches = useMemo(
    () => [...todays].sort((a, b) => (toDate(a.at)?.getTime() ?? Date.now()) - (toDate(b.at)?.getTime() ?? Date.now())),
    [todays],
  );

  const [busy, setBusy] = useState(false);
  const [mismatch, setMismatch] = useState(null); // { check, geoError, position }
  const [message, setMessage] = useState(null); // { type, text }

  const fmtTime = (d) => (d ? new Intl.DateTimeFormat('ar-EG', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(d) : '--:--');

  if (isDemo) return <div className="alert alert-info">{t('common.demoReadOnly')}</div>;
  if (loading) return <p className="text-muted">{t('common.loading')}</p>;
  if (!employee) return <div className="alert alert-warning">{t('punch.noEmployee')}</div>;
  if (employee.status !== 'active') return <div className="alert alert-danger">{t('punch.inactive')}</div>;

  const firstIn = punches.find((p) => p.kind === 'in');
  const lastOut = [...punches].reverse().find((p) => p.kind === 'out');
  const nextKind = punches.length && punches[punches.length - 1].kind === 'in' ? 'out' : 'in';
  const canRemoteDirectly = ['hybrid', 'remote'].includes(employee.workMode);
  const dayIsRemote = firstIn?.mode === 'remote';
  const evaluation = firstIn && shift
    ? evaluateDay({ shift: firstIn.shiftSnapshot ?? shift, workDate, checkIn: toDate(firstIn.at) ?? now, checkOut: lastOut ? toDate(lastOut.at) : null, now, tz })
    : null;

  async function submit(mode, remoteStatus, position = null, check = null) {
    setBusy(true); setMessage(null);
    try {
      await addDoc(col(cid, 'punches'), {
        employeeId: employee.id,
        uid: user.uid,
        departmentId: employee.departmentId ?? null,
        kind: nextKind,
        at: serverTimestamp(),
        workDate,
        mode,
        siteId: check?.siteId ?? null,
        distanceM: check?.distance ?? null,
        location: position ? { lat: position.lat, lng: position.lng, accuracy: position.accuracy } : null,
        remoteStatus,
        shiftSnapshot: snapshotOf(shift),
        clientAt: new Date(),
      });
      setMismatch(null);
      setMessage({ type: 'success', text: t(nextKind === 'in' ? 'punch.doneIn' : 'punch.doneOut') + (remoteStatus === 'pending' ? ` — ${t('punch.pendingApproval')}` : '') });
    } catch (e) {
      setMessage({ type: 'danger', text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  const remoteStatusFor = () => (canRemoteDirectly ? 'auto' : 'pending');

  async function handlePunch() {
    if (employee.workMode === 'remote' || (nextKind === 'out' && dayIsRemote)) {
      await submit('remote', remoteStatusFor());
      return;
    }
    setBusy(true); setMessage(null); setMismatch(null);
    let position = null;
    try {
      position = await getPosition();
      const check = checkPosition(position, sites);
      if (check.ok) { setBusy(false); await submit('office', null, position, check); return; }
      setMismatch({ check: { ...check, accuracy: position.accuracy }, position });
    } catch (e) {
      setMismatch({ geoError: e.reason ?? 'unavailable', position });
    }
    setBusy(false);
  }

  const nearSite = mismatch?.check?.siteId ? sites.find((s) => s.id === mismatch.check.siteId) : null;

  return (
    <div className="row justify-content-center">
      <div className="col-lg-7">
        <section className="card shadow-sm mb-3">
          <div className="card-body">
            <div className="d-flex justify-content-between align-items-start mb-3">
              <div>
                <p className="text-muted small mb-1">{t('punch.yourShift')}</p>
                <h1 className="h5 mb-0">{shift?.name ?? t('punch.noShift')}</h1>
                {shift && shift.type !== 'free' && <p className="small text-muted mb-0" dir="ltr">{shift.start} – {shift.end}</p>}
              </div>
              <div className="text-end">
                <p className="display-6 mb-0">{fmtTime(now)}</p>
                <p className="small text-muted mb-0">{t('punch.serverTimeNote')}</p>
              </div>
            </div>

            <button type="button" className={`btn btn-lg w-100 punch-btn ${nextKind === 'in' ? 'btn-success' : 'btn-danger'}`} disabled={busy} onClick={handlePunch}>
              {busy ? t('punch.locating') : t(nextKind === 'in' ? 'punch.checkIn' : 'punch.checkOut')}
            </button>

            {message && <div className={`alert alert-${message.type} mt-3 mb-0`}>{message.text}</div>}
          </div>
        </section>

        {mismatch && (
          <LocationMismatch
            check={mismatch.check}
            geoError={mismatch.geoError}
            siteName={nearSite?.name}
            canRemoteDirectly={canRemoteDirectly}
            busy={busy}
            onRetry={handlePunch}
            onRemote={() => submit('remote', remoteStatusFor(), mismatch.position, mismatch.check)}
          />
        )}

        <section className="card shadow-sm">
          <div className="card-body">
            <h2 className="h6 fw-bold">{t('punch.today')}</h2>
            {evaluation && (
              <div className="d-flex flex-wrap gap-2 mb-2">
                {evaluation.lateMinutes > 0 && (
                  <span className={`badge ${evaluation.lateCounted ? 'text-bg-danger' : 'text-bg-warning'}`}>{t('status.lateBy', { minutes: evaluation.lateMinutes })}</span>
                )}
                {evaluation.earlyCounted && <span className="badge text-bg-danger">{t('status.early')} {evaluation.earlyMinutes}</span>}
                {dayIsRemote && <span className="badge text-bg-info">{t('status.remote')}{firstIn.remoteStatus === 'pending' ? ` — ${t('punch.pendingApproval')}` : ''}</span>}
              </div>
            )}
            {punches.length === 0 ? (
              <p className="text-muted mb-0">{t('punch.noPunches')}</p>
            ) : (
              <ul className="list-group list-group-flush">
                {punches.map((p) => (
                  <li key={p.id} className="list-group-item d-flex justify-content-between px-0">
                    <span>{t(p.kind === 'in' ? 'punch.checkIn' : 'punch.checkOut')} · {t(p.mode === 'remote' ? 'punch.remote' : 'punch.office')}</span>
                    <span dir="ltr">{fmtTime(toDate(p.at))}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
