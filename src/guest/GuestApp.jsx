// Страница гостя: одна колонка под палец, крупные смайлы. Служебные экраны — #tags и #results.
// Адрес: #b522-fuel (NFC), #b522-fuel-qr (QR), #fuel (АЗС по умолчанию), #tags, #results; также ?azs=B-522&zone=fuel
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import '../../data/stations.js';
import { CONFIG } from './config.js';
import { I, CH, ZONES, HZONES, ALLZ, ZIC, chipName } from './texts.js';
import { BrandLogo, brandName } from '../lib/brands.jsx';
import { QR } from '../lib/qr.jsx';
import { Face } from '../ui/Face.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Button, Segmented, spring, softSpring } from '../ui/kit.jsx';
import { Select } from '../ui/Select.jsx';
import { PhoneField } from '../ui/PhoneField.jsx';
import { ContactButton } from '../components/ContactButton.jsx';
import { fullPhone, phoneOk } from '../lib/phone.js';

// АЗС — из того же data/stations.js, что и дашборд; плюс отели Keruen Inn (коды как в дашборде)
const DATA = window.STATIONS_DATA || { stations: [] };
const STATIONS = DATA.stations.map(s => ({ num: s.num, brand: s.brand, city: s.city || { ru: '', kk: '' } }))
  .concat([['KI-01', 'Астана'], ['KI-02', 'Алматы'], ['KI-03', 'Шымкент']].map(([num, c]) => ({ num, brand: 'Keruen Inn', city: { ru: c, kk: c } })));
const ST = Object.fromEntries(STATIONS.map(s => [s.num, s]));
const isHotel = code => !!ST[code] && ST[code].brand === 'Keruen Inn';
const zonesOf = code => isHotel(code) ? HZONES : ZONES;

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
const baseUrl = () => CONFIG.artifactUrl || location.href.split('#')[0];
const tagHash = (st, z, src) => st.replace('-', '').toLowerCase() + '-' + z + (src === 'qr' ? '-qr' : '');
const fmt1 = n => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const push = { initial: { x: 60, opacity: 0 }, animate: { x: 0, opacity: 1 }, exit: { x: -40, opacity: 0 }, transition: { type: 'spring', stiffness: 380, damping: 36 } };

// ---------- сохранение отзыва: Google Apps Script (CONFIG.endpoint), записи по очереди ----------
let chain = Promise.resolve();
function saveReview(G, lang, final) {
  const doc = { station: G.station, zone: G.zone, rating: G.r, chips: G.chips.slice(), comment: G.comment.trim().slice(0, 600), lang, src: G.src, t: G.t,
    status: G.r <= 2 ? 'new' : 'ok', hasContact: !!(G.contact && G.phone), by: null, device: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'mobile' : 'desktop' };
  chain = chain.then(async () => {
    if (!CONFIG.endpoint) return false;
    try {
      await fetch(CONFIG.endpoint, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ id: G.rid, ...doc, chipsText: doc.chips.map(k => chipName(G.zone, k, 'ru')).join(', '), phone: final && doc.hasContact ? fullPhone(G.phone) : '' }) });
      return true;
    } catch (e) { return false }
  });
  return chain;
}

function LangSwitch({ lang, setLang }) {
  return <Segmented size="sm" value={lang} onChange={setLang} label="Язык / Тіл" items={[{ value: 'kk', label: 'ҚАЗ' }, { value: 'ru', label: 'РУС' }]} />;
}

function GuestFlow({ route, lang, setLang, toast }) {
  const t = k => I[lang][k] ?? I.ru[k];
  const init = { station: route.station, zone: route.zone, src: route.src, step: 'rate', r: 0, chips: [], comment: '', contact: null, phone: '', consent: false, rid: null, t: 0, saveOk: null };
  const [G, setG] = useState(init);
  useEffect(() => { setG(init) }, [route.station, route.zone]);
  const up = p => setG(g => ({ ...g, ...p }));
  const s = ST[G.station], z = G.zone;
  const okPhone = phoneOk(G.phone) && G.consent;   // G.phone — 10 цифр без «+7»
  const rate = r => {
    const tt = Date.now(), ng = { ...G, r, chips: [], comment: '', t: tt, rid: tt.toString(36) + Math.random().toString(36).slice(2, 7), step: 'chips' };
    setG(ng); toast(t('toastSaved')); saveReview(ng, lang, false);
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
  return (
    <div className="gp">
      <header className="gp-bar">
        {s ? <BrandLogo brand={s.brand} size="lg" /> : null}
        <span className="sp" />
        <LangSwitch lang={lang} setLang={setLang} />
      </header>
      <div className="gp-place"><span className="gp-zic">{ZIC[z]}</span><b>{t('z.' + z)}</b> · {G.station}{s ? ' · ' + (lang === 'kk' ? s.city.kk : s.city.ru) : ''}</div>
      <div className="gp-stage">
        <AnimatePresence mode="popLayout" initial={false}>
          {G.step === 'rate' && (
            <motion.div key="rate" className="gp-step" {...push}>
              <h1 className="gp-q">{t('q.' + z)}</h1>
              <div className="gp-faces" role="group" aria-label={t('q.' + z)}>
                {[1, 2, 3, 4, 5].map(r => (
                  <motion.button key={r} type="button" className={'gp-face' + (G.r === r ? ' sel' : '')} aria-label={`${r} — ${t('face')[r - 1]}`} onClick={() => rate(r)}
                    initial={{ opacity: 0, y: 24, scale: .8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ ...spring, delay: .05 * r }} whileTap={{ scale: .8 }}>
                    <Face r={r} /><span>{t('face')[r - 1]}</span>
                  </motion.button>
                ))}
              </div>
              <div className="gp-hint">{t('oneTap')}</div>
            </motion.div>
          )}
          {G.step === 'chips' && (
            <motion.div key="chips" className="gp-step" {...push}>
              <div className="gp-saved">
                <motion.div initial={{ scale: .3, rotate: -25 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 13 }}><Face r={G.r} size={48} /></motion.div>
                <div><b>{t('saved')}</b><div className="gp-muted">{t('optional')}</div></div>
              </div>
              <h2 className="gp-h2">{G.r <= 3 ? t('whatWrong') : t('whatGood')}</h2>
              <div className="gp-chips">{list.map(c => {
                const on = G.chips.includes(c[0]);
                return <motion.button key={c[0]} type="button" whileTap={{ scale: .92 }} transition={spring} className={'gp-chip' + (on ? ' on' : '')} aria-pressed={on}
                  onClick={() => up({ chips: on ? G.chips.filter(x => x !== c[0]) : [...G.chips, c[0]] })}>
                  <AnimatePresence initial={false}>{on && <motion.span initial={{ width: 0, opacity: 0 }} animate={{ width: 16, opacity: 1 }} exit={{ width: 0, opacity: 0 }} className="gp-chip-ic"><Icon name="check" size={14} stroke={3} /></motion.span>}</AnimatePresence>
                  {lang === 'kk' ? c[2] : c[1]}
                </motion.button>;
              })}</div>
              <textarea className="gp-in" rows="3" maxLength={600} placeholder={t('commentPh')} aria-label={t('commentPh')} value={G.comment} onChange={e => up({ comment: e.target.value })} />
              <div className="gp-btns"><Button size="lg" onClick={() => afterChips(false)}>{t('send')}</Button><Button size="lg" variant="gray" onClick={() => afterChips(true)}>{t('skip')}</Button></div>
            </motion.div>
          )}
          {G.step === 'contact' && (
            <motion.div key="contact" className="gp-step" {...push}>
              <h1 className="gp-q" style={{ fontSize: 26 }}>{t('contactQ')}</h1>
              {G.contact ? <>
                <PhoneField className="gp-in" label={t('phoneLbl')} value={G.phone} onChange={phone => up({ phone })} autoFocus />
                <label className="gp-check-row"><button type="button" role="checkbox" aria-checked={G.consent} className={'gp-check' + (G.consent ? ' on' : '')} onClick={() => up({ consent: !G.consent })}>{G.consent && <Icon name="check" size={14} stroke={3} />}</button><span>{t('consent')}</span></label>
                <div className="gp-btns"><Button size="lg" disabled={!okPhone} onClick={() => finish(true)}>{t('send')}</Button><Button size="lg" variant="gray" onClick={() => finish(false)}>{t('noThanks')}</Button></div>
              </> : <>
                <div className="gp-muted" style={{ fontSize: 16 }}>{t('phoneOnly')}</div>
                <div className="gp-btns"><Button size="lg" onClick={() => up({ contact: true })}>{t('yes')}</Button><Button size="lg" variant="gray" onClick={() => finish(false)}>{t('noThanks')}</Button></div>
              </>}
            </motion.div>
          )}
          {G.step === 'thanks' && (
            <motion.div key="thanks" className="gp-step" {...push}>
              <div className="gp-thanks">
                <motion.div className="gp-thx-ic" initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 11, delay: .1 }}>🙏</motion.div>
                <h1 className="gp-q" style={{ margin: 0 }}>{t('thanks')}</h1>
                <div className="gp-muted">{t('seen')}</div>
                {G.r <= 2 && G.contact && G.phone && <span className="pill p-b">{t('callback')}</span>}
              </div>
              <div className="gp-btns"><Button size="lg" variant="gray" onClick={() => setG(init)}>{t('again')}</Button></div>
              {G.saveOk === false && <div className="gp-note">{t('notSaved')}</div>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Nav({ cur, lang, setLang, t }) {
  return (
    <nav className="gp-nav" aria-label="Разделы">
      <Segmented value={cur} onChange={v => { location.hash = v }} items={[{ value: 'tags', label: t('navTags') }, { value: 'results', label: t('navRes') }]} />
      <span className="sp" /><LangSwitch lang={lang} setLang={setLang} />
    </nav>
  );
}

function Tags({ lang, setLang, toast }) {
  const t = k => I[lang][k] ?? I.ru[k];
  const [st, setSt] = useState(() => { try { return localStorage.getItem('g-tag-st') || CONFIG.defaultStation } catch (e) { return CONFIG.defaultStation } });
  const s = ST[st] || STATIONS[0];
  const opts = useMemo(() => STATIONS.map(x => ({ value: x.num, label: `${x.num} · ${brandName(x.brand)}`, desc: lang === 'kk' ? x.city.kk : x.city.ru, icon: <BrandLogo brand={x.brand} size="xs" />, search: x.city.ru + ' ' + x.city.kk })), [lang]);
  const copy = (u, el) => navigator.clipboard.writeText(u).then(() => toast(t('copied')), () => { const sel = getSelection(), r = document.createRange(); r.selectNodeContents(el); sel.removeAllRanges(); sel.addRange(r); toast(t('copyFail')) });
  return (
    <div className="gp-wide">
      <Nav cur="tags" lang={lang} setLang={setLang} t={t} />
      <div><h1 className="large-title">{t('tagsH')}</h1><p className="gp-muted" style={{ marginTop: 6, maxWidth: '62ch' }}>{t('tagsSub')}</p></div>
      <div className="row"><span className="field-l">{t('station')}</span><Select value={s.num} onChange={v => { setSt(v); try { localStorage.setItem('g-tag-st', v) } catch (_) { } }} options={opts} label={t('station')} searchable menuWidth={340} /></div>
      {!CONFIG.artifactUrl && <div className="small gp-muted">{t('noUrl')}</div>}
      <motion.div className="gp-grid" key={s.num} initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: .06 } } }}>
        {zonesOf(s.num).map(z => {
          const u = baseUrl() + '#' + tagHash(s.num, z), uq = baseUrl() + '#' + tagHash(s.num, z, 'qr');
          return (
            <motion.div key={z} className="card gp-tag" variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: softSpring } }}>
              <div className="row"><span className="gp-tag-ic">{ZIC[z]}</span><h2>{t('z.' + z)}</h2></div>
              <div className="gp-url">{u}</div>
              <div className="row"><Button size="sm" icon="copy" onClick={e => copy(u, e.currentTarget.closest('.gp-tag').querySelector('.gp-url'))}>{t('copy')}</Button><a className="btn btn-gray btn-sm" href={u} target="_blank" rel="noopener"><Icon name="external" size={15} /> {t('open')}</a></div>
              <div className="gp-qr"><QR text={uq} size={140} pad={1} /></div>
              <div className="small gp-muted" style={{ textAlign: 'center' }}>{t('qrLink')}</div>
            </motion.div>
          );
        })}
      </motion.div>
      <div className="card"><h2>{t('howH')}</h2><ol className="gp-steps">{t('how').map((x, i) => <li key={i}>{x}</li>)}</ol></div>
    </div>
  );
}

function ago(ms, lang) { const k = lang === 'kk', m = Math.max(0, Math.floor(ms / 60000)); if (m < 60) return m + ' мин'; const h = Math.floor(m / 60); if (h < 24) return h + (k ? ' сағ' : ' ч'); return Math.floor(h / 24) + (k ? ' күн' : ' д') }

function Results({ lang, setLang }) {
  const t = k => I[lang][k] ?? I.ru[k];
  const [rev, setRev] = useState([]), [state, setState] = useState(CONFIG.endpoint ? 'loading' : 'nodb'), [rz, setRz] = useState('all');
  useEffect(() => {
    if (!CONFIG.endpoint) return;
    let alive = true;
    const load = async () => { try { const r = await fetch(CONFIG.endpoint + '?list=1', { cache: 'no-store' }); const j = await r.json(); if (alive) { setRev(Array.isArray(j.reviews) ? j.reviews : []); setState('ok') } } catch (e) { if (alive) setState(s => s === 'loading' ? 'nodb' : s) } };
    load(); const iv = setInterval(load, 30000);
    return () => { alive = false; clearInterval(iv) };
  }, []);
  const list = rev.filter(r => rz === 'all' || r.zone === rz);
  const n = list.length, avg = n ? list.reduce((a, r) => a + r.rating, 0) / n : null, low = list.filter(r => r.rating <= 2), open = low.filter(r => r.status === 'new');
  const ZS = ALLZ.filter(z => ZONES.includes(z) || rev.some(r => r.zone === z));
  const byZ = ZS.map(z => { const a = rev.filter(r => r.zone === z); return { z, n: a.length, avg: a.length ? a.reduce((s, r) => s + r.rating, 0) / a.length : null } });
  const col = v => v == null ? 'var(--fill)' : v >= 4.4 ? 'var(--green)' : v >= 4 ? 'var(--orange)' : 'var(--red)';
  return (
    <div className="gp-wide">
      <Nav cur="results" lang={lang} setLang={setLang} t={t} />
      <div><h1 className="large-title">{t('resH')}</h1><p className="gp-muted" style={{ marginTop: 6 }}>{t('resSubSheet')}{CONFIG.sheetUrl && <> · <a href={CONFIG.sheetUrl} target="_blank" rel="noopener">{t('openSheet')}</a></>}</p></div>
      {state === 'nodb' ? <div className="card empty">{t('noDb')}</div> : state === 'loading' ? <div className="card empty"><span className="gp-spin" />{t('loading')}</div> : <>
        <div className="kpis" style={{ margin: 0 }}>
          <div className="kpi"><div className="kpi-l">{t('total')}</div><div className="kpi-v">{n}</div></div>
          <div className="kpi"><div className="kpi-l">{t('avg')}</div><div className="kpi-v" style={{ color: avg ? col(avg) : undefined }}>{avg ? fmt1(avg) : '—'}</div></div>
          <div className="kpi"><div className="kpi-l">{t('low')}</div><div className="kpi-v">{low.length}</div></div>
          <div className="kpi"><div className="kpi-l">{t('open1')}</div><div className={'kpi-v' + (open.length ? ' t-bad' : '')}>{open.length}</div></div>
        </div>
        <div className="card"><h2 style={{ marginBottom: 10 }}>{t('byZone')}</h2>
          {byZ.map(x => <div key={x.z} className="hbar"><span className="hbar-l">{ZIC[x.z]} {t('z.' + x.z)}</span><div className="bar"><motion.i style={{ background: col(x.avg) }} initial={{ width: 0 }} animate={{ width: (x.avg ? (x.avg - 1) / 4 * 100 : 0) + '%' }} transition={softSpring} /></div><span className="hbar-r">{x.avg ? fmt1(x.avg) + ' ★' : '—'} · {x.n}</span></div>)}
        </div>
        <div className="card">
          <div className="row" style={{ marginBottom: 8 }}><h2>{t('feed')}</h2><span className="sp" />
            <Segmented size="sm" value={rz} onChange={setRz} items={[{ value: 'all', label: t('all') }, ...ZS.map(z => ({ value: z, label: ZIC[z] + ' ' + t('z.' + z) }))]} /></div>
          {list.length ? <div className="rv-list">{list.slice(0, 100).map(r => (
            <div className="rv" key={r.id}><Face r={r.rating} size={36} />
              <div className="rv-b"><b>{r.station} · {t('z.' + r.zone)}</b> {r.rating <= 2 && <span className={'pill ' + (r.status === 'new' ? 'p-r' : 'p-g')}>{r.status === 'new' ? '1–2' : t('done')}</span>}
                <div className="small gp-muted">{new Date(r.t).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · {ago(Date.now() - r.t, lang)} {t('ago')} · {(t('src') || {})[r.src] || r.src} · {r.lang || ''}</div>
                <div className="small">{(r.chips || []).map(k => chipName(r.zone, k, lang)).join(', ') || <span className="gp-muted">{t('noReasons')}</span>}{r.comment ? ' · «' + r.comment + '»' : ''}</div>
                {r.hasContact && <div className="rv-contact"><ContactButton id={r.id} lang={lang} /></div>}</div>
            </div>))}</div> : <div className="empty">{t('empty')}</div>}
        </div>
      </>}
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
  const t = k => I[lang][k] ?? I.ru[k];
  return (
    <>
      {route.view === 'guest' ? <GuestFlow route={route} lang={lang} setLang={setLang} toast={toast} />
        : route.view === 'tags' ? <Tags lang={lang} setLang={setLang} toast={toast} />
          : route.view === 'results' ? <Results lang={lang} setLang={setLang} />
            : <div className="gp"><div className="card empty" style={{ marginTop: 40 }}>{t('nostation')}</div></div>}
      <div className="toast-host" role="status" aria-live="polite">
        <AnimatePresence>{toastMsg && <motion.div key={toastMsg.id} className="toast" initial={{ y: -40, scale: .6, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: -30, scale: .7, opacity: 0 }} transition={{ type: 'spring', damping: 24, stiffness: 380 }}><span className="toast-ic">✓</span><span>{toastMsg.x}</span></motion.div>}</AnimatePresence>
      </div>
    </>
  );
}
