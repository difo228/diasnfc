import { motion } from 'framer-motion';
import { useStore, set } from '../lib/store.js';
import { t, loc } from '../lib/i18n.jsx';
import { fmt, f1, pc1, now, H, mName, sumObj } from '../lib/format.js';
import { INS } from '../lib/data.js';
import { ST, B522, BRANDS, openAlerts, inScope, scopeTitle } from '../lib/model.js';
import { BrandLogo, BRAND_LOGO, brandName } from '../lib/brands.jsx';
import { go, openStation, openGuest } from '../lib/nav.js';
import { Icon } from '../ui/Icon.jsx';
import { LiveCard } from '../components/LiveCard.jsx';
import { Card, Kpi, Num, stagger, item, spring } from '../ui/kit.jsx';

export function NetsStrip() {
  const c = {}; ST.forEach(s => { c[s.brand] = (c[s.brand] || 0) + 1 });
  const main = BRANDS.filter(b => BRAND_LOGO[b]), other = BRANDS.filter(b => !BRAND_LOGO[b]), oN = other.reduce((a, b) => a + c[b], 0);
  return (
    <motion.div className="nets" aria-label={t('ov.nets')} variants={stagger} initial="hidden" animate="show">
      {main.map(b => (
        <motion.button key={b} type="button" className="net" variants={item} whileHover={{ y: -3 }} whileTap={{ scale: .96 }}
          onClick={() => { set({ brand: b, role: 'ceo' }); go('cabinet') }}>
          <BrandLogo brand={b} size="md" /><b><Num value={c[b]} /></b>
        </motion.button>
      ))}
      {oN > 0 && <motion.div className="net" variants={item}><span className="net-tx">{other.map(brandName).join(', ')}</span><b><Num value={oN} /></b></motion.div>}
    </motion.div>
  );
}

function Coverage() {
  if (!INS) return null;
  const ms = INS.ms.rating.stations, bs = INS.complaints.byStation;
  const top = Object.entries(bs).map(([k, v]) => [k, sumObj(v)]).sort((a, b) => b[1] - a[1]).slice(0, 12);
  return (
    <Card title={t('cov.h')} delay={.15} info={<><p>{t('cov.sub', { n: top.length, m: top.filter(([k]) => !ms[k]).length })}</p><p>{t('cov.note')}</p></>}>
      <motion.div className="cov" variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true }}>
        {top.map(([k, n]) => {
          const s = ST.find(x => x.num === k);
          return (
            <motion.button key={k} type="button" variants={item} whileHover={s ? { y: -2 } : undefined} whileTap={s ? { scale: .97 } : undefined}
              className={'cov-i' + (ms[k] ? '' : ' miss')} disabled={!s} onClick={() => s && openStation(s)}>
              <b>{k}</b><span>{t('cov.cnt', { n })}</span><small>{ms[k] ? t('cov.ms', { v: f1(ms[k].score) }) : t('cov.noMs')}</small>
            </motion.button>
          );
        })}
      </motion.div>
    </Card>
  );
}

// «С чего начать»: четыре главных сценария для проверяющего — без лишнего текста
function QuickStart() {
  const items = [
    ['guest', '#30B0C7', 'nfc', () => openGuest(B522, 'wc')],
    ['alerts', '#FF2D55', 'alerts', () => go('alerts')],
    ['rating', '#FF9500', 'rating', () => go('rating')],
    ['map', '#34C759', 'map', () => go('map')]
  ];
  return (
    <section className="qs" aria-label={t('qs.h')}>
      <h2 className="qs-h">{t('qs.h')}</h2>
      <motion.div className="qs-grid" variants={stagger} initial="hidden" animate="show">
        {items.map(([k, c, ic, fn], i) => (
          <motion.button key={k} type="button" className="qs-i" variants={item} whileHover={{ y: -3 }} whileTap={{ scale: .97 }} onClick={fn}>
            <span className="qs-n">{i + 1}</span>
            <span className="qs-ic" style={{ background: c }}><Icon name={ic} size={22} stroke={2} /></span>
            <span className="qs-t"><b>{t('qs.' + k)}</b><small>{t('qs.' + k + 'S')}</small></span>
            <Icon name="chevron" size={16} className="qs-chev" />
          </motion.button>
        ))}
      </motion.div>
    </section>
  );
}

export default function Overview() {
  const S = useStore();
  const azs = ST.filter(s => !s.hotel), ms = INS && INS.ms, cp = INS && INS.complaints;
  const open = openAlerts().filter(r => inScope(r.z.st)), late = open.filter(r => now() - r.t > 2 * H).length;
  const d = new Date(), wd = t('date.wd')[d.getDay()], mg = t('date.mgen')[d.getMonth()], hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const when = S.lang === 'kk' ? `${d.getDate()} ${mg}, ${wd}, ${hm}` : `${wd}, ${d.getDate()} ${mg}, ${hm}`;
  return (
    <>
      <div className="ph"><div className="ph-t"><div className="eyebrow">{scopeTitle()} · {when}</div><h1 className="large-title">{t('nav.overview')}</h1></div></div>
      <div className="grid g4 ov-k">
        {ms && <Kpi delay={0} dot="var(--red)" label={t('ov3.k1')} value={<Num value={ms.total} format={v => f1(v) + '%'} />} sub={t('ov3.k1s', { d: f1(ms.total - ms.totalPrev).replace('-', '−') })} />}
        {ms && <Kpi delay={.05} dot="var(--orange)" label={t('ov3.k2')} value={<><Num value={ms.stationsVisited} /><small>{t('ov3.of', { n: fmt(azs.length) })}</small></>} sub={t('ov3.k2s')} />}
        {cp && <Kpi delay={.1} dot="var(--orange)" label={t('ov3.k3')} value={<Num value={cp.total} />} sub={`${mName(cp.period.from)}–${mName(cp.period.to)} ${cp.period.year}`} />}
        <Kpi delay={.15} dot={open.length ? 'var(--red)' : 'var(--green)'} label={t('ov3.k4')} value={<Num value={open.length} />} sub={late ? t('ov3.k4late', { n: late }) : t('ov3.k4ok')} />
      </div>
      <LiveCard />
      <QuickStart />
      <NetsStrip />
      <Coverage />
    </>
  );
}
