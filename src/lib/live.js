// Реальные оценки со страницы гостя (метки и QR-коды): читаем из Google Таблицы через Apps Script раз в 30 секунд
// и добавляем к демо-данным — показатели, алерты, карточки АЗС, карта, рейтинг, Excel.
// Телефонов скрипт не отдаёт, статус («Решено») ставится в самой таблице.
import { CONFIG } from '../guest/config.js';
import { bump, toast } from './store.js';
import { openReview } from './nav.js';
import { t } from './i18n.jsx';
import { now, DAY } from './format.js';
import { ST, ZONES, FEED, ZT, zn } from './model.js';

const EVERY = 30000;
// state: off (адрес не задан) | loading | ok | error; ver растёт при каждом изменении данных
export const LIVE = { state: CONFIG.endpoint ? 'loading' : 'off', items: [], ver: 0 };
const byNum = Object.fromEntries(ST.map(s => [s.num, s]));

// табличка может стоять в зоне, которой нет в демо-данных АЗС (например, «Выход» без магазина)
function zoneFor(s, k) {
  const has = s.zones.find(z => z.k === k);
  if (has) return has;
  const zero = () => new Array(30).fill(0);
  const z = { k, st: s, id: ZONES.length, uid: '—', n: zero(), sum: zero(), low: zero(), nfc: 0, qr: 0, chips30: {}, chips7: {}, react: [], status: 'active', installed: '—', reviews: [] };
  ZONES.push(z); s.zones.push(z);
  return z;
}

// sign = 1 — добавить отзыв в показатели, −1 — убрать
function count(r, sign) {
  const { z, d } = r;
  if (d >= 30) return;
  z.n[d] += sign; z.sum[d] += sign * r.r; if (r.r <= 2) z.low[d] += sign;
  z[r.ch] += sign;
  r.chips.forEach(c => { z.chips30[c] = (z.chips30[c] || 0) + sign; if (d < 7) z.chips7[c] = (z.chips7[c] || 0) + sign });
}

function apply(raw) {
  LIVE.items.forEach(r => { count(r, -1); r.z.reviews = r.z.reviews.filter(x => x !== r) });
  for (let i = FEED.length - 1; i >= 0; i--) if (FEED[i].live) FEED.splice(i, 1);
  LIVE.items = raw.map(x => {
    const s = byNum[x.station], T = ZT[x.zone], r = Math.round(Number(x.rating)), tm = Number(x.t);
    if (!s || !T || !(r >= 1 && r <= 5) || !tm) return null;
    const known = T.low.concat(T.high);
    return { id: 'live-' + x.id, rid: String(x.id), t: tm, d: Math.max(0, Math.floor((now() - tm) / DAY)), z: zoneFor(s, x.zone), r,
      chips: (x.chips || []).filter(c => known.includes(c)), ch: x.src === 'qr' ? 'qr' : 'nfc', comment: String(x.comment || ''),
      phone: null, hasContact: !!x.hasContact, status: r <= 2 && x.status !== 'done' ? 'new' : 'done', doneAt: null, fix: null, live: true };
  }).filter(Boolean).sort((a, b) => b.t - a.t);
  LIVE.items.forEach(r => { count(r, 1); r.z.reviews.push(r); FEED.push(r) });
  FEED.sort((a, b) => b.t - a.t);
}

let last = null, busy = false, at = 0;
async function load() {
  if (busy || document.hidden) return;
  busy = true; at = Date.now();
  try {
    const res = await fetch(CONFIG.endpoint + '?list=1', { cache: 'no-store' });
    const raw = (await res.json()).reviews;
    if (!Array.isArray(raw)) throw new Error('нет списка отзывов');
    const json = JSON.stringify(raw);
    if (json !== last || LIVE.state !== 'ok') {
      const seen = last == null ? null : new Set(LIVE.items.map(r => r.id));
      apply(raw); last = json; LIVE.state = 'ok'; LIVE.ver++;
      const fresh = seen && LIVE.items.find(r => !seen.has(r.id));
      if (fresh) toast(t('lv.toast', { r: fresh.r, num: fresh.z.st.num, zone: zn(fresh.z.k, 'short') }), () => openReview(fresh));
      bump();
    }
  } catch (e) {
    if (LIVE.state === 'loading') { LIVE.state = 'error'; bump() }   // уже загруженные оценки не прячем
  } finally { busy = false }
}

export function startLive() {
  if (LIVE.state === 'off') return () => { };
  load();
  const timer = setInterval(load, EVERY);
  const back = () => { if (!document.hidden && Date.now() - at > EVERY) load() };   // вернулись на вкладку
  document.addEventListener('visibilitychange', back);
  return () => { clearInterval(timer); document.removeEventListener('visibilitychange', back) };
}
