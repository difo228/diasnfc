// Страница гостя: одна колонка под палец, крупные смайлы. Служебные экраны — #tags и #results (Staff.jsx, грузятся отдельно).
// Адрес: #b522-fuel (NFC), #b522-fuel-qr (QR), #fuel (АЗС по умолчанию), #tags, #results; также ?azs=B-522&zone=fuel
// Страница должна открываться быстро и на слабом интернете у колонки, поэтому здесь нет библиотеки анимаций и полного списка АЗС.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { CONFIG } from './config.js';
import { I, CH, HZONES, ALLZ, chipName } from './texts.js';
import { ST, zonesOf, tr } from './common.js';
import { GButton, LangSwitch } from './lite.jsx';
import { BrandLogo, brandName } from '../lib/brands.jsx';
import { Face } from '../ui/Face.jsx';
import { Icon } from '../ui/Icon.jsx';
import { PhoneField } from '../ui/PhoneField.jsx';
import { fullPhone, phoneOk } from '../lib/phone.js';

const Staff = lazy(() => import('./Staff.jsx'));

function parseRoute() {
  const h = decodeURIComponent((location.hash || '').slice(1)).toLowerCase();
  const q = new URLSearchParams(location.search);
  if (h === 'tags' || h === 'results') return { view: h };
  let st = null, zone = null, src = 'nfc';
  const m = h.match(/^(?:([a-z]{1,2})-?(\d{2,3})-)?(kassa|fuel|exit|wc|reception|room|rest|lobbywc)(?:-(qr|nfc))?$/);
  if (m) { zone = m[3]; if (m[1]) st = m[1].toUpperCase() + '-' + m[2]; if (m[4]) src = m[4] }
  else if (q.get('zone')) { zone = q.get('zone').toLowerCase(); st = (q.get('azs') || '').toUpperCase() || null; src = (q.get('src') || 'nfc').toLowerCase() }
  if (!zone || !ALLZ.includes(zone)) return { view: h ? 'none' : 'tags' };
  st = st && ST[st] ? st : (HZONES.includes(zone) ? CONFIG.defaultHotel : CONFIG.defaultStation);
  if (!zonesOf(st).includes(zone)) return { view: 'none' };
  return { view: 'guest', station: st, zone, src: src === 'qr' ? 'qr' : 'nfc' };
}

// ---------- защита от накрутки: зону с одного телефона — не чаще раза в 30 минут ----------
// То же правило проверяет скрипт таблицы (guest/apps-script.gs → allow_); здесь — чтобы честно сказать гостю, что оценка уже есть.
const AGAIN_MIN = 30;
const ls = { get: k => { try { return localStorage.getItem(k) } catch (e) { return null } }, set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) { } } };
const DEV = ls.get('g-dev') || (() => { const d = Date.now().toString(36) + Math.random().toString(36).slice(2, 10); ls.set('g-dev', d); return d })();
const rated = () => { try { return JSON.parse(ls.get('g-rated')) || {} } catch (e) { return {} } };
function minutesLeft(st, z) { const tt = rated()[st + '|' + z], left = tt ? AGAIN_MIN - (Date.now() - tt) / 60000 : 0; return left > 0 ? Math.ceil(left) : 0 }
function markRated(st, z, tt) {
  const m = rated(), now = Date.now();
  for (const k in m) if (now - m[k] > AGAIN_MIN * 60000) delete m[k];
  m[st + '|' + z] = tt; ls.set('g-rated', JSON.stringify(m));
}

// ---------- сохранение отзыва: Google Apps Script (CONFIG.endpoint), записи по очереди ----------
let chain = Promise.resolve();
function saveReview(G, lang, final) {
  const doc = { station: G.station, zone: G.zone, rating: G.r, chips: G.chips.slice(), comment: G.comment.trim().slice(0, 600), lang, src: G.src, t: G.t,
    status: G.r <= 2 ? 'new' : 'ok', hasContact: !!(G.contact && G.phone), by: null, device: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'mobile' : 'desktop' };
  chain = chain.then(async () => {
    if (!CONFIG.endpoint) return false;
    try {
      await fetch(CONFIG.endpoint, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ id: G.rid, dev: DEV, ...doc, chipsText: doc.chips.map(k => chipName(G.zone, k, 'ru')).join(', '), phone: final && doc.hasContact ? fullPhone(G.phone) : '' }) });
      return true;
    } catch (e) { return false }
  });
  return chain;
}

function GuestFlow({ route, lang, setLang }) {
  const t = tr(lang);
  // зону уже оценивали с этого телефона меньше 30 минут назад — показываем «Спасибо», а не смайлы
  const init = () => { const left = minutesLeft(route.station, route.zone); return { station: route.station, zone: route.zone, src: route.src, step: left ? 'done' : 'rate', left, r: 0, chips: [], comment: '', contact: null, phone: '', consent: false, rid: null, t: 0, saveOk: null, anim: false } };
  const [G, setG] = useState(init);
  useEffect(() => { setG(init()) }, [route.station, route.zone]);
  const up = p => setG(g => ({ ...g, ...p }));
  const s = ST[G.station], z = G.zone;
  const okPhone = phoneOk(G.phone) && G.consent;   // G.phone — 10 цифр без «+7»
  const rate = r => {
    const tt = Date.now(), ng = { ...G, r, chips: [], comment: '', t: tt, rid: tt.toString(36) + Math.random().toString(36).slice(2, 7), step: 'chips', anim: true };
    markRated(G.station, G.zone, tt); setG(ng); saveReview(ng, lang, false);
  };
  const afterChips = skip => {
    const ng = { ...G, chips: skip ? [] : G.chips, comment: skip ? '' : G.comment, step: G.r <= 2 ? 'contact' : 'thanks', contact: null };
    setG(ng);
    if (ng.step === 'thanks' || !skip) saveReview(ng, lang, ng.step === 'thanks').then(ok => setG(g => ({ ...g, saveOk: ok })));
  };
  const finish = withPhone => {
    const ng = { ...G, step: 'thanks', ...(withPhone ? {} : { contact: false, phone: '' }) };
    setG(ng); saveReview(ng, lang, true).then(ok => setG(g => ({ ...g, saveOk: ok })));
  };
  const list = G.r <= 3 ? CH[z].low : CH[z].high;
  const cls = 'gp-step' + (G.anim ? ' gp-anim' : '');   // первый экран появляется без анимации
  return (
    <div className="gp">
      <header className="gp-bar">
        {s ? <BrandLogo brand={s.brand} size="lg" /> : null}
        <span className="sp" />
        <LangSwitch lang={lang} setLang={setLang} />
      </header>
      <div className="gp-place">{t('z.' + z)} · {G.station}{s ? ' · ' + (lang === 'kk' ? s.city.kk : s.city.ru) : ''}</div>
      <div className="gp-stage">
          {G.step === 'rate' && (
            <div key="rate" className={cls + ' gp-rate'}>
              <h1 className="gp-q">{t('q.' + z)}</h1>
              <div className="gp-faces" role="group" aria-label={t('q.' + z)}>
                {[1, 2, 3, 4, 5].map(r => (
                  <button key={r} type="button" className="gp-face" aria-label={`${r} — ${t('face')[r - 1]}`} onClick={() => rate(r)}>
                    <Face r={r} /><span>{t('face')[r - 1]}</span>
                  </button>
                ))}
              </div>
              <div className="gp-muted">{t('oneTap')}</div>
            </div>
          )}
          {G.step === 'done' && (
            <div key="done" className={cls}>
              <div className="gp-thanks">
                <span className="gp-ok"><Icon name="check" size={24} /></span>
                <h1 className="gp-q">{t('already')}</h1>
                <div className="gp-muted">{t('alreadySub').replace('{m}', G.left)}</div>
              </div>
            </div>
          )}
          {G.step === 'chips' && (
            <div key="chips" className={cls}>
              <div className="gp-saved">
                <Face r={G.r} size={48} />
                <div><b>{t('saved')}</b><div className="gp-muted">{t('optional')}</div></div>
              </div>
              <h2 className="gp-h2">{G.r <= 3 ? t('whatWrong') : t('whatGood')}</h2>
              <div className="gp-chips">{list.map(c => {
                const on = G.chips.includes(c[0]);
                return <button key={c[0]} type="button" className={'gp-chip' + (on ? ' on' : '')} aria-pressed={on}
                  onClick={() => up({ chips: on ? G.chips.filter(x => x !== c[0]) : [...G.chips, c[0]] })}>
                  {lang === 'kk' ? c[2] : c[1]}
                </button>;
              })}</div>
              <textarea className="gp-in" rows="3" maxLength={600} placeholder={t('commentPh')} aria-label={t('commentPh')} value={G.comment} onChange={e => up({ comment: e.target.value })} />
              <div className="gp-btns"><GButton onClick={() => afterChips(false)}>{t('send')}</GButton><GButton variant="gray" onClick={() => afterChips(true)}>{t('skip')}</GButton></div>
            </div>
          )}
          {G.step === 'contact' && (
            <div key="contact" className={cls}>
              <h1 className="gp-q">{t('contactQ')}</h1>
              {G.contact ? <>
                <PhoneField className="gp-in" label={t('phoneLbl')} value={G.phone} onChange={phone => up({ phone })} autoFocus />
                <label className="gp-check-row"><button type="button" role="checkbox" aria-checked={G.consent} className={'gp-check' + (G.consent ? ' on' : '')} onClick={() => up({ consent: !G.consent })}>{G.consent && <Icon name="check" size={16} />}</button><span>{t('consent')}</span></label>
                <div className="gp-btns"><GButton disabled={!okPhone} onClick={() => finish(true)}>{t('send')}</GButton><GButton variant="gray" onClick={() => finish(false)}>{t('noThanks')}</GButton></div>
              </> : <>
                <div className="gp-muted">{t('phoneOnly')}</div>
                <div className="gp-btns"><GButton onClick={() => up({ contact: true })}>{t('yes')}</GButton><GButton variant="gray" onClick={() => finish(false)}>{t('noThanks')}</GButton></div>
              </>}
            </div>
          )}
          {G.step === 'thanks' && (
            <div key="thanks" className={cls}>
              <div className="gp-thanks">
                <span className="gp-ok"><Icon name="check" size={24} /></span>
                <h1 className="gp-q">{t('thanks')}</h1>
                <div className="gp-muted">{t('seen')}</div>
                {G.r <= 2 && G.contact && G.phone && <div>{t('callback')}</div>}
              </div>
              {G.saveOk === false && <div className="gp-note">{t('notSaved')}</div>}
            </div>
          )}
      </div>
    </div>
  );
}

export default function GuestApp() {
  const [route, setRoute] = useState(parseRoute);
  const [lang, setLangS] = useState(() => { try { const v = localStorage.getItem('g-lang'); if (v === 'ru' || v === 'kk') return v } catch (e) { } return /^kk/i.test(navigator.language || '') ? 'kk' : 'ru' });
  const [toastMsg, setToast] = useState(null);
  const tm = useRef(0);
  const toast = x => { clearTimeout(tm.current); setToast({ x, id: Date.now() }); tm.current = setTimeout(() => setToast(null), 2200) };
  const setLang = l => { setLangS(l); try { localStorage.setItem('g-lang', l) } catch (_) { } };
  useEffect(() => { const f = () => setRoute(parseRoute()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, []);
  useEffect(() => { document.documentElement.lang = lang }, [lang]);
  useEffect(() => {
    const s = route.view === 'guest' && ST[route.station];
    document.title = s ? `${brandName(s.brand)} · ${lang === 'kk' ? 'Бағалау' : 'Оценка'}` : (I[lang][route.view === 'results' ? 'resH' : 'tagsH']);
  }, [route, lang]);
  const t = tr(lang);
  return (
    <>
      {route.view === 'guest' ? <GuestFlow route={route} lang={lang} setLang={setLang} />
        : route.view === 'tags' || route.view === 'results'
          ? <Suspense fallback={<div className="gp-wide"><div className="card empty"><span className="spin" /></div></div>}><Staff view={route.view} lang={lang} setLang={setLang} toast={toast} /></Suspense>
            : <div className="gp"><div className="card empty mt-l">{t('nostation')}</div></div>}
      <div className="toast-host" role="status" aria-live="polite">
        {toastMsg && <div key={toastMsg.id} className="toast">{toastMsg.x}</div>}
      </div>
    </>
  );
}
