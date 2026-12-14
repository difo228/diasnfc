// Общие кусочки для разделов: статусы, шкала оценки, плашка источника.
import { t } from '../lib/i18n.jsx';
import { f2 } from '../lib/format.js';
import { Pill } from '../ui/kit.jsx';
import { Scale } from '../ui/Scale.jsx';

export const SrcTag = ({ k }) => <span className="src-tag">{t(k === 'real' ? 'src.real' : 'src.demo')}</span>;
export const TagPill = ({ z }) => z.status === 'active' ? <Pill tone="g">{t('tag.active')}</Pill> : z.status === 'silent' ? <Pill tone="o">{t('tag.silent')}</Pill> : <Pill tone="r">{t('tag.replace')}</Pill>;
export const StatusPill = ({ r }) => r.status === 'new' ? <Pill tone="r">{t('rs.new')}</Pill> : r.status === 'work' ? <Pill tone="o">{t('rs.work')}</Pill> : <Pill tone="g">{t('rs.done')}</Pill>;

export const Score = ({ v, d = f2 }) => <span className="score"><b>{v == null ? '—' : d(v)}</b><Scale v={v} /></span>;
