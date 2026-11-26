// Смайлы оценки 1–5 (одинаковые в дашборде, на наклейке и на странице гостя)
export const FCOL = [null, '#FF3B30', '#FF7A2F', '#FFC300', '#8BD346', '#34C759'];
const MOUTH = { 1: 'M15 33 Q24 25 33 33', 2: 'M16 32 Q24 28 32 32', 3: 'M16 31 L32 31', 4: 'M16 29 Q24 34 32 29', 5: 'M14 28 Q24 38 34 28' };
export function Face({ r, size, className }) {
  return (
    <svg className={className} viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill={FCOL[r]} />
      {r === 1 && <path d="M14 17 L20 19 M34 17 L28 19" stroke="#1d1d1f" strokeWidth="2.2" strokeLinecap="round" />}
      <circle cx="17" cy="21" r="2.6" fill="#1d1d1f" />
      <circle cx="31" cy="21" r="2.6" fill="#1d1d1f" />
      <path d={MOUTH[r]} stroke="#1d1d1f" strokeWidth="2.6" fill={r === 5 ? '#fff' : 'none'} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
