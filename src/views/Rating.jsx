import { useMemo } from 'react';
import { useStore, bump } from '../lib/store.js';
import { t, loc } from '../lib/i18n.jsx';
import { fmt, f1, f2, pc1, mName, sumObj, scoreCls } from '../lib/format.js';
import { INS } from '../lib/data.js';
import { ST, FIL, filCode, filCities, nfcIdx, spearman } from '../lib/model.js';
import { BrandLogo } from '../lib/brands.jsx';
import { openStation, openExport } from '../lib/nav.js';
import { LIVE } from '../lib/live.js';
import { Card, PageHead, Segmented, Button, HBar, Warn, Pill, SearchField, Switch, Num, InfoTip } from '../ui/kit.jsx';
import { Select } from '../ui/Select.jsx';
import { Icon } from '../ui/Icon.jsx';
import { SrcTag } from '../components/common.jsx';

function rtData() {
  const ms = INS.ms.rating.stations, bs = INS.complaints.byStation;
  const topT = o => { let b = null, v = 0; for (const k in o || {}) if (o[k] > v) { v = o[k]; b = k } return b };
  const rows = ST.filter(s => !s.hotel).map(s => ({ s, num: s.num, city: loc(s.city), fil: s.fil, ms: ms[s.num] ? ms[s.num].score : null, cp: sumObj(bs[s.num]), cpTop: topT(bs[s.num]), nfc: nfcIdx(s) }));
  Object.entries(ms).forEach(([k, v]) => { if (!rows.some(r => r.num === k)) rows.push({ s: null, num: k, city: (v.label || '').split(',')[0], fil: v.branch, ms: v.score, cp: sumObj(bs[k]), cpTop: topT(bs[k]), nfc: null, ext: true }) });
  return rows;
}

function RtTable({ rows }) {
  const S = useStore(), RT = S.rt;
  const q = RT.q.trim().toLowerCase();
  let r = rows.filter(x => (!RT.fil || String(x.fil) === RT.fil) && (!RT.onlyMs || x.ms != null) && (!q || (x.num + ' ' + x.city).toLowerCase().includes(q)));
  const k = RT.sort, d = RT.dir;
  r = r.slice().sort((a, b) => { const va = a[k], vb = b[k]; if (k === 'num') return a.num.localeCompare(b.num) * d; if (va == null && vb == null) return 0; if (va == null) return 1; if (vb == null) return -1; return (va - vb) * d });
  const shown = RT.all ? r : r.slice(0, 40);
  const sortBy = s => { if (RT.sort === s) RT.dir = -RT.dir; else { RT.sort = s; RT.dir = s === 'cp' ? -1 : 1 } bump() };
  const Th = ({ s, n, children }) => (
    <th className={n ? 'n' : undefined} aria-sort={RT.sort === s ? (d > 0 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className={'th-sort' + (RT.sort === s ? ' on' : '')} onClick={() => sortBy(s)}>{children}{RT.sort === s && <Icon name={d > 0 ? 'arrowUp' : 'arrowDown'} size={12} />}</button>
    </th>
  );
  const flags = x => { const f = []; if (x.ms != null && x.ms < 60) f.push(t('rt.flag.ms')); if (x.cp >= 20) f.push(t('rt.flag.cp')); if (x.nfc != null && x.nfc < 80) f.push(t('rt.flag.nfc')); return f.map(v => <Pill key={v} tone="r">{v}</Pill>) };
  return (
    <>
      <div className="tw"><table>
        <thead><tr><Th s="num">{t('th.obj')}</Th><th>{t('th.fil')}</th><Th s="ms" n>{t('rt.th.ms')}</Th><Th s="cp" n>{t('rt.th.cp')}</Th><Th s="nfc" n>{t('rt.th.nfc')}</Th><th>{t('rt.th.flags')}</th></tr></thead>
        <tbody>
          {shown.map(x => (
            <tr key={x.num} className={x.s ? 'click' : ''} onClick={x.s ? () => openStation(x.s) : undefined}>
              <td><span className="st-n">{x.s && <BrandLogo brand={x.s.brand} size="xs" />}<b>{x.num}</b><span className="muted">{x.city}</span>{x.ext && <Pill>{t('rt.ext')}</Pill>}</span></td>
              <td className="muted nowrap">{filCode(x.fil)}</td>
              <td className={'n ' + scoreCls(x.ms)}>{pc1(x.ms)}</td>
              <td className="n">{x.cp || <span className="muted">0</span>}{x.cp > 0 && <span className="t-sub">{t('ct.' + x.cpTop)}</span>}</td>
              <td className={'n ' + scoreCls(x.nfc)}>{pc1(x.nfc)}</td>
              <td><div className="chips">{flags(x)}</div></td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {!shown.length && <div className="empty">{t('ui.nothing')}</div>}
      {r.length > 40 && <div className="row mt-l"><span className="small muted">{t('rt.shown', { a: shown.length, b: r.length })}</span><span className="sp" /><Button variant="gray" size="sm" onClick={() => { RT.all = !RT.all; bump() }}>{RT.all ? t('rt.less') : t('rt.all')}</Button></div>}
    </>
  );
}

export default function Rating() {
  const S = useStore(), RT = S.rt;
  if (!INS) return <><PageHead title={t('rt.h1')} /><Warn>{t('ins.none')}</Warn></>;
  const rows = useMemo(() => rtData(), [S.lang, LIVE.ver]);
  const nSt = f => ST.filter(s => !s.hotel && s.fil == f).length, cp = INS.complaints;
  const fils = Object.keys(FIL).map(f => {
    const st = rows.filter(r => r.fil == f && !r.ext); const nf = st.map(r => r.nfc).filter(v => v != null);
    return { f, ms: INS.ms.rating.branches[f] ?? null, ms25: INS.ms.branches2025[f] ?? null, cp: nSt(f) ? sumObj(cp.byBranch[f]) / nSt(f) : null, nfc: nf.length ? nf.reduce((a, b) => a + b, 0) / nf.length : null };
  });
  const key = RT.src, lowGood = key === 'cp';
  const fs = fils.filter(x => x[key] != null).sort((a, b) => lowGood ? a[key] - b[key] : b[key] - a[key]);
  const fmax = Math.max(...fs.map(x => x[key]), 1);
  const pool = rows.filter(r => r[key] != null); const asc = pool.slice().sort((a, b) => a[key] - b[key]);
  const best = lowGood ? [] : asc.slice(-5).reverse(), worst = lowGood ? asc.slice(-5).reverse() : asc.slice(0, 5);
  const both = rows.filter(r => r.ms != null); const rho = spearman(both.map(r => r.ms), both.map(r => r.cp));
  const topCp = rows.slice().sort((a, b) => b.cp - a.cp).slice(0, 12), miss = topCp.filter(r => r.ms == null);
  const srcSub = { ms: t('rt.srcMs', { p: INS.ms.rating.period, n: pool.length }), cp: t('rt.srcCp', { a: mName(cp.period.from), b: mName(cp.period.to), n: fmt(cp.total) }), nfc: t('rt.srcNfc') }[key];
  const Li = ({ r }) => (
    <li><button type="button" className="li" disabled={!r.s} onClick={() => r.s && openStation(r.s)}>
      <b>{r.num}</b><span className="muted">{r.city}</span><span className="sp" />
      <span className={key === 'cp' ? '' : scoreCls(r[key])}>{key === 'cp' ? t('rt.cnt', { n: r.cp }) : pc1(r[key])}</span>
    </button></li>
  );
  const corr = <><p>{t('rt.corr', { rho: f2(rho), n: both.length, str: Math.abs(rho) >= .5 ? t('rt.strong') : Math.abs(rho) >= .3 ? t('rt.mid') : t('rt.weak') })}</p><p>{t('rt.miss', { m: miss.length, list: miss.map(r => r.num).join(', ') })}</p></>;
  const setSrc = k => { RT.src = k; RT.sort = k; RT.dir = k === 'cp' ? -1 : 1; bump() };
  return (
    <>
      <PageHead eyebrow={t('rt.kicker')} title={t('rt.h1')}>
        <Segmented items={['ms', 'cp', 'nfc'].map(k => ({ value: k, label: t('rt.src.' + k) }))} value={RT.src} onChange={setSrc} label={t('rt.h1')} />
        <Button variant="gray" size="sm" icon="excel" onClick={() => openExport('rating')}>{t('xl.btnShort')}</Button>
      </PageHead>
      <div className="split even" key={key}>
        <Card title={t('rt.fil.' + key)} sub={key === 'ms' ? t('rt.vs25') : null} right={<SrcTag k={key === 'nfc' ? 'demo' : 'real'} />} info={<><p>{srcSub}</p><p>{t('rt.filNote.' + key)}</p></>}>
          {fs.map(x => <HBar key={x.f} label={<>{filCode(x.f)} <span className="muted">{filCities(x.f)}</span></>} value={x[key] / fmax * 100}
            right={<>{key === 'cp' ? f1(x.cp) : <span className={scoreCls(x[key])}>{pc1(x[key])}</span>}{key === 'ms' && x.ms25 != null && <span className="dlt">{f1(x.ms - x.ms25).replace('-', '−')}</span>}</>} />)}
        </Card>
        <Card>
          <div className="rt-pair">
            {best.length ? <div><h3>{t('rt.best')}<InfoTip>{corr}</InfoTip></h3><ol className="lst">{best.map(r => <Li key={r.num} r={r} />)}</ol></div>
              : <div><h3>{t('rt.zero')}<InfoTip>{corr}</InfoTip></h3><div className="v-big"><Num value={rows.filter(r => !r.ext && r.cp === 0).length} /></div><div className="small muted">{t('rt.zeroSub')}</div></div>}
            <div><h3>{t('rt.worst')}</h3><ol className="lst">{worst.map(r => <Li key={r.num} r={r} />)}</ol></div>
          </div>
        </Card>
      </div>
      <Card className="mt-l" title={t('rt.table')}>
        <div className="toolbar">
          <SearchField value={RT.q} onChange={v => { RT.q = v; bump() }} placeholder={t('rt.searchPh')} className="tb-search" />
          <Select value={RT.fil} onChange={v => { RT.fil = v; bump() }} label={t('map.filLbl')} searchable
            options={[{ value: '', label: t('map.allFil') }, ...Object.values(FIL).map(b => ({ value: String(b.id), label: loc(b.cities), desc: loc(b.code) }))]} />
          <Switch checked={RT.onlyMs} onChange={v => { RT.onlyMs = v; bump() }} label={t('rt.onlyMs')} />
        </div>
        <RtTable rows={rows} />
      </Card>
    </>
  );
}
