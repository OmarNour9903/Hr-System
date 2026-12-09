import { t } from '../../lib/i18n.js';

/**
 * Shown when the position is outside every allowed site, too inaccurate, or unavailable.
 * Offers retry and "register remote work" (auto-approved for hybrid/remote staff, pending otherwise).
 */
export default function LocationMismatch({ check, geoError, siteName, canRemoteDirectly, busy, onRetry, onRemote }) {
  let headline = t('punch.locationMismatch');
  let detail = '';
  if (geoError) detail = t(`punch.geoErrors.${geoError}`);
  else if (check?.reason === 'accuracy') detail = t('punch.accuracy', { accuracy: check.accuracy });
  else if (check?.reason === 'no_sites') detail = t('punch.noSites');
  else if (check?.reason === 'outside') detail = t('punch.distance', { distance: check.distance, site: siteName ?? '' });

  return (
    <div className="alert alert-warning mismatch-box" role="alert">
      <h2 className="h6 fw-bold mb-1">{headline}</h2>
      {detail && <p className="mb-2">{detail}</p>}
      <p className="mb-1 fw-semibold">{t('punch.tipsTitle')}</p>
      <ul className="mb-3 small">
        <li>{t('punch.tips.gps')}</li>
        <li>{t('punch.tips.permission')}</li>
        <li>{t('punch.tips.internet')}</li>
        <li>{t('punch.tips.wait')}</li>
      </ul>
      <div className="d-flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={onRetry}>{t('punch.retry')}</button>
        <button type="button" className="btn btn-outline-dark" disabled={busy} onClick={onRemote}>{t('punch.registerRemote')}</button>
      </div>
      {!canRemoteDirectly && <p className="small text-muted mt-2 mb-0">{t('punch.remoteNeedsApproval')}</p>}
    </div>
  );
}
