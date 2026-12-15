// Служебные экраны страницы гостя: ссылки и QR-коды для меток (#tags) и результаты (#results).
// Грузятся отдельно, только когда их открыли, — гостю у таблички они не нужны.
import { useEffect, useMemo, useState } from 'react';
import { CONFIG } from './config.js';
import { ALLZ, ZONES, chipName } from './texts.js';
import { STATIONS, ST, zonesOf, baseUrl, tagHash, fmt1, tr } from './common.js';
import { LangSwitch } from './lite.jsx';
import { BrandLogo, brandName } from '../lib/brands.jsx';
import { QR } from '../lib/qr.jsx';
import { Face } from '../ui/Face.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Button, HBar, Kpi, Segmented } from '../ui/kit.jsx';
import { Scale } from '../ui/Scale.jsx';
import { Select } from '../ui/Select.jsx';
import { ContactButton } from '../components/ContactButton.jsx';

function Nav({ cur, lang, setLang, t }) {
  return (
    <nav className="gp-nav" aria-label="Разделы">
      <Segmented value={cur} onChange={v => { location.hash = v }} items={[{ value: 'tags', label: t('navTags') }, { value: 'results', label: t('navRes') }]} />
      <span className="sp" /><LangSwitch lang={lang} setLang={setLang} />
    </nav>
  );
}

function Tags({ lang, setLang, toast }) {
  const t = tr(lang);
  const [st, setSt] = useState(() => { try { return localStorage.getItem('g-tag-st') || CONFIG.defaultStation } catch (e) { return CONFIG.defaultStation } });
  const s = ST[st] || STATIONS[0];
  const opts = useMemo(() => STATIONS.map(x => ({ value: x.num, label: `${x.num} · ${brandName(x.brand)}`, desc: lang === 'kk' ? x.city.kk : x.city.ru, icon: <BrandLogo brand={x.brand} size="xs" />, search: x.city.ru + ' ' + x.city.kk })), [lang]);
  const copy = (u, el) => navigator.clipboard.writeText(u).then(() => toast(t('copied')), () => { const sel = getSelection(), r = document.createRange(); r.selectNodeContents(el); sel.removeAllRanges(); sel.addRange(r); toast(t('copyFail')) });
  return (
    <div className="gp-wide">
      <Nav cur="tags" lang={lang} setLang={setLang} t={t} />
      <div><h1 className="large-title">{t('tagsH')}</h1><p className="gp-muted gp-lead">{t('tagsSub')}</p></div>
      <div className="row"><span className="field-l">{t('station')}</span><Select value={s.num} onChange={v => { setSt(v); try { localStorage.setItem('g-tag-st', v) } catch (_) { } }} options={opts} label={t('station')} searchable menuWidth={340} /></div>
      {!CONFIG.artifactUrl && <div className="small gp-muted">{t('noUrl')}</div>}
      <div className="gp-grid">
        {zonesOf(s.num).map(z => {
          const u = baseUrl() + '#' + tagHash(s.num, z), uq = baseUrl() + '#' + tagHash(s.num, z, 'qr');
          return (
            <div key={z} className="card gp-tag">
              <h2 className="i-t"><Icon name={z} />{t('z.' + z)}</h2>
              <div className="gp-url">{u}</div>
              <div className="row"><Button size="sm" variant="tinted" onClick={e => copy(u, e.currentTarget.closest('.gp-tag').querySelector('.gp-url'))}>{t('copy')}</Button><a className="btn btn-gray btn-sm" href={u} target="_blank" rel="noopener">{t('open')}</a></div>
              <div className="gp-qr"><QR text={uq} size={140} pad={1} /></div>
              <div className="small gp-muted gp-c">{t('qrLink')}</div>
            </div>
          );
        })}
      </div>
      <div className="card"><h2>{t('howH')}</h2><ol className="gp-steps">{t('how').map((x, i) => <li key={i}>{x}</li>)}</ol></div>
    </div>
  );
}

function ago(ms, lang) { const k = lang === 'kk', m = Math.max(0, Math.floor(ms / 60000)); if (m < 60) return m + ' мин'; const h = Math.floor(m / 60); if (h < 24) return h + (k ? ' сағ' : ' ч'); return Math.floor(h / 24) + (k ? ' күн' : ' д') }

function Results({ lang, setLang }) {
  const t = tr(lang);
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
  return (
    <div className="gp-wide">
      <Nav cur="results" lang={lang} setLang={setLang} t={t} />
      <div><h1 className="large-title">{t('resH')}</h1><p className="gp-muted gp-lead">{t('resSubSheet')}{CONFIG.sheetUrl && <> · <a href={CONFIG.sheetUrl} target="_blank" rel="noopener">{t('openSheet')}</a></>}</p></div>
      {state === 'nodb' ? <div className="card empty">{t('noDb')}</div> : state === 'loading' ? <div className="card empty"><span className="spin" /> {t('loading')}</div> : <>
        <div className="kpis">
          <Kpi label={t('total')} value={n} /><Kpi label={t('avg')} value={avg ? fmt1(avg) : '—'} /><Kpi label={t('low')} value={low.length} /><Kpi label={t('open1')} value={open.length} tone={open.length ? 't-bad' : ''} />
        </div>
        <div className="card"><h2 className="mb">{t('byZone')}</h2>
          {byZ.map(x => <HBar key={x.z} label={t('z.' + x.z)} value={x.n / Math.max(...byZ.map(y => y.n), 1) * 100} right={<span className="score">{x.n} · <b>{x.avg ? fmt1(x.avg) : '—'}</b><Scale v={x.avg} /></span>} />)}
        </div>
        <div className="card">
          <div className="row mb-l"><h2>{t('feed')}</h2><span className="sp" />
            <Segmented size="sm" value={rz} onChange={setRz} items={[{ value: 'all', label: t('all') }, ...ZS.map(z => ({ value: z, label: t('z.' + z) }))]} /></div>
          {list.length ? <div className="rv-list">{list.slice(0, 100).map(r => (
            <div className="rv" key={r.id}><Face r={r.rating} size={40} />
              <div className="rv-b"><b>{r.station} · {t('z.' + r.zone)}</b> {r.rating <= 2 && <span className={'pill ' + (r.status === 'new' ? 'p-r' : 'p-g')}>{r.status === 'new' ? t('open1') : t('done')}</span>}
                <div className="small gp-muted">{new Date(r.t).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · {ago(Date.now() - r.t, lang)} {t('ago')} · {(t('src') || {})[r.src] || r.src} · {r.lang || ''}</div>
                <div className="small">{(r.chips || []).map(k => chipName(r.zone, k, lang)).join(', ') || <span className="gp-muted">{t('noReasons')}</span>}{r.comment ? ' · «' + r.comment + '»' : ''}</div>
                {r.hasContact && <div className="rv-contact"><ContactButton id={r.id} lang={lang} /></div>}</div>
            </div>))}</div> : <div className="empty">{t('empty')}</div>}
        </div>
      </>}
    </div>
  );
}

export default function Staff({ view, lang, setLang, toast }) {
  return view === 'tags' ? <Tags lang={lang} setLang={setLang} toast={toast} /> : <Results lang={lang} setLang={setLang} />;
}
