// Поле телефона: «+7» вписан и не стирается, остальное форматируется при вводе (777 777 7777).
import { useRef } from 'react';
import { cx } from '../lib/cx.js';
import { formatPhone, parsePhone, PHONE_LEN } from '../lib/phone.js';

const digits = s => s.replace(/\D/g, '');

export function PhoneField({ value, onChange, label, className, autoFocus }) {
  const ref = useRef(null);
  const onInput = e => {
    const el = e.target, raw = el.value, type = e.nativeEvent.inputType || '';
    const typed = /^insert/.test(type) && !/Paste|Replacement|Drop/.test(type) && digits(raw).length - value.length === 1;
    const next = parsePhone(raw, value, typed), text = formatPhone(next);
    // курсор остаётся после той же цифры, даже если пробелы сдвинулись
    let n = digits(raw.slice(0, el.selectionStart ?? raw.length)).length - (digits(raw).length - next.length), pos = 0;
    while (pos < text.length && n > 0) { if (/\d/.test(text[pos])) n--; pos++ }
    el.value = text;
    el.setSelectionRange(pos, pos);
    onChange(next);
  };
  const onPaste = e => {   // вставлен целый номер — заменяем всё, что было
    const s = e.clipboardData.getData('text');
    if (digits(s).length < PHONE_LEN) return;
    e.preventDefault(); onChange(parsePhone(s));
  };
  return (
    <div className={cx('phone-f', className)} onClick={() => ref.current && ref.current.focus()}>
      <span className="phone-f-cc" aria-hidden="true">+7</span>
      <input ref={ref} type="tel" inputMode="tel" autoComplete="tel" placeholder="777 777 7777" aria-label={label + ', +7'}
        value={formatPhone(value)} onChange={onInput} onPaste={onPaste} autoFocus={autoFocus} />
    </div>
  );
}
