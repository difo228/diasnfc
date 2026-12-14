// Графики рисуются в реальных пикселях (ширина — по контейнеру), поэтому подписи не уменьшаются на телефоне.
// Один акцент на график: линия оценки или самый высокий месяц, остальное — нейтральное.
import { useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { t } from '../lib/i18n.jsx';
import { f1, f2, fmt, now, DAY, dstr } from '../lib/format.js';
import { slow } from '../ui/motion.js';

function useWidth() {
  const ref = useRef(null), [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.round(el.clientWidth))); ro.observe(el); setW(Math.round(el.clientWidth));
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

// плавная линия без выбросов за точки (монотонный кубический сплайн)
function smooth(p) {
  if (p.length < 2) return p.length ? `M${p[0][0]} ${p[0][1]}` : '';
  const n = p.length, dx = [], m = [], k = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0]; m[i] = (p[i + 1][1] - p[i][1]) / dx[i] }
  k[0] = m[0]; k[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) k[i] = m[i - 1] * m[i] <= 0 ? 0 : 2 / (1 / m[i - 1] + 1 / m[i]);
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < n - 1; i++) d += `C${p[i][0] + dx[i] / 3} ${p[i][1] + k[i] * dx[i] / 3} ${p[i + 1][0] - dx[i] / 3} ${p[i + 1][1] - k[i + 1] * dx[i] / 3} ${p[i + 1][0]} ${p[i + 1][1]}`;
  return d;
}

// средняя оценка по дням; counts — сколько отзывов (необязательно). Индекс 0 — сегодня.
export function TrendChart({ avgs, counts, height = 240 }) {
  const [ref, w] = useWidth();
  const [hi, setHi] = useState(null);
  const n = avgs.length, A = avgs.slice().reverse(), C = counts && counts.slice().reverse();
  const val = A.filter(v => v != null);
  const L = 32, R = 16, T = 16, B = 24, vol = counts ? Math.round(height * .2) : 0;
  const lo = val.length ? Math.max(1, Math.floor((Math.min(...val) - .1) * 2) / 2) : 1, top = val.length ? Math.min(5, Math.ceil((Math.max(...val) + .1) * 2) / 2) : 5;
  const x = i => L + (w - L - R) * i / (n - 1), y = v => T + (height - T - B - vol - 8) * (top - v) / (top - lo || 1);
  const step = top - lo > 1.5 ? 1 : .5, ticks = []; for (let v = lo; v <= top + .001; v += step) ticks.push(v);
  const cmax = C ? Math.max(...C, 1) : 1, every = w > 720 ? 5 : w > 420 ? 7 : 10;
  const segs = []; let cur = []; A.forEach((v, i) => { if (v == null) { if (cur.length) segs.push(cur); cur = [] } else cur.push([x(i), y(v)]) }); if (cur.length) segs.push(cur);
  const li = A.reduce((a, v, i) => v != null ? i : a, -1), at = hi ?? li;
  const day = i => i === n - 1 ? t('ch.today') : dstr(now() - (n - 1 - i) * DAY);
  const move = e => { const r = ref.current.getBoundingClientRect(), i = Math.round((e.clientX - r.left - L) / (w - L - R) * (n - 1)); setHi(i >= 0 && i < n && A[i] != null ? i : null) };
  return (
    <div className="trend" ref={ref} onPointerMove={move} onPointerLeave={() => setHi(null)}>
      {at >= 0 && <div className="trend-v"><b>{f2(A[at])}</b><span>{day(at)}{C ? ' · ' + t('ch.revs', { n: fmt(C[at]) }) : ''}</span></div>}
      {w > 0 && <svg width={w} height={height} role="img" aria-label={t('ch.aria')}>
        {ticks.map(v => <g key={v}><line className="ch-grid" x1={L} x2={w - R} y1={y(v)} y2={y(v)} /><text className="ch-t" x="0" y={y(v) + 4}>{f1(v)}</text></g>)}
        {C && C.map((c, i) => { const bw = Math.max(2, (w - L - R) / n - 4), h = c / cmax * vol; return <rect key={i} className={'ch-vol' + (i === at ? ' on' : '')} x={x(i) - bw / 2} y={height - B - h} width={bw} height={h} rx="1" /> })}
        {A.map((_, i) => (n - 1 - i) % every === 0 && <text key={i} className="ch-t" x={x(i)} y={height - 4} textAnchor={i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle'}>{day(i)}</text>)}
        {segs.map((s, i) => <motion.path key={i + ':' + w} className="ch-line" d={smooth(s)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={slow} />)}
        {at >= 0 && <g><line className="ch-at" x1={x(at)} x2={x(at)} y1={T} y2={height - B} /><circle className="ch-dot" cx={x(at)} cy={y(A[at])} r="4" /></g>}
      </svg>}
    </div>
  );
}

// столбцы по месяцам: выделен самый высокий
export function MonthBars({ values, labels, height = 200 }) {
  const [ref, w] = useWidth();
  const max = Math.max(...values), n = values.length, gap = w > 480 ? 12 : 6, bw = (w - gap * (n - 1)) / n, B = 24, T = 20;
  return (
    <div ref={ref}>
      {w > 0 && <svg width={w} height={height} role="img" aria-label={labels.map((l, i) => l + ' ' + values[i]).join(', ')}>
        {values.map((v, i) => { const h = v / max * (height - B - T), X = i * (bw + gap), on = v === max; return (
          <g key={i}>
            <rect className={'ch-bar' + (on ? ' on' : '')} x={X} y={height - B - h} width={bw} height={h} rx="4" />
            <text className={'ch-t' + (on ? ' on' : '')} x={X + bw / 2} y={height - B - h - 8} textAnchor="middle">{v}</text>
            <text className="ch-t" x={X + bw / 2} y={height - 4} textAnchor="middle">{labels[i].replace('.', '')}</text>
          </g>) })}
      </svg>}
    </div>
  );
}

// крошечные столбцы в строке списка
export const MiniBars = ({ values }) => { const m = Math.max(...values, 1); return (
  <svg className="mini" viewBox={`0 0 ${values.length * 8} 24`} width={values.length * 8} height="24" aria-hidden="true">
    {values.map((v, i) => <rect key={i} x={i * 8 + 1} width="6" y={24 - v / m * 22} height={Math.max(1, v / m * 22)} rx="1" />)}
  </svg>) };
