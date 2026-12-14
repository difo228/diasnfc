import { useStore, set } from '../lib/store.js';
import { t, loc } from '../lib/i18n.jsx';
import { fmt, f1, now, H, mName, sumObj } from '../lib/format.js';
import { INS } from '../lib/data.js';
import { ST, B522, BRANDS, openAlerts, inScope, scopeTitle } from '../lib/model.js';
import { BrandLogo, BRAND_LOGO, brandName } from '../lib/brands.jsx';
import { go, openStation, openGuest } from '../lib/nav.js';
import { Icon } from '../ui/Icon.jsx';
import { LiveCard } from '../components/LiveCard.jsx';
import { Bar, Card, Kpi, Num, PageHead } from '../ui/kit.jsx';

export function NetsStrip() {
  const c = {}; ST.forEach(s => { c[s.brand] = (c[s.brand] || 0) + 1 });
  const main = BRANDS.filter(b => BRAND_LOGO[b]), other = BRANDS.filter(b => !BRAND_LOGO[b]), oN = other.reduce((a, b) => a + c[b], 0);
  return (
    <section className="nets" aria-label={t('ov.nets')}>
      {main.map(b => (
        <button key={b} type="button" className="net" onClick={() => { set({ brand: b, role: 'ceo' }); go('cabinet') }}>
          <BrandLogo brand={b} size="sm" /><b>{fmt(c[b])}</b>
        </button>
      ))}
      {oN > 0 && <div className="net"><span className="net-tx">{other.map(brandName).join(', ')}</span><b>{fmt(oN)}</b></div>}
    </section>
  );
}

// где жалуются чаще всего и был ли там тайный покупатель: ранжированный список, полоса — число жалоб
function Coverage() {
  if (!INS) return null;
  const ms = INS.ms.rating.stations, bs = INS.complaints.byStation;
  const top = Object.entries(bs).map(([k, v]) => [k, sumObj(v)]).sort((a, b) => b[1] - a[1]).slice(0, 12), max = top[0][1];
  return (
    <Card title={t('cov.h')} info={<><p>{t('cov.sub', { n: top.length, m: top.filter(([k]) => !ms[k]).length })}</p><p>{t('cov.note')}</p></>}>
      <div className="cov">
        {top.map(([k, n]) => {
          const s = ST.find(x => x.num === k);
          return (
            <button key={k} type="button" className="cov-i" disabled={!s} onClick={() => s && openStation(s)}>
              <b>{k}</b><small>{s ? loc(s.city) : ''}</small><Bar value={n / max * 100} /><span className="r">{t('cov.cnt', { n })}</span><small className="r">{ms[k] ? t('cov.ms', { v: f1(ms[k].score) }) : t('cov.noMs')}</small>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

// «С чего начать»: четыре главных сценария для проверяющего
function QuickStart() {
  const items = [['guest', 'nfc', () => openGuest(B522, 'wc')], ['alerts', 'alerts', () => go('alerts')], ['rating', 'rating', () => go('rating')], ['map', 'map', () => go('map')]];
  return (
    <Card title={t('qs.h')}>
      <div className="lst">
        {items.map(([k, ic, fn]) => (
          <button key={k} type="button" className="li" onClick={fn}>
            <Icon name={ic} className="li-ic" />
            <span className="li-t"><b>{t('qs.' + k)}</b><small>{t('qs.' + k + 'S')}</small></span>
            <Icon name="chevron" size={16} className="chev" />
          </button>
        ))}
      </div>
    </Card>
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
      <PageHead eyebrow={`${scopeTitle()} · ${when}`} title={t('nav.overview')} />
      <div className="ov">
        <div className="kpis">
          {ms && <Kpi label={t('ov3.k1')} value={<Num value={ms.total} format={v => f1(v) + '%'} />} sub={t('ov3.k1s', { d: f1(ms.total - ms.totalPrev).replace('-', '−') })} />}
          {ms && <Kpi label={t('ov3.k2')} value={<><Num value={ms.stationsVisited} /><small>{t('ov3.of', { n: fmt(azs.length) })}</small></>} sub={t('ov3.k2s')} />}
          {cp && <Kpi label={t('ov3.k3')} value={<Num value={cp.total} />} sub={`${mName(cp.period.from)}–${mName(cp.period.to)} ${cp.period.year}`} />}
          <Kpi label={t('ov3.k4')} value={<Num value={open.length} />} sub={late ? t('ov3.k4late', { n: late }) : t('ov3.k4ok')} />
        </div>
        <div className="split"><LiveCard /><QuickStart /></div>
        <NetsStrip />
        <Coverage />
      </div>
    </>
  );
}
