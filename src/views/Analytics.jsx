import { motion } from 'framer-motion';
import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.jsx';
import { fmt, f1, f2, pct, pc1, sumObj } from '../lib/format.js';
import { INS } from '../lib/data.js';
import { ST, FIL, BRANDS, ZT, zn, chip, sAgg, zAgg, inScope, scopeStations, filCode, filCities } from '../lib/model.js';
import { BrandLogo } from '../lib/brands.jsx';
import { openExport } from '../lib/nav.js';
import { Card, PageHead, Button, HBar, Dot, stagger, item, softSpring } from '../ui/kit.jsx';
import { SrcTag } from '../components/common.jsx';

function NetsCard() {
  const ss = ST.filter(s => inScope(s)), ms = INS ? INS.ms.rating.stations : {}, bs = INS ? INS.complaints.byStation : {};
  const by = {}; ss.forEach(s => { (by[s.brand] = by[s.brand] || []).push(s) });
  const rows = BRANDS.filter(b => by[b]).map(b => {
    const a = by[b], m = a.filter(s => ms[s.num]).map(s => ms[s.num].score), cp = a.reduce((x, s) => x + sumObj(bs[s.num]), 0);
    let n = 0, sum = 0, low = 0; a.forEach(s => { const g = sAgg(s); n += g.n; sum += g.sum; low += g.low });
    return { b, st: a.length, hotel: a.some(s => s.hotel), msN: m.length, msAvg: m.length ? m.reduce((x, y) => x + y, 0) / m.length : null, cp, cpPer: a.length ? cp / a.length : 0, nfc: n ? sum / n : null, low: n ? low / n : null };
  });
  if (!rows.length) return null;
  const na = <dd className="na">{t('nc.na')}</dd>;
  return (
    <Card title={t('nc.h')} sub={t('nc.sub')} className="mb-l">
      <motion.div className="nc-grid" variants={stagger} initial="hidden" animate="show">
        {rows.map(r => (
          <motion.div key={r.b} className="nc" variants={item}>
            <div className="nc-h"><BrandLogo brand={r.b} size="md" /><span className="small muted">{t(r.hotel ? 'nc.hotels' : 'nc.stations', { n: fmt(r.st) })}</span></div>
            <dl>
              <dt>{t('nc.ms')}</dt>{r.msN ? <dd>{pc1(r.msAvg)} <span className="muted small">· {r.msN}</span></dd> : na}
              <dt>{t('nc.cp')}</dt>{r.hotel ? na : <dd>{fmt(r.cp)} <span className="muted small">· {f1(r.cpPer)} {t('nc.perSt')}</span></dd>}
              <dt className="nc-demo">{t('nc.nfc')} <SrcTag k="demo" /></dt>{r.nfc != null ? <dd>{f2(r.nfc)} <span className="muted small">· 1–2: {pct(r.low)}</span></dd> : na}
            </dl>
          </motion.div>
        ))}
      </motion.div>
    </Card>
  );
}

export default function Analytics() {
  const S = useStore();
  const ss = scopeStations(); const zs = ss.flatMap(s => s.zones);
  const rc = {}, rs = {}; zs.forEach(z => { for (const c in z.chips7) { if (!ZT[z.k].low.includes(c)) continue; rc[c] = (rc[c] || 0) + z.chips7[c]; (rs[c] = rs[c] || new Set()).add(z.st.id) } });
  const reasons = Object.entries(rc).sort((a, b) => b[1] - a[1]).slice(0, 10); const rmax = reasons.length ? reasons[0][1] : 1;
  const dn = [], da = []; for (let d = 0; d < 30; d++) { let n = 0, sum = 0; zs.forEach(z => { n += z.n[d]; sum += z.sum[d] }); dn.push(n); da.push(n ? sum / n : null) }
  const nmax = Math.max(...dn, 1);
  const av = da.slice().reverse(); const ln = av.map((a, i) => a == null ? '' : `${i ? 'L' : 'M'}${i * 16 + 8} ${100 - ((a - 3.5) / 1.5) * 90}`).join('');
  const ct = {}; zs.forEach(z => { const k = z.k === 'lobbywc' ? 'wc' : z.k; ct[k] = ct[k] || { nfc: 0, qr: 0 }; ct[k].nfc += z.nfc; ct[k].qr += z.qr });
  const fr = Object.keys(FIL).map(f => { const st = ss.filter(s => s.fil == f); let n = 0, tr = 0; st.forEach(s => { n += sAgg(s).n; tr += s.traffic * 30 }); return { f, v: tr ? n / tr * 100 : 0, st: st.length } }).filter(x => x.st).sort((a, b) => b.v - a.v); const fmax = Math.max(...fr.map(x => x.v), 1);
  return (
    <>
      <PageHead eyebrow={`${S.role === 'ceo' ? t('cab.net') : S.role === 'fil' ? t('an.scopeFil') : t('an.scopeMgr')} · ${t('an.demo')}`} title={t('an.h1')}>
        <Button variant="gray" size="sm" icon="excel" onClick={() => openExport('analytics')}>{t('xl.btnShort')}</Button>
      </PageHead>
      <NetsCard />
      <div className="grid g2">
        <Card title={t('an.reasons')} delay={.02}>
          {reasons.length ? reasons.map(([c, v]) => <HBar key={c} label={chip(c)} value={v / rmax * 100} color="var(--orange)" right={<span className="muted">{t('an.objs', { v, n: rs[c].size })}</span>} />) : <div className="muted">{t('an.noData')}</div>}
          <div className="small muted" style={{ marginTop: 10 }}>{t('an.example', { r: reasons[0] ? chip(reasons[0][0]).toLocaleLowerCase(S.lang) : '—', n: reasons[0] ? rs[reasons[0][0]].size : 0 })}</div>
        </Card>
        <Card title={t('an.trend')} delay={.06}>
          <svg viewBox="0 0 480 110" className="chart" aria-hidden="true">
            {dn.slice().reverse().map((n, i) => <motion.rect key={i} className="an-bar" x={i * 16 + 2} width="12" rx="3" initial={{ y: 100, height: 0 }} whileInView={{ y: 100 - n / nmax * 90, height: n / nmax * 90 }} viewport={{ once: true }} transition={{ ...softSpring, delay: i * .015 }} />)}
            <motion.path d={ln} fill="none" stroke="var(--blue)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.2, delay: .3, ease: [.22, 1, .36, 1] }} />
          </svg>
          <div className="legend"><span><Dot color="var(--bar-soft)" />{t('an.legBars', { n: fmt(nmax) })}</span><span><Dot color="var(--blue)" />{t('an.legLine', { a: f1(3.5) })}</span></div>
        </Card>
        <Card title={t('an.resp')} sub={t('an.respSub')} delay={.1}>
          {fr.map(x => <HBar key={x.f} label={<>{filCode(x.f)} <span className="muted small">{filCities(x.f)}</span></>} value={x.v / fmax * 100} color={x.v >= .5 ? 'var(--green)' : 'var(--orange)'} right={f2(x.v)} />)}
          <div className="small muted" style={{ marginTop: 8 }}>{t('an.respNote')}</div>
        </Card>
        <Card title={t('an.nfc')} delay={.14}>
          {Object.entries(ct).map(([k, v]) => { const tt = v.nfc + v.qr; return tt ? <div key={k} className="hbar"><span className="hbar-l">{zn(k, 'n')}</span><div className="bar"><motion.i style={{ background: 'var(--blue)' }} initial={{ width: 0 }} whileInView={{ width: v.nfc / tt * 100 + '%' }} viewport={{ once: true }} transition={softSpring} /><motion.i style={{ background: 'var(--neutral-bar)' }} initial={{ width: 0 }} whileInView={{ width: v.qr / tt * 100 + '%' }} viewport={{ once: true }} transition={softSpring} /></div><span className="hbar-r">{t('an.nfcShare', { p: pct(v.nfc / tt) })}</span></div> : null })}
          <div className="small muted" style={{ marginTop: 8 }}>{t('an.nfcNote')}</div>
        </Card>
        <Card title={t('an.ab')} sub={t('an.abSub')} delay={.18}>
          <HBar label={t('an.abA')} value={100} color="var(--green)" right={f2(.34)} />
          <HBar label={t('an.abB')} value={56} color="var(--neutral-bar)" right={f2(.19)} />
          <div className="small muted" style={{ marginTop: 8 }}>{t('an.abNote')}</div>
        </Card>
        <Card title={t('an.ms')} delay={.22}>
          <div className="tw"><table className="cmp">
            <thead><tr><th></th><th>{t('an.ms.mp')}</th><th>{t('an.ms.nfc')}</th></tr></thead>
            <tbody>
              <tr><td>{t('an.ms.r1')}</td><td data-l={t('an.ms.mp')}>{t('an.ms.visits', { n: fmt(INS ? INS.ms.forms : 160) })}</td><td data-l={t('an.ms.nfc')}>{t('an.ms.revs', { n: fmt(zs.reduce((a, z) => a + zAgg(z).n, 0)) })}</td></tr>
              <tr><td>{t('an.ms.r2')}</td><td data-l={t('an.ms.mp')}>{t('an.ms.r2a')}</td><td data-l={t('an.ms.nfc')}>{t('an.ms.r2b')}</td></tr>
              <tr><td>{t('an.ms.r3')}</td><td data-l={t('an.ms.mp')}>{t('an.ms.r3a')}</td><td data-l={t('an.ms.nfc')}>{t('an.ms.r3b')}</td></tr>
            </tbody>
          </table></div>
          <div className="small muted" style={{ marginTop: 8 }}>{t('an.ms.note')}</div>
        </Card>
      </div>
    </>
  );
}
