// Настройки страницы гостя (её открывает NFC-метка или QR-код).
export const CONFIG = {
  artifactUrl: 'https://difo228.github.io/diasnfc/guest/',              // постоянная ссылка на эту страницу; пусто — берём адрес страницы
  defaultStation: 'B-522',      // АЗС, если в ссылке указана только зона
  defaultHotel: 'KI-01',        // отель, если в ссылке только зона отеля
  // URL веб-приложения Google Apps Script (…/exec): туда уходят отзывы и оттуда читаются результаты (см. guest/README.md)
  endpoint: 'https://script.google.com/macros/s/AKfycbxAHsntuGmlEkmSdetXzb0DFfeukkMr9oLMb5UsTGzCg98EvAi6ZhwBHSVBK2rtGc_psw/exec',
  // кнопка «Открыть таблицу» на странице результатов. Оставьте пустым: сайт и репозиторий публичные,
  // открывайте таблицу из своего Google Диска.
  sheetUrl: ''
};
