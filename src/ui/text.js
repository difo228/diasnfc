// Тексты самого UI-кита («Поиск», «Отмена»…). Дашборд и страница гостя подставляют свои словари.
let fn = k => ({ 'ui.search': 'Поиск', 'ui.nothing': 'Ничего не найдено', 'md.cancel': 'Отмена', 'common.close': 'Закрыть' })[k] || k;
export const setUiText = f => { fn = f };
export const ut = k => fn(k);
