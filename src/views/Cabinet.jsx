import { lazy, Suspense } from 'react';
import { useStore, set, toast } from '../lib/store.js';
import { t, loc } from '../lib/i18n.jsx';
import { fmt, f1, f2, pct, now, H, MIN, dur, stText } from '../lib/format.js';
import { ST, FIL, B522, BRANDS, ZT, zn, chip, sAgg, zAgg, openAlerts, scopeStations, topChip, filCode, filCities, hasXY } from '../lib/model.js';
import { BrandLogo, BRAND_LOGO, brandName } from '../lib/brands.jsx';
import { openStation, openExport } from '../lib/nav.js';
import { LIVE } from '../lib/live.js';
import { Card, PageHead, Segmented, Button, Kpi, Num, Dot } from '../ui/kit.jsx';
import { StationBody } from '../components/StationSheet.jsx';
import { Score } from '../components/common.jsx';
import { Icon } from '../ui/Icon.jsx';
const CabMap = lazy(() => import('../components/CabMap.jsx'));

export function KpiBlock({ stations }) {
  let n = 0, sum = 0, low = 0, traffic = 0, nfc = 0, qr = 0; const react = [];
  stations.forEach(s => { traffic += s.traffic * 30; s.zones.forEach(z => { const a = zAgg(z); n += a.n; sum += a.sum; low += a.low; nfc += z.nfc; qr += z.qr; react.push(...z.react) }) });
  react.sort((a, b) => a - b); const med = react.length ? react[Math.floor(react.length / 2)] : 0; const in2 = react.length ? react.filter(x => x <= 120).length / react.length : 0;
  const open = openAlerts().filter(r => stations.includes(r.z.st)); const late = open.filter(r => now() - r.t > 2 * H).length;
  const P = v => (Math.round(v * 1000) / 10).toLocaleString('ru-RU') + '%';
  return (
    <div className="kpis kpis-6">
      <Kpi label={t('kpi.avg')} tone={stText(n ? sum / n : null)} value={n ? <Num value={sum / n} format={f2} /> : '—'} sub={t('kpi.d30')} />
      <Kpi label={t('kpi.low')} value={n ? <Num value={low / n} format={P} /> : '—'} sub={t('kpi.lowOf', { a: fmt(low), b: fmt(n) })} />
      <Kpi label={t('kpi.per100')} value={traffic ? <Num value={n / traffic * 100} format={f2} /> : '—'} sub={t('kpi.goal')} />
      <Kpi label={t('kpi.open')} tone={open.length ? 't-bad' : ''} value={<Num value={open.length} />} sub={late ? t('kpi.late', { n: late }) : t('kpi.allIn')} />
      <Kpi label={t('kpi.in2')} value={react.length ? <Num value={in2} format={P} /> : '—'} sub={t('kpi.median', { v: med ? dur(med * MIN) : '—' })} />
      <Kpi label={t('kpi.nfc')} value={nfc + qr ? <Num value={nfc / (nfc + qr)} format={P} /> : '—'} sub={t('kpi.restQr')} />
    </div>
  );
}

function ZoneTypes({ ss }) {
  const types = ['kassa', 'fuel', 'wc', 'exit', 'reception', 'room', 'rest'];
  const rows = types.map(k => { let n = 0, sum = 0, low = 0, cnt = 0; const ch = {}; ss.forEach(s => s.zones.filter(z => z.k === k || (k === 'wc' && z.k === 'lobbywc')).forEach(z => { cnt++; const a = zAgg(z); n += a.n; sum += a.sum; low += a.low; for (const c in z.chips30) ch[c] = (ch[c] || 0) + z.chips30[c] })); const lowCh = {}; ZT[k].low.forEach(c => { if (ch[c]) lowCh[c] = ch[c] }); return { k, n, avg: n ? sum / n : null, low: n ? low / n : 0, cnt, top: topChip(lowCh) } }).filter(r => r.cnt);
  return (
    <Card title={t('cab.zones')}>
      <div className="tw"><table>
        <thead><tr><th>{t('th.zone')}</th><th className="n">{t('th.score')}</th><th className="n">{t('th.revs')}</th><th className="n">{t('th.low')}</th><th className="n">{t('st.tags')}</th><th>{t('th.mainReason')}</th></tr></thead>
        <tbody>{rows.map(r => (
          <tr key={r.k}><td><span className="z-n"><Icon name={r.k} />{zn(r.k, 'n')}</span></td><td className="n"><Score v={r.avg} /></td><td className="n">{fmt(r.n)}</td><td className="n">{pct(r.low)}</td><td className="n">{fmt(r.cnt)}</td><td>{r.top ? chip(r.top.k) : '—'}</td></tr>
        ))}</tbody>
      </table></div>
    </Card>
  );
}

function WorstZones({ ss }) {
  const list = []; ss.forEach(s => s.zones.forEach(z => { const a = zAgg(z, 7); if (a.n >= 3) list.push({ z, a }) })); list.sort((x, y) => x.a.avg - y.a.avg);
  return (
    <Card title={t('cab.worst')}>
      <div className="tw"><table>
        <thead><tr><th>{t('th.objZone')}</th><th className="n">{t('th.score')}</th><th className="n">{t('th.revs')}</th><th className="n">{t('th.low')}</th><th>{t('th.mainReason')}</th></tr></thead>
        <tbody>{list.slice(0, 10).map(x => {
          const tc = topChip(Object.fromEntries(Object.entries(x.z.chips7).filter(([c]) => ZT[x.z.k].low.includes(c))));
          return <tr key={x.z.id} className="click" onClick={() => openStation(x.z.st)}><td><b className="nowrap">{x.z.st.num} · {zn(x.z.k, 'short')}</b> <span className="muted">{loc(x.z.st.city)}</span></td><td className="n"><Score v={x.a.avg} /></td><td className="n">{x.a.n}</td><td className="n">{pct(x.a.low / x.a.n)}</td><td>{tc ? chip(tc.k) : '—'}</td></tr>;
        })}</tbody>
      </table></div>
    </Card>
  );
}

export default function Cabinet() {
  const S = useStore();
  const ss = scopeStations();
  const title = S.role === 'ceo' ? t('cab.net') : S.role === 'fil' ? loc(FIL[2].name) : `${brandName(B522.brand)} ${B522.num} · ${loc(B522.city)}`;
  const pickFil = f => { if (f == 2) { set({ role: 'fil' }); window.scrollTo({ top: 0, behavior: 'smooth' }) } else toast(t('cab.filOnly')) };
  let right = null;
  if (S.role === 'ceo') {
    const rows = Object.keys(FIL).map(f => { const st = ss.filter(s => s.fil == f); let n = 0, sum = 0, low = 0; st.forEach(s => { const a = sAgg(s); n += a.n; sum += a.sum; low += a.low }); const op = openAlerts().filter(r => r.z.st.fil == f && st.includes(r.z.st)).length; return { f, st: st.length, avg: n ? sum / n : null, low: n ? low / n : 0, op } }).filter(r => r.st).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0));
    right = (
      <Card title={t('cab.filRating')}>
        <div className="tw"><table>
          <thead><tr><th>{t('th.fil')}</th><th className="n">{t('th.objs')}</th><th className="n">{t('th.score')}</th><th className="n">{t('th.low')}</th><th className="n">{t('th.alerts')}</th></tr></thead>
          <tbody>{rows.map(r => <tr key={r.f} className="click" onClick={() => pickFil(r.f)}><td><b className="nowrap">{filCode(r.f)}</b><span className="t-sub">{filCities(r.f)}</span></td><td className="n">{fmt(r.st)}</td><td className="n"><Score v={r.avg} /></td><td className="n">{pct(r.low)}</td><td className={'n' + (r.op ? ' t-bad' : ' muted')}>{r.op}</td></tr>)}</tbody>
        </table></div>
      </Card>
    );
  } else if (S.role === 'fil') {
    const rows = ss.map(s => ({ s, a: sAgg(s, 7), a30: sAgg(s) })).sort((x, y) => (x.a.avg ?? 9) - (y.a.avg ?? 9)).slice(0, 14);
    right = (
      <Card title={t('cab.attn')} sub={t('cab.attnSub', { n: fmt(ss.length) })}>
        <div className="tw"><table>
          <thead><tr><th>{t('th.obj')}</th><th className="n">{t('th.d7')}</th><th className="n">{t('th.d30')}</th><th>{t('th.probZone')}</th></tr></thead>
          <tbody>{rows.map(r => { const wz = r.s.zones.map(z => ({ z, a: zAgg(z, 7) })).filter(x => x.a.n).sort((p, q) => p.a.avg - q.a.avg)[0]; return <tr key={r.s.id} className="click" onClick={() => openStation(r.s)}><td className="nowrap"><b>{r.s.num}</b> <span className="muted">{loc(r.s.city)}</span></td><td className="n"><Score v={r.a.avg} /></td><td className="n">{r.a30.avg ? f2(r.a30.avg) : '—'}</td><td>{wz ? zn(wz.z.k, 'short') + ' · ' + f1(wz.a.avg) : '—'}</td></tr> })}</tbody>
        </table></div>
      </Card>
    );
  }
  const noXY = ss.filter(s => !hasXY(s));
  const brandItems = ['all', ...BRANDS].map(b => ({ value: b, aria: b === 'all' ? undefined : brandName(b), label: b === 'all' ? t('cab.allBrands') : BRAND_LOGO[b] ? <BrandLogo brand={b} size="xs" /> : brandName(b) }));
  const alertsKey = openAlerts().length + '|' + LIVE.ver;
  return (
    <>
      <PageHead eyebrow={S.role === 'ceo' ? t('cab.who.ceo') : S.role === 'fil' ? t('cab.who.fil') : t('cab.who.mgr')} title={title}>
        {S.role !== 'mgr' && <Segmented items={brandItems} value={S.brand} onChange={b => set({ brand: b })} label={t('cab.allBrands')} />}
        <Button variant="gray" size="sm" icon="excel" onClick={() => openExport('all')}>{t('xl.btnShort')}</Button>
      </PageHead>
      <KpiBlock stations={ss} />
      {S.role === 'mgr' ? <div style={{ maxWidth: 840 }}><StationBody s={B522} inline /></div> : (
        <div className="stack"><div className="split cab-top">
          <Card title={t('cab.map')} info={t('cab.mapNoteLeaf') + (noXY.length ? ' ' + t('cab.noXY', { list: noXY.map(s => s.num).join(', ') }) : '')}>
            <Suspense fallback={<div className="cab-map" />}>
              <CabMap stations={ss} fitKey={S.role + '|' + S.brand} dataKey={S.role + '|' + S.brand + '|' + alertsKey} />
            </Suspense>
            <div className="legend">
              <span><Dot color="var(--green)" />{t('leg.hi')}</span><span><Dot color="var(--orange)" />{t('leg.mid')}</span><span><Dot color="var(--red)" />{t('leg.lo')}</span><span><Dot color="var(--dot-none)" />{t('leg.none')}</span>
            </div>
          </Card>
          {right}
        </div><ZoneTypes ss={ss} /><WorstZones ss={ss} /></div>
      )}
    </>
  );
}
