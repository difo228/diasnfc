// Выпадающий список в стиле меню iOS: «стекло», галочка у выбранного, поиск, клавиатура, на телефоне — нижний лист.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Icon } from './Icon.jsx';
import { SearchField, spring } from './kit.jsx';
import { cx } from '../lib/cx.js';
import { ut as t } from './text.js';

const useMobile = () => {
  const q = '(max-width: 640px)';
  const [m, setM] = useState(() => typeof matchMedia === 'function' && matchMedia(q).matches);
  useEffect(() => { const mq = matchMedia(q), f = () => setM(mq.matches); f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f) }, []);
  return m;
};

export function Select({ value, onChange, options, label, icon, searchable, className, size = 'md', placeholder, menuWidth, align = 'start', triggerContent }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState(null);
  const trig = useRef(null), list = useRef(null), typed = useRef({ s: '', t: 0 });
  const mobile = useMobile();
  const id = useId();
  const cur = options.find(o => String(o.value) === String(value));
  const canSearch = searchable ?? options.length > 9;
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? options.filter(o => (String(o.label) + ' ' + (o.desc || '') + ' ' + (o.search || '')).toLowerCase().includes(s)) : options;
  }, [q, options]);

  // позиция меню: под кнопкой, если снизу мало места — над ней
  const place = () => {
    const b = trig.current && trig.current.getBoundingClientRect(); if (!b) return;
    const vw = innerWidth, vh = innerHeight, w = Math.min(Math.max(b.width, menuWidth || 240), vw - 16);
    const want = Math.min(360, 44 * shown.length + (canSearch ? 60 : 0) + 12);
    const below = vh - b.bottom - 12, above = b.top - 12;
    const up = below < Math.min(want, 240) && above > below;
    let left = align === 'end' ? b.right - w : b.left; left = Math.max(8, Math.min(left, vw - w - 8));
    setPos({ left, width: w, top: up ? undefined : b.bottom + 6, bottom: up ? vh - b.top + 6 : undefined, maxH: Math.max(160, Math.min(360, up ? above : below)), up });
  };
  useLayoutEffect(() => { if (open && !mobile) place() }, [open, mobile, shown.length]);
  useEffect(() => {
    if (!open) return;
    const close = e => { if (trig.current?.contains(e.target) || list.current?.contains(e.target)) return; setOpen(false) };
    const re = () => !mobile && place();
    document.addEventListener('pointerdown', close, true);
    addEventListener('resize', re); addEventListener('scroll', re, true);
    return () => { document.removeEventListener('pointerdown', close, true); removeEventListener('resize', re); removeEventListener('scroll', re, true) };
  }, [open, mobile]);
  useEffect(() => {
    if (open) { setQ(''); setActive(Math.max(0, options.findIndex(o => String(o.value) === String(value)))) }
  }, [open]);
  useEffect(() => { // активный пункт — в зоне видимости
    if (!open || active < 0 || !list.current) return;
    const el = list.current.querySelector(`[data-i="${active}"]`); if (el) el.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const choose = o => { if (!o || o.disabled) return; onChange(o.value); setOpen(false); requestAnimationFrame(() => trig.current?.focus()) };
  const onKey = e => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); setOpen(true) }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); trig.current?.focus() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(shown.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(shown.length - 1) }
    else if (e.key === 'Enter') { e.preventDefault(); choose(shown[active]) }
    else if (e.key === 'Tab') setOpen(false);
    else if (!canSearch && e.key.length === 1) { // поиск по первым буквам
      const now = Date.now(), T = typed.current; T.s = (now - T.t < 700 ? T.s : '') + e.key.toLowerCase(); T.t = now;
      const i = shown.findIndex(o => String(o.label).toLowerCase().startsWith(T.s)); if (i >= 0) setActive(i);
    }
  };

  const menuItems = (
    <>
      {canSearch && <div className="menu-search"><SearchField value={q} onChange={v => { setQ(v); setActive(0) }} placeholder={t('ui.search')} autoFocus={!mobile} /></div>}
      <div className="menu-list" role="listbox" id={id} aria-label={label}>
        {shown.length ? shown.map((o, i) => {
          const sel = String(o.value) === String(value);
          return (
            <div key={String(o.value)} data-i={i} role="option" aria-selected={sel} aria-disabled={o.disabled || undefined}
              className={cx('menu-i', sel && 'sel', i === active && 'act', o.disabled && 'dis')}
              onPointerEnter={() => setActive(i)} onClick={() => choose(o)}>
              <span className="menu-chk">{sel && <Icon name="check" size={16} stroke={2.4} />}</span>
              {o.icon && <span className="menu-ic">{o.icon}</span>}
              <span className="menu-t"><span>{o.label}</span>{o.desc && <small>{o.desc}</small>}</span>
              {o.right != null && <span className="menu-r">{o.right}</span>}
            </div>
          );
        }) : <div className="menu-empty">{t('ui.nothing')}</div>}
      </div>
    </>
  );

  return (
    <>
      <motion.button ref={trig} type="button" whileTap={{ scale: .97 }} transition={spring}
        className={cx('sel', 'sel-' + size, open && 'open', className)} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined}
        aria-label={label ? `${label}: ${cur ? cur.label : ''}` : undefined}
        onClick={() => setOpen(o => !o)} onKeyDown={onKey}>
        {triggerContent || <>
          {icon && <span className="sel-ic">{icon}</span>}
          {cur && cur.icon && !icon && <span className="sel-ic">{cur.icon}</span>}
          <span className="sel-v">{cur ? (cur.short || cur.label) : <span className="sel-ph">{placeholder}</span>}</span>
        </>}
        <Icon name="updown" size={14} stroke={2.2} className="sel-chev" />
      </motion.button>
      {createPortal(
        <AnimatePresence>
          {open && (mobile ? (
            <motion.div key="m" className="asheet-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="asheet-bg" onClick={() => setOpen(false)} />
              <motion.div ref={list} className="asheet" role="dialog" aria-label={label} onKeyDown={onKey}
                initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 34, stiffness: 380 }}
                drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: .6 }}
                onDragEnd={(e, i) => { if (i.offset.y > 90 || i.velocity.y > 600) setOpen(false) }}>
                <div className="asheet-body menu">{label && <div className="asheet-t">{label}</div>}{menuItems}</div>
                <button type="button" className="asheet-cancel" onClick={() => setOpen(false)}>{t('md.cancel')}</button>
              </motion.div>
            </motion.div>
          ) : pos && (
            <motion.div key="d" ref={list} onKeyDown={onKey} className={cx('menu', 'menu-pop', pos.up && 'up')}
              style={{ left: pos.left, top: pos.top, bottom: pos.bottom, width: pos.width, maxHeight: pos.maxH, transformOrigin: pos.up ? 'bottom center' : 'top center' }}
              initial={{ opacity: 0, scale: .9, y: pos.up ? 8 : -8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: .95, transition: { duration: .12 } }}
              transition={{ type: 'spring', stiffness: 600, damping: 36 }}>
              {menuItems}
            </motion.div>
          ))}
        </AnimatePresence>, document.body)}
    </>
  );
}
