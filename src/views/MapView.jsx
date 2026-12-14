import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, toast } from '../lib/store.js';
import { t, loc } from '../lib/i18n.jsx';
import { fmt, f1, f2, stColor, stText } from '../lib/format.js';
import { MAP_CONFIG } from '../lib/data.js';
import { ST, FIL, ZT, zn, sAgg, zAgg, openAlerts } from '../lib/model.js';
import { BrandLogo, brandName } from '../lib/brands.jsx';
import { openGuest, openStation } from '../lib/nav.js';
import { LIVE } from '../lib/live.js';
import { create, hasXY, distKm, title, stKey } from '../components/stationMap.js';
import { SearchField, ToggleChip, Button, IconButton, spring } from '../ui/kit.jsx';
import { Select } from '../ui/Select.jsx';
import { Icon } from '../ui/Icon.jsx';
import { useMedia } from '../ui/Overlay.jsx';
import { KkMark } from '../components/StationSheet.jsx';

const mapStations = () => ST.filter(s => !s.hotel);
const routeUrl = (s, p) => { const R = MAP_CONFIG.route || {}; return ((R.urls || {})[p || R.provider] || '').replace(/\{lat\}/g, s.lat).replace(/\{lng\}/g, s.lng) };

export default function MapView() {
  const S = useStore();
  const mobile = useMedia('(max-width: 760px)');
  const host = useRef(null), sm = useRef(null), panel = useRef(null), shell = useRef(null);
  const [q, setQ] = useState(''), [fil, setFil] = useState(''), [svc, setSvc] = useState({ shop: false, cafe: false, wc: false });
  const [sel, setSel] = useState(null), [user, setUser] = useState(null), [near, setNear] = useState([]), [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState('peek');
  const swiped = useRef(false);   // свайп по «ручке» не должен срабатывать ещё и как нажатие
  const active = !!(q.trim() || fil || svc.shop || svc.cafe || svc.wc);
  const distTo = s => user && hasXY(s) ? distKm(user, [s.lat, s.lng]) : null;
  const fmtDist = d => d < 1 ? t('map.m', { v: fmt(Math.max(10, Math.round(d * 100) * 10)) }) : t('map.km', { v: d < 10 ? f1(d) : fmt(d) });
  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase().replace(/‑/g, '-');
    let arr = mapStations().filter(s => (!fil || String(s.fil) === fil) && (!svc.shop || s.market) && (!svc.cafe || s.cafe) && (!svc.wc || s.wc)
      && (!qq || [s.num, s.city.ru, s.city.kk, s.addr.ru, s.addr.kk, s.brand, brandName(s.brand)].join(' ').toLowerCase().includes(qq)));
    if (user) arr = arr.slice().sort((a, b) => (distTo(a) ?? 1e9) - (distTo(b) ?? 1e9));
    return arr;
  }, [q, fil, svc, user]);

  // высота карты = видимая часть экрана
  const fit = () => { const sh = shell.current; if (!sh) return; const top = sh.getBoundingClientRect().top + scrollY; sh.style.height = Math.max(460, Math.round(innerHeight - top - (mobile ? 84 : 20))) + 'px'; sm.current && sm.current.invalidate() };
  useEffect(() => {
    sm.current = create(host.current, {
      onSelect: s => { setSel(s); setSheet('open') }, onLocate: () => locate(),
      bottomInset: () => matchMedia('(max-width: 760px)').matches && panel.current ? panel.current.offsetHeight * .75 : 0
    });
    fit(); sm.current.setStations(filtered, { fit: true, instant: true });
    addEventListener('resize', fit);
    return () => { removeEventListener('resize', fit); sm.current.destroy(); sm.current = null };
  }, []);
  useEffect(() => { fit() }, [mobile]);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return } const tm = setTimeout(() => sm.current && sm.current.setStations(filtered, { fit: !active || filtered.length > 0 }), 140); return () => clearTimeout(tm) }, [filtered]);
  const liveVer = useRef(LIVE.ver);   // пришли новые реальные оценки — обновляем маркеры, масштаб не трогаем
  useEffect(() => { if (liveVer.current !== LIVE.ver && sm.current) { liveVer.current = LIVE.ver; sm.current.setStations(filtered, { fit: false }) } }, [LIVE.ver]);
  useEffect(() => { sm.current && sm.current.refreshTexts() }, [S.lang]);
  useEffect(() => { const f = e => { if (e.key === 'Escape' && sel && !document.querySelector('.sheet-wrap,.dlg-wrap')) close() }; addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [sel]);

  const pick = s => sm.current.select(s, { from: 'list' });
  const close = () => { const s = sel; setSel(null); sm.current.select(null, { notify: false }); requestAnimationFrame(() => { const r = document.querySelector(`[data-sid="${s && s.id}"]`); if (r) { r.focus({ preventScroll: true }); r.scrollIntoView({ block: 'nearest' }) } }) };
  function locate() {
    if (!navigator.geolocation) { toast(t('map.geo.unsupported'), '📍'); return }
    setBusy(true); toast(t('map.locating'), '📍');
    navigator.geolocation.getCurrentPosition(p => {
      setBusy(false);
      const u = [p.coords.latitude, p.coords.longitude]; setUser(u);
      sm.current.setUser({ lat: u[0], lng: u[1], acc: p.coords.accuracy });
      const nr = mapStations().filter(s => hasXY(s) && s.status === 'open').map(s => ({ s, d: distKm(u, [s.lat, s.lng]) })).sort((a, c) => a.d - c.d).slice(0, MAP_CONFIG.nearestCount || 3);
      setNear(nr.map(x => x.s.id)); sm.current.setNear(nr.map(x => x.s.id));
      if (!nr.length) return;
      setSel(nr[0].s); setSheet('open'); sm.current.select(nr[0].s, { fly: false, notify: false }); sm.current.showNear(nr.map(x => x.s));
      toast(t('map.nearToast', { d: fmtDist(nr[0].d) }), '📍');
    }, e => { setBusy(false); toast(e.code === 1 ? t('map.geo.denied') : t('map.geo.fail'), '⚠️') }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }
  const reset = () => { setQ(''); setFil(''); setSvc({ shop: false, cafe: false, wc: false }) };

  const list = (
    <div className="sm-list">
      <div className="sm-tools">
        <SearchField value={q} onChange={setQ} placeholder={t('map.searchPh')} label={t('map.searchLbl')} onFocus={() => setSheet('open')} />
        <motion.button type="button" whileTap={{ scale: .97 }} className={'sm-near-btn' + (busy ? ' busy' : '')} onClick={locate} disabled={busy}><Icon name="locate" size={17} /><span>{t('map.nearest')}</span></motion.button>
        <div className="sm-filters">
          <Select value={fil} onChange={setFil} label={t('map.filLbl')} size="sm" searchable options={[{ value: '', label: t('map.allFil') }, ...Object.values(FIL).map(b => ({ value: String(b.id), label: loc(b.cities), desc: loc(b.code) }))]} />
          {['shop', 'cafe', 'wc'].map(k => <ToggleChip key={k} on={svc[k]} onClick={() => setSvc(x => ({ ...x, [k]: !x[k] }))}>{t('map.svc.' + k)}</ToggleChip>)}
        </div>
        <div className="sm-count" role="status">{t('map.found', { n: fmt(filtered.length) })}{user ? ' · ' + t('map.byDist') : ''}</div>
      </div>
      <ul className="sm-rows">
        {filtered.length ? filtered.slice(0, 400).map(s => {
          const a = sAgg(s, 7), d = distTo(s);
          return (
            <li key={s.id}><button type="button" data-sid={s.id} className={'sm-row' + (sel === s ? ' on' : '') + (near.includes(s.id) ? ' near' : '')} onClick={() => pick(s)}>
              <span className={'sm-ava st-' + stKey(a.avg)}><Icon name="pump" size={17} stroke={2} /></span>
              <span className="sm-row-t"><b>{title(s)}</b><small><BrandLogo brand={s.brand} size="xs" /> {loc(s.city)}{s.status !== 'open' ? ' · ' + t('stat.' + s.status) : ''}{hasXY(s) ? '' : ' · ' + t('map.noCoordsShort')}</small></span>
              <span className="sm-row-r">{d != null && <b>{fmtDist(d)}</b>}<small className={stText(a.avg)}>{a.avg ? f2(a.avg) + ' ★' : '—'}</small></span>
              <Icon name="chevron" size={15} className="sm-chev" />
            </button></li>
          );
        }) : <li className="sm-empty">{t('map.empty')}<Button variant="tinted" size="sm" onClick={reset}>{t('map.reset')}</Button></li>}
      </ul>
    </div>
  );

  const card = sel && (() => {
    const s = sel, a7 = sAgg(s, 7), a30 = sAgg(s), al = openAlerts().filter(r => r.z.st === s).length, d = distTo(s);
    const sv = [s.market && t('map.svc.shop'), s.cafe && t('map.svc.cafe'), s.wc && t('map.svc.wc')].filter(Boolean);
    const none = <span className="muted">{t('map.noData')}</span>;
    const Row = ({ ic, lbl, children, right }) => <li className="sm-irow"><span className="sm-iic"><Icon name={ic} size={16} /></span><div className="sm-it"><small>{lbl}</small><div>{children}</div></div>{right && <span className="sm-ir">{right}</span>}</li>;
    const R = MAP_CONFIG.route || {}; const alt = Object.keys(R.urls || {}).filter(p => p !== R.provider);
    const nm = p => { const k = 'map.rt.' + p, v = t(k); return v === k ? (R.names || {})[p] || p : v };
    return (
      <div className="sm-card">
        <div className="sm-card-in">
          <div className="sm-ch">
            <span className={'sm-ic st-' + stKey(a7.avg)}><Icon name="pump" size={20} stroke={2} /></span>
            <div className="sm-ct"><h2>{title(s)}</h2><div className="muted small sm-brand"><BrandLogo brand={s.brand} size="xs" /> {loc(s.city)}{s.status !== 'open' ? ' · ' + t('stat.' + s.status) : ''}</div></div>
            <IconButton icon="close" size={14} label={t('map.close')} onClick={close} />
          </div>
          <div className="sm-stats">
            <div><b className={stText(a7.avg)}>{a7.avg ? f2(a7.avg) : '—'}</b><span>{t('map.stat.rating')}</span></div>
            <div><b>{fmt(a30.n)}</b><span>{t('map.stat.reviews')}</span></div>
            <div><b className={al ? 't-bad' : ''}>{al}</b><span>{t('map.stat.alerts')}</span></div>
          </div>
          <ul className="sm-info">
            <Row ic="pin" lbl={t('map.addr')} right={d != null ? t('map.dist', { d: fmtDist(d) }) : null}>{loc(s.addr)} <KkMark s={s} /></Row>
            <Row ic="phone" lbl={t('map.phone')}>{s.phone ? <a href={'tel:' + String(s.phone).replace(/[^\d+]/g, '')}>{s.phone}</a> : none}</Row>
            <Row ic="clock" lbl={t('map.hours')}>{s.hours ? loc(s.hours) : none}</Row>
            <Row ic="store" lbl={t('map.services')}>{sv.length ? sv.map(x => <span key={x} className="sm-tag">{x}</span>) : <span className="muted">{t('map.noSvc')}</span>}</Row>
          </ul>
          {!hasXY(s) ? <div className="sm-note">{t('map.noCoords')}</div> : s.coordCheck ? <div className="sm-note">{t('map.approx')}</div> : null}
          <h3 className="sm-h3">{t('map.zones')}</h3>
          <ul className="sm-zones">{s.zones.map(z => { const x = zAgg(z), tag = t('tag.' + z.status); return (
            <li key={z.k}><button type="button" className="sm-zone" onClick={() => openGuest(s, z.k)} aria-label={t('map.zoneOpen', { z: zn(z.k, 'n') })}>
              <span className="sm-zava" aria-hidden="true">{ZT[z.k].ic}<i style={{ background: stColor(x.avg) }} /></span>
              <span className="sm-row-t"><b>{zn(z.k, 'n')}</b><small>{x.n ? t('map.zoneSub', { n: x.n, tag }) : t('map.zoneNone', { tag })}</small></span>
              <span className="sm-row-r"><b className={stText(x.avg)}>{x.avg ? f2(x.avg) : '—'}</b></span>
              <Icon name="chevron" size={15} className="sm-chev" />
            </button></li>) })}</ul>
        </div>
        <div className="sm-actions">
          {hasXY(s) && <><a className="btn btn-filled btn-md" href={routeUrl(s)} target="_blank" rel="noopener"><Icon name="route" size={18} /> {t('map.route')}</a>
            {alt.length > 0 && <div className="sm-alt">{t('map.routeIn')} {alt.map((p, i) => <span key={p}>{i > 0 && ' · '}<a href={routeUrl(s, p)} target="_blank" rel="noopener">{nm(p)}</a></span>)}</div>}</>}
          <Button variant="gray" onClick={() => openStation(s)}>{t('map.more')}</Button>
        </div>
      </div>
    );
  })();

  return (
    <div className="smp">
      <div className="ph"><div className="ph-t"><div className="eyebrow">{t('map.sub', { n: fmt(mapStations().length) })}</div><h1 className="large-title">{t('map.h1')}</h1></div></div>
      <div className="smp-shell" ref={shell}>
        <div className="smp-map" ref={host} role="region" aria-label={t('map.h1')} />
        <motion.aside ref={panel} className={'smp-panel' + (mobile ? ' mob' : '')} data-sheet={sheet}
          animate={mobile ? { y: sheet === 'open' ? 0 : 'calc(100% - 150px)' } : { y: 0 }} transition={{ type: 'spring', damping: 34, stiffness: 340 }}>
          {mobile && <button type="button" className="sm-grab" aria-expanded={sheet === 'open'} aria-label={t('map.sheet')}
            onClick={() => { if (swiped.current) { swiped.current = false; return } setSheet(x => x === 'open' ? 'peek' : 'open') }}
            onPointerDown={e => { const y0 = e.clientY; swiped.current = false; const up = ev => { const dy = ev.clientY - y0; if (Math.abs(dy) > 8) { swiped.current = true; setSheet(dy < 0 ? 'open' : 'peek') } removeEventListener('pointerup', up) }; addEventListener('pointerup', up) }}><i /></button>}
          <div className="sm-views">
            <AnimatePresence mode="popLayout" initial={false}>
              {sel ? <motion.div key={'c' + sel.id} className="sm-view" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={spring}>{card}</motion.div>
                : <motion.div key="list" className="sm-view" initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0 }} transition={spring}>{list}</motion.div>}
            </AnimatePresence>
          </div>
        </motion.aside>
      </div>
    </div>
  );
}
