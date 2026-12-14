// Модель прототипа: АЗС из data/stations.js + демо-отзывы NFC (детерминированный генератор, как в исходном макете).
import { DATA, I18N, INS, PR } from './data.js';
import { brandName } from './brands.jsx';
import { S, bump, toast } from './store.js';
import { t, tl, loc } from './i18n.jsx';
import { now, NOW0, DAY, H, MIN, dur, sumObj } from './format.js';

function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
export { rng };
const R = rng(20261116);
const pick = a => a[Math.floor(R() * a.length)];
function gauss() { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) }
function poisson(l) { if (l <= 0) return 0; let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= R() } while (p > L); return k - 1 }

// ---------- справочники ----------
export const FIL = {}; Object.values(DATA.branches).forEach(b => { FIL[b.id] = b });
export const filCities = f => FIL[f] ? loc(FIL[f].cities) : '—';
export const filCode = f => FIL[f] ? loc(FIL[f].code) : '—';
export const chip = (c, lang) => tl(lang || S.lang, 'chip.' + c);
export const ZT = { // зоны: тексты — в словаре (zone.<k>.*)
  kassa: { ic: '🧾', low: ['wait', 'rude', 'check', 'nogoods'], high: ['fast', 'polite', 'atm'], rate: .0042, kind: 'stand' },
  fuel: { ic: '⛽', low: ['nooperator', 'nopump', 'underfill', 'rude'], high: ['fast', 'polite', 'helpful'], rate: .0032, kind: 'stand' },
  wc: { ic: '🚻', low: ['paper', 'soap', 'dirty', 'smell', 'closed', 'paidwhy'], high: ['clean', 'allok', 'atm'], rate: .0018, kind: 'sticker' },
  exit: { ic: '🚪', low: ['queue', 'nogoods', 'hall', 'staff'], high: ['fast', 'polite', 'clean', 'atm'], rate: .0016, kind: 'sticker' },
  reception: { ic: '🛎️', low: ['wait', 'rude', 'notready', 'booking'], high: ['fast', 'polite', 'atm'], rate: .012, kind: 'stand' },
  room: { ic: '🛏️', low: ['dirty', 'noisy', 'wifi', 'temp', 'plumb'], high: ['clean', 'comfy', 'wifiok'], rate: .02, kind: 'sticker' },
  rest: { ic: '🍳', low: ['bland', 'wait', 'choice', 'table'], high: ['tasty', 'fast', 'polite'], rate: .01, kind: 'stand' },
  lobbywc: { ic: '🚻', low: ['paper', 'soap', 'dirty', 'smell', 'dryer'], high: ['clean', 'allok'], rate: .004, kind: 'sticker' }
};
export const zn = (k, f, lang) => tl(lang || S.lang, 'zone.' + k + '.' + f);
export const fixText = (k, i) => t('zone.' + k + '.fix')[i];
export function cmtText(c) { if (!c) return ''; if (typeof c === 'string') return c; const v = t(c.k); return Array.isArray(v) ? v[c.i] : v }

// ---------- АЗС ----------
export const ST = DATA.stations.map((r, i) => { const sv = r.services || {}; return { id: i, num: r.num, addr: r.addr, city: r.city || { ru: '—', kk: '—' }, brand: r.brand, kind: r.kind || 'azs', format: r.format, status: r.status || 'open', fil: r.branch, lat: r.lat, lng: r.lng, kkCheck: !!r.kkCheck, coordCheck: !!r.coordCheck, phone: r.phone || null, hours: r.hours || null, wc: !!sv.wc, market: !!sv.shop, cafe: !!sv.cafe, staff: r.staff ?? 6, hotel: false } });
[['KI-01', 'Астана', 1, 51.149, 71.43], ['KI-02', 'Алматы', 2, 43.24, 76.93], ['KI-03', 'Шымкент', 8, 42.33, 69.59]].forEach(h => ST.push({ id: ST.length, num: h[0], addr: { ru: 'г. ' + h[1] + ' (адрес уточнить)', kk: h[1] + ' қ. (мекенжайы нақтыланады)' }, city: { ru: h[1], kk: h[1] }, brand: 'Keruen Inn', kind: 'hotel', format: '', status: 'open', fil: h[2], lat: h[3], lng: h[4], wc: true, market: false, cafe: true, staff: 20, hotel: true, demo: true }));
export const B522 = ST.find(s => s.num === 'B-522') || ST[0];
export const hasXY = s => !!s && s.lat != null && s.lng != null;
export const ZONES = [];
function uid() { let s = '04'; for (let i = 0; i < 6; i++)s += ':' + Math.floor(R() * 256).toString(16).padStart(2, '0').toUpperCase(); return s }
ST.forEach(s => {
  s.traffic = s.hotel ? Math.round(70 + R() * 90) : Math.round(Math.max(90, Math.min(650, 70 + s.staff * 13 + gauss() * 55)));
  const keys = s.hotel ? ['reception', 'room', 'rest', 'lobbywc'] : ['kassa', 'fuel', ...(s.market ? ['exit'] : []), 'wc'];
  s.zones = keys.map(k => { const z = { k, st: s, id: ZONES.length, uid: uid(), n: new Array(30).fill(0), sum: new Array(30).fill(0), low: new Array(30).fill(0), nfc: 0, qr: 0, chips30: {}, chips7: {}, react: [], status: 'active', installed: '2026-' + (R() < .5 ? '10-' : '11-') + String(1 + Math.floor(R() * 12)).padStart(2, '0'), reviews: [] }; ZONES.push(z); return z });
});
ST.forEach(s => {
  s.zones.forEach(z => {
    let q = 4.72 + gauss() * .18;
    if (z.k === 'wc' || z.k === 'lobbywc') { q -= .25; if (R() < .16) q = 3.0 + R() * .6 }
    if (z.k === 'kassa' && R() < .07) q = 3.3 + R() * .5;
    if (z.k === 'fuel') { q -= .3; if (R() < .12) q = 3.1 + R() * .6 }
    if (z.k === 'exit' && R() < .05) q = 3.5 + R() * .4;
    z.q = Math.min(4.85, q);
    z.issue = pick(ZT[z.k].low);
    z.rateMul = Math.exp(gauss() * .35) * (s.status === 'open' ? 1 : 0);
    z.nfcShare = .52 + gauss() * .08;
  });
});
{ const w = B522.zones.find(z => z.k === 'wc'); if (w) { w.q = 3.25; w.issue = 'paper' } }
function drawRating(q) { return Math.max(1, Math.min(5, Math.round(q + gauss() * .95))) }
function drawChips(z, r) { const T = ZT[z.k]; if (r <= 3) { const a = [R() < .55 ? z.issue : pick(T.low)]; if (R() < .35) { const b = pick(T.low); if (!a.includes(b)) a.push(b) } return r === 3 && R() < .4 ? [] : a } return R() < .6 ? [pick(T.high)] : [] }
export const FEED = []; let RID = 1;
const T0 = now();   // демо-отзывы — за последние 30 дней от сегодняшнего
ZONES.forEach(z => {
  const T = ZT[z.k], s = z.st;
  for (let d = 0; d < 30; d++) {
    const weekend = ((Math.floor((NOW0 - d * DAY) / DAY) + 4) % 7) >= 5 ? 1.15 : 1;
    const cnt = poisson(s.traffic * T.rate * z.rateMul * weekend * (1 + d * 0.004));
    for (let i = 0; i < cnt; i++) {
      const r = drawRating(z.q); const ch = drawChips(z, r); const nfc = R() < z.nfcShare;
      z.n[d]++; z.sum[d] += r; if (r <= 2) z.low[d]++; if (nfc) z.nfc++; else z.qr++;
      ch.forEach(c => { z.chips30[c] = (z.chips30[c] || 0) + 1; if (d < 7) z.chips7[c] = (z.chips7[c] || 0) + 1 });
      let rt = null;
      if (r <= 2) { rt = Math.round(Math.exp(Math.log(z.k === 'wc' ? 55 : 80) + gauss() * .7)); z.react.push(rt) }
      if (d < 2) {
        const tt = T0 - d * DAY - Math.floor(R() * DAY);
        const rv = { id: RID++, t: tt, z, r, chips: ch, ch: nfc ? 'nfc' : 'qr', comment: '', phone: null, status: 'done', doneAt: null, fix: null };
        if (ch.length && R() < .38) { const cs = I18N.ru['cmt.' + ch[0]]; if (cs) rv.comment = { k: 'cmt.' + ch[0], i: Math.floor(R() * cs.length) } }
        if (r <= 2) {
          const age = now() - tt;
          rv.phone = R() < .35 ? '+7 7' + Math.floor(10 + R() * 89) + ' *** ** ' + Math.floor(10 + R() * 89) : null;
          if (age < rt * MIN) { rv.status = age < 20 * MIN && R() < .6 ? 'new' : 'work' } else { rv.doneAt = tt + rt * MIN; rv.fix = Math.floor(R() * I18N.ru['zone.' + z.k + '.fix'].length) }
          if (age > 2 * H && age < 5 * H && R() < .5) { rv.status = R() < .5 ? 'new' : 'work'; rv.doneAt = null; rv.fix = null }
        }
        z.reviews.push(rv); FEED.push(rv);
      }
    }
  }
});
// гарантированные демо-алерты
function addRev(z, minAgo, r, chips, comment, phone, status, ch = 'nfc') { const rv = { id: RID++, t: now() - minAgo * MIN, z, r, chips, ch, comment, phone, status, doneAt: null, fix: null, pin: true }; z.reviews.push(rv); FEED.push(rv); z.n[0]++; z.sum[0] += r; if (r <= 2) z.low[0]++; z[ch]++; chips.forEach(c => { z.chips30[c] = (z.chips30[c] || 0) + 1; z.chips7[c] = (z.chips7[c] || 0) + 1 }); return rv }
const zB522wc = B522.zones.find(z => z.k === 'wc') || B522.zones[0];
addRev(zB522wc, 14, 1, ['paper', 'soap'], { k: 'demo.c1' }, null, 'new');
const almK = ST.filter(s => s.fil === 2 && !s.hotel && s.status === 'open' && s.brand === 'Qazaq Oil' && s.city.ru === 'Алматы');
const escSt = almK[3] || almK[0] || ST[0]; const escZ = escSt.zones[0];
export const ESC = addRev(escZ, 154, 2, ['wait', 'rude'], { k: 'demo.c2' }, '+7 701 *** ** 48', 'work');
const fraudSt = almK[7] || almK[1] || ST[0]; const fraudZ = fraudSt.zones[0];
const exitAlm = ZONES.filter(z => z.k === 'exit' && z.st.fil === 2 && z.st.status === 'open');
export const INCIDENTS = [{ id: 1, type: 'burst', z: fraudZ, t: now() - 38 * MIN, status: 'new' },
{ id: 2, type: 'silent', z: exitAlm.length ? pick(exitAlm) : ZONES[1], t: now() - 26 * H, status: 'new' }];
for (let i = 0; i < 9; i++) { fraudZ.n[0]++; fraudZ.sum[0] += 5 }
{ const sz = INCIDENTS[1].z; sz.status = 'silent'; for (let d = 0; d < 9; d++) { sz.n[d] = 0; sz.sum[d] = 0; sz.low[d] = 0 } sz.chips7 = {}; sz.reviews = []; for (let i = FEED.length - 1; i >= 0; i--)if (FEED[i].z === sz) FEED.splice(i, 1) }
ZONES.forEach(z => { if (z.status === 'active' && R() < .008) z.status = 'replace' });
FEED.sort((a, b) => b.t - a.t);

// ---------- состояние и агрегаты ----------
export function inScope(s) { if (S.role === 'fil') return s.fil === 2; if (S.role === 'mgr') return s === B522; return true }
export const brOk = s => S.brand === 'all' || s.brand === S.brand;
export const scopeStations = () => ST.filter(s => inScope(s) && brOk(s));
export function zAgg(z, days = 30) { let n = 0, sum = 0, low = 0; for (let d = 0; d < days; d++) { n += z.n[d]; sum += z.sum[d]; low += z.low[d] } return { n, sum, low, avg: n ? sum / n : null } }
export function sAgg(s, days = 30) { let n = 0, sum = 0, low = 0; s.zones.forEach(z => { const a = zAgg(z, days); n += a.n; sum += a.sum; low += a.low }); return { n, sum, low, avg: n ? sum / n : null } }
export const openAlerts = () => FEED.filter(r => r.r <= 2 && r.status !== 'done');
export function topChip(obj) { let b = null, v = 0; for (const k in obj) if (obj[k] > v) { v = obj[k]; b = k } return b ? { k: b, v } : null }
export const BRANDS = (() => { const c = {}; ST.forEach(s => c[s.brand] = (c[s.brand] || 0) + 1); return Object.keys(c).sort((a, b) => c[b] - c[a]) })();
export const nfcIdx = s => { const a = sAgg(s); return a.avg ? (a.avg - 1) / 4 * 100 : null };
export const scopeTitle = () => S.role === 'ceo' ? t('cab.net') : S.role === 'fil' ? loc(FIL[2].name) : `${brandName(B522.brand)} ${B522.num}`;

// закрытые АЗС (status: closed) метки не получают
export function labelCalc() { const azs = ST.filter(s => !s.hotel && s.status !== 'closed'); const stands = azs.length, fuelN = azs.length, exitN = azs.filter(s => s.market).length, wcN = azs.length, wcDb = azs.filter(s => s.wc).length; const hotelSt = 15 * 2, hotelSk = 15; const st = stands + hotelSt, sk = fuelN + exitN + wcN + hotelSk; const rst = Math.round(st * .2), rsk = Math.round(sk * .2); return { stands, fuelN, exitN, wcN, wcDb, hotelSt, hotelSk, st, sk, rst, rsk, total: st + sk + rst + rsk, cost: PR ? (st + rst) * PR.stand + (sk + rsk) * PR.sticker + PR.design : null } }

export function spearman(a, b) {
  const rk = x => { const o = x.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = []; for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++)r[o[k][1]] = (i + j) / 2; i = j + 1 } return r };
  const ra = rk(a), rb = rk(b), n = a.length, ma = ra.reduce((x, y) => x + y, 0) / n, mb = rb.reduce((x, y) => x + y, 0) / n; let c = 0, da = 0, db = 0; for (let i = 0; i < n; i++) { c += (ra[i] - ma) * (rb[i] - mb); da += (ra[i] - ma) ** 2; db += (rb[i] - mb) ** 2 } return c / Math.sqrt(da * db)
}

// ---------- действия ----------
export const findRev = id => FEED.find(r => r.id === id);
export function takeAlert(id) { findRev(id).status = 'work'; toast(t('al.taken'), '✋'); bump() }
export function closeAlert(id, i) { const r = findRev(id); r.status = 'done'; r.doneAt = now(); r.fix = i; r.z.react.push(Math.max(1, Math.round((r.doneAt - r.t) / MIN))); toast(t('al.solvedToast', { d: dur(r.doneAt - r.t) }), '✓'); bump() }
export function incidentAct(id, st) { const i = INCIDENTS.find(x => x.id === id); i.status = st; if (st === 'ok' && i.z.status === 'silent') i.z.status = 'active'; if (st === 'excl') { i.z.n[0] -= 9; i.z.sum[0] -= 45 } toast(st === 'excl' ? t('inc.exclToast') : t('inc.okToast'), st === 'excl' ? '🚩' : '✓'); bump() }
// новый отзыв из симулятора телефона гостя
export function addGuestReview(z, r, ch) {
  const rv = { id: RID++, t: now(), z, r, chips: [], ch, comment: '', phone: null, status: r <= 2 ? 'new' : 'done', doneAt: null, fix: null, mine: true };
  z.reviews.unshift(rv); FEED.unshift(rv); z.n[0]++; z.sum[0] += r; if (r <= 2) z.low[0]++; z[ch]++; bump(); return rv;
}
export function finishGuestReview(rv, chips, comment, photo) { rv.chips = chips.slice(); rv.comment = comment.trim(); rv.photo = photo; rv.chips.forEach(c => { rv.z.chips30[c] = (rv.z.chips30[c] || 0) + 1; rv.z.chips7[c] = (rv.z.chips7[c] || 0) + 1 }); bump() }

export const INSD = INS;   // для экспорта: те же реальные данные
export { sumObj };
