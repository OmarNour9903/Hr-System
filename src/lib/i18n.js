// Minimal i18n: Arabic now, English ready. t('nav.attendance') -> text.
import ar from '../locales/ar.json';
import en from '../locales/en.json';

const dictionaries = { ar, en };
let current = 'ar';

export function setLanguage(lang) {
  current = dictionaries[lang] ? lang : 'ar';
  document.documentElement.lang = current;
  document.documentElement.dir = current === 'ar' ? 'rtl' : 'ltr';
}

export function t(key, vars = {}) {
  const value = key.split('.').reduce((o, k) => (o ? o[k] : undefined), dictionaries[current])
    ?? key.split('.').reduce((o, k) => (o ? o[k] : undefined), dictionaries.ar)
    ?? key;
  return String(value).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

export const language = () => current;
