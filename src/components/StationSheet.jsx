// Карточка АЗС: показатели, зоны, динамика, последние отзывы, метки.
import { t, loc } from '../lib/i18n.jsx';
import { f2, f1, pct, fmt, stColor, stText, dstr, tstr } from '../lib/format.js';
import { S } from '../lib/store.js';
import { sAgg, zAgg, ZT, zn, chip, cmtText, topChip, filCities } from '../lib/model.js';
import { BrandLogo, brandName } from '../lib/brands.jsx';
import { openGuest } from '../lib/nav.js';
import { Face } from '../ui/Face.jsx';
import { Button, Pill, Dot, Card, Num } from '../ui/kit.jsx';
import { Spark, StatusPill, TagPill } from './common.jsx';
import { ContactButton } from './ContactButton.jsx';

export const KkMark = ({ s }) => S.lang === 'kk' && s.kkCheck ? <span className="kkchk" title={t('addr.kkCheckTitle')}>{t('addr.kkCheck')}</span> : null;

export function StationHeader({ s }) {
  const svc = [s.market && t('svc.shop'), s.cafe && t('svc.cafe'), s.wc && t('svc.wc')].filter(Boolean).join(', ');
  const meta = [s.format, s.status !== 'open' ? t('stat.' + s.status) : ''].filter(Boolean).join(' · ');
  return (
    <div className="st-head">
      <div className="row" style={{ gap: 10 }}>
        <BrandLogo brand={s.brand} size="md" />
        <span className="small muted" style={{ fontWeight: 600 }}>{brandName(s.brand)} · {t('kind.' + s.kind)}{s.demo ? ' · ' + t('dr.demo') : ''}</span>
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
  const revs = s.zones.flatMap(z => z.reviews).sort((x, y) => y.t - x.t).slice(0, 8);
  return (
    <div className="stack">
      <div className="kpis kpis-3">
        <div className="kpi"><div className="kpi-l">{t('st.d7')}</div><div className={'kpi-v ' + stText(a7.avg)}>{a7.avg ? <Num value={a7.avg} format={f2} /> : '—'}</div></div>
        <div className="kpi"><div className="kpi-l">{inline ? t('st.rev30') : t('dr.rev30')}</div><div className="kpi-v"><Num value={a.n} /></div></div>
        <div className="kpi"><div className="kpi-l">{t('st.per100')}</div><div className="kpi-v"><Num value={a.n / (s.traffic * 30) * 100} format={f2} /></div>{inline && <div className="kpi-s">{t('st.checks', { n: fmt(s.traffic) })}</div>}</div>
      </div>
      <Card title={t('st.zones')}>
        <div className="tw"><table>
          <thead><tr><th>{t('th.zone')}</th><th>{t('th.score30')}</th><th>{t('th.revs')}</th><th>{t('th.low')}</th><th>{t('th.reason')}</th><th>NFC</th></tr></thead>
          <tbody>{s.zones.map(z => {
            const x = zAgg(z); const tc = topChip(Object.fromEntries(Object.entries(z.chips30).filter(([c]) => ZT[z.k].low.includes(c))));
            return <tr key={z.k}><td className="nowrap">{ZT[z.k].ic} <b>{zn(z.k, 'short')}</b></td><td className="nowrap"><Dot color={stColor(x.avg)} />{x.avg ? f2(x.avg) : '—'}</td><td>{x.n}</td><td>{x.n ? pct(x.low / x.n) : '—'}</td><td>{tc ? chip(tc.k) : '—'}</td><td>{z.nfc + z.qr ? pct(z.nfc / (z.nfc + z.qr)) : '—'}</td></tr>;
          })}</tbody>
        </table></div>
      </Card>
      <Card title={t('st.byDay')}><Spark vals={daily} /></Card>
      <Card title={t('st.last')}>
        {revs.length ? <div className="rv-list">{revs.map(r => (
          <div className="rv" key={r.id}>
            <Face r={r.r} size={30} />
            <div className="rv-b"><b>{zn(r.z.k, 'short')}</b> <span className="muted small">· {dstr(r.t)}, {tstr(r.t)} · {r.ch.toUpperCase()}</span>
              <div className="small">{[r.chips.map(c => chip(c)).join(', '), r.comment && '«' + cmtText(r.comment) + '»'].filter(Boolean).join(' · ')}</div>
              {r.hasContact && <div className="rv-contact"><ContactButton id={r.rid} lang={S.lang} /></div>}</div>
            {r.live && <Pill tone="g">{t('lv.tag1')}</Pill>}{r.r <= 2 && <StatusPill r={r} />}
          </div>))}</div> : <div className="muted">{t('st.none')}</div>}
      </Card>
      <Card title={t('st.tags')}>
        <div className="tw"><table>
          <thead><tr><th>{t('th.zone')}</th><th>{t('th.uid')}</th><th>{t('th.where')}</th><th>{t('th.status')}</th></tr></thead>
          <tbody>{s.zones.map(z => <tr key={z.k}><td>{zn(z.k, 'short')}</td><td><code>{z.uid}</code></td><td className="small">{zn(z.k, 'place')}</td><td><TagPill z={z} /></td></tr>)}</tbody>
        </table></div>
      </Card>
      {!inline && <Button icon="nfc" onClick={() => openGuest(s)}>{t('st.openGuest')}</Button>}
    </div>
  );
}

export function StationSheet({ s }) { return <StationBody s={s} /> }
