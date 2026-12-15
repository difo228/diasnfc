// Кнопки страницы гостя без библиотеки анимаций: нажатие и появление — в guest.css.
// Разметка та же, что у Button и Segmented из ui/kit.jsx, поэтому и вид тот же.
import { cx } from '../lib/cx.js';

export function GButton({ variant = 'filled', size = 'lg', className, children, ...rest }) {
  return <button type="button" className={cx('btn', 'btn-' + variant, 'btn-' + size, className)} {...rest}><span>{children}</span></button>;
}

export function LangSwitch({ lang, setLang }) {
  return (
    <div className="seg seg-sm" role="radiogroup" aria-label="Язык / Тіл">
      {[['kk', 'ҚАЗ'], ['ru', 'РУС']].map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={lang === v} className={cx('seg-i', lang === v && 'on')} onClick={() => lang !== v && setLang(v)}>
          {lang === v && <span className="seg-thumb" />}<span className="seg-l">{l}</span>
        </button>
      ))}
    </div>
  );
}
