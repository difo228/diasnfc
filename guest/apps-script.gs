// Petroretail NFC — приём отзывов со страницы гостя в Google Таблицу.
// Установка: Таблица → Расширения → Apps Script → вставить этот файл целиком →
// Развернуть → Новое развертывание → Веб-приложение (запуск от: «Я», доступ: «Все») →
// ссылку …/exec вставить в src/guest/config.js (endpoint).
// Обновили код: Развернуть → Управление развертываниями → ✏️ → Версия: «Новая версия» → Развернуть (ссылка не изменится).
// Настройка — в меню таблицы «Дашборд» (появляется после обновления страницы): код доступа к телефонам и почта для уведомлений.
// Письма: на каждую оценку 1–2 и когда гость просит перезвонить. Защита от накрутки — см. allow_().
// Важно: сначала укажите почту (Google попросит разрешение на отправку писем) и только потом разворачивайте новую версию.

const SHEET = 'Отзывы';
const HEAD = ['Время', 'АЗС', 'Зона', 'Оценка', 'Причины', 'Комментарий', 'Телефон', 'Статус',
              'Язык', 'Источник', 'Устройство', 'ID', 'zone', 'chips'];
const COL = { phone: 7, status: 8, id: 12, chips: 14 };   // номера столбцов (с 1)
const ZONE = { kassa: 'Касса', fuel: 'Заправщик', exit: 'Выход', wc: 'Туалет',
               reception: 'Ресепшн', room: 'Номер', rest: 'Ресторан', lobbywc: 'Туалет в лобби' };   // АЗС + отели Keruen Inn
const STATUS_IN = { 'Новая': 'new', 'В работе': 'new', 'Решено': 'done' };

// Создаёт лист с заголовком при первом отзыве
function sheet_() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEAD);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold');
    sh.getRange(2, COL.status, 999, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(['Новая', 'В работе', 'Решено'], true)
        .setAllowInvalid(true).build());
    sh.hideColumns(13, 2);   // служебные коды для страницы результатов
  }
  return sh;
}

// Текст от гостя: обрезаем и не даём начинаться с = + - @ (иначе таблица примет за формулу)
function txt_(v, max) {
  v = String(v == null ? '' : v).slice(0, max || 600);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function rowOf_(sh, id) {
  const n = sh.getLastRow();
  if (n < 2) return -1;
  const ids = sh.getRange(2, COL.id, n - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === id) return i + 2;
  return -1;
}

// ---------- телефоны гостей: только по коду доступа ----------
// Код задаёт владелец таблицы в меню «Дашборд»; он хранится в свойствах скрипта, на сайте и в репозитории его нет.
const KEY_PROP = 'DASH_KEY', KEY_MIN = 8, TRIES = 20, LOCK_SEC = 900;

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Дашборд')
    .addItem('Код доступа к телефонам', 'setAccessCode')
    .addItem('Почта для уведомлений', 'setNotifyEmail')
    .addToUi();
}

function setAccessCode() {
  const ui = SpreadsheetApp.getUi(), props = PropertiesService.getScriptProperties();
  const r = ui.prompt('Код доступа к телефонам',
    'Придумайте код от ' + KEY_MIN + ' символов и передайте его тем, кто перезванивает гостям. Пустое поле — закрыть доступ.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const code = r.getResponseText().trim();
  if (!code) { props.deleteProperty(KEY_PROP); ui.alert('Доступ к телефонам закрыт.'); return; }
  if (code.length < KEY_MIN) { ui.alert('Код слишком короткий: нужно не меньше ' + KEY_MIN + ' символов. Старый код не изменился.'); return; }
  props.setProperty(KEY_PROP, code);
  ui.alert('Код сохранён. Введите его в дашборде: «Показать номер».');
}

// ответ: { ok: true, phones: { id отзыва: телефон } } или { ok: false, error: nokey | key | locked }
function phones_(code) {
  const cache = CacheService.getScriptCache(), fails = Number(cache.get('fails')) || 0;
  if (fails >= TRIES) return { ok: false, error: 'locked' };   // защита от подбора: пауза 15 минут
  const want = PropertiesService.getScriptProperties().getProperty(KEY_PROP);
  if (!want) return { ok: false, error: 'nokey' };
  if (String(code || '').trim() !== want) {
    cache.put('fails', String(fails + 1), LOCK_SEC);
    Utilities.sleep(700);
    return { ok: false, error: 'key' };
  }
  const sh = sheet_(), n = sh.getLastRow(), phones = {};
  if (n > 1) {
    const cnt = Math.min(500, n - 1);
    sh.getRange(n - cnt + 1, 1, cnt, HEAD.length).getValues().forEach(x => {
      if (x[COL.id - 1] && x[COL.phone - 1]) phones[String(x[COL.id - 1])] = String(x[COL.phone - 1]);
    });
  }
  return { ok: true, phones };
}

// ---------- защита от накрутки ----------
// Форма публичная. Новый отзыв не записываем, если:
// - с этого телефона эту зону уже оценивали за последние DEV_MIN минут (страница хранит метку телефона у себя);
// - у этой зоны за час уже ZONE_PER_HOUR новых отзывов: столько с одной таблички не бывает;
// - по всей сети за час больше ALL_PER_HOUR новых отзывов. Когда таблички будут на всех АЗС, поднимите это число.
// Уточнения к уже записанному отзыву (причины, комментарий, телефон) не ограничиваются.
const DEV_MIN = 30, ZONE_PER_HOUR = 10, ALL_PER_HOUR = 300;

function allow_(d) {
  const cache = CacheService.getScriptCache(), h = Math.floor(Date.now() / 3600e3);
  const dev = String(d.dev || '').replace(/[^\w-]/g, '').slice(0, 40);
  const kDev = dev ? 'dev:' + dev + ':' + d.station + ':' + d.zone : '';
  const kZone = 'zone:' + h + ':' + d.station + ':' + d.zone, kAll = 'all:' + h;
  const got = cache.getAll([kDev, kZone, kAll].filter(String));
  if (kDev && got[kDev]) return false;
  const z = Number(got[kZone]) || 0, a = Number(got[kAll]) || 0;
  if (z >= ZONE_PER_HOUR || a >= ALL_PER_HOUR) return false;
  cache.putAll({ [kZone]: String(z + 1), [kAll]: String(a + 1) }, 3700);
  if (kDev) cache.put(kDev, '1', DEV_MIN * 60);
  return true;
}

// ---------- письма: оценка 1–2 и просьба перезвонить ----------
// Адрес хранится в свойствах скрипта, на сайте и в репозитории его нет.
const MAIL_PROP = 'MAIL_TO', MAIL_MAX = 5, MAILS_PER_HOUR = 20;
const DASH_URL = 'https://difo228.github.io/diasnfc/#alerts';

function setNotifyEmail() {
  const ui = SpreadsheetApp.getUi(), props = PropertiesService.getScriptProperties();
  const now = props.getProperty(MAIL_PROP);
  const r = ui.prompt('Почта для уведомлений',
    'Куда присылать письма об оценках 1–2 и просьбах гостей перезвонить? Можно несколько адресов через запятую (до ' + MAIL_MAX + '). Пустое поле — не присылать.'
    + (now ? '\n\nСейчас: ' + now : ''), ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const list = r.getResponseText().split(/[,;\s]+/).filter(String);
  if (!list.length) { props.deleteProperty(MAIL_PROP); ui.alert('Письма отключены.'); return; }
  const bad = list.filter(x => !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(x));
  if (bad.length || list.length > MAIL_MAX) {
    ui.alert(bad.length ? 'Проверьте адрес: ' + bad.join(', ') + '. Ничего не изменилось.' : 'Не больше ' + MAIL_MAX + ' адресов. Ничего не изменилось.');
    return;
  }
  const to = list.join(',');
  try {
    MailApp.sendEmail(to, 'Petroretail NFC: уведомления включены',
      'Это пробное письмо. Сюда будут приходить оценки 1–2 и просьбы гостей перезвонить: АЗС и зона, оценка, причины, а при просьбе перезвонить — телефон.', { name: 'Petroretail NFC' });
  } catch (e) { ui.alert('Не удалось отправить пробное письмо: ' + e.message + '. Адрес не сохранён.'); return; }
  props.setProperty(MAIL_PROP, to);
  ui.alert('Готово. Отправили пробное письмо на ' + list.join(', ') + '. Если его нет, проверьте папку «Спам».');
}

// Кому писать, с учётом лимита: форма публичная, не даём завалить почту. Отзывы всё равно есть в таблице.
function mailTo_() {
  const to = PropertiesService.getScriptProperties().getProperty(MAIL_PROP);
  if (!to) return null;
  const cache = CacheService.getScriptCache(), key = 'mails' + Math.floor(Date.now() / 3600e3), sent = Number(cache.get(key)) || 0;
  if (sent >= MAILS_PER_HOUR) return null;
  cache.put(key, String(sent + 1), 3700);
  return to;
}
const one_ = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
const when_ = d => Utilities.formatDate(new Date(Number(d.t) || Date.now()), 'GMT+5', 'dd.MM.yyyy HH:mm');

// Оценка 1–2: письмо сразу после касания смайла. Причины гость выбирает позже, они будут в дашборде.
function notifyLow_(d, rating) {
  try {
    const to = mailTo_();
    if (!to) return;
    const place = one_(d.station, 20) + ' · ' + ZONE[d.zone];
    const lines = [
      'Гость поставил ' + rating + ' из 5.', '',
      'Где: ' + place,
      'Время: ' + when_(d),
      'Откуда: ' + (d.src === 'qr' ? 'QR-код' : 'NFC-метка') + (d.lang === 'kk' ? ', страница на казахском' : ''), '',
      'Причины и комментарий гость может добавить через минуту: они появятся в дашборде и в таблице.',
      'Если гость попросит перезвонить, придёт отдельное письмо с телефоном.', '',
      'Дашборд: ' + DASH_URL,
      'Таблица: ' + SpreadsheetApp.getActive().getUrl()
    ];
    MailApp.sendEmail(to, 'Оценка ' + rating + ' из 5: ' + place, lines.join('\n'), { name: 'Petroretail NFC' });
  } catch (e) { console.error('Письмо не отправлено: ' + e.message); }
}

// Просьба перезвонить. Ошибка почты не должна мешать сохранению отзыва, поэтому всё внутри try
function notify_(d, rating, phone) {
  try {
    const to = mailTo_();
    if (!to) return;
    const one = one_;
    const place = one(d.station, 20) + ' · ' + ZONE[d.zone];
    const lines = [
      'Гость просит перезвонить.', '',
      'Телефон: ' + phone,
      'WhatsApp: https://wa.me/' + phone.replace(/\D/g, ''),
      'Где: ' + place,
      'Оценка: ' + rating + ' из 5',
      d.chipsText ? 'Причины: ' + one(d.chipsText, 300) : '',
      d.comment ? 'Комментарий: ' + one(d.comment, 600) : '',
      'Время: ' + when_(d),
      d.lang === 'kk' ? 'Язык гостя: казахский' : '', '',
      'После звонка поставьте в таблице статус «Решено»: ' + SpreadsheetApp.getActive().getUrl(),
      'Дашборд: ' + DASH_URL
    ];
    MailApp.sendEmail(to, 'Просят перезвонить: ' + place + ', оценка ' + rating,
      lines.filter((x, i) => x || i === 1 || i === 10).join('\n'), { name: 'Petroretail NFC' });
  } catch (e) { console.error('Письмо не отправлено: ' + e.message); }
}

// Страница присылает оценку сразу после касания смайла, затем уточнения с тем же id
function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  if (d.action === 'phones') return out_(phones_(d.key));
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let callback = null, low = 0;   // после записи: письмо о телефоне гостя и об оценке 1–2
  try {
    const id = String(d.id || '').slice(0, 40);
    if (!id || !/^[A-Z]{1,2}-\d{2,3}$/.test(String(d.station)) || !ZONE[d.zone]) return out_({ ok: false });
    const sh = sheet_();
    const r = rowOf_(sh, id);
    const chips = (Array.isArray(d.chips) ? d.chips : []).map(String).join(',').slice(0, 300);
    const phone = d.phone ? "'" + String(d.phone).replace(/[^\d+()\-\s]/g, '').slice(0, 30) : '';
    const rating = Math.max(1, Math.min(5, Math.round(Number(d.rating)) || 1));
    const digits = phone.replace(/\D/g, '').length;
    if (digits >= 10 && digits <= 15 && (r < 0 || !sh.getRange(r, COL.phone).getValue())) callback = { rating, phone: phone.slice(1) };
    if (r < 0) {
      if (!allow_(d)) return out_({ ok: false, error: 'limit' });
      if (rating <= 2) low = rating;
      sh.appendRow([new Date(Number(d.t) || Date.now()), txt_(d.station, 20), ZONE[d.zone], rating,
        txt_(d.chipsText, 300), txt_(d.comment), phone, rating <= 2 ? 'Новая' : '',
        txt_(d.lang, 5), txt_(d.src, 10), txt_(d.device, 10), id, d.zone, chips]);
    } else {
      // уточнение: меняем только причины, комментарий и телефон; время, оценку и статус не трогаем
      sh.getRange(r, 5, 1, 2).setValues([[txt_(d.chipsText, 300), txt_(d.comment)]]);
      sh.getRange(r, COL.chips).setValue(chips);
      if (phone) sh.getRange(r, COL.phone).setValue(phone);
    }
  } finally {
    lock.releaseLock();
  }
  if (low) notifyLow_(d, low);
  if (callback) notify_(d, callback.rating, callback.phone);
  return out_({ ok: true });
}

// Страница результатов (#results) читает последние 500 отзывов. Телефоны сюда НЕ отдаются (см. phones_).
function doGet() {
  const sh = sheet_();
  const n = sh.getLastRow();
  if (n < 2) return out_({ reviews: [] });
  const cnt = Math.min(500, n - 1);
  const rows = sh.getRange(n - cnt + 1, 1, cnt, HEAD.length).getValues().reverse();
  return out_({ reviews: rows.filter(x => x[COL.id - 1]).map(x => ({
    id: String(x[11]), t: new Date(x[0]).getTime(), station: String(x[1]), zone: String(x[12]),
    rating: Number(x[3]), chips: String(x[13]).split(',').filter(String), comment: String(x[5]),
    status: STATUS_IN[x[7]] || (Number(x[3]) <= 2 ? 'new' : 'ok'), hasContact: !!x[6],
    lang: String(x[8]), src: String(x[9])
  })) });
}
