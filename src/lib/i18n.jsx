// Переводы: словари i18n/ru.js и i18n/kk.js (ключи одинаковые), язык — S.lang.
import { I18N } from './data.js';
import { S } from './store.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// перевод с явным языком (телефон гостя и двуязычная наклейка)
export function tl(lang, key, p) {
  let v = I18N[lang] && I18N[lang][key];
  if (v == null) v = I18N.ru && I18N.ru[key];
  if (v == null) { console.warn('i18n: нет ключа', key); return key }
  if (p && typeof v === 'string') v = v.replace(/\{(\w+)\}/g, (m, k) => p[k] != null ? p[k] : m);
  return v;
}
export const t = (key, p) => tl(S.lang, key, p);
export const loc = o => o == null ? '' : typeof o === 'string' ? o : (o[S.lang] ?? o.ru ?? '');

// текст из словаря, в котором есть разметка (<b>, <code>): параметры экранируются
export function Tx({ k, p, lang, as: Tag = 'span', ...rest }) {
  const pe = p ? Object.fromEntries(Object.entries(p).map(([a, b]) => [a, esc(b)])) : undefined;
  const v = tl(lang || S.lang, k, pe);
  return <Tag {...rest} dangerouslySetInnerHTML={{ __html: Array.isArray(v) ? v.join(' ') : v }} />;
}
