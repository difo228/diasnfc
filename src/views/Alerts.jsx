import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, bump } from '../lib/store.js';
import { t, loc } from '../lib/i18n.jsx';
import { fmt, now, H, DAY, dur, tstr, dstr, ago } from '../lib/format.js';
import { PR, SP, APP } from '../lib/data.js';
import { ST, FEED, INCIDENTS, zn, chip, cmtText, fixText, filCities, inScope, takeAlert, closeAlert, incidentAct, findRev } from '../lib/model.js';
import { BrandLogo, brandName } from '../lib/brands.jsx';
import { openStation, openExport } from '../lib/nav.js';
import { Card, PageHead, Segmented, Button, Pill, InfoTip, Disclosure } from '../ui/kit.jsx';
import { Dialog } from '../ui/Overlay.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Face } from '../ui/Face.jsx';
import { StatusPill } from '../components/common.jsx';
import { ContactButton } from '../components/ContactButton.jsx';
import { slow } from '../ui/motion.js';

function AlertRow({ r, onSolve }) {
  const S = useStore();
  const s = r.z.st, age = now() - r.t, late = r.status !== 'done' && age > 2 * H;
  return (
    <motion.div className="al" id={'al-' + r.id} exit={{ opacity: 0 }} transition={slow}>
      <Face r={r.r} size={40} className="al-face" />
      <div className="al-b">
        <div className="row">
          <button type="button" className="al-tt" onClick={() => openStation(s)} aria-label={t('al.open', { num: s.num })}><BrandLogo brand={s.brand} size="xs" /><b>{s.num} · {zn(r.z.k, 'n')}</b></button>
          <StatusPill r={r} />{r.mine && <Pill>{t('al.mine')}</Pill>}{r.live && <Pill>{t('lv.tag1')}</Pill>}
        </div>
        {(r.chips.length > 0 || r.comment) && <div className="al-why">{[r.chips.map(c => chip(c)).join(', '), r.comment && '«' + cmtText(r.comment) + '»'].filter(Boolean).join('. ')}</div>}
        <div className="small muted">{loc(s.city)} · {age > DAY && r.live ? dstr(r.t) + ', ' : ''}{tstr(r.t)} · {r.ch.toUpperCase()}</div>
        {(r.phone || r.hasContact) && <div className="small i-t"><Icon name="phone" size={16} />{r.phone ? r.phone + ' ' + t('al.consent') : t('lv.phone')}</div>}
        {late && <div className="small t-bad">{r.live ? t('lv.late') : t('al.esc', { fil: filCities(s.fil) })}</div>}
        {r.fix != null && <div className="small t-good i-t"><Icon name="check" size={16} />{fixText(r.z.k, r.fix)}</div>}
      </div>
      <div className="al-acts">
        {r.status === 'done' ? !r.live && <span className="timer">{t('al.solvedIn', { d: dur((r.doneAt || r.t) - r.t) })}</span> : <span className={'timer' + (late ? ' late' : '')}>{dur(age)}</span>}
        {r.live && <span className="al-live">{t('lv.where')}<InfoTip>{t('lv.status')}</InfoTip></span>}
        {r.hasContact && <ContactButton id={r.rid} lang={S.lang} />}
        {!r.live && r.status === 'new' && <Button size="sm" variant="gray" onClick={() => onSolve(r.id)}>{t('al.solve')}</Button>}
        {!r.live && r.status === 'new' && <Button size="sm" variant="tinted" onClick={() => takeAlert(r.id)}>{t('al.take')}</Button>}
        {!r.live && r.status === 'work' && <Button size="sm" variant="tinted" onClick={() => onSolve(r.id)}>{t('al.solve')}</Button>}
      </div>
    </motion.div>
  );
}

function StaffCard() {
  const S = useStore();
  if (!SP) return null;
  const byNum = Object.fromEntries(ST.map(s => [s.num, s]));
  const rows = Object.entries(SP.byStation).filter(([n]) => S.role === 'ceo' || (byNum[n] && inScope(byNum[n]))).sort((a, b) => b[1] - a[1]);
  const other = Object.values(SP.notStation || {}).reduce((a, b) => a + b, 0), ops = SP.total - other;
  const inCity = Object.keys(SP.byStation).filter(n => byNum[n] && byNum[n].city.ru === APP.pilotCity).length;
  const unk = Object.keys(SP.unknown || {});
  return (
    <Disclosure className="card mt-l" id="staff-phones" title={t('sp.h')} sub={t('sp.src', { src: loc(SP.source), d: SP.updated.split('-').reverse().join('.') })}
      icon={<Icon name="phone" />} right={<span className="muted num">{SP.total}</span>}>
      <div className="small muted mb">{t('sp.sub', { n: SP.total, ops, st: Object.keys(SP.byStation).length, other })}</div>
      {rows.length ? <div className="chips">{rows.map(([n, c]) => { const s = byNum[n]; return s
        ? <button key={n} type="button" className="st-chip" onClick={() => openStation(s)} title={t('sp.chip', { n: c, all: s.staff || '—' })}>{n} <b>{c}</b></button>
        : <span key={n} className="st-chip" title={t('sp.unk1')}>{n} <b>{c}</b><Icon name="problems" size={16} /></span> })}</div> : <div className="muted small">{t('sp.none')}</div>}
      <ul className="sp-list"><li>{t('sp.a1')}</li><li>{t('sp.a2')}</li><li>{t(inCity ? 'sp.a3n' : 'sp.a3', { city: loc(APP.pilotCity), n: inCity })}</li></ul>
      {unk.length > 0 && <div className="small muted mt">{t('sp.unk', { list: unk.join(', ') })}</div>}
    </Disclosure>
  );
}

export default function Alerts() {
  const S = useStore(), AF = S.af;
  const [solve, setSolve] = useState(null);
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), 30000); return () => clearInterval(i) }, []);   // таймеры
  const all = FEED.filter(r => r.r <= 2 && inScope(r.z.st));
  const list = all.filter(r => AF === 'open' ? r.status !== 'done' : AF === 'late' ? (r.status !== 'done' && now() - r.t > 2 * H) : AF === 'done' ? r.status === 'done' : true)
    .sort((a, b) => AF === 'done' ? (b.doneAt || b.t) - (a.doneAt || a.t) : (!!b.hasContact - !!a.hasContact) || (!!b.live - !!a.live) || a.t - b.t);   // сначала просьбы перезвонить, затем реальные
  const cnt = { open: all.filter(r => r.status !== 'done').length, late: all.filter(r => r.status !== 'done' && now() - r.t > 2 * H).length, done: all.filter(r => r.status === 'done').length };
  const inc = INCIDENTS.filter(i => inScope(i.z.st));
  const sr = solve && findRev(solve);
  return (
    <>
      <PageHead eyebrow={t('al.sub')} title={t('al.h1')} info={t('al.hint')}>
        <Segmented items={['open', 'late', 'done'].map(k => ({ value: k, label: t('al.f.' + k, { n: cnt[k] }) }))} value={AF} onChange={v => { S.af = v; bump() }} label={t('al.h1')} />
        <Button variant="gray" size="sm" icon="excel" onClick={() => openExport('problems')}>{t('xl.btnShort')}</Button>
      </PageHead>
      <Card>
        <AnimatePresence initial={false}>
          {list.length ? list.slice(0, 60).map(r => <AlertRow key={r.id} r={r} onSolve={setSolve} />)
            : <div key="empty" className="empty">{t('al.empty')}</div>}
        </AnimatePresence>
        {list.length > 60 && <div className="muted small mt-l">{t('al.more', { n: list.length })}</div>}
      </Card>
      <h2 className="sec-h card-title" id="incidents">{t('al.susp')}<InfoTip>{PR ? t('al.protect', { d: fmt(PR.ntagDna) }) : t('al.protectNp')}</InfoTip></h2>
      <Card>
        {inc.length ? inc.map(i => (
          <div className="al" key={i.id} id={'inc-' + i.id}>
            <div className="al-ic"><Icon name={i.type === 'burst' ? 'flag' : 'bellOff'} /></div>
            <div className="al-b">
              <div className="row"><b>{t('inc.' + i.type + '.title')}</b><InfoTip><p>{t('inc.' + i.type + '.det')}</p><p>{t('inc.tag', { uid: i.z.uid })}</p></InfoTip>{i.status === 'new' ? <Pill tone="r">{t('inc.new')}</Pill> : i.status === 'excl' ? <Pill tone="x">{t('inc.excl')}</Pill> : <Pill tone="g">{t('inc.ok')}</Pill>}</div>
              <div className="small muted">{brandName(i.z.st.brand)} {i.z.st.num} · {zn(i.z.k, 'n')} · {loc(i.z.st.city)} · {ago(now() - i.t)}</div>
            </div>
            <div className="al-acts">{i.status === 'new' && (i.type === 'burst'
              ? <><Button size="sm" variant="gray" onClick={() => incidentAct(i.id, 'ok')}>{t('inc.btnOk')}</Button><Button size="sm" variant="red" onClick={() => incidentAct(i.id, 'excl')}>{t('inc.btnExcl')}</Button></>
              : <Button size="sm" variant="gray" onClick={() => incidentAct(i.id, 'ok')}>{t('inc.btnChecked')}</Button>)}</div>
          </div>
        )) : <div className="muted">{t('inc.none')}</div>}
      </Card>
      <StaffCard />
      <Dialog open={!!sr} onClose={() => setSolve(null)} label={t('md.what')}>
        {sr && <>
          <div className="dlg-h"><Face r={sr.r} size={40} /><div><h2>{t('md.what')}</h2><div className="small muted">{sr.z.st.num} · {zn(sr.z.k, 'n')}</div></div></div>
          <div>
            {t('zone.' + sr.z.k + '.fix').map((f, i) => (
              <button key={i} type="button" className="dlg-opt" onClick={() => { closeAlert(sr.id, i); setSolve(null) }}>
                <span>{f}</span><Icon name="chevron" size={16} />
              </button>
            ))}
          </div>
          {sr.phone && <div className="small muted mt">{t('md.callGuest')}</div>}
          <Button variant="gray" size="lg" className="mt-l" onClick={() => setSolve(null)}>{t('md.cancel')}</Button>
        </>}
      </Dialog>
    </>
  );
}
