// Окно «Экспорт в Excel»: что выгрузить, фильтры (кастомные списки), предпросмотр числа строк, готовый файл.
import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { S, set, toast, useStore } from '../lib/store.js';
import { t, loc } from '../lib/i18n.jsx';
import { fmt, mName } from '../lib/format.js';
import { ST, FIL, BRANDS } from '../lib/model.js';
import { brandName, BrandLogo } from '../lib/brands.jsx';
import { build, model, download, SHEETS, months, pageFilters, scopeTxt, X } from '../lib/exportCore.js';
import { Dialog } from '../ui/Overlay.jsx';
import { Select } from '../ui/Select.jsx';
import { Button, IconButton, Switch, spring } from '../ui/kit.jsx';
import { Icon } from '../ui/Icon.jsx';

export function ExportDialog() {
  const st = useStore();
  const open = !!st.exportCat;
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {   // при открытии — фильтры текущей страницы
    if (!open) return;
    const page = pageFilters(), pf = page.f;
    setF({ cat: SHEETS[st.exportCat] ? st.exportCat : 'all', brand: pf.brand || 'all', fil: pf.fil || 'all', sev: pf.sev || 'all', status: pf.status || 'all', sort: pf.sort || 'ms', from: 0, to: months().length - 1, usePage: true, page });
    setRes(null); setErr(''); setBusy(false);
  }, [open]);
  const close = () => set({ exportCat: null });
  const opts = f && (() => {
    const o = { brand: f.brand, fil: f.fil, sev: f.sev, status: f.status, sort: f.sort, from: f.from, to: f.to, q: '', onlyMs: false };
    if (f.usePage && f.page) { if (f.page.f.q) o.q = f.page.f.q; if (f.page.f.onlyMs) o.onlyMs = true }
    if (o.from > o.to) [o.from, o.to] = [o.to, o.from];
    return o;
  })();
  const rows = useMemo(() => {
    if (!f) return 0; const M = model(opts);
    return SHEETS[f.cat].map(k => ({ rating: M.rating.length, problems: M.journal.length + M.alerts.length, analytics: null, nets: M.nets.length, regions: M.regions.length })[k]).filter(v => v != null).reduce((a, b) => a + b, 0);
  }, [f, st.lang, st.role]);
  const run = async () => {
    if (busy) return; setBusy(true); setErr('');
    try { const r = await build(f.cat, opts); setRes(r); download(r); toast(X('toast', { f: r.file }), '✓') }
    catch (e) { console.error(e); setErr(X('err', { m: e.message || String(e) })) }
    finally { setBusy(false) }
  };
  const up = p => setF(x => ({ ...x, ...p }));
  const ms = months();
  const cats = [['all', X('cat.all'), X('cat.allS'), 'excel'], ['rating', X('sh.rating'), X('cat.ratingS'), 'rating'], ['problems', X('sh.problems'), X('cat.problemsS'), 'problems'], ['analytics', X('cat.analytics'), X('cat.analyticsS'), 'analytics']];
  const pfTxt = f && f.page && f.page.d.length ? f.page.d.join(' · ') : '';

  return (
    <Dialog open={open} onClose={close} label={X('title')} className="lg">
      {f && (
        <div className="xl">
          <div className="xl-h">
            <span className="xl-ic"><Icon name="excel" size={22} /></span>
            <div style={{ flex: 1, minWidth: 0 }}><h2>{X('title')}</h2><div className="small muted">{X('lead')}</div></div>
            <IconButton icon="close" label={X('close')} size={15} onClick={close} />
          </div>
          <AnimatePresence mode="wait" initial={false}>
            {!res ? (
              <motion.div key="form" className="xl-b" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={spring}>
                <div className="field-l" style={{ marginBottom: 8 }}>{X('what')}</div>
                <div className="xl-cats" role="radiogroup">
                  {cats.map(([k, l, s, ic]) => (
                    <motion.button key={k} type="button" role="radio" aria-checked={f.cat === k} whileTap={{ scale: .97 }} transition={spring}
                      className={'xl-cat' + (f.cat === k ? ' on' : '')} onClick={() => up({ cat: k })}>
                      <span className="xl-cat-ic"><Icon name={ic} size={18} /></span>
                      <span className="xl-cat-t"><b>{l}</b><small>{s}</small></span>
                      <span className="xl-radio">{f.cat === k && <motion.span layoutId="xl-r" className="xl-radio-dot" transition={spring} />}</span>
                    </motion.button>
                  ))}
                </div>
                <div className="xl-grid">
                  <label className="field"><span className="field-l">{X('f.brand')}</span>
                    <Select value={f.brand} onChange={v => up({ brand: v })} label={X('f.brand')} options={[{ value: 'all', label: X('all.brand') }, ...BRANDS.filter(b => !ST.some(s => s.brand === b && s.hotel)).map(b => ({ value: b, label: brandName(b), icon: <BrandLogo brand={b} size="xs" /> }))]} /></label>
                  <label className="field"><span className="field-l">{X('f.fil')}</span>
                    <Select value={String(f.fil)} onChange={v => up({ fil: v })} label={X('f.fil')} options={[{ value: 'all', label: X('all.fil') }, ...Object.values(FIL).sort((a, b) => a.id - b.id).map(b => ({ value: String(b.id), label: loc(b.code) + ' · ' + loc(b.cities), short: loc(b.code) + ' · ' + loc(b.cities) }))]} /></label>
                  <label className="field"><span className="field-l">{X('f.sev')}</span>
                    <Select value={f.sev} onChange={v => up({ sev: v })} label={X('f.sev')} options={[{ value: 'all', label: X('all.sev') }, ...['high', 'mid', 'low'].map(k => ({ value: k, label: t('pr.sev.' + k), icon: <i className="dot" style={{ background: k === 'high' ? 'var(--red)' : k === 'mid' ? 'var(--orange)' : 'var(--blue)', margin: 0 }} /> }))]} /></label>
                  <label className="field"><span className="field-l">{X('f.status')} <span className="pill p-x">{X('demo')}</span></span>
                    <Select value={f.status} onChange={v => up({ status: v })} label={X('f.status')} options={[{ value: 'all', label: X('all.status') }, ...['open', 'new', 'work', 'done'].map(k => ({ value: k, label: X('st.' + k) }))]} /></label>
                  <label className="field"><span className="field-l">{X('f.sort')}</span>
                    <Select value={f.sort} onChange={v => up({ sort: v })} label={X('f.sort')} options={['ms', 'cp', 'nfc'].map(k => ({ value: k, label: X('sort.' + k) }))} /></label>
                  <div className="field"><span className="field-l">{X('f.period')}</span>
                    <div className="xl-per">
                      <Select value={String(f.from)} onChange={v => up({ from: +v })} label={X('f.from')} options={ms.map((m, i) => ({ value: String(i), label: mName(m) }))} />
                      <span aria-hidden="true" className="muted">—</span>
                      <Select value={String(f.to)} onChange={v => up({ to: +v })} label={X('f.to')} options={ms.map((m, i) => ({ value: String(i), label: mName(m) }))} />
                    </div></div>
                </div>
                {pfTxt && <div className="xl-page"><Switch checked={f.usePage} onChange={v => up({ usePage: v })} label={<span>{X('usePage')}: <b>{pfTxt}</b></span>} /></div>}
                <div className="xl-note">{X('scopeNote', { s: scopeTxt() })} {X('dataNote')}</div>
              </motion.div>
            ) : (
              <motion.div key="done" className="xl-b" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={spring}>
                <div className="xl-ok" role="status">
                  <motion.span className="xl-okic" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 14, delay: .1 }}><Icon name="check" size={24} stroke={3} /></motion.span>
                  <div><b>{X('ready')}</b><div className="small muted">{res.file} · {fmt(res.blob.size / 1024)} {X('kb')}</div></div>
                </div>
                <ul className="xl-list">
                  {res.sheets.map((s, i) => <motion.li key={s.name} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .15 + i * .05 }}><span>{s.name}</span><span className="muted">{s.rows != null ? X('rowsN', { n: fmt(s.rows) }) : ''}</span></motion.li>)}
                  {res.charts > 0 && <li><span>{X('charts')}</span><span className="muted">{res.charts}</span></li>}
                </ul>
                <div className="xl-note">{X('readyNote')}</div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="xl-f">
            {!res ? <>
              <span className="small muted">{err ? <span className="t-bad">{err}</span> : X('preview', { s: SHEETS[f.cat].length, r: fmt(rows) })}</span>
              <span className="sp" />
              <Button variant="gray" onClick={close}>{X('cancel')}</Button>
              <Button icon={busy ? null : 'excel'} onClick={run} disabled={busy}>{busy ? <span className="row" style={{ gap: 8 }}><span className="spin" />{X('making')}</span> : err ? X('retry') : X('make')}</Button>
            </> : <>
              <span className="sp" />
              <Button variant="gray" onClick={() => download(res)}>{X('again')}</Button>
              <Button variant="gray" onClick={() => setRes(null)}>{X('back')}</Button>
              <Button onClick={close}>{X('done')}</Button>
            </>}
          </div>
        </div>
      )}
    </Dialog>
  );
}
