import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, bump } from '../lib/store.js';
import { t, loc } from '../lib/i18n.jsx';
import { fmt, now, H, DAY, dur, tstr, dstr, ago } from '../lib/format.js';
import { PR, SP, APP } from '../lib/data.js';
import { ST, FEED, INCIDENTS, zn, chip, cmtText, fixText, filCities, inScope, takeAlert, closeAlert, incidentAct, findRev } from '../lib/model.js';
import { BrandLogo, brandName } from '../lib/brands.jsx';
import { openStation, openExport } from '../lib/nav.js';
import { Card, PageHead, Segmented, Button, Pill, InfoTip, Disclosure, softSpring, spring } from '../ui/kit.jsx';
import { Dialog } from '../ui/Overlay.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Face } from '../ui/Face.jsx';
import { StatusPill } from '../components/common.jsx';
import { ContactButton } from '../components/ContactButton.jsx';

function AlertRow({ r, onSolve }) {
  const S = useStore();
  const s = r.z.st, age = now() - r.t, late = r.status !== 'done' && age > 2 * H;
  return (
    <motion.div layout className={'al' + (late ? ' late' : '')} id={'al-' + r.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40, transition: { duration: .2 } }} transition={softSpring}>
      <Face r={r.r} size={38} className="al-face" />
      <div className="al-b">
        <div className="row" style={{ gap: 6 }}><BrandLogo brand={s.brand} size="xs" /><b>{s.num} · {zn(r.z.k, 'n')}</b><StatusPill r={r} />{r.mine && <Pill tone="b">{t('al.mine')}</Pill>}{r.live && <Pill tone="g">{t('lv.tag1')}</Pill>}</div>
        <div className="small muted">{loc(s.city)} · {age > DAY && r.live ? dstr(r.t) + ', ' : ''}{tstr(r.t)} · {r.ch.toUpperCase()} {r.phone ? '· 📞 ' + r.phone + ' ' + t('al.consent') : r.hasContact ? '· 📞 ' + t('lv.phone') : ''}</div>
        {r.chips.length > 0 && <div className="row" style={{ gap: 5, marginTop: 6 }}>{r.chips.map(c => <Pill key={c} tone="x">{chip(c)}</Pill>)}</div>}
        {r.comment && <div className="al-cmt">«{cmtText(r.comment)}»</div>}
        {late && <div className="small t-bad" style={{ marginTop: 6, fontWeight: 600 }}>{r.live ? t('lv.late') : t('al.esc', { fil: filCities(s.fil) })}</div>}
        {r.fix != null && <div className="small t-good" style={{ marginTop: 6 }}>✓ {fixText(r.z.k, r.fix)}</div>}
      </div>
      <div className="al-acts">
        {r.status === 'done'
          ? !r.live && <Pill tone="g">{t('al.solvedIn', { d: dur((r.doneAt || r.t) - r.t) })}</Pill>
          : <span className={'timer ' + (late ? 't-bad' : age > H ? 't-warn' : 't-good')}><Icon name="timer" size={14} stroke={2} />{dur(age)}</span>}
        {r.hasContact && <ContactButton id={r.rid} lang={S.lang} />}
        {r.live && <span className="al-live">{t('lv.where')}<InfoTip>{t('lv.status')}</InfoTip></span>}
        {!r.live && r.status === 'new' && <Button size="sm" onClick={() => takeAlert(r.id)}>{t('al.take')}</Button>}
        {!r.live && r.status !== 'done' && <Button size="sm" variant="green" onClick={() => onSolve(r.id)}>{t('al.solve')}</Button>}
        <Button size="sm" variant="gray" onClick={() => openStation(s)}>{t('al.obj')}</Button>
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
      icon={<Icon name="phone" size={16} stroke={2.2} />} iconBg="#8E8E93" right={<span className="pill p-x">{SP.total}</span>}>
      <div className="small muted" style={{ marginBottom: 12 }}>{t('sp.sub', { n: SP.total, ops, st: Object.keys(SP.byStation).length, other })}</div>
      {rows.length ? <div className="row" style={{ gap: 6 }}>{rows.map(([n, c]) => { const s = byNum[n]; return s
        ? <motion.button key={n} type="button" whileTap={{ scale: .94 }} className="st-chip" onClick={() => openStation(s)} title={t('sp.chip', { n: c, all: s.staff || '—' })}>{n} <b>{c}</b></motion.button>
        : <span key={n} className="st-chip" title={t('sp.unk1')}>{n} <b>{c}</b> ⚠</span> })}</div> : <div className="muted small">{t('sp.none')}</div>}
      <ul className="sp-list"><li>{t('sp.a1')}</li><li>{t('sp.a2')}</li><li>{t(inCity ? 'sp.a3n' : 'sp.a3', { city: loc(APP.pilotCity), n: inCity })}</li></ul>
      {unk.length > 0 && <div className="small muted" style={{ marginTop: 8 }}>⚠ {t('sp.unk', { list: unk.join(', ') })}</div>}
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
      <Card className="al-card">
        <AnimatePresence initial={false} mode="popLayout">
          {list.length ? list.slice(0, 60).map(r => <AlertRow key={r.id} r={r} onSolve={setSolve} />)
            : <motion.div key="empty" className="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><div className="empty-ic">✓</div>{t('al.empty')}</motion.div>}
        </AnimatePresence>
        {list.length > 60 && <div className="muted small" style={{ paddingTop: 10 }}>{t('al.more', { n: list.length })}</div>}
      </Card>
      <h2 className="sec-h card-title" id="incidents">{t('al.susp')}<InfoTip>{PR ? t('al.protect', { d: fmt(PR.ntagDna) }) : t('al.protectNp')}</InfoTip></h2>
      <Card>
        {inc.length ? inc.map(i => (
          <div className="al" key={i.id} id={'inc-' + i.id}>
            <div className={'inc-ic ' + (i.type === 'burst' ? 'r' : 'o')}><Icon name={i.type === 'burst' ? 'flag' : 'bellOff'} size={19} stroke={2} /></div>
            <div className="al-b">
              <div className="row" style={{ gap: 6 }}><b>{t('inc.' + i.type + '.title')}</b><InfoTip><p>{t('inc.' + i.type + '.det')}</p><p>{t('inc.tag', { uid: i.z.uid })}</p></InfoTip>{i.status === 'new' ? <Pill tone="r">{t('inc.new')}</Pill> : i.status === 'excl' ? <Pill tone="x">{t('inc.excl')}</Pill> : <Pill tone="g">{t('inc.ok')}</Pill>}</div>
              <div className="small" style={{ marginTop: 2 }}>{brandName(i.z.st.brand)} {i.z.st.num} · {zn(i.z.k, 'n')} · {loc(i.z.st.city)} · {ago(now() - i.t)}</div>
            </div>
            <div className="al-acts">{i.status === 'new' && (i.type === 'burst'
              ? <><Button size="sm" variant="red" onClick={() => incidentAct(i.id, 'excl')}>{t('inc.btnExcl')}</Button><Button size="sm" variant="gray" onClick={() => incidentAct(i.id, 'ok')}>{t('inc.btnOk')}</Button></>
              : <Button size="sm" onClick={() => incidentAct(i.id, 'ok')}>{t('inc.btnChecked')}</Button>)}</div>
          </div>
        )) : <div className="muted">{t('inc.none')}</div>}
      </Card>
      <StaffCard />
      <Dialog open={!!sr} onClose={() => setSolve(null)} label={t('md.what')}>
        {sr && <>
          <div className="dlg-ic"><Face r={sr.r} size={44} /></div>
          <h2 style={{ textAlign: 'center' }}>{t('md.what')}</h2>
          <div className="small muted" style={{ textAlign: 'center', margin: '4px 0 16px' }}>{sr.z.st.num} · {zn(sr.z.k, 'n')}</div>
          <div className="dlg-list">
            {t('zone.' + sr.z.k + '.fix').map((f, i) => (
              <motion.button key={i} type="button" className="dlg-opt" whileTap={{ scale: .98 }} transition={spring} onClick={() => { closeAlert(sr.id, i); setSolve(null) }}>
                <span>{f}</span><Icon name="chevron" size={15} className="muted" />
              </motion.button>
            ))}
          </div>
          {sr.phone && <div className="small muted" style={{ marginTop: 10, textAlign: 'center' }}>{t('md.callGuest')}</div>}
          <Button variant="gray" size="lg" style={{ marginTop: 14 }} onClick={() => setSolve(null)}>{t('md.cancel')}</Button>
        </>}
      </Dialog>
    </>
  );
}
