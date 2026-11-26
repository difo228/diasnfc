// Склейка CSS-классов (без зависимостей — нужна и странице гостя)
export const cx = (...a) => a.filter(Boolean).join(' ');
