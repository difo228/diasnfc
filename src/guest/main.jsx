import { createRoot } from 'react-dom/client';
import '@fontsource-variable/golos-text';
import '../styles/base.css';
import './guest.css';
import { setAssetBase } from '../lib/assets.js';
import { setUiText } from '../ui/text.js';
import GuestApp from './GuestApp.jsx';

setAssetBase('../');
const kk = () => document.documentElement.lang === 'kk';
setUiText(k => ({ 'ui.search': kk() ? 'Іздеу' : 'Поиск', 'ui.nothing': kk() ? 'Ештеңе табылмады' : 'Ничего не найдено', 'md.cancel': kk() ? 'Болдырмау' : 'Отмена', 'common.close': kk() ? 'Жабу' : 'Закрыть' })[k] || k);
// тема — как в системе телефона гостя
const mq = matchMedia('(prefers-color-scheme: dark)');
const apply = () => { document.documentElement.setAttribute('data-theme', mq.matches ? 'dark' : 'light'); const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = mq.matches ? '#121415' : '#F3F4F4' };
apply(); mq.addEventListener('change', apply);
createRoot(document.getElementById('root')).render(<GuestApp />);
