// Данные проекта: те же файлы, что и раньше (их пересобирают скрипты из tools/),
// подключаются как модули с побочным эффектом — каждый кладёт объект в window.
import '../../i18n/ru.js';
import '../../i18n/kk.js';
import '../../data/stations.js';
import '../../data/insights.js';
import '../../data/staff_phones.js';
import '../../js/app-config.js';
import '../../js/map-config.js';
import '@prices';

export const I18N = window.I18N || {};
export const DATA = window.STATIONS_DATA || { branches: {}, stations: [] };
export const INS = window.INSIGHTS || null;            // реальные данные: отчёт ТП, рейтинг локаций, журнал обращений
export const SP = window.STAFF_PHONES || null;        // сотрудники с кнопочными телефонами: только количества
export const PR = window.PRICES || null;              // цены — только во внутренней версии
export const APP = Object.assign({ guestUrl: '', demoStation: 'B-522', pilotCity: 'Астана', pilotCount: 5 }, window.APP_CONFIG || {});
export const MAP_CONFIG = window.MAP_CONFIG || {};
