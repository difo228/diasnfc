// Слои поверх страницы: выдвижной лист (справа на компьютере, снизу на телефоне), диалог и уведомление.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useDragControls } from 'framer-motion';
import { IconButton } from './kit.jsx';
import { cx } from '../lib/cx.js';
import { ut as t } from './text.js';
import { useStore } from '../lib/store.js';

export function useMedia(q) {
  const [m, setM] = useState(() => typeof matchMedia === 'function' && matchMedia(q).matches);
  useEffect(() => { const mq = matchMedia(q), f = () => setM(mq.matches); f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f) }, [q]);
  return m;
}
function useEsc(open, onClose) {
  useEffect(() => {
    if (!open) return;
    const f = e => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); onClose() } };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [open, onClose]);
}
function useLockScroll(open) {
  useEffect(() => { if (!open) return; const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o } }, [open]);
}

export function Sheet({ open, onClose, children, header, label, wide }) {
  const mobile = useMedia('(max-width: 760px)');
  const drag = useDragControls();
  const panel = useRef(null);
  useEsc(open, onClose); useLockScroll(open);
  useEffect(() => { if (open) requestAnimationFrame(() => panel.current?.querySelector('.sheet-x')?.focus({ preventScroll: true })) }, [open]);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="sheet-wrap" key="sheet" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .2 }}>
          <div className="sheet-bg" onClick={onClose} />
          <motion.aside ref={panel} className={cx('sheet', mobile ? 'sheet-b' : 'sheet-r', wide && 'wide')} role="dialog" aria-modal="true" aria-label={label}
            initial={mobile ? { y: '100%' } : { x: '104%' }} animate={mobile ? { y: 0 } : { x: 0 }} exit={mobile ? { y: '100%' } : { x: '104%' }}
            transition={{ type: 'spring', damping: 36, stiffness: 360 }}
            drag={mobile ? 'y' : false} dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: .7 }}
            onDragEnd={(e, i) => { if (i.offset.y > 120 || i.velocity.y > 700) onClose() }}>
            {mobile && <div className="grab-zone" onPointerDown={e => drag.start(e)}><div className="grabber" /></div>}
            <div className="sheet-h" onPointerDown={e => mobile && drag.start(e)}>
              <div className="sheet-ht">{header}</div>
              <IconButton icon="close" label={t('common.close')} className="sheet-x" size={15} onClick={onClose} />
            </div>
            <div className="sheet-body">{children}</div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>, document.body);
}

export function Dialog({ open, onClose, children, label, className }) {
  useEsc(open, onClose); useLockScroll(open);
  const box = useRef(null);
  useEffect(() => { if (open) requestAnimationFrame(() => { const f = box.current?.querySelector('[data-autofocus], button, input'); f?.focus({ preventScroll: true }) }) }, [open]);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="dlg-wrap" key="dlg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .18 }}>
          <div className="dlg-bg" onClick={onClose} />
          <motion.div ref={box} className={cx('dlg', className)} role="dialog" aria-modal="true" aria-label={label}
            initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .96 }}
            transition={{ type: 'spring', damping: 30, stiffness: 420 }}>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>, document.body);
}

// уведомление сверху — как «Dynamic Island»: капсула вырастает и уезжает
export function Toast() {
  const S = useStore();
  const x = S.toast;
  return createPortal(
    <div className="toast-host" role="status" aria-live="polite">
      <AnimatePresence>
        {x && (
          <motion.div key={x.id} className="toast" initial={{ y: -40, scale: .6, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: -30, scale: .7, opacity: 0 }}
            transition={{ type: 'spring', damping: 24, stiffness: 380 }}>
            {x.icon && <span className="toast-ic" aria-hidden="true">{x.icon}</span>}
            <span>{x.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>, document.body);
}
