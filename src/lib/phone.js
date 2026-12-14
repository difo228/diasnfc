// Телефон Казахстана: «+7» уже вписан, человек набирает только 10 цифр. Храним цифры без кода страны.
export const PHONE_LEN = 10;

// 7771234567 → «777 123 4567»
export const formatPhone = d => [d.slice(0, 3), d.slice(3, 6), d.slice(6, 10)].filter(Boolean).join(' ');
export const fullPhone = d => d ? '+7 ' + formatPhone(d) : '';
export const phoneOk = d => d.length === PHONE_LEN;

// Что ввели → 10 цифр без кода страны. prev — прежние цифры, typed — нажата одна клавиша (а не вставка и не автозаполнение).
// Понимает «8 777…», «+7 777…» и «7 777…», если номер вставлен целиком.
export function parsePhone(raw, prev = '', typed = false) {
  const d = String(raw).replace(/\D/g, '');
  if (typed) {
    if (!prev && d === '8') return '';                         // привычка начинать с восьмёрки: «+7» уже стоит
    return d.length > PHONE_LEN ? prev : d;                    // номер полный — лишняя цифра не сдвигает остальные
  }
  if (/^\s*\+\s*7/.test(raw) || (d.length > PHONE_LEN && /^[78]/.test(d))) return d.slice(1, 1 + PHONE_LEN);
  return d.slice(0, PHONE_LEN);
}
