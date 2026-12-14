// Телефоны гостей, которые попросили перезвонить. Отдаёт скрипт Google Таблицы и только по коду доступа:
// код проверяется там, на сайте его нет. Введённый код живёт до закрытия вкладки.
import { useSyncExternalStore } from 'react';
import { CONFIG } from '../guest/config.js';

const KEY = 'pr-contact-code';
let code = '', phones = null, busy = null, ver = 0;
try { code = sessionStorage.getItem(KEY) || '' } catch (e) { }
const subs = new Set();
const tell = () => { ver++; subs.forEach(f => f()) };
export const useContacts = () => useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb) }, () => ver);

export const phoneOf = id => phones && phones[id];
export const hasCode = () => !!code;

// ошибка — строка: key (неверный код) | nokey (код не задан) | locked (много попыток) | old (скрипт не обновлён) | net
async function request(c) {
  let j;
  try {
    const r = await fetch(CONFIG.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ action: 'phones', key: c }) });
    j = await r.json();
  } catch (e) { throw 'net' }
  if (j && j.ok && j.phones) return j.phones;
  throw (j && j.error) || 'old';
}
export async function unlock(c) {
  phones = await request(c); code = c;
  try { sessionStorage.setItem(KEY, c) } catch (e) { }
  tell();
}
// код уже введён, а номера ещё нет (новый отзыв или страница обновлена) — загрузить ещё раз
export function refresh() {
  if (!code) return Promise.resolve();
  return busy || (busy = request(code).then(p => { phones = p; tell() }, e => {
    if (e === 'key' || e === 'nokey') { code = ''; phones = null; try { sessionStorage.removeItem(KEY) } catch (x) { } tell() }
  }).finally(() => { busy = null }));
}
