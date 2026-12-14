// «Показать номер» у реального отзыва: сотрудник вводит код доступа, дальше номер можно набрать или открыть в WhatsApp.
// Используется и в дашборде, и на странице результатов, поэтому тексты — здесь, без словаря дашборда.
import { useEffect, useState } from 'react';
import { Button, TextInput } from '../ui/kit.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Dialog } from '../ui/Overlay.jsx';
import { useContacts, phoneOf, hasCode, unlock, refresh } from '../lib/contacts.js';

const TX = {
  ru: {
    show: 'Показать номер', title: 'Код доступа', lead: 'Телефоны гостей видят только сотрудники. Введите код, который дал владелец таблицы.',
    ph: 'Код доступа', open: 'Показать номер', wait: 'Проверяем…', cancel: 'Отмена', call: 'Позвонить',
    key: 'Неверный код. Проверьте и попробуйте ещё раз.',
    nokey: 'Код ещё не задан. В Google Таблице откройте меню «Дашборд» → «Код доступа к телефонам».',
    locked: 'Слишком много неверных попыток. Попробуйте через 15 минут.',
    old: 'Скрипт таблицы ещё не обновлён. Пока номер можно посмотреть в самой таблице, в столбце «Телефон».',
    net: 'Нет связи с таблицей. Проверьте интернет и попробуйте ещё раз.'
  },
  kk: {
    show: 'Нөмірді көрсету', title: 'Қолжетімділік коды', lead: 'Қонақтардың телефонын тек қызметкерлер көреді. Кесте иесі берген кодты енгізіңіз.',
    ph: 'Қолжетімділік коды', open: 'Нөмірді көрсету', wait: 'Тексереміз…', cancel: 'Бас тарту', call: 'Қоңырау шалу',
    key: 'Код қате. Тексеріп, қайталап көріңіз.',
    nokey: 'Код әлі берілмеген. Google Кестеде «Дашборд» → «Код доступа к телефонам» мәзірін ашыңыз.',
    locked: 'Қате әрекет тым көп. 15 минуттан кейін қайталаңыз.',
    old: 'Кесте скрипті әлі жаңартылмаған. Әзірге нөмірді кестенің «Телефон» бағанынан көруге болады.',
    net: 'Кестемен байланыс жоқ. Интернетті тексеріп, қайталап көріңіз.'
  }
};

export function ContactButton({ id, lang = 'ru' }) {
  useContacts();
  const t = TX[lang] || TX.ru, phone = phoneOf(id);
  const [open, setOpen] = useState(false), [v, setV] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const known = hasCode();
  useEffect(() => { if (!phone && known) refresh() }, [id, known]);

  if (phone) {
    const d = phone.replace(/\D/g, '');
    return (
      <span className="contact">
        <a className="btn btn-sm btn-tinted num" href={'tel:+' + d} title={t.call}><Icon name="phone" size={16} /><span>{phone}</span></a>
        <a className="btn btn-sm btn-gray" href={'https://wa.me/' + d} target="_blank" rel="noopener">WhatsApp</a>
      </span>
    );
  }
  const close = () => { setOpen(false); setV(''); setErr('') };
  const submit = async e => {
    e.preventDefault();
    if (!v.trim() || busy) return;
    setBusy(true); setErr('');
    try { await unlock(v.trim()); close() } catch (x) { setErr(t[x] || t.net) } finally { setBusy(false) }
  };
  return (
    <>
      <Button size="sm" variant="tinted" icon="phone" onClick={() => setOpen(true)}>{t.show}</Button>
      <Dialog open={open} onClose={close} label={t.title}>
        <form className="contact-f" onSubmit={submit} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } }}>
          <h2>{t.title}</h2>
          <p className="small muted">{t.lead}</p>
          <TextInput data-autofocus type="password" autoComplete="current-password" placeholder={t.ph} aria-label={t.ph} value={v} onChange={e => { setV(e.target.value); setErr('') }} />
          {err && <p className="small t-bad" role="alert">{err}</p>}
          <Button type="submit" size="lg" disabled={!v.trim() || busy}>{busy ? t.wait : t.open}</Button>
          <Button size="lg" variant="gray" onClick={close}>{t.cancel}</Button>
        </form>
      </Dialog>
    </>
  );
}
