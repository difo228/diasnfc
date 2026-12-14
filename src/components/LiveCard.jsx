// «Оценки со страницы гостя» на «Обзоре»: последние реальные отзывы из меток и QR-кодов.
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../lib/store.js';
import { t, loc } from '../lib/i18n.jsx';
import { f1, now, ago } from '../lib/format.js';
import { APP } from '../lib/data.js';
import { LIVE } from '../lib/live.js';
import { inScope, zn, chip } from '../lib/model.js';
import { openStation } from '../lib/nav.js';
import { Card, Pill, softSpring } from '../ui/kit.jsx';
import { Face } from '../ui/Face.jsx';
import { StatusPill } from './common.jsx';

// в сборке для заказчика страницы гостя нет — ведём на рабочую
const RESULTS = (import.meta.env.MODE === 'share' ? APP.guestUrl : './guest/') + '#results';
const SHOW = 4;

export function LiveCard() {
  useStore();
  if (LIVE.state === 'off') return null;
  const list = LIVE.items.filter(r => inScope(r.z.st)), n = list.length;
  return (
    <Card className="live" title={<>{t('lv.h')} <Pill tone="g">{t('lv.tag')}</Pill></>} info={t('lv.info')}
      sub={n ? t('lv.sum', { n, a: f1(list.reduce((a, r) => a + r.r, 0) / n) }) : null}
      right={n > 0 && <a className="btn btn-gray btn-sm" href={RESULTS} target="_blank" rel="noopener">{t('lv.all')}</a>}>
      {n ? (
        <div className="live-list">
          <AnimatePresence initial={false}>
            {list.slice(0, SHOW).map(r => {
              // текст комментария на первый экран не выводим: написать может кто угодно; он есть в алерте и карточке АЗС
              const what = [r.chips.map(c => chip(c)).join(', '), r.comment && t('lv.cmt'), r.hasContact && t('lv.phone')].filter(Boolean).join(' · ');
              return (
                <motion.button key={r.id} layout type="button" className="live-i" onClick={() => openStation(r.z.st)}
                  initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={softSpring}>
                  <Face r={r.r} size={34} />
                  <span className="live-t"><b>{r.z.st.num} · {zn(r.z.k, 'short')}</b>
                    <small>{loc(r.z.st.city)} · {ago(now() - r.t)}{what ? ' · ' + what : ''}</small></span>
                  {r.r <= 2 && <StatusPill r={r} />}
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>
      ) : <div className="muted small">{t(LIVE.state === 'ok' ? 'lv.empty' : 'lv.' + LIVE.state)}</div>}
    </Card>
  );
}
