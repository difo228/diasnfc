// UI-кит: кнопки, сегменты, переключатели, поля, карточки, числа и полосы.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, animate, useReducedMotion } from 'framer-motion';
import { Icon } from './Icon.jsx';
import { InfoTip } from './Info.jsx';
export { InfoTip, Disclosure } from './Info.jsx';
import { cx } from '../lib/cx.js';
import { fast, slow, ease } from './motion.js';


// ---------- кнопки ----------
export function Button({ variant = 'filled', size = 'md', icon, children, className, ...rest }) {
  return (
    <motion.button type="button" whileTap={{ scale: .97 }} transition={fast}
      className={cx('btn', 'btn-' + variant, 'btn-' + size, className)} {...rest}>
      {icon && <Icon name={icon} size={size === 'sm' ? 16 : 18} />}
      {children != null && <span>{children}</span>}
    </motion.button>
  );
}
export function IconButton({ icon, label, className, size = 18, ...rest }) {
  return (
    <motion.button type="button" whileTap={{ scale: .97 }} transition={fast} className={cx('ibtn', className)} aria-label={label} title={label} {...rest}>
      <Icon name={icon} size={size} />
    </motion.button>
  );
}

// ---------- сегментированный контрол (ползунок плавно переезжает) ----------
export function Segmented({ items, value, onChange, size = 'md', className, label, stretch }) {
  const id = useId();
  return (
    <div className={cx('seg', 'seg-' + size, stretch && 'seg-stretch', className)} role="radiogroup" aria-label={label}>
      {items.map(it => {
        const on = it.value === value;
        return (
          <button key={String(it.value)} type="button" role="radio" aria-checked={on} aria-label={it.aria} title={it.aria}
            className={cx('seg-i', on && 'on')} onClick={() => !on && onChange(it.value)}>
            {on && <motion.span layoutId={'seg' + id} className="seg-thumb" transition={fast} />}
            <span className="seg-l">{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- переключатель iOS ----------
export function Switch({ checked, onChange, label, className, id }) {
  return (
    <label className={cx('sw-row', className)} htmlFor={id}>
      {label && <span className="sw-label">{label}</span>}
      <button id={id} type="button" role="switch" aria-checked={checked} className={cx('sw', checked && 'on')} onClick={() => onChange(!checked)}>
        <motion.span className="sw-knob" layout transition={fast} />
      </button>
    </label>
  );
}

// ---------- переключаемая «капсула» ----------
export function ToggleChip({ on, onClick, children, className, ...rest }) {
  return (
    <motion.button type="button" whileTap={{ scale: .97 }} transition={fast} aria-pressed={!!on}
      className={cx('tchip', on && 'on', className)} onClick={onClick} {...rest}>
      <AnimatePresence initial={false}>
        {on && <motion.span className="tchip-ic" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={fast}><Icon name="check" size={16} /></motion.span>}
      </AnimatePresence>
      <span>{children}</span>
    </motion.button>
  );
}

// ---------- поле поиска iOS ----------
export function SearchField({ value, onChange, placeholder, label, className, onFocus, autoFocus, inputRef }) {
  const ref = useRef(null);
  const r = inputRef || ref;
  return (
    <div className={cx('search', className)}>
      <Icon name="search" size={18} className="search-ic" />
      <input ref={r} type="search" value={value} placeholder={placeholder} aria-label={label || placeholder} autoComplete="off" spellCheck="false"
        autoFocus={autoFocus} onFocus={onFocus} onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (e.key === 'Escape' && value) { e.stopPropagation(); onChange('') } }} />
      <AnimatePresence>
        {value && (
          <motion.button type="button" className="search-x" aria-label="×" initial={{ scale: .4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: .4, opacity: 0 }} transition={fast}
            onClick={() => { onChange(''); r.current && r.current.focus() }}>
            <Icon name="close" size={12} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------- текстовое поле с подписью ----------
export function Field({ label, hint, className, children }) {
  return (
    <label className={cx('field', className)}>
      {label && <span className="field-l">{label}</span>}
      {children}
      {hint && <span className="field-h">{hint}</span>}
    </label>
  );
}
export function TextInput({ className, ...rest }) {
  return <input className={cx('inp', className)} {...rest} />;
}
// число со «степпером» − / + (как в настройках iOS)
export function NumberStepper({ value, onChange, step = 1, min = 0, placeholder, label, suffix }) {
  const v = value === '' || value == null ? '' : value;
  const bump = d => onChange(Math.max(min, (+v || 0) + d));
  return (
    <div className="stepper" role="group" aria-label={label}>
      <motion.button type="button" whileTap={{ scale: .97 }} transition={fast} aria-label="−" onClick={() => bump(-step)}>−</motion.button>
      <input inputMode="numeric" value={v} placeholder={placeholder} aria-label={label}
        onChange={e => { const x = e.target.value.replace(/[^\d]/g, ''); onChange(x === '' ? '' : +x) }} />
      {suffix && <span className="stepper-sfx">{suffix}</span>}
      <motion.button type="button" whileTap={{ scale: .97 }} transition={fast} aria-label="+" onClick={() => bump(step)}>+</motion.button>
    </div>
  );
}

// ---------- карточки и разметка ----------
// info — пояснение за кнопкой ⓘ рядом с заголовком (вместо абзаца текста под карточкой)
// ⓘ держится за последнее слово заголовка и не уходит на новую строку в одиночку
export function Tipped({ text, info }) {
  const i = typeof text === 'string' ? text.lastIndexOf(' ') + 1 : 0;
  return <>{i > 0 && text.slice(0, i)}<span className="nowrap">{i > 0 ? text.slice(i) : text}<InfoTip>{info}</InfoTip></span></>;
}
export function Card({ className, children, title, sub, right, info, ...rest }) {
  return (
    <section className={cx('card', className)} {...rest}>
      {(title || right) && (
        <header className="card-h">
          <div className="card-ht">{title && <h2 className="card-title">{info ? <Tipped text={title} info={info} /> : title}</h2>}{sub && <div className="card-sub">{sub}</div>}</div>
          {right}
        </header>
      )}
      {children}
    </section>
  );
}
export function PageHead({ eyebrow, title, info, children }) {
  return (
    <div className="ph">
      <div className="ph-t">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1 className="large-title">{title}{info && <InfoTip>{info}</InfoTip>}</h1>
      </div>
      {children && <div className="ph-a">{children}</div>}
    </div>
  );
}
export const Pill = ({ tone = 'x', children, className, ...rest }) => <span className={cx('pill', 'p-' + tone, className)} {...rest}>{children}</span>;
export const Dot = ({ color }) => <i className="dot" style={{ background: color }} />;

// ---------- анимированное число ----------
// считает от нуля, только если число видно при появлении; ниже экрана — сразу итог (никогда не «застревает» на нуле)
export function Num({ value, format = v => Math.round(v).toLocaleString('ru-RU'), className }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const prev = useRef(null);
  useLayoutEffect(() => {
    if (value == null || isNaN(value)) return;
    const r = ref.current && ref.current.getBoundingClientRect();
    const visible = r && r.top < innerHeight && r.bottom > 0;
    const from = prev.current == null ? value : prev.current; // при открытии число сразу на месте, движется только изменение
    prev.current = value;
    if (reduce || !visible || from === value) { setShown(value); return }
    setShown(from);
    const c = animate(from, value, { duration: .5, ease, onUpdate: v => setShown(v), onComplete: () => setShown(value) });
    return () => { c.stop(); setShown(value) };
  }, [value, reduce]);
  return <span ref={ref} className={cx('num', className)}>{value == null || isNaN(value) ? '—' : format(shown)}</span>;
}

// ---------- горизонтальная полоса (вырастает слева; двигается только transform) ----------
export function Bar({ value, color = 'var(--bar)', className }) {
  return (
    <div className={cx('bar', className)}>
      <i style={{ background: color, width: Math.max(0, Math.min(100, value)) + '%' }} />
    </div>
  );
}
export function HBar({ label, value, color, right, className, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} className={cx('hbar', onClick && 'hbar-btn', className)} onClick={onClick}>
      <span className="hbar-l" title={typeof label === 'string' ? label : undefined}>{label}</span>
      <Bar value={value} color={color} />
      <span className="hbar-r">{right}</span>
    </Tag>
  );
}

// ---------- показатель: подпись, число, с чем сравниваем ----------
export function Kpi({ label, value, sub, tone }) {
  return (
    <div className="kpi">
      <div className="kpi-l">{label}</div>
      <div className={cx('kpi-v', tone)}>{value}</div>
      {sub && <div className="kpi-s">{sub}</div>}
    </div>
  );
}

// ---------- список-подсказка / предупреждение ----------
export const Hint = ({ children, className }) => <div className={cx('hint', className)}>{children}</div>;
export const Warn = ({ children, className }) => <div className={cx('warn', className)}><Icon name="problems" size={18} className="warn-ic" /><div>{children}</div></div>;

