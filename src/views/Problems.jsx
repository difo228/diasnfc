import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, bump } from '../lib/store.js';
import { t } from '../lib/i18n.jsx';
import { fmt, pct, pc1, mName, scoreCls, scoreCol } from '../lib/format.js';
import { INS } from '../lib/data.js';
import { ST, ZONES, ZT, zn, chip } from '../lib/model.js';
import { PROBLEMS } from '../lib/problems.js';
import { openStation, openExport } from '../lib/nav.js';
import { Card, PageHead, Segmented, Button, HBar, Warn, Pill, Disclosure, softSpring } from '../ui/kit.jsx';
import { Icon } from '../ui/Icon.jsx';
import { SrcTag } from '../components/common.jsx';

const StBtn = ({ num, extra }) => {
  const s = ST.find(x => x.num === num);
  return <motion.button type="button" whileTap={s ? { scale: .94 } : undefined} className="st-chip" disabled={!s} onClick={() => s && openStation(s)}>{num}{extra != null && <b>{extra}</b>}</motion.button>;
};

export default function Problems() {
  const S = useStore();
  const [allTypes, setAllTypes] = useState(false);
  if (!INS) return <><PageHead title={t('pr.h1')} /><Warn>{t('ins.none')}</Warn></>;
  const PF = S.pf;
  const cp = INS.complaints, T = cp.types, tot = cp.total, months = cp.period.months;
  const ty = Object.entries(T).filter(([k]) => k !== 'other').sort((a, b) => b[1] - a[1]).slice(0, 14), tmax = ty[0][1];
  const bm = Math.max(...cp.byMonth);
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
      <div className="grid g3" style={{ marginBottom: 16 }}>
        <Card delay={0} title={<>{t('pr.types')} <SrcTag k="real" /></>}>
          {(allTypes ? ty : ty.slice(0, 7)).map(([k, v]) => <HBar key={k} label={t('ct.' + k)} value={v / tmax * 100} color="var(--orange)" right={fmt(v)} />)}
          {ty.length > 7 && <Button variant="plain" size="sm" className="more-btn" onClick={() => setAllTypes(x => !x)}>{allTypes ? t('rt.less') : `${t('rt.all')} · ${ty.length}`}</Button>}
        </Card>
        <Card delay={.05} title={<>{t('pr.months')} <SrcTag k="real" /></>} info={t('pr.monthsNote', { n: fmt(tot) })}>
          <svg viewBox={`0 0 ${months.length * 40} 130`} className="chart" aria-hidden="true">
            {cp.byMonth.map((v, i) => (
              <g key={i}>
                <motion.rect className="an-bar" x={i * 40 + 6} width="28" rx="5" initial={{ y: 110, height: 0 }} whileInView={{ y: 110 - v / bm * 96, height: v / bm * 96 }} viewport={{ once: true }} transition={{ ...softSpring, delay: i * .04 }} />
                <text className="spark-lbl" x={i * 40 + 20} y={104 - v / bm * 96} textAnchor="middle" fontSize="10">{v}</text>
                <text className="spark-lbl" x={i * 40 + 20} y="126" textAnchor="middle" fontSize="10">{t('date.months')[i]}</text>
              </g>
            ))}
          </svg>
        </Card>
        <Card delay={.1} title={<>{t('pr.chans')} <SrcTag k="real" /></>} info={t('pr.chansNote', { p: pct((cp.channels.otvet + cp.channels.vlife) / tot) })}>
          {chans.map(([k, v]) => <HBar key={k} label={t('ch.' + k)} value={v / chans[0][1] * 100} color={k === 'otvet' || k === 'vlife' ? 'var(--blue)' : 'var(--neutral-bar)'} right={pct(v / tot)} />)}
        </Card>
      </div>
      <motion.div className="disc-group pr-group" layout>
        <AnimatePresence initial={false} mode="popLayout">
          {list.map(p => {
            const tm = months.map((_, i) => p.types.reduce((a, k) => a + ((cp.typeMonth[k] || [])[i] || 0), 0)), mm = Math.max(...tm, 1), w = where(p);
            const sevCol = p.sev === 'high' ? 'var(--red)' : p.sev === 'mid' ? 'var(--orange)' : 'var(--blue)';
            return (
              <motion.div key={p.k} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={softSpring}>
                <Disclosure id={'pr-' + p.k} title={t('pr.' + p.k + '.t')} sub={t('pr.sev.' + p.sev)}
                  icon={<Icon name="problems" size={17} stroke={2.2} />} iconBg={sevCol}
                  right={p.n > 0 && <span className="pr-num-s">
                    <svg viewBox={`0 0 ${months.length * 10} 30`} className="pr-spark" aria-hidden="true">{tm.map((v, i) => <rect key={i} x={i * 10 + 1} width="8" rx="2" y={30 - v / mm * 28} height={v / mm * 28} />)}</svg>
                    <span><b>{fmt(p.n)}</b><small>{pct(p.n / tot)}</small></span></span>}>
                  <p className="pr-desc">{t('pr.' + p.k + '.d')}</p>
                  <div className="pr-grid">
                    <div>
                      <h3>{t('pr.evidence')}</h3>
                      {p.ms.length > 0 && <><div className="small muted" style={{ marginBottom: 4 }}>{t('pr.fromMs', { p: INS.ms.period })}</div>
                        {p.ms.map(([k, v]) => <HBar key={k} className="pr-hb" label={t('cr.i.' + k)} value={v} color={scoreCol(v)} right={<span className={scoreCls(v)}>{pc1(v)}</span>} />)}</>}
                      {p.types.length > 0 && <><div className="small muted" style={{ margin: '10px 0 4px' }}>{t('pr.fromCp', { a: mName(cp.period.from), b: mName(cp.period.to) })}</div>
                        <div className="small">{p.types.filter(k => T[k]).map((k, i) => <span key={k}>{i > 0 && ' · '}{t('ct.' + k)} — <b>{fmt(T[k])}</b></span>)}</div></>}
                      {w.length > 0 && <><div className="small muted" style={{ margin: '12px 0 6px' }}>{t('pr.where')}</div><div className="row" style={{ gap: 6 }}>{w.map(([st, n]) => <StBtn key={st} num={st} extra={n} />)}</div></>}
                      {p.msSt.length > 0 && <><div className="small muted" style={{ margin: '12px 0 6px' }}>{t('pr.msSt')}</div><div className="row" style={{ gap: 6 }}>{p.msSt.map(st => <StBtn key={st} num={st} />)}</div></>}
                    </div>
                    <div>
                      <h3>{t('pr.action')}</h3>
                      <ol className="pr-steps">{t('pr.' + p.k + '.a').map((x, i) => <li key={i}>{x}</li>)}</ol>
                      <div className="small" style={{ marginTop: 8 }}><span className="muted">{t('pr.owner')}</span> {t('pr.' + p.k + '.o')}</div>
                      <div className="small"><span className="muted">{t('pr.kpi')}</span> {t('pr.' + p.k + '.kpi')}</div>
                      <div className="pr-nfc">
                        {p.nfc.length > 0 && <><b>{t('pr.nfcCatch')}</b> <span className="row" style={{ gap: 6, marginTop: 6 }}>{p.nfc.map(([z, c]) => <Pill key={z + c} tone="b">{ZT[z].ic} {zn(z, 'short')} → «{chip(c)}»{chip30[z + '|' + c] ? ` · ${fmt(chip30[z + '|' + c])}` : ''}</Pill>)}</span></>}
                        {p.tool && <div className={p.nfc.length ? 'small muted' : ''} style={{ marginTop: p.nfc.length ? 6 : 0 }}>{!p.nfc.length && <b>{t('pr.nfcNo')} </b>}{t('pr.tool.' + p.tool)}</div>}
                      </div>
                    </div>
                  </div>
                </Disclosure>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </motion.div>
    </>
  );
}
