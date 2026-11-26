import qrcode from 'qrcode-generator';

// QR-код как SVG-путь (тёмный на белом — так его читает любая камера)
export function qrPath(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let p = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += `M${c} ${r}h1v1h-1z`;
  return { n, p };
}
export function QR({ text, size = 120, pad = 2, className }) {
  let d;
  try { d = qrPath(text) } catch (e) { return null }
  const v = d.n + pad * 2;
  return (
    <svg className={className} viewBox={`${-pad} ${-pad} ${v} ${v}`} width={size} height={size} shapeRendering="crispEdges" role="img" aria-label="QR">
      <rect x={-pad} y={-pad} width={v} height={v} fill="#fff" />
      <path d={d.p} fill="#111214" />
    </svg>
  );
}
