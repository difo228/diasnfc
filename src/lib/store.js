// Общее состояние приложения. Демо-данные (отзывы, алерты) — изменяемые объекты, как в исходном макете;
// после любого изменения вызываем bump(), и React перерисовывает подписанные компоненты.
import { useSyncExternalStore } from 'react';

const read = (k, ok, def) => { try { const v = localStorage.getItem(k); return ok(v) ? v : def } catch (e) { return def } };
const sysDark = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

export const S = {
  lang: read('pr-lang', v => v === 'ru' || v === 'kk', 'ru'),
  theme: read('pr-theme', v => v === 'light' || v === 'dark', null) || (sysDark() ? 'dark' : 'light'),
  themeSaved: read('pr-theme', v => v === 'light' || v === 'dark', null) != null,
  role: 'ceo',          // ceo | fil | mgr
  brand: 'all',         // фильтр сети в кабинете
  route: 'overview',
  station: null,        // открытая карточка АЗС (sheet)
  // фильтры разделов — нужны и экспорту в Excel
  rt: { src: 'ms', q: '', fil: '', onlyMs: false, sort: 'ms', dir: 1, all: false },
  pf: 'all',
  af: 'open',
  toast: null
};

let version = 0;
const subs = new Set();
export function bump() { version++; subs.forEach(f => f()) }
export function set(patch) { Object.assign(S, patch); bump() }
const subscribe = cb => { subs.add(cb); return () => subs.delete(cb) };
export function useStore() { useSyncExternalStore(subscribe, () => version); return S }

let toastTimer = 0, toastId = 0;
export function toast(text, icon) {
  clearTimeout(toastTimer);
  S.toast = { text, icon, id: ++toastId }; bump();
  toastTimer = setTimeout(() => { S.toast = null; bump() }, 2800);
}
