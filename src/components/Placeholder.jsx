import { t } from '../lib/i18n.js';

export default function Placeholder({ title }) {
  return (
    <section className="card shadow-sm">
      <div className="card-body">
        <h1 className="h4 mb-2">{title}</h1>
        <p className="text-muted mb-0">{t('common.comingSoon')}</p>
      </div>
    </section>
  );
}
