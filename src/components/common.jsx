// Общие кусочки для разделов: статусы, график по дням, ряд «зона», плашка источника.
import { motion } from 'framer-motion';
import { t } from '../lib/i18n.jsx';
import { f1 } from '../lib/format.js';
import { Pill } from '../ui/kit.jsx';

export const SrcTag = ({ k }) => <Pill tone={k === 'real' ? 'g' : 'x'} className="src-tag">{t(k === 'real' ? 'src.real' : 'src.demo')}</Pill>;
export const TagPill = ({ z }) => z.status === 'active' ? <Pill tone="g">{t('tag.active')}</Pill> : z.status === 'silent' ? <Pill tone="o">{t('tag.silent')}</Pill> : <Pill tone="r">{t('tag.replace')}</Pill>;
export const StatusPill = ({ r }) => r.status === 'new' ? <Pill tone="r">{t('rs.new')}</Pill> : r.status === 'work' ? <Pill tone="o">{t('rs.work')}</Pill> : <Pill tone="g">{t('rs.done')}</Pill>;

// средняя оценка по дням (30 дней), линия рисуется при появлении
export function Spark({ vals, w = 480, h = 70 }) {
  const v = vals.slice().reverse();
  const pts = v.map((y, i) => y == null ? null : [i / (v.length - 1) * w, h - ((y - 1) / 4) * h]);
  let d = '', pen = false;
  pts.forEach(p => { if (!p) { pen = false; return } d += (pen ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); pen = true });
  const y45 = h - (3.5 / 4) * h;
  const area = pts.filter(Boolean);
  const fill = area.length > 1 ? `M${area[0][0]} ${h} ` + area.map(p => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ') + ` L${area[area.length - 1][0]} ${h}Z` : '';
  return (
    <svg viewBox={`0 -4 ${w} ${h + 8}`} className="spark" aria-hidden="true">
      <defs><linearGradient id="spk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--blue)" stopOpacity=".22" /><stop offset="1" stopColor="var(--blue)" stopOpacity="0" /></linearGradient></defs>
      {fill && <motion.path d={fill} fill="url(#spk)" initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: .8, delay: .3 }} />}
      <line className="spark-grid" x1="0" x2={w} y1={y45} y2={y45} strokeDasharray="4 4" />
      <text className="spark-lbl" x={w} y={y45 - 4} textAnchor="end" fontSize="10">{f1(4.5)}</text>
      <motion.path d={d} fill="none" stroke="var(--blue)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round"
        initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.1, ease: [.22, 1, .36, 1] }} />
    </svg>
  );
}
