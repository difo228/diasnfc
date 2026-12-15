// Общее для страницы гостя и служебных экранов (#tags, #results)
import { STATIONS as RAW } from 'virtual:guest-stations';
import { CONFIG } from './config.js';
import { I, ZONES, HZONES } from './texts.js';

// АЗС — из того же data/stations.js, что и дашборд, но при сборке берём только номер, сеть и город
// (см. vite.config.js): так телефон гостя не скачивает адреса и координаты всех АЗС. Плюс отели Keruen Inn.
export const STATIONS = RAW.map(([num, brand, ru, kk]) => ({ num, brand, city: { ru, kk } }))
  .concat([['KI-01', 'Астана'], ['KI-02', 'Алматы'], ['KI-03', 'Шымкент']].map(([num, c]) => ({ num, brand: 'Keruen Inn', city: { ru: c, kk: c } })));
export const ST = Object.fromEntries(STATIONS.map(s => [s.num, s]));
export const isHotel = code => !!ST[code] && ST[code].brand === 'Keruen Inn';
export const zonesOf = code => isHotel(code) ? HZONES : ZONES;
export const baseUrl = () => CONFIG.artifactUrl || location.href.split('#')[0];
export const tagHash = (st, z, src) => st.replace('-', '').toLowerCase() + '-' + z + (src === 'qr' ? '-qr' : '');
export const fmt1 = n => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const tr = lang => k => I[lang][k] ?? I.ru[k];
