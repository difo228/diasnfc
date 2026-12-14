// Подпись проекта — шкала из пяти делений, как пять смайлов на табличке: заполнена до средней оценки, цвет — от красного к зелёному.
const color = v => v == null ? 'var(--dot-none)' : v >= 4.4 ? 'var(--green)' : v >= 4 ? 'var(--orange)' : 'var(--red)';
export const Scale = ({ v }) => (
  <span className="scale" style={{ '--c': color(v) }} aria-hidden="true">
    {[0, 1, 2, 3, 4].map(i => <i key={i} style={{ '--f': v == null ? '0%' : Math.round(Math.max(0, Math.min(1, v - i)) * 100) + '%' }} />)}
  </span>
);
