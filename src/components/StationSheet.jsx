// Карточка АЗС: показатели, зоны, динамика, последние отзывы, метки.
import { useEffect } from 'react';
import { t, loc } from '../lib/i18n.jsx';
import { f2, pct, fmt, stText, dstr, tstr } from '../lib/format.js';
import { S } from '../lib/store.js';
import { sAgg, zAgg, ZT, zn, chip, cmtText, topChip, filCities } from '../lib/model.js';
import { BrandLogo, brandName } from '../lib/brands.jsx';
import { openGuest } from '../lib/nav.js';
import { Face } from '../ui/Face.jsx';
import { Button, Pill, Card, Kpi, Num } from '../ui/kit.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Score, StatusPill, TagPill } from './common.jsx';
import { TrendChart } from './charts.jsx';
import { ContactButton } from './ContactButton.jsx';

export const KkMark = ({ s }) => S.lang === 'kk' && s.kkCheck ? <span className="kkchk" title={t('addr.kkCheckTitle')}>{t('addr.kkCheck')}</span> : null;

export function StationHeader({ s }) {
  const svc = [s.market && t('svc.shop'), s.cafe && t('svc.cafe'), s.wc && t('svc.wc')].filter(Boolean).join(', ');
  const meta = [s.format, s.status !== 'open' ? t('stat.' + s.status) : ''].filter(Boolean).join(' · ');
  return (
    <div className="st-head">
      <div className="row">
        <BrandLogo brand={s.brand} size="sm" />
        <span className="small muted">{brandName(s.brand)} · {t('kind.' + s.kind)}{s.demo ? ' · ' + t('dr.demo') : ''}</span>
        {meta && <Pill tone={s.status === 'open' ? 'x' : 'o'}>{meta}</Pill>}
      </div>
      <h2 className="st-title">{s.num} · {loc(s.city)}</h2>
      <div className="small muted">{loc(s.addr)} <KkMark s={s} /></div>
      <div className="small muted">{t('dr.fil', { f: filCities(s.fil) })}{svc ? ' · ' + svc : ''}</div>
      {s.phone && <div className="small muted">{t('dr.phone', { v: s.phone })}</div>}
      {s.hours && <div className="small muted">{t('dr.hours', { v: loc(s.hours) })}</div>}
    </div>
  );
}

export function StationBody({ s, inline }) {
  const a = sAgg(s), a7 = sAgg(s, 7);
  const daily = []; for (let d = 0; d < 30; d++) { let n = 0, sum = 0; s.zones.forEach(z => { n += z.n[d]; sum += z.sum[d] }); daily.push(n ? sum / n : null) }
  const all = s.zones.flatMap(z => z.reviews).sort((x, y) => y.t - x.t);
  // оценку, которую открыли из подсказки или с «Обзора», показываем всегда и подсвечиваем
  const focus = !inline && S.focusRev, fr = focus && all.find(r => r.id === focus);
  let revs = all.slice(0, 8); if (fr && !revs.includes(fr)) revs = revs.slice(0, 7).concat(fr);
  useEffect(() => {
    if (!focus) return;
    const tm = setTimeout(() => {
      S.focusRev = null;
      const e = document.getElementById('rv-' + focus); if (!e) return;
      e.scrollIntoView({ block: 'center', behavior: 'smooth' });
      e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash');
    }, 420);   // после того как карточка выехала
    return () => clearTimeout(tm);
  }, [focus, s]);
  return (
    <div className="stack">
      <div className="kpis kpis-3">
        <Kpi label={t('st.d7')} tone={stText(a7.avg)} value={a7.avg ? <Num value={a7.avg} format={f2} /> : '—'} />
        <Kpi label={inline ? t('st.rev30') : t('dr.rev30')} value={<Num value={a.n} />} />
        <Kpi label={t('st.per100')} value={<Num value={a.n / (s.traffic * 30) * 100} format={f2} />} sub={inline && t('st.checks', { n: fmt(s.traffic) })} />
      </div>
      <Card title={t('st.zones')}>
        <div className="tw"><table>
          <thead><tr><th>{t('th.zone')}</th><th className="n">{t('th.score30')}</th><th className="n">{t('th.revs')}</th><th className="n">{t('th.low')}</th><th className="n">NFC</th></tr></thead>
          <tbody>{s.zones.map(z => {
            const x = zAgg(z); const tc = topChip(Object.fromEntries(Object.entries(z.chips30).filter(([c]) => ZT[z.k].low.includes(c))));
            return <tr key={z.k}><td><span className="z-n"><Icon name={z.k} /><span>{zn(z.k, 'short')}{tc && <span className="t-sub">{chip(tc.k)}</span>}</span></span></td><td className="n"><Score v={x.avg} /></td><td className="n">{x.n}</td><td className="n">{x.n ? pct(x.low / x.n) : '—'}</td><td className="n">{z.nfc + z.qr ? pct(z.nfc / (z.nfc + z.qr)) : '—'}</td></tr>;
          })}</tbody>
        </table></div>
      </Card>
      <Card title={t('st.byDay')}><TrendChart avgs={daily} height={184} /></Card>
      <Card title={t('st.last')}>
        {revs.length ? <div className="rv-list">{revs.map(r => (
          <div className="rv" key={r.id} id={inline ? undefined : 'rv-' + r.id}>
            <Face r={r.r} size={32} />
            <div className="rv-b"><b>{zn(r.z.k, 'short')}</b> <span className="muted small">· {dstr(r.t)}, {tstr(r.t)} · {r.ch.toUpperCase()}</span>
              <div className="small">{[r.chips.map(c => chip(c)).join(', '), r.comment && '«' + cmtText(r.comment) + '»'].filter(Boolean).join(' · ')}</div>
              {r.hasContact && <div className="rv-contact"><ContactButton id={r.rid} lang={S.lang} /></div>}</div>
            {r.live && <Pill>{t('lv.tag1')}</Pill>}{r.r <= 2 && <StatusPill r={r} />}
          </div>))}</div> : <div className="muted">{t('st.none')}</div>}
      </Card>
      <Card title={t('st.tags')}>
        <div className="tw"><table>
          <thead><tr><th>{t('th.zone')}</th><th>{t('th.uid')}</th><th>{t('th.where')}</th><th>{t('th.status')}</th></tr></thead>
          <tbody>{s.zones.map(z => <tr key={z.k}><td>{zn(z.k, 'short')}</td><td><code>{z.uid}</code></td><td>{zn(z.k, 'place')}</td><td><TagPill z={z} /></td></tr>)}</tbody>
        </table></div>
      </Card>
      {!inline && <Button icon="nfc" onClick={() => openGuest(s)}>{t('st.openGuest')}</Button>}
    </div>
  );
}

export function StationSheet({ s }) { return <StationBody s={s} /> }
