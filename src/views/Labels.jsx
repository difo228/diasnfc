import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../lib/store.js';
import { t, tl, loc } from '../lib/i18n.jsx';
import { fmt } from '../lib/format.js';
import { PR } from '../lib/data.js';
import { ST, zn, zAgg, inScope, labelCalc } from '../lib/model.js';
import { BrandLogo, BRAND_LOGO, brandName, brandCol } from '../lib/brands.jsx';
import { asset } from '../lib/assets.js';
import { openStation } from '../lib/nav.js';
import { Card, PageHead, Segmented, Warn } from '../ui/kit.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Face } from '../ui/Face.jsx';
import { QR } from '../lib/qr.jsx';
import { TagPill } from '../components/common.jsx';
import { guestLink } from './Guest.jsx';

function LabelTable({ c }) {
  const P = PR;
  const Row = ({ k, q, pr, sum }) => <tr><td>{t(k)}</td><td>{q}</td>{P && <><td>{pr == null ? '' : fmt(pr)}</td><td>{sum == null ? '' : fmt(sum)}</td></>}</tr>;
  return (
    <table>
      <thead><tr><th>{t('lb.th.item')}</th><th>{t('lb.th.qty')}</th>{P && <><th>{t('lb.th.price')}</th><th>{t('lb.th.sum')}</th></>}</tr></thead>
      <tbody>
        <Row k="lb.r.stand" q={fmt(c.stands)} pr={P && P.stand} sum={P && c.stands * P.stand} />
        <Row k="lb.r.fuel" q={fmt(c.fuelN)} pr={P && P.sticker} sum={P && c.fuelN * P.sticker} />
        <Row k="lb.r.exit" q={fmt(c.exitN)} pr={P && P.sticker} sum={P && c.exitN * P.sticker} />
        <Row k="lb.r.wc" q={fmt(c.wcN)} pr={P && P.sticker} sum={P && c.wcN * P.sticker} />
        <tr><td>{t('lb.r.hotel')}</td><td>{c.hotelSt} + {c.hotelSk}</td>{P && <><td>{fmt(P.stand)} / {fmt(P.sticker)}</td><td>{fmt(c.hotelSt * P.stand + c.hotelSk * P.sticker)}</td></>}</tr>
        <tr><td>{t('lb.r.reserve')}</td><td>{c.rst} + {c.rsk}</td>{P && <><td></td><td>{fmt(c.rst * P.stand + c.rsk * P.sticker)}</td></>}</tr>
        {P && <tr><td>{t('lb.r.design')}</td><td></td><td></td><td>{fmt(P.design)}</td></tr>}
        <tr className="total"><td><b>{t('lb.r.total')}</b></td><td><b>{fmt(c.total)}</b></td>{P && <><td></td><td><b>{fmt(c.cost)}</b></td></>}</tr>
      </tbody>
    </table>
  );
}

// наклейка двуязычная (ru + kk) при любом языке сайта — это макет для печати
export function Sticker({ brand, k }) {
  const col = brandCol(brand); const code = brand === 'Keruen Inn' ? 'KI-01' : brand === 'GasEnergy' ? 'B-522' : 'A-136';
  const zc = { kassa: 'KAS', fuel: 'FUEL', wc: 'WC', exit: 'EXIT', reception: 'REC', room: 'ROOM', rest: 'REST', lobbywc: 'WC' }[k];
  const L = BRAND_LOGO[brand];
  return (
    <div className="stk" lang="ru">
      <div className="band" style={{ background: col }} />
      <div className="wmk">{L ? <img src={asset(L.src)} width={L.w} height={L.h} alt={brandName(brand)} /> : <span style={{ color: col }}>{brandName(brand)}</span>}</div>
      <div className="hd">{zn(k, 'hd1', 'ru')} {zn(k, 'hd2', 'ru')}</div>
      <div className="hk" lang="kk">{zn(k, 'hd1', 'kk')} {zn(k, 'hd2', 'kk')}</div>
      <div className="fc">{[1, 2, 3, 4, 5].map(r => <Face key={r} r={r} />)}</div>
      <div className="bt">
        <div className="nfc"><Icon name="nfc" size={34} stroke={2} /><span>{tl('ru', 'stk.tap')}<br /><span className="kk" lang="kk">{tl('kk', 'stk.tap')}</span></span></div>
        <div className="qr"><QR text={guestLink(code, k, 'qr')} size={104} /></div>
      </div>
      <div className="ft"><span>{tl('ru', 'stk.foot')} · <span lang="kk">{tl('kk', 'stk.noReg')}</span></span><span>{code} · {zc}</span></div>
    </div>
  );
}

export default function Labels() {
  const S = useStore();
  const [lb, setLb] = useState({ brand: 'Qazaq Oil', zone: 'wc' });
  const c = labelCalc();
  const zones = ST.filter(s => inScope(s)).flatMap(s => s.zones);
  const prob = zones.filter(z => z.status !== 'active');
  const sample = zones.slice(0, 12);
  const zs = lb.brand === 'Keruen Inn' ? ['reception', 'room', 'rest', 'lobbywc'] : ['kassa', 'fuel', 'wc', 'exit'];
  return (
    <>
      <PageHead eyebrow={t('nav.g.setup')} title={t('lb.h1')} />
      <div className="grid g2">
        <Card title={t('lb.howMany')}>
          <div className="tw"><LabelTable c={c} /></div>
          <Warn className="mt">{PR ? t('lb.warn', { st: fmt(c.stands), wc: fmt(c.wcDb), d: fmt(c.wcN - c.wcDb), sum: fmt((c.wcN - c.wcDb) * 1.2 * PR.sticker) }) : t('lb.warnNp', { st: fmt(c.stands), wc: fmt(c.wcDb), d: fmt(c.wcN - c.wcDb) })}</Warn>
        </Card>
        <Card title={t('lb.mock')}>
          <div className="row" style={{ marginBottom: 16, gap: 10 }}>
            <Segmented items={['Qazaq Oil', 'GasEnergy', 'Keruen Inn'].map(b => ({ value: b, aria: brandName(b), label: <BrandLogo brand={b} size="xs" /> }))} value={lb.brand} onChange={b => setLb({ brand: b, zone: b === 'Keruen Inn' ? 'room' : 'wc' })} className="brand-seg" />
            <Segmented items={zs.map(k => ({ value: k, label: zn(k, 'short') }))} value={lb.zone} onChange={z => setLb(x => ({ ...x, zone: z }))} />
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={lb.brand + lb.zone} initial={{ opacity: 0, rotateY: -12, scale: .96 }} animate={{ opacity: 1, rotateY: 0, scale: 1 }} exit={{ opacity: 0, rotateY: 12, scale: .96 }} transition={{ type: 'spring', stiffness: 300, damping: 28 }} style={{ perspective: 800 }}>
              <Sticker brand={lb.brand} k={lb.zone} />
            </motion.div>
          </AnimatePresence>
          <div className="small muted" style={{ marginTop: 14 }}>{t('lb.note')}</div>
        </Card>
      </div>
      <Card className="mt-l" title={`${t('lb.reg')} ${S.role === 'ceo' ? '' : t('lb.regYour')}`} sub={t('lb.regSub', { n: fmt(zones.length), p: prob.length })}>
        <div className="tw"><table>
          <thead><tr><th>{t('th.obj')}</th><th>{t('th.zone')}</th><th>UID</th><th>{t('lb.th.inst')}</th><th>{t('lb.th.rev7')}</th><th>{t('th.status')}</th></tr></thead>
          <tbody>{[...prob, ...sample.filter(z => !prob.includes(z))].slice(0, 16).map(z => (
            <tr key={z.id} className="click" onClick={() => openStation(z.st)}><td><b>{z.st.num}</b> <span className="muted small">{loc(z.st.city)}</span></td><td>{zn(z.k, 'short')}</td><td><code>{z.uid}</code></td><td>{z.installed.split('-').reverse().join('.')}</td><td>{zAgg(z, 7).n}</td><td><TagPill z={z} /></td></tr>
          ))}</tbody>
        </table></div>
        <div className="small muted" style={{ marginTop: 10 }}>{t('lb.regNote')}</div>
      </Card>
      <Warn className="mt-l">{t('lb.fire')}</Warn>
    </>
  );
}
