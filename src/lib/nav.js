// Навигация и общие действия: разделы — в адресе (#overview), карточка АЗС, телефон гостя, экспорт.
import { S, set, bump } from './store.js';

export const VIEWS = ['overview', 'rating', 'problems', 'guest', 'cabinet', 'map', 'alerts', 'analytics', 'labels', 'about'];
export const routeFromHash = () => { const h = (location.hash || '#overview').slice(1); return VIEWS.includes(h) ? h : 'overview' };

let pendingFocus = null;   // элемент, к которому прокрутить после перехода (id)
export function go(v, focusId) {
  pendingFocus = focusId || null;
  if (location.hash === '#' + v) { S.route = v; bump(); afterRoute() } else location.hash = v;
}
export function afterRoute() {
  const id = pendingFocus; pendingFocus = null;
  if (!id) { window.scrollTo({ top: 0 }); return }
  setTimeout(() => { const e = document.getElementById(id); if (e) { e.scrollIntoView({ block: 'center', behavior: 'smooth' }); e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash') } }, 380);
}
export const openStation = s => set({ station: s });
// карточка АЗС с подсвеченной оценкой (из подсказки «Новая оценка» и списка на «Обзоре»)
export const openReview = r => set({ station: r.z.st, focusRev: r.id });
export const closeStation = () => set({ station: null });
export const openGuest = (s, zk) => { S.guestTarget = { s, zk, n: Date.now() }; S.station = null; go('guest') };
export const openExport = cat => set({ exportCat: cat || 'all' });
export const setRole = r => set({ role: r });

export function setTheme(th, save = true) {
  const d = document.documentElement;
  d.classList.add('theme-anim'); d.setAttribute('data-theme', th);
  clearTimeout(setTheme._t); setTheme._t = setTimeout(() => d.classList.remove('theme-anim'), 400);
  if (save) { try { localStorage.setItem('pr-theme', th) } catch (e) { } S.themeSaved = true }
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = th === 'dark' ? '#121415' : '#F3F4F4';
  set({ theme: th });
}
export function setLang(l) {
  try { localStorage.setItem('pr-lang', l) } catch (e) { }
  document.documentElement.lang = l;
  set({ lang: l });
}
