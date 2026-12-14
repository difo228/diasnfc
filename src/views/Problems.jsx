import { useState } from 'react';
import { useStore, bump } from '../lib/store.js';
import { t } from '../lib/i18n.jsx';
import { fmt, pct, pc1, mName, scoreCls } from '../lib/format.js';
import { INS } from '../lib/data.js';
import { ST, ZONES, zn, chip } from '../lib/model.js';
import { PROBLEMS } from '../lib/problems.js';
import { openStation, openExport } from '../lib/nav.js';
import { Card, PageHead, Segmented, Button, HBar, Warn, Disclosure } from '../ui/kit.jsx';
import { Icon } from '../ui/Icon.jsx';
import { SrcTag } from '../components/common.jsx';
import { MonthBars, MiniBars } from '../components/charts.jsx';

const StBtn = ({ num, extra }) => {
  const s = ST.find(x => x.num === num);
  return <button type="button" className="st-chip" disabled={!s} onClick={() => s && openStation(s)}>{num}{extra != null && <b>{extra}</b>}</button>;
};

export default function Problems() {
  const S = useStore();
  const [allTypes, setAllTypes] = useState(false);
  if (!INS) return <><PageHead title={t('pr.h1')} /><Warn>{t('ins.none')}</Warn></>;
  const PF = S.pf;
  const cp = INS.complaints, T = cp.types, tot = cp.total, months = cp.period.months;
  const ty = Object.entries(T).filter(([k]) => k !== 'other').sort((a, b) => b[1] - a[1]).slice(0, 14), tmax = ty[0][1];
  const chans = Object.entries(cp.channels).sort((a, b) => b[1] - a[1]);
  const chip30 = {}; ZONES.forEach(z => { for (const c in z.chips30) chip30[z.k + '|' + c] = (chip30[z.k + '|' + c] || 0) + z.chips30[c] });
  const SEV = { high: 0, mid: 1, low: 2 };
  const list = PROBLEMS.filter(p => PF === 'all' || p.sev === PF).map(p => ({ ...p, n: p.types.reduce((a, k) => a + (T[k] || 0), 0) })).sort((a, b) => (SEV[a.sev] - SEV[b.sev]) || b.n - a.n);
  const where = p => { const m = {}; p.types.forEach(k => { for (const st in cp.byStation) { const v = cp.byStation[st][k]; if (v) m[st] = (m[st] || 0) + v } }); return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 5) };

  return (
    <>
      <PageHead eyebrow={t('pr.kicker', { p: INS.ms.period, a: mName(cp.period.from), b: mName(cp.period.to) })} title={t('pr.h1')} info={t('pr.foot')}>
        <Segmented items={['all', 'high', 'mid', 'low'].map(k => ({ value: k, label: k === 'all' ? t('pr.all') : t('pr.sev.' + k) }))} value={PF} onChange={v => { S.pf = v; bump() }} label={t('pr.h1')} />
        <Button variant="gray" size="sm" icon="excel" onClick={() => openExport('problems')}>{t('xl.btnShort')}</Button>
      </PageHead>
      <div className="trio">
        <Card title={t('pr.types')}>
          {(allTypes ? ty : ty.slice(0, 6)).map(([k, v]) => <HBar key={k} label={t('ct.' + k)} value={v / tmax * 100} right={fmt(v)} />)}
          {ty.length > 6 && <Button variant="plain" size="sm" className="more-btn" onClick={() => setAllTypes(x => !x)}>{allTypes ? t('rt.less') : `${t('rt.all')} · ${ty.length}`}</Button>}
        </Card>
        <Card title={t('pr.months')} right={<SrcTag k="real" />} info={t('pr.monthsNote', { n: fmt(tot) })}>
          <MonthBars values={cp.byMonth} labels={months.map((_, i) => t('date.months')[i])} />
        </Card>
        <Card title={t('pr.chans')} info={t('pr.chansNote', { p: pct((cp.channels.otvet + cp.channels.vlife) / tot) })}>
          {chans.map(([k, v]) => <HBar key={k} label={t('ch.' + k)} value={v / chans[0][1] * 100} color={k === 'otvet' || k === 'vlife' ? 'var(--blue)' : undefined} right={pct(v / tot)} />)}
        </Card>
      </div>
      <div className="disc-group pr-group">
        {list.map(p => {
          const tm = months.map((_, i) => p.types.reduce((a, k) => a + ((cp.typeMonth[k] || [])[i] || 0), 0)), w = where(p);
          return (
            <Disclosure key={p.k} id={'pr-' + p.k} title={t('pr.' + p.k + '.t')} sub={t('pr.sev.' + p.sev)} dot={p.sev === 'high' ? 'var(--red)' : p.sev === 'mid' ? 'var(--orange)' : 'var(--dot-none)'}
              right={p.n > 0 && <><MiniBars values={tm} /><span className="pr-n"><b>{fmt(p.n)}</b><small>{pct(p.n / tot)}</small></span></>}>
              <p className="pr-desc">{t('pr.' + p.k + '.d')}</p>
              <div className="pr-grid">
                <div>
                  <h3>{t('pr.evidence')}</h3>
                  {p.ms.length > 0 && <><div className="pr-l">{t('pr.fromMs', { p: INS.ms.period })}</div>
                    {p.ms.map(([k, v]) => <HBar key={k} className="pr-hb" label={t('cr.i.' + k)} value={v} right={<span className={scoreCls(v)}>{pc1(v)}</span>} />)}</>}
                  {p.types.length > 0 && <><div className="pr-l">{t('pr.fromCp', { a: mName(cp.period.from), b: mName(cp.period.to) })}</div>
                    <div>{p.types.filter(k => T[k]).map((k, i) => <span key={k}>{i > 0 && ', '}{t('ct.' + k)} <b>{fmt(T[k])}</b></span>)}</div></>}
                  {w.length > 0 && <><div className="pr-l">{t('pr.where')}</div><div className="chips">{w.map(([st, n]) => <StBtn key={st} num={st} extra={n} />)}</div></>}
                  {p.msSt.length > 0 && <><div className="pr-l">{t('pr.msSt')}</div><div className="chips">{p.msSt.map(st => <StBtn key={st} num={st} />)}</div></>}
                </div>
                <div>
                  <h3>{t('pr.action')}</h3>
                  <ol className="pr-steps">{t('pr.' + p.k + '.a').map((x, i) => <li key={i}>{x}</li>)}</ol>
                  <div className="mt"><span className="muted">{t('pr.owner')}</span> {t('pr.' + p.k + '.o')}</div>
                  <div><span className="muted">{t('pr.kpi')}</span> {t('pr.' + p.k + '.kpi')}</div>
                  <div className="pr-nfc">
                    {p.nfc.length > 0 && <><b>{t('pr.nfcCatch')}</b><div className="chips">{p.nfc.map(([z, c]) => <span key={z + c} className="st-chip"><Icon name={z} size={16} />{zn(z, 'short')}: {chip(c)}{chip30[z + '|' + c] ? <b>{fmt(chip30[z + '|' + c])}</b> : null}</span>)}</div></>}
                    {p.tool && <div className={p.nfc.length ? 'small muted mt' : ''}>{!p.nfc.length && <b>{t('pr.nfcNo')} </b>}{t('pr.tool.' + p.tool)}</div>}
                  </div>
                </div>
              </div>
            </Disclosure>
          );
        })}
      </div>
    </>
  );
}
