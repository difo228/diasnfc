// Сети: логотипы (прозрачные PNG), названия и цвета.
import { asset } from './assets.js';
import { cx } from './cx.js';

// название — как на логотипе сети: «GasEnergy» (в старых материалах встречается «Gazenergy»)
const BRAND_ALIAS = { Gazenergy: 'GasEnergy' };
export const brandName = b => BRAND_ALIAS[b] || b;
const BRAND_VAR = { 'Qazaq Oil': '--br-qo', GasEnergy: '--br-ge', Gazenergy: '--br-ge', 'Keruen Inn': '--br-ki', 'Меркурий': '--br-me', 'ГПН': '--br-gpn', 'No name': '--br-nn' };
export const brandCol = b => `var(${BRAND_VAR[b] || '--br-nn'})`;
// k — поправка размера: двухстрочные логотипы при той же высоте выглядят мельче; dark — вариант для тёмной темы
export const BRAND_LOGO = {
  'Qazaq Oil': { src: 'img/brands/qazaq-oil.png', w: 512, h: 160 },
  GasEnergy: { src: 'img/brands/gasenergy.png', w: 496, h: 139 },
  'Keruen Inn': { src: 'img/brands/keruen-inn.png', dark: 'img/brands/keruen-inn-dark.png', w: 143, h: 54, k: 1.25 },
  'Меркурий': { src: 'img/brands/merkury.png', w: 577, h: 160 },
  'ГПН': { src: 'img/brands/gazprom-neft.png', w: 333, h: 160, k: 1.35, alt: 'Газпром нефть' }
};
BRAND_LOGO.Gazenergy = BRAND_LOGO.GasEnergy;

// логотип сети, если он есть, иначе название цветом бренда. size: xs | sm | md | lg
export function BrandLogo({ brand, size = 'sm', className }) {
  const L = BRAND_LOGO[brand];
  if (!L) return <span className={cx('bmono', 'bm-' + size, className)} style={{ '--bc': brandCol(brand) }}>{brandName(brand)}</span>;
  const alt = L.alt || brandName(brand);
  return (
    <span className={cx('blogo', 'bl-' + size, className)} style={{ '--k': L.k || 1 }}>
      <img className={L.dark ? 'lg-l' : undefined} src={asset(L.src)} width={L.w} height={L.h} alt={alt} decoding="async" draggable="false" />
      {L.dark && <img className="lg-d" src={asset(L.dark)} width={L.w} height={L.h} alt={alt} decoding="async" draggable="false" />}
    </span>
  );
}
