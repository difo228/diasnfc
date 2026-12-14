// Числа: в Казахстане для ru и kk одинаково — пробел между разрядами, запятая в дробях (11 208; 4,38).
import { t } from './i18n.jsx';

export const NUMLOC = () => 'ru-RU';
export const fmt = n => Math.round(n).toLocaleString(NUMLOC());
export const f1 = n => (Math.round(n * 10) / 10).toLocaleString(NUMLOC(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const f2 = n => (Math.round(n * 100) / 100).toLocaleString(NUMLOC(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const pct = n => f1(n * 100) + '%';
export const pct0 = n => Math.round(n * 100) + '%'; // в тексте, где десятые не нужны
export const pc1 = v => v == null ? '—' : f1(v) + '%';

export const H = 3600e3, MIN = 60e3, DAY = 24 * H;
// день, для которого рассчитан демо-генератор (от него зависят выходные); само время — настоящее, чтобы рядом шли реальные оценки
export const NOW0 = new Date('2026-11-16T10:00:00+05:00').getTime();
export const now = () => Date.now();
export const tstr = ts => new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Almaty' });
// дата «16 нояб.» / «16 қар.» — месяцы из словаря
const DPARTS = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Almaty', day: 'numeric', month: 'numeric' });
export function dstr(ts) { const p = {}; DPARTS.formatToParts(new Date(ts)).forEach(x => p[x.type] = x.value); return p.day + ' ' + t('date.months')[p.month - 1] }
export function ago(ms) { const m = Math.floor(ms / MIN); if (m < 1) return t('time.justNow'); if (m < 60) return t('time.minAgo', { m }); const h = Math.floor(m / 60); if (h < 24) return t('time.hmAgo', { h, m: m % 60 }); return t('time.dAgo', { d: Math.floor(h / 24) }) }
export function dur(ms) { const m = Math.max(0, Math.floor(ms / MIN)); const h = Math.floor(m / 60); if (h >= 48) return t('time.d', { d: Math.floor(h / 24) }); return h ? t('time.hm', { h, m: String(m % 60).padStart(2, '0') }) : t('time.m', { m }) }

const RU_M = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
export const mName = m => t('date.months')[RU_M.indexOf(m)] || m;   // «Январь» из данных → «янв.» / «қаң.»

// цвета и классы оценок (контраст AA в обеих темах)
export const stColor = a => a == null ? 'var(--dot-none)' : a >= 4.4 ? 'var(--green)' : a >= 4.0 ? 'var(--orange)' : 'var(--red)';
export const stText = a => a == null ? '' : a >= 4.4 ? 't-good' : a >= 4.0 ? 't-warn' : 't-bad';
export const scoreCls = v => v == null ? '' : v >= 80 ? 't-good' : v >= 65 ? 't-warn' : 't-bad';
export const scoreCol = v => v == null ? 'var(--dot-none)' : v >= 80 ? 'var(--green)' : v >= 65 ? 'var(--orange)' : 'var(--red)';
export const sumObj = o => o ? Object.values(o).reduce((a, b) => a + b, 0) : 0;
export { cx } from './cx.js';
