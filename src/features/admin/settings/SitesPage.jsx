import { useState } from 'react';
import { useSession } from '../../../app/SessionContext.jsx';
import { errorText, saveItem, useCollection } from '../../../lib/data.js';
import { getPosition } from '../../../lib/geolocation.js';
import { mapsEmbedUrl, parseLocationInput } from '../../../domain/geo.js';
import StatusBadge from '../../../components/StatusBadge.jsx';
import { t } from '../../../lib/i18n.js';

const RADII = [50, 150, 300, 500];
const EMPTY = { id: null, name: '', locationText: '', lat: null, lng: null, radiusM: 150 };

export default function SitesPage() {
  const { companyId: cid, user, isDemo } = useSession();
  const { items: sites } = useCollection(cid, 'sites');
  const [form, setForm] = useState(EMPTY);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  function applyText(text) {
    const parsed = parseLocationInput(text);
    if (parsed.error) {
      setForm((f) => ({ ...f, locationText: text, lat: null, lng: null }));
      if (text.trim()) setMsg({ type: 'warning', text: t(`settings.sites.parse.${parsed.error}`) });
      return;
    }
    setMsg(null);
    setForm((f) => ({ ...f, locationText: text, lat: parsed.lat, lng: parsed.lng }));
  }

  async function useMyLocation() {
    setBusy(true); setMsg(null);
    try {
      const pos = await getPosition();
      setForm((f) => ({ ...f, lat: pos.lat, lng: pos.lng, locationText: `${pos.lat.toFixed(6)}, ${pos.lng.toFixed(6)}` }));
      if (pos.accuracy > 50) setMsg({ type: 'warning', text: t('punch.accuracy', { accuracy: pos.accuracy }) });
    } catch (e) {
      setMsg({ type: 'danger', text: t(`punch.geoErrors.${e.reason ?? 'unavailable'}`) });
    } finally { setBusy(false); }
  }

  async function save(e) {
    e.preventDefault();
    if (form.lat == null) { setMsg({ type: 'danger', text: t('settings.sites.needLocation') }); return; }
    setBusy(true); setMsg(null);
    try {
      await saveItem(cid, 'sites', form.id, { name: form.name.trim(), lat: form.lat, lng: form.lng, radiusM: Number(form.radiusM) }, user.uid);
      setForm(EMPTY);
      setMsg({ type: 'success', text: t('settings.saved') });
    } catch (err) { setMsg({ type: 'danger', text: errorText(err) }); } finally { setBusy(false); }
  }

  const toggle = (s) => saveItem(cid, 'sites', s.id, { status: s.status === 'inactive' ? 'active' : 'inactive' }, user.uid)
    .catch((err) => setMsg({ type: 'danger', text: errorText(err) }));

  return (
    <div className="row g-3">
      <div className="col-lg-5">
        <form className="card shadow-sm" onSubmit={save}>
          <div className="card-body">
            <h2 className="h6 fw-bold">{form.id ? t('settings.edit') : t('settings.sites.add')}</h2>
            <div className="mb-3">
              <label className="form-label" htmlFor="sname">{t('settings.sites.name')}</label>
              <input id="sname" className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="mb-2">
              <label className="form-label" htmlFor="sloc">{t('settings.sites.location')}</label>
              <input id="sloc" className="form-control" dir="ltr" placeholder="30.0444, 31.2357" value={form.locationText} onChange={(e) => applyText(e.target.value)} />
              <div className="form-text">{t('settings.sites.locationHint')}</div>
            </div>
            <button type="button" className="btn btn-sm btn-outline-primary mb-3" disabled={busy} onClick={useMyLocation}>{t('settings.sites.myLocation')}</button>

            {form.lat != null && (
              <div className="ratio ratio-4x3 mb-3 map-preview">
                <iframe title="map" src={mapsEmbedUrl({ lat: form.lat, lng: form.lng })} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
              </div>
            )}

            <fieldset className="mb-3">
              <legend className="form-label fs-6">{t('settings.sites.radius')}</legend>
              <div className="d-flex flex-wrap gap-2 mb-2">
                {RADII.map((r) => (
                  <button key={r} type="button" className={`btn btn-sm ${Number(form.radiusM) === r ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setForm({ ...form, radiusM: r })}>{r} م</button>
                ))}
              </div>
              <input type="number" min="20" max="5000" className="form-control" aria-label={t('settings.sites.radius')} value={form.radiusM} onChange={(e) => setForm({ ...form, radiusM: e.target.value })} />
            </fieldset>

            {msg && <div className={`alert alert-${msg.type} py-2`}>{msg.text}</div>}
            <div className="d-flex gap-2">
              <button type="submit" className="btn btn-primary" disabled={busy || isDemo}>{t('common.save')}</button>
              {form.id && <button type="button" className="btn btn-outline-secondary" onClick={() => setForm(EMPTY)}>{t('common.cancel')}</button>}
            </div>
          </div>
        </form>
      </div>
      <div className="col-lg-7">
        <div className="card shadow-sm">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead><tr><th>{t('settings.sites.name')}</th><th>{t('settings.sites.radius')}</th><th>{t('settings.status')}</th><th /></tr></thead>
              <tbody>
                {sites.length === 0 && <tr><td colSpan="4" className="text-muted">{t('settings.empty')}</td></tr>}
                {sites.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}<div className="small text-muted" dir="ltr">{s.lat?.toFixed(5)}, {s.lng?.toFixed(5)}</div></td>
                    <td>{s.radiusM} م</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td className="text-nowrap">
                      <button type="button" className="btn btn-sm btn-link" onClick={() => setForm({ id: s.id, name: s.name, lat: s.lat, lng: s.lng, radiusM: s.radiusM, locationText: `${s.lat}, ${s.lng}` })}>{t('settings.edit')}</button>
                      <button type="button" className="btn btn-sm btn-link text-secondary" disabled={isDemo} onClick={() => toggle(s)}>{t(s.status === 'inactive' ? 'settings.activate' : 'settings.deactivate')}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
