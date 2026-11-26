// Пояснения «по запросу»: кнопка ⓘ с всплывающей подсказкой и раскрывающийся блок (как в iOS).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Icon } from './Icon.jsx';
import { cx } from '../lib/cx.js';

const springy = { type: 'spring', stiffness: 520, damping: 38 };

export function InfoTip({ children, label = 'Пояснение', className }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const btn = useRef(null), pop = useRef(null);
  const place = () => {
    const b = btn.current && btn.current.getBoundingClientRect(); if (!b) return;
    const vw = innerWidth, vh = innerHeight, w = Math.min(320, vw - 24);
    const left = Math.max(12, Math.min(b.left + b.width / 2 - w / 2, vw - w - 12));
    const up = vh - b.bottom < 200 && b.top > vh - b.bottom;
    setPos({ left, width: w, top: up ? undefined : b.bottom + 8, bottom: up ? vh - b.top + 8 : undefined, up, arrow: b.left + b.width / 2 - left });
  };
  useLayoutEffect(() => { if (open) place() }, [open]);
  useEffect(() => {
    if (!open) return;
    const out = e => { if (btn.current?.contains(e.target) || pop.current?.contains(e.target)) return; setOpen(false) };
    const esc = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); btn.current?.focus() } };
    const re = () => { const r = btn.current && btn.current.getBoundingClientRect(); if (!r || r.bottom < 0 || r.top > innerHeight) setOpen(false); else place() };   // прокрутка: подсказка едет за кнопкой
    document.addEventListener('pointerdown', out, true); addEventListener('keydown', esc, true); addEventListener('scroll', re, true); addEventListener('resize', re);
    return () => { document.removeEventListener('pointerdown', out, true); removeEventListener('keydown', esc, true); removeEventListener('scroll', re, true); removeEventListener('resize', re) };
  }, [open]);
  if (!children) return null;
  return (
    <>
      <button ref={btn} type="button" className={cx('itip', open && 'on', className)} aria-label={label} aria-expanded={open} onClick={e => { e.stopPropagation(); setOpen(o => !o) }}>
        <Icon name="about" size={17} stroke={1.9} />
      </button>
      {createPortal(
        <AnimatePresence>
          {open && pos && (
            <motion.div ref={pop} role="tooltip" className={cx('itip-pop', pos.up && 'up')}
              style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, transformOrigin: `${pos.arrow}px ${pos.up ? '100%' : '0'}`, '--ax': pos.arrow + 'px' }}
              initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .95, transition: { duration: .12 } }} transition={springy}>
              {children}
            </motion.div>
          )}
        </AnimatePresence>, document.body)}
    </>
  );
}

// раскрывающийся блок: заголовок-строка с шевроном, содержимое плавно разворачивается
export function Disclosure({ title, sub, right, icon, iconBg, children, defaultOpen = false, className, id }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={cx('disc', open && 'open', className)} id={id}>
      <button type="button" className="disc-h" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        {icon && <span className="disc-ic" style={iconBg ? { background: iconBg } : undefined}>{icon}</span>}
        <span className="disc-t"><b>{title}</b>{sub && <small>{sub}</small>}</span>
        {right && <span className="disc-r">{right}</span>}
        <motion.span className="disc-chev" animate={{ rotate: open ? 90 : 0 }} transition={springy}><Icon name="chevron" size={16} stroke={2.2} /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="disc-b" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 36 }} style={{ overflow: 'hidden' }}>
            <div className="disc-in">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
