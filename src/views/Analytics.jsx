import { useStore } from '../lib/store.js';
import { t } from '../lib/i18n.jsx';
import { fmt, f1, f2, pct, pc1, sumObj } from '../lib/format.js';
import { INS } from '../lib/data.js';
import { ST, FIL, BRANDS, ZT, zn, chip, sAgg, zAgg, inScope, scopeStations, filCode, filCities } from '../lib/model.js';
import { BrandLogo } from '../lib/brands.jsx';
import { openExport } from '../lib/nav.js';
import { Card, PageHead, Button, HBar } from '../ui/kit.jsx';
import { Score } from '../components/common.jsx';
import { TrendChart } from '../components/charts.jsx';

function NetsCard() {
  const ss = ST.filter(s => inScope(s)), ms = INS ? INS.ms.rating.stations : {}, bs = INS ? INS.complaints.byStation : {};
  const by = {}; ss.forEach(s => { (by[s.brand] = by[s.brand] || []).push(s) });
  const rows = BRANDS.filter(b => by[b]).map(b => {
    const a = by[b], m = a.filter(s => ms[s.num]).map(s => ms[s.num].score), cp = a.reduce((x, s) => x + sumObj(bs[s.num]), 0);
    let n = 0, sum = 0, low = 0; a.forEach(s => { const g = sAgg(s); n += g.n; sum += g.sum; low += g.low });
    return { b, st: a.length, hotel: a.some(s => s.hotel), msN: m.length, msAvg: m.length ? m.reduce((x, y) => x + y, 0) / m.length : null, cp, cpPer: a.length ? cp / a.length : 0, nfc: n ? sum / n : null, low: n ? low / n : null };
  });
  if (!rows.length) return null;
  const na = <span className="muted">—</span>;
  return (
    <Card title={t('nc.h')} info={t('nc.sub')}>
      <div className="tw"><table>
        <thead><tr><th>{t('nc.net')}</th><th className="n">{t('th.objs')}</th><th className="n">{t('nc.ms')}</th><th className="n">{t('nc.cp')}</th><th className="n">{t('nc.nfc')}</th><th className="n">{t('th.low')}</th></tr></thead>
        <tbody>{rows.map(r => (
          <tr key={r.b}>
            <td><BrandLogo brand={r.b} size="sm" /></td><td className="n">{fmt(r.st)}</td>
            <td className="n">{r.msN ? <>{pc1(r.msAvg)}<span className="t-sub">{t('nc.stations', { n: r.msN })}</span></> : na}</td>
            <td className="n">{r.hotel ? na : <>{fmt(r.cp)}<span className="t-sub">{f1(r.cpPer)} {t('nc.perSt')}</span></>}</td>
            <td className="n">{r.nfc != null ? <Score v={r.nfc} /> : na}</td><td className="n">{r.nfc != null ? pct(r.low) : na}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </Card>
  );
}

export default function Analytics() {
  const S = useStore();
  const ss = scopeStations(); const zs = ss.flatMap(s => s.zones);
  const rc = {}, rs = {}; zs.forEach(z => { for (const c in z.chips7) { if (!ZT[z.k].low.includes(c)) continue; rc[c] = (rc[c] || 0) + z.chips7[c]; (rs[c] = rs[c] || new Set()).add(z.st.id) } });
  const reasons = Object.entries(rc).sort((a, b) => b[1] - a[1]).slice(0, 10); const rmax = reasons.length ? reasons[0][1] : 1;
  const dn = [], da = []; for (let d = 0; d < 30; d++) { let n = 0, sum = 0; zs.forEach(z => { n += z.n[d]; sum += z.sum[d] }); dn.push(n); da.push(n ? sum / n : null) }
  const ct = {}; zs.forEach(z => { const k = z.k === 'lobbywc' ? 'wc' : z.k; ct[k] = ct[k] || { nfc: 0, qr: 0 }; ct[k].nfc += z.nfc; ct[k].qr += z.qr });
  const fr = Object.keys(FIL).map(f => { const st = ss.filter(s => s.fil == f); let n = 0, tr = 0; st.forEach(s => { n += sAgg(s).n; tr += s.traffic * 30 }); return { f, v: tr ? n / tr * 100 : 0, st: st.length } }).filter(x => x.st).sort((a, b) => b.v - a.v); const fmax = Math.max(...fr.map(x => x.v), 1);
  return (
    <>
      <PageHead eyebrow={`${S.role === 'ceo' ? t('cab.net') : S.role === 'fil' ? t('an.scopeFil') : t('an.scopeMgr')} · ${t('an.demo')}`} title={t('an.h1')}>
        <Button variant="gray" size="sm" icon="excel" onClick={() => openExport('analytics')}>{t('xl.btnShort')}</Button>
      </PageHead>
      <div className="stack">
        <NetsCard />
        <div className="split lead-r">
          <Card title={t('an.reasons')} info={t('an.example', { r: reasons[0] ? chip(reasons[0][0]).toLocaleLowerCase(S.lang) : '—', n: reasons[0] ? rs[reasons[0][0]].size : 0 })}>
            {reasons.length ? reasons.map(([c, v]) => <HBar key={c} label={chip(c)} value={v / rmax * 100} right={<span className="muted">{t('an.objs', { v, n: rs[c].size })}</span>} />) : <div className="muted">{t('an.noData')}</div>}
          </Card>
          <Card title={t('an.trend')}><TrendChart avgs={da} counts={dn} height={312} /></Card>
        </div>
        <div className="grid g2">
        <Card title={t('an.resp')} info={<><p>{t('an.respSub')}</p><p>{t('an.respNote')}</p></>}>
          {fr.map(x => <HBar key={x.f} label={<>{filCode(x.f)} <span className="muted">{filCities(x.f)}</span></>} value={x.v / fmax * 100} right={<span className={x.v >= .5 ? '' : 't-warn'}>{f2(x.v)}</span>} />)}
        </Card>
        <Card title={t('an.nfc')} info={t('an.nfcNote')}>
          {Object.entries(ct).map(([k, v]) => { const tt = v.nfc + v.qr; return tt ? <HBar key={k} label={zn(k, 'n')} value={v.nfc / tt * 100} color="var(--blue)" right={t('an.nfcShare', { p: pct(v.nfc / tt) })} /> : null })}
        </Card>
        <Card title={t('an.ab')} info={<><p>{t('an.abSub')}</p><p>{t('an.abNote')}</p></>}>
          <HBar className="wrap" label={t('an.abA')} value={100} color="var(--blue)" right={f2(.34)} />
          <HBar className="wrap" label={t('an.abB')} value={56} right={f2(.19)} />
        </Card>
        <Card title={t('an.ms')} info={t('an.ms.note')}>
          <div className="tw"><table className="cmp">
            <thead><tr><th></th><th>{t('an.ms.mp')}</th><th>{t('an.ms.nfc')}</th></tr></thead>
            <tbody>
              <tr><td>{t('an.ms.r1')}</td><td data-l={t('an.ms.mp')}>{t('an.ms.visits', { n: fmt(INS ? INS.ms.forms : 160) })}</td><td data-l={t('an.ms.nfc')}>{t('an.ms.revs', { n: fmt(zs.reduce((a, z) => a + zAgg(z).n, 0)) })}</td></tr>
              <tr><td>{t('an.ms.r2')}</td><td data-l={t('an.ms.mp')}>{t('an.ms.r2a')}</td><td data-l={t('an.ms.nfc')}>{t('an.ms.r2b')}</td></tr>
              <tr><td>{t('an.ms.r3')}</td><td data-l={t('an.ms.mp')}>{t('an.ms.r3a')}</td><td data-l={t('an.ms.nfc')}>{t('an.ms.r3b')}</td></tr>
            </tbody>
          </table></div>
        </Card>
        </div>
      </div>
    </>
  );
}
