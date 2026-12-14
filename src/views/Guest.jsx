import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { S as STORE, useStore } from '../lib/store.js';
import { t, tl, loc } from '../lib/i18n.jsx';
import { tstr, now } from '../lib/format.js';
import { APP } from '../lib/data.js';
import { ST, B522, ZT, zn, chip, cmtText, filCities, addGuestReview, finishGuestReview } from '../lib/model.js';
import { BrandLogo, brandName } from '../lib/brands.jsx';
import { go, openStation } from '../lib/nav.js';
import { Card, PageHead, Segmented, Button, Hint, Warn } from '../ui/kit.jsx';
import { Select } from '../ui/Select.jsx';
import { PhoneField } from '../ui/PhoneField.jsx';
import { fullPhone, phoneOk } from '../lib/phone.js';
import { Icon } from '../ui/Icon.jsx';
import { Face } from '../ui/Face.jsx';
import { QR } from '../lib/qr.jsx';
import { KkMark } from '../components/StationSheet.jsx';
import { fast, slow } from '../ui/motion.js';

// ссылка в NFC-метке и QR-коде: рабочая страница гостя (js/app-config.js → guestUrl)
export const guestLink = (num, zone, src) => (APP.guestUrl || 'https://difo228.github.io/diasnfc/guest/') + '#' + String(num).replace(/[-‑]/g, '').toLowerCase() + '-' + zone + (src === 'qr' ? '-qr' : '');

const push = { initial: { x: 24, opacity: 0 }, animate: { x: 0, opacity: 1 }, exit: { opacity: 0, transition: fast }, transition: slow };

function Phone({ st, zk, ch, lang, setLang, onRev }) {
  const [step, setStep] = useState('tap');
  const [r, setR] = useState(0);
  const [chips, setChips] = useState([]);
  const [comment, setComment] = useState('');
  const [photo, setPhoto] = useState(false);
  const [contact, setContact] = useState(null);
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [rev, setRev] = useState(null);
  const [tin, setTin] = useState(0);
  const gt = (k, p) => tl(lang, k, p);
  const reset = () => { setStep('tap'); setR(0); setChips([]); setComment(''); setPhoto(false); setContact(null); setPhone(''); setConsent(false); setRev(null) };
  useEffect(reset, [st, zk, ch]);
  useEffect(() => { if (!tin) return; const i = setTimeout(() => setTin(0), 1800); return () => clearTimeout(i) }, [tin]);
  const rate = v => { setR(v); const z = st.zones.find(z => z.k === zk); const x = addGuestReview(z, v, ch); setRev(x); onRev(x); setChips([]); setComment(''); setStep('chips'); setTin(Date.now()) };
  const afterChips = skip => { const c = skip ? [] : chips, cm = skip ? '' : comment; finishGuestReview(rev, c, cm, !skip && photo); onRev({ ...rev }); if (r <= 2) { setContact(null); setStep('contact') } else setStep('thanks') };
  const finish = withPhone => { if (withPhone) { rev.phone = fullPhone(phone); onRev({ ...rev }) } else setContact(false); setStep('thanks') };
  const okPhone = phoneOk(phone) && consent;
  const list = r <= 3 ? ZT[zk].low : ZT[zk].high;
  const top = (
    <>
      <div className="g-brand"><BrandLogo brand={st.brand} size="sm" />
        <span className="g-lang">{['kk', 'ru'].map(l => <button key={l} type="button" lang={l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>{l === 'kk' ? 'ҚАЗ' : 'РУС'}</button>)}</span></div>
      <div className="g-place">{st.num} · {zn(zk, 'n', lang)}</div>
    </>
  );
  return (
    <div className="phone">
      <div className="scr">
        <div className="island" />
        <div className="sbar"><span>{tstr(now())}</span><span className="sbar-r"><i /><i /><i /><b /></span></div>
        {step !== 'tap' && <div className="urlb"><Icon name="lock" size={12} /> {guestLink(st.num, zk, ch).replace(/^https?:\/\//, '')}</div>}
        <div className="gs-host">
          <AnimatePresence mode="popLayout" initial={false}>
            {step === 'tap' && (
              <motion.div key="tap" className="gs tap" {...push}>
                {ch === 'nfc' ? <>
                  <div className="tapmark"><Icon name="nfc" size={48} /></div>
                  <b className="g-big">{t('ph.tapTitle')}</b>
                  <div className="muted small g-note">{t('ph.tapNote', { zone: zn(zk, 'short'), num: st.num })}</div>
                  <Button className="gbtn" onClick={() => setStep('rate')}>{t('ph.tapBtn')}</Button>
                </> : <>
                  <div className="qrbox"><QR text={guestLink(st.num, zk, 'qr')} size={130} /></div>
                  <b className="g-big">{t('ph.qrTitle')}</b>
                  <div className="muted small g-note">{t('ph.qrNote')}</div>
                  <Button className="gbtn" onClick={() => setStep('rate')}>{t('ph.qrBtn')}</Button>
                </>}
              </motion.div>
            )}
            {step === 'rate' && (
              <motion.div key="rate" className="gs" lang={lang} {...push}>
                {top}
                <div className="g-rate">
                  <div className="g-q">{zn(zk, 'q', lang)}</div>
                  <div className="faces">{[1, 2, 3, 4, 5].map(v => <button key={v} type="button" className={'face' + (r === v ? ' sel' : '')} onClick={() => rate(v)}><Face r={v} /><span>{gt('face.' + v)}</span></button>)}</div>
                  <div className="muted small">{gt('gp.oneTap')}</div>
                </div>
              </motion.div>
            )}
            {step === 'chips' && (
              <motion.div key="chips" className="gs" lang={lang} {...push}>
                {top}
                <div className="g-saved"><Face r={r} size={40} /><div><b>{gt('gp.saved')}</b><div className="muted small">{gt('gp.optional')}</div></div></div>
                <b className="g-big">{r <= 3 ? gt('gp.whatWrong') : gt('gp.whatGood')}</b>
                <div className="g-chips">{list.map(c => {
                  const on = chips.includes(c);
                  return <button key={c} type="button" className={'g-chip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => setChips(a => on ? a.filter(x => x !== c) : [...a, c])}>{chip(c, lang)}</button>;
                })}</div>
                <textarea className="g-in" rows="2" placeholder={gt('gp.commentPh')} aria-label={gt('gp.commentPh')} value={comment} onChange={e => setComment(e.target.value)} />
                <button type="button" className={'g-chip g-photo' + (photo ? ' on' : '')} onClick={() => setPhoto(p => !p)}><Icon name="camera" size={16} /> {photo ? gt('gp.photoAdded') : gt('gp.addPhoto')}</button>
                <div className="g-btns"><Button className="gbtn" onClick={() => afterChips(false)}>{gt('gp.send')}</Button><Button variant="gray" className="gbtn" onClick={() => afterChips(true)}>{gt('gp.skip')}</Button></div>
              </motion.div>
            )}
            {step === 'contact' && (
              <motion.div key="contact" className="gs" lang={lang} {...push}>
                {top}
                <div className="g-q mt-l mb-l">{gt('gp.contactQ')}</div>
                {contact ? <>
                  <PhoneField className="g-in" label={gt('gp.phoneLbl')} value={phone} onChange={setPhone} autoFocus />
                  <label className="g-consent"><button type="button" role="checkbox" aria-checked={consent} className={'g-check' + (consent ? ' on' : '')} onClick={() => setConsent(c => !c)}>{consent && <Icon name="check" size={12} />}</button><span>{gt('gp.consent')}</span></label>
                  <div className="g-btns"><Button className="gbtn" disabled={!okPhone} onClick={() => finish(true)}>{gt('gp.send')}</Button><Button variant="gray" className="gbtn" onClick={() => finish(false)}>{gt('gp.noThanks')}</Button></div>
                </> : <>
                  <div className="muted">{gt('gp.phoneOnly')}</div>
                  <div className="g-btns"><Button className="gbtn" onClick={() => setContact(true)}>{gt('gp.yes')}</Button><Button variant="gray" className="gbtn" onClick={() => finish(false)}>{gt('gp.noThanks')}</Button></div>
                </>}
              </motion.div>
            )}
            {step === 'thanks' && (
              <motion.div key="thanks" className="gs" lang={lang} {...push}>
                {top}
                <div className="g-thx">
                  <span className="g-ok"><Icon name="check" size={24} /></span>
                  <div className="g-q">{gt('gp.thanks')}</div>
                  <div className="muted">{st.hotel ? gt('gp.seenHotel') : gt('gp.seenAzs')}</div>
                  {r <= 2 && contact && phone && <div>{gt('gp.callback')}</div>}
                  {(comment || chips.length > 0) && <div className="small"><b>{gt('gp.bonus')}</b><div className="muted">{gt('gp.bonusNote')}</div></div>}
                </div>
                <Button variant="gray" className="gbtn" onClick={reset}>{gt('gp.again')}</Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <AnimatePresence>{tin > 0 && <motion.div key={tin} className="toast-in" initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} transition={slow}>{gt('gp.toast')}</motion.div>}</AnimatePresence>
        <div className="home-ind" />
      </div>
    </div>
  );
}

function MgrLog({ rv }) {
  if (!rv) return <Card title={t('g.mgrSees')}><div className="muted small">{t('g.mgrHint')}</div></Card>;
  const s = rv.z.st;
  return (
    <Card title={t('g.mgrSees')}>
      <div className="rv">
        <Face r={rv.r} size={40} />
        <div className="rv-b"><b>{brandName(s.brand)} {s.num} · {zn(rv.z.k, 'n')}</b>
          <div>{rv.chips.map(c => chip(c)).join(', ') || t('lg.noReasons')}{rv.comment ? '. «' + cmtText(rv.comment) + '»' : ''}</div>
          <div className="small muted">{tstr(rv.t)} · {rv.ch.toUpperCase()}{rv.photo && <span className="i-t"> · <Icon name="camera" size={16} /></span>}</div>
          {rv.phone && <div className="small i-t"><Icon name="phone" size={16} />{rv.phone}</div>}</div>
      </div>
      {rv.r <= 2 ? <>
        <Warn className="mt">{t('lg.alert', { num: s.num, fil: filCities(s.fil) })}</Warn>
        <div className="row mt"><Button size="sm" variant="tinted" onClick={() => go('alerts')}>{t('lg.openAlerts')}</Button><Button size="sm" variant="gray" onClick={() => openStation(s)}>{t('lg.card')}</Button></div>
      </> : <>
        <Hint className="mt">{t('lg.good', { zone: zn(rv.z.k, 'n') })}</Hint>
        <div className="row mt"><Button size="sm" variant="gray" onClick={() => openStation(s)}>{t('lg.card')}</Button></div>
      </>}
    </Card>
  );
}

export default function Guest() {
  const S = useStore();
  const [st, setSt] = useState(B522);
  const [zk, setZk] = useState('wc');
  const [ch, setCh] = useState('nfc');
  const [lang, setLang] = useState(S.lang);
  const [rv, setRv] = useState(null);
  useEffect(() => { const g = STORE.guestTarget; if (g) { setSt(g.s); setZk(g.zk && g.s.zones.some(z => z.k === g.zk) ? g.zk : g.s.zones[0].k); STORE.guestTarget = null } }, [S.guestTarget && S.guestTarget.n]);
  useEffect(() => setLang(S.lang), [S.lang]);
  const zone = st.zones.some(z => z.k === zk) ? zk : st.zones[0].k;
  const options = useMemo(() => ST.map(x => ({ value: String(x.id), label: `${brandName(x.brand)} ${x.num} · ${loc(x.city)}`, desc: x.zones.map(z => zn(z.k, 'short')).join(', '), search: x.num + ' ' + x.city.ru + ' ' + x.city.kk + ' ' + x.addr.ru + ' ' + (x.addr.kk || ''), icon: <BrandLogo brand={x.brand} size="xs" /> })), [S.lang]);
  return (
    <>
      <PageHead eyebrow={t('g.kicker')} title={t('g.h1')} info={t('g.rules')} />
      <div className="guest">
        <Phone st={st} zk={zone} ch={ch} lang={lang} setLang={setLang} onRev={setRv} />
        <div className="ctrl">
          <Card title={t('g.where')}>
            <div className="field"><span className="field-l">{t('g.object')}</span>
              <Select value={String(st.id)} onChange={v => { setSt(ST[+v]); setRv(null) }} options={options} label={t('g.object')} searchable menuWidth={380} /></div>
            <div className="small muted mt">{loc(st.addr)} <KkMark s={st} /></div>
            <div className="field mt"><span className="field-l">{t('g.zone')}</span>
              <Segmented items={st.zones.map(z => ({ value: z.k, label: zn(z.k, 'short') }))} value={zone} onChange={setZk} label={t('g.zone')} /></div>
            <div className="field mt"><span className="field-l">{t('g.how')}</span>
              <Segmented items={[{ value: 'nfc', label: t('g.nfc') }, { value: 'qr', label: t('g.qr') }]} value={ch} onChange={setCh} label={t('g.how')} /></div>
          </Card>
          <Card title={t('g.link')} info={t('g.linkNote')}>
            <a href={guestLink(st.num, zone, ch)} target="_blank" rel="noopener" className="g-link"><code>{guestLink(st.num, zone, ch)}</code><Icon name="external" size={16} /></a>
          </Card>
          <MgrLog rv={rv} />
        </div>
      </div>
    </>
  );
}
