import { t } from '../lib/i18n.js';

export default function StatusBadge({ status }) {
  const active = status !== 'inactive';
  return <span className={`badge ${active ? 'text-bg-success' : 'text-bg-secondary'}`}>{t(active ? 'settings.active' : 'settings.inactive')}</span>;
}
