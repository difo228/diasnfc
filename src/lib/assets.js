// Путь к статическим файлам из public/: на главной странице — './', на странице гостя (guest/) — '../'.
let BASE = './';
export const setAssetBase = b => { BASE = b };
export const asset = p => BASE + p;
