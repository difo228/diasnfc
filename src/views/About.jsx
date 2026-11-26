import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, set } from '../lib/store.js';
import { t, loc, Tx } from '../lib/i18n.jsx';
import { fmt, f1, pct, pc1, mName, sumObj, scoreCls, scoreCol } from '../lib/format.js';
import { INS, SP, PR, APP } from '../lib/data.js';
import { ST, ZONES, B522, ESC, zn, zAgg, labelCalc } from '../lib/model.js';
import { BrandLogo } from '../lib/brands.jsx';
import { go, openGuest, openStation } from '../lib/nav.js';
import { Card, Button, Num, Field, NumberStepper, Warn, Hint, Disclosure, stagger, item, spring } from '../ui/kit.jsx';
import { Icon } from '../ui/Icon.jsx';
import { QR } from '../lib/qr.jsx';
import { SrcTag } from '../components/common.jsx';

function NfcCard() {
  const u = APP.guestUrl, h = APP.demoStation.replace('-', '').toLowerCase(), zs = ['kassa', 'fuel', 'exit', 'wc'];
  const href = z => u + '#' + h + '-' + z + '-qr';
  return (
    <>
      <div className="nf-grid">
        <div>{[1, 2, 3, 4].map(i => <div className="nf-q" key={i}><b>{t('nf.q' + i)}</b><Tx as="div" k={'nf.a' + i} p={{ ex: (u || '…/') + '#' + h + '-kassa' }} /></div>)}</div>
        {u && <div>
          <h3>{t('nf.tryH')}</h3><div className="small muted" style={{ marginBottom: 12 }}>{t('nf.trySub', { st: APP.demoStation })}</div>
          <motion.div className="nf-qrs" variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true }}>
            {zs.map(z => <motion.a key={z} variants={item} whileHover={{ y: -3 }} className="nf-qr" href={href(z)} target="_blank" rel="noopener"><QR text={href(z)} size={112} /><span>{zn(z, 'short')}</span></motion.a>)}
          </motion.div>
          <div className="small muted" style={{ marginTop: 10 }}>{t('nf.tryNote')}</div>
        </div>}
      </div>
    </>
  );
}

function PilotCard() {
  if (!INS) return null;
  const ms = INS.ms.rating.stations, cs = INS.complaints.byStation, cp = INS.complaints.period;
  const cand = ST.filter(s => !s.hotel && s.status === 'open' && s.city.ru === APP.pilotCity && ms[s.num]).map(s => ({ s, c: sumObj(cs[s.num]), m: ms[s.num].score, ph: SP ? (SP.byStation[s.num] || 0) : null })).sort((a, b) => b.c - a.c).slice(0, APP.pilotCount);
  if (!cand.length) return null;
  const tags = cand.reduce((a, x) => a + 3 + (x.s.market ? 1 : 0), 0);
  const phN = SP ? cand.reduce((a, x) => a + x.ph, 0) : null;
  const city = loc(cand[0].s.city);
  const Li = ({ ok, k }) => <li><span className={'pl-ic ' + (ok ? 'pl-ok' : 'pl-todo')} aria-hidden="true">{ok ? <Icon name="check" size={12} stroke={3} /> : ''}</span><span>{t(k)}</span></li>;
  return (
    <><p className="disc-lead">{t('pl.offer', { city })}</p>
      <div className="pl-grid">
        <div>
          <h3>{t('pl.candH')}</h3><div className="small muted" style={{ marginBottom: 8 }}>{t('pl.candSub', { city, p: mName(cp.from) + '–' + mName(cp.to) })}</div>
          <div className="tw"><table>
            <thead><tr><th>{t('pl.th.st')}</th><th>{t('pl.th.cp')}</th><th>{t('pl.th.ms')}</th><th>{t('pl.th.wc')}</th>{SP && <th>{t('pl.th.ph')}</th>}</tr></thead>
            <tbody>{cand.map(x => <tr key={x.s.id} className="click" onClick={() => openStation(x.s)}><td><span className="st-n"><BrandLogo brand={x.s.brand} size="xs" /><b>{x.s.num}</b></span></td><td>{fmt(x.c)}</td><td>{pc1(x.m)}</td><td>{x.s.wc ? '✓' : '—'}</td>{SP && <td>{x.ph || '—'}</td>}</tr>)}</tbody>
          </table></div>
          <div className="small muted" style={{ marginTop: 8 }}>{t('pl.tags', { n: fmt(tags) })}{SP ? ' ' + t(phN ? 'pl.phN' : 'pl.ph0', { n: phN }) : ''}</div>
        </div>
        <div>
          <h3>{t('pl.readyH')}</h3>
          <ul className="pl-list"><Li ok k="pl.r1" /><Li ok k="pl.r2" /><Li ok k="pl.r3" /><Li k="pl.r4" /><Li k="pl.r5" /><Li k="pl.r6" /></ul>
          <h3 style={{ marginTop: 16 }}>{t('pl.critH')}</h3>
          <ul className="pl-list">{['pl.c1', 'pl.c2', 'pl.c3'].map(k => <li key={k}><span className="pl-ic pl-dot" aria-hidden="true">•</span><span>{t(k)}</span></li>)}</ul>
        </div>
      </div>
    </>
  );
}

// калькулятор: стоимость ТП (вводит пользователь) против NFC-меток — только во внутренней версии
function CalcCard({ lc, tot30 }) {
  const [c, setC] = useState(() => { try { return JSON.parse(localStorage.getItem('pr-calc')) || {} } catch (e) { return {} } });
  const price = c.price ?? '', visits = c.visits ?? ((INS ? INS.ms.forms : 160) * 2);
  useEffect(() => { try { localStorage.setItem('pr-calc', JSON.stringify({ price: price === '' ? null : price, visits })) } catch (e) { } }, [price, visits]);
  const nfc1 = lc.cost, nfcY = Math.round(lc.cost * PR.replaceYear), nfc3 = nfc1 + 2 * nfcY, revY = tot30 * 12;
  const p = +price || 0, ms1 = p * visits, ms3 = ms1 * 3, save = ms3 - nfc3, pay = ms1 > 0 ? Math.ceil(nfc1 / (ms1 / 12)) : 0;
  const T = v => <><Num value={v} /> ₸</>;
  return (
    <><p className="disc-lead">{t('calc.sub')}</p>
      <div className="calc">
        <Field label={t('calc.price')}><NumberStepper value={price} onChange={v => setC(x => ({ ...x, price: v }))} step={1000} placeholder={t('calc.pricePh')} label={t('calc.price')} suffix="₸" /></Field>
        <Field label={t('calc.visits')}><NumberStepper value={visits} onChange={v => setC(x => ({ ...x, visits: v === '' ? 1 : v }))} step={10} min={1} label={t('calc.visits')} /></Field>
      </div>
      <div className="calc-out" aria-live="polite">
        {!p ? <>
          <div className="calc-row"><span>{t('calc.nfc3')}</span><b>{T(nfc3)}</b></div>
          <div className="calc-row"><span>{t('calc.perRev')}</span><b>{f1(nfc1 / revY)} ₸</b></div>
          <Hint>{t('calc.enter')}</Hint>
        </> : <>
          <div className="calc-row"><span>{t('calc.ms1')}</span><b>{T(ms1)}</b></div>
          <div className="calc-row"><span>{t('calc.ms3')}</span><b>{T(ms3)}</b></div>
          <div className="calc-row"><span>{t('calc.nfc3')}</span><b>{T(nfc3)}</b></div>
          <motion.div layout className="calc-row big"><span>{save >= 0 ? t('calc.save') : t('calc.over')}</span><b className={save >= 0 ? 't-good' : 't-bad'}>{T(Math.abs(save))}</b></motion.div>
          <div className="calc-row"><span>{t('calc.perPoint')}</span><b>{fmt(p)} ₸ / {f1(nfc1 / revY)} ₸</b></div>
          {save >= 0 && <div className="small muted">{t('calc.payback', { m: pay })}</div>}
        </>}
      </div>
      <div className="small muted" style={{ marginTop: 10 }}>{t('calc.note', { cost: fmt(lc.cost), y: fmt(Math.round(lc.cost * PR.replaceYear)), rev: fmt(tot30 * 12) })}</div>
    </>
  );
}

function CritCard() {
  if (!INS) return null;
  const B = INS.ms.blocks, ic = { yes: '✓', part: '½', no: '✕' }, cnt = { yes: 0, part: 0, no: 0 }; B.forEach(b => cnt[b.nfc]++);
  return (
    <><p className="disc-lead">{t('cr.sub', { p: INS.ms.period, forms: INS.ms.forms, y: cnt.yes, pa: cnt.part, no: cnt.no })}</p>
      <div className="tw"><table className="crit">
        <thead><tr><th>{t('cr.th.block')}</th><th>{t('cr.th.ms')}</th><th>{t('cr.th.weak')}</th><th>{t('cr.th.nfc')}</th></tr></thead>
        <tbody>{B.map(b => (
          <tr key={b.k}>
            <td><b>{t('cr.b.' + b.k)}</b><div className="small muted">{t('cr.role.' + b.role)}</div></td>
            <td className="crit-score"><b className={scoreCls(b.score)}>{pc1(b.score)}</b><div className="bar"><motion.i style={{ background: scoreCol(b.score) }} initial={{ width: 0 }} whileInView={{ width: b.score + '%' }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 200, damping: 30 }} /></div></td>
            <td className="small">{b.items.length ? b.items.map(([k, v]) => <div key={k}>{t('cr.i.' + k)} — <b className={scoreCls(v)}>{pc1(v)}</b></div>) : <span className="muted">—</span>}</td>
            <td className="small"><span className={'cov-ic cv-' + b.nfc} aria-label={t('cr.cv.' + b.nfc)} title={t('cr.cv.' + b.nfc)}>{ic[b.nfc]}</span> {t('cr.how.' + b.k)}</td>
          </tr>))}</tbody>
      </table></div>
      <div className="legend">{['yes', 'part', 'no'].map(k => <span key={k}><span className={'cov-ic cv-' + k}>{ic[k]}</span>{t('cr.cv.' + k)}</span>)}</div>
    </>
  );
}

function Scen({ ic, bg, title, d, onClick }) {
  return (
    <motion.button type="button" className="sc" onClick={onClick} whileHover={{ x: 3 }} whileTap={{ scale: .98 }}>
      <span className="sc-ic" style={{ background: bg }} aria-hidden="true">{ic}</span>
      <span className="sc-t"><b>{title}</b><span className="muted small">{d}</span></span>
      <Icon name="chevron" size={16} className="muted" />
    </motion.button>
  );
}

// «Как это работает»: шаги-кнопки, описание выбранного шага — одной строкой ниже
function Flow() {
  const [a, setA] = useState(0);
  return (
    <div className="flow2">
      <div className="flow-steps" role="tablist">
        {[1, 2, 3, 4, 5].map(i => (
          <motion.button key={i} type="button" role="tab" aria-selected={a === i - 1} className={'fstep' + (a === i - 1 ? ' on' : '')} onClick={() => setA(i - 1)} whileTap={{ scale: .96 }}>
            {a === i - 1 && <motion.span layoutId="fstep-hl" className="fstep-hl" transition={spring} />}
            <span className="fs-n">{i}</span><b>{t('ov.s' + i + '.t')}</b>
          </motion.button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.p key={a} className="flow-desc" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: .18 }}>{t('ov.s' + (a + 1) + '.d')}</motion.p>
      </AnimatePresence>
    </div>
  );
}

export default function About() {
  const S = useStore();
  const azs = ST.filter(s => !s.hotel);
  const tot30 = ZONES.reduce((a, z) => a + zAgg(z).n, 0); const lc = labelCalc();
  const ms = INS && INS.ms;
  return (
    <div className="stack">
      <motion.div className="hero" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
        <div className="hero-glow" aria-hidden="true" />
        <span className="pill p-b">{t('ov2.pill')}</span>
        <h1>{t('ov2.h1')}</h1>
        <p>{t('ov2.lead', { forms: ms ? ms.forms : 160, st: ms ? ms.stationsVisited : 80, n: fmt(azs.length) })}</p>
        <div className="row" style={{ gap: 10 }}>
          <Button onClick={() => go('rating')}>{t('ov2.toRating')}</Button>
          <Button variant="gray" onClick={() => go('problems')}>{t('ov2.toProblems')}</Button>
          <Button variant="tinted" icon="nfc" onClick={() => openGuest(B522, 'fuel')}>{t('ov.tryGuest')}</Button>
        </div>
      </motion.div>
      <section>
        <h2 className="sec-h" style={{ marginTop: 6 }}>{t('ov.how')}</h2>
        <Flow />
      </section>
      <h2 className="sec-h">{t('ui.more2')}</h2>
      <div className="disc-group">
        {ms && <Disclosure icon="⚖️" title={t('ov2.cmpH')}>
          <div className="tw"><table className="cmp cmp2">
            <thead><tr><th></th><th>{t('ov2.cmpMs')}</th><th>{t('ov2.cmpNfc')}</th></tr></thead>
            <tbody>{(PR ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5, 6]).map(i => {
              const p = { st: ms.stationsVisited, n: fmt(azs.length), p: pct(ms.stationsVisited / azs.length), forms: ms.forms, nps: f1(ms.agency.nps), terr: ms.agency.territory, tot: f1(ms.total), cost: fmt(lc.cost || 0) };
              return <tr key={i}><td>{t('ov2.c' + i)}</td><Tx as="td" data-l={t('ov2.cmpMs')} k={'ov2.c' + i + 'a'} p={p} /><Tx as="td" data-l={t('ov2.cmpNfc')} k={'ov2.c' + i + 'b'} p={p} /></tr>;
            })}</tbody>
          </table></div>
        </Disclosure>}
        <Disclosure icon="📱" title={t('nf.h')}><NfcCard /></Disclosure>
        {INS && <Disclosure icon="📍" title={t('pl.h', { city: loc(APP.pilotCity), n: APP.pilotCount })}><PilotCard /></Disclosure>}
        {PR && <Disclosure icon="🧮" title={t('calc.h')}><CalcCard lc={lc} tot30={tot30} /></Disclosure>}
        {INS && <Disclosure icon="✅" title={t('cr.h')} right={<SrcTag k="real" />}><CritCard /></Disclosure>}
        <Disclosure icon="▶️" title={t('ov.scen')}>
          <div className="sc-list">
            <Scen ic="⛽" bg="var(--tint-b)" title={t('ov.sc0.t')} d={t('ov.sc0.d')} onClick={() => openGuest(B522, 'fuel')} />
            <Scen ic="🚻" bg="var(--tint-b)" title={t('ov.sc1.t')} d={t('ov.sc1.d')} onClick={() => openGuest(B522, 'wc')} />
            <Scen ic="⏱️" bg="var(--tint-r)" title={t('ov.sc2.t')} d={t('ov.sc2.d')} onClick={() => go('alerts', 'al-' + ESC.id)} />
            <Scen ic="🚩" bg="var(--tint-o)" title={t('ov.sc3.t')} d={t('ov.sc3.d')} onClick={() => go('alerts', 'incidents')} />
            <Scen ic="📱" bg="var(--tint-g)" title={t('ov.sc5.t')} d={t('ov.sc5.d')} onClick={() => { set({ role: 'mgr' }); go('cabinet') }} />
          </div>
        </Disclosure>
        <Disclosure icon="🔁" title={t('ov.cmp.h')}>
          <div className="tw"><table className="cmp">
            <thead><tr><th></th><th>{t('ov.cmp.now')}</th><th>{t('ov.cmp.proto')}</th></tr></thead>
            <tbody>{[1, 2, 3, 4, 5, 6].map(i => <tr key={i}><td>{t('ov.cmp.r' + i)}</td><Tx as="td" data-l={t('ov.cmp.now')} k={'ov.cmp.r' + i + 'a'} /><Tx as="td" data-l={t('ov.cmp.proto')} k={'ov.cmp.r' + i + 'b'} /></tr>)}</tbody>
          </table></div>
          <Warn className="mt">{t('ov.warn2', { wc: fmt(azs.filter(s => s.wc).length), n: fmt(azs.length) })}</Warn>
        </Disclosure>
      </div>
    </div>
  );
}
