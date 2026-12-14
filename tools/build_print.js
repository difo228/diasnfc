#!/usr/bin/env node
/* Печатные файлы NFC-табличек 10×15 см.

   node tools/build_print.js <папка вывода> [адрес страницы гостя]

   Делает:
   - templates.pdf      — шаблоны дизайна: каждая сеть × каждая зона, место под QR помечено (для согласования с типографией);
   - production.pdf     — каждая табличка отдельной страницей, уже со своим QR (печать «как есть», без переменной печати);
   - manifest.json      — страница → АЗС, зона, ссылка для NFC-чипа, ссылка в QR (из него tools/build_print_xlsx.py делает Excel);
   - spec.pdf           — техзадание для типографии (размеры, вылеты, место чипа и QR) на китайском, английском и русском;
   - previews/*.png     — превью шаблонов.
   Размер под обрез 100×150 мм, вылеты по 3 мм → страница 106×156 мм. Цвета RGB.
   Нужны: Playwright с Chromium (как в остальных проверках проекта). Шрифт Inter и генератор QR лежат в vendor/. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || 'print-out');
fs.mkdirSync(path.join(OUT, 'previews'), { recursive: true });

// ---------- данные проекта ----------
const ctx = vm.createContext({}); vm.runInContext('var window = this;', ctx);   // файлы сайта пишут в window.*
for (const f of ['i18n/ru.js', 'i18n/kk.js', 'data/stations.js', 'js/app-config.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx);
const I = ctx.I18N, DATA = ctx.STATIONS_DATA, APP = ctx.APP_CONFIG || {};
const BASE = (process.argv[3] || APP.guestUrl || 'https://difo228.github.io/diasnfc/guest/').replace(/#.*$/, '');
const qrcode = (() => { const c = { module: {} }; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(ROOT, 'vendor/qrcode/qrcode.js'), 'utf8') + ';this.qrcode=qrcode', c); return c.qrcode; })();
const z = (k, f, l) => I[l]['zone.' + k + '.' + f];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const link = (num, zone, src) => BASE + '#' + num.replace(/[-‑]/g, '').toLowerCase() + '-' + zone + (src === 'qr' ? '-qr' : '');

// сети: код дизайна, логотип (светлый вариант), цвет полосы — точный цвет логотипа
const BR = {
  'Qazaq Oil': { code: 'QO', logo: 'qazaq-oil.png', col: '#FF6600', h: 9 },
  'GasEnergy': { code: 'GE', logo: 'gasenergy.png', col: '#22C1A9', h: 9 },
  'Меркурий': { code: 'ME', logo: 'merkury.png', col: '#D83734', h: 9 },
  'ГПН': { code: 'GPN', logo: 'gazprom-neft.png', col: '#006FBA', h: 13, name: 'Газпром нефть' },
  'No name': { code: 'NN', logo: null, col: '#5A5A54' },
  'Keruen Inn': { code: 'KI', logo: 'keruen-inn.png', col: '#FF6600', h: 12 },
};
const ZC = { kassa: 'KAS', fuel: 'FUEL', exit: 'EXIT', wc: 'WC', reception: 'REC', room: 'ROOM', rest: 'REST', lobbywc: 'WC' };
const ST_ZONES = ['kassa', 'fuel', 'exit', 'wc'], HOTEL_ZONES = ['reception', 'room', 'rest', 'lobbywc'];
const FCOL = [null, '#FF3B30', '#FF7A2F', '#FFC300', '#8BD346', '#34C759'];
function face(r) {
  const m = { 1: 'M15 33 Q24 25 33 33', 2: 'M16 32 Q24 28 32 32', 3: 'M16 31 L32 31', 4: 'M16 29 Q24 34 32 29', 5: 'M14 28 Q24 38 34 28' }[r];
  const brow = r === 1 ? '<path d="M14 17 L20 19 M34 17 L28 19" stroke="#1d1d1f" stroke-width="2.2" stroke-linecap="round"/>' : '';
  return `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="${FCOL[r]}"/>${brow}<circle cx="17" cy="21" r="2.6" fill="#1d1d1f"/><circle cx="31" cy="21" r="2.6" fill="#1d1d1f"/><path d="${m}" stroke="#1d1d1f" stroke-width="2.6" fill="${r === 5 ? '#fff' : 'none'}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="#141518" stroke-width="1.8" stroke-linecap="round"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M21 8.5a5 5 0 0 1 0 7M3 8.5a5 5 0 0 0 0 7"/></svg>';
function qrSvg(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let p = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += `M${c} ${r}h1v1h-1z`;
  return `<svg viewBox="-1 -1 ${n + 2} ${n + 2}" shape-rendering="crispEdges"><rect x="-1" y="-1" width="${n + 2}" height="${n + 2}" fill="#fff"/><path d="${p}" fill="#000"/></svg>`;
}

// ---------- вёрстка таблички (мм) ----------
const fontCss = [500, 600, 700, 800].map(w => fs.readFileSync(path.join(ROOT, `vendor/fonts/inter/${w}.css`), 'utf8')
  .replace(/url\(\.\/files\//g, `url(file://${path.join(ROOT, 'vendor/fonts/inter/files')}/`)).join('\n');
const CSS = `${fontCss}
@page { size: 106mm 156mm; margin: 0 }
* { box-sizing: border-box; margin: 0 }
html, body { background: #fff }
body { font-family: Inter, sans-serif; color: #141518; -webkit-print-color-adjust: exact; print-color-adjust: exact }
.pg { width: 106mm; height: 156mm; position: relative; overflow: hidden; break-after: page; background: #fff }
.band { position: absolute; left: 0; top: 0; width: 106mm; height: 7mm }      /* 3 мм вылет + 4 мм полоса */
.trim { position: absolute; left: 3mm; top: 3mm; width: 100mm; height: 150mm; padding: 10mm 6mm 6mm; display: flex; flex-direction: column }
.logo { height: 13mm; display: flex; align-items: center }
.logo img { display: block; width: auto }
.logo .tx { font-size: 9pt; font-weight: 600; letter-spacing: .6pt; text-transform: uppercase; color: #686862 }
.hd { margin-top: 5mm; font-size: 21pt; font-weight: 800; line-height: 1.12; letter-spacing: -.3pt }
.hk { margin-top: 2.2mm; font-size: 12.5pt; font-weight: 600; line-height: 1.2; color: #3A3C41 }
.sp { flex: 1 }
.faces { display: flex; justify-content: space-between }
.faces svg { width: 14.5mm; height: 14.5mm; display: block }
.bt { height: 36mm; display: flex; gap: 3mm }
.nfc { flex: 1; border: .5mm dashed #BDBDB5; border-radius: 4mm; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.6mm; text-align: center }
.nfc svg { width: 12mm; height: 12mm }
.nfc b { font-size: 9pt; font-weight: 700; line-height: 1.15 }
.nfc span { font-size: 8.2pt; font-weight: 500; color: #4A4D53; line-height: 1.15 }
.qr { width: 36mm; height: 36mm; display: flex; align-items: center; justify-content: center }
.qr svg { width: 34mm; height: 34mm; display: block }
.qr.ph { border: .4mm dashed #E5007E; color: #E5007E; font-size: 8pt; font-weight: 700; text-align: center; line-height: 1.3 }
.ft { margin-top: 3.2mm; display: flex; justify-content: space-between; font-size: 7.4pt; color: #686862 }
.ft b { color: #141518; font-weight: 700 }
.ft .ph { color: #E5007E }
`;
function card({ brand, zone, qrUrl, code, spare }) {
  const B = BR[brand], hotel = HOTEL_ZONES.includes(zone);
  const logo = B.logo ? `<img src="file://${path.join(ROOT, 'public/img/brands', B.logo)}" style="height:${B.h}mm" alt="">` : `<span class="tx">${hotel ? 'Отзыв гостя' : 'АЗС'} · Қонақ пікірі</span>`;
  const qr = spare ? '' : qrUrl ? `<div class="qr">${qrSvg(qrUrl)}</div>` : `<div class="qr ph">QR<br>34×34 mm<br>可变数据<br>variable</div>`;
  const right = spare ? `<b>${ZC[zone]}</b>` : code ? `<b>${esc(code)} · ${ZC[zone]}</b>` : `<b class="ph">{${hotel ? 'HOTEL' : 'AZS'}} · ${ZC[zone]}</b>`;
  return `<div class="pg"><div class="band" style="background:${B.col}"></div><div class="trim">
   <div class="logo">${logo}</div>
   <div class="hd">${esc(z(zone, 'hd1', 'ru'))} ${esc(z(zone, 'hd2', 'ru'))}</div>
   <div class="hk">${esc(z(zone, 'hd1', 'kk'))} ${esc(z(zone, 'hd2', 'kk'))}</div>
   <div class="sp"></div><div class="faces">${[1, 2, 3, 4, 5].map(face).join('')}</div><div class="sp"></div>
   <div class="bt"><div class="nfc">${PHONE}<b>${esc(I.ru['stk.tap'])}</b><span>${esc(I.kk['stk.tap'])}</span></div>${qr}</div>
   <div class="ft"><span>${esc(I.ru['stk.foot'])} · ${esc(I.kk['stk.noReg'])}</span>${right}</div>
  </div></div>`;
}
const doc = body => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${body}</body></html>`;

// ---------- состав ----------
const stations = DATA.stations.filter(s => s.status !== 'closed').slice().sort((a, b) => a.num.localeCompare(b.num));
const BRANCH = Object.fromEntries(Object.values(DATA.branches).map(b => [b.id, b]));
const templates = [];
for (const b of ['Qazaq Oil', 'GasEnergy', 'Меркурий', 'ГПН', 'No name']) for (const zn of ST_ZONES) templates.push({ id: `${BR[b].code}-${ZC[zn]}`, brand: b, zone: zn });
for (const zn of HOTEL_ZONES) templates.push({ id: `KI-${zn.toUpperCase()}`, brand: 'Keruen Inn', zone: zn });
const prod = [];
for (const s of stations) {
  const zones = ['kassa', 'fuel', ...(s.services && s.services.shop ? ['exit'] : []), 'wc'];
  for (const zn of zones) prod.push({ page: prod.length + 1, num: s.num, brand: s.brand, zone: zn, template: `${BR[s.brand].code}-${ZC[zn]}`,
    nfc: link(s.num, zn, 'nfc'), qr: link(s.num, zn, 'qr'), city: s.city.ru, branch: BRANCH[s.branch] ? BRANCH[s.branch].name.ru : '', addr: s.addr.ru,
    wcDb: zn === 'wc' ? !!(s.services && s.services.wc) : null, status: s.status });
}

// ---------- техзадание для типографии (A4) ----------
async function spec(page, m) {
  const cx = 3 + m.nfc.x + m.nfc.w / 2, cy = 3 + m.nfc.y + m.nfc.h / 2;          // центр чипа от края файла (с вылетом)
  const qx = m.qr.x + (m.qr.w - 34) / 2, qy = m.qr.y + (m.qr.h - 34) / 2;           // QR от края обреза
  const n = prod.length, cnt = {}; prod.forEach(p => { cnt[p.template] = (cnt[p.template] || 0) + 1 });
  const row = (ru, zh, en, v) => `<tr><td><b>${ru}</b><br><span>${zh} · ${en}</span></td><td>${v}</td></tr>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS.replace(/@page[^}]*}/, '')}
   .fig .pg{break-after:auto}
   @page{size:210mm 297mm;margin:0} *{box-sizing:border-box;margin:0} body{font-family:Inter,sans-serif;color:#141518;font-size:9pt;line-height:1.35}
   .a4{width:210mm;height:297mm;padding:14mm 15mm;position:relative;break-after:page}
   h1{font-size:17pt;font-weight:800;letter-spacing:-.3pt} h2{font-size:11pt;font-weight:700;margin:6mm 0 2mm} .sub{color:#686862;margin-top:1mm}
   .wrap{display:flex;gap:8mm;margin-top:7mm} .fig{position:relative;width:106mm;height:156mm;flex:none;box-shadow:0 0 0 .2mm #999}
   .fig .pg{position:absolute;left:0;top:0} .ov{position:absolute;pointer-events:none}
   .bleed{left:0;top:0;width:106mm;height:156mm;border:.3mm solid #00A3E0}
   .trimL{left:3mm;top:3mm;width:100mm;height:150mm;border:.3mm dashed #141518}
   .safe{left:9mm;top:9mm;width:88mm;height:138mm;border:.3mm dotted #17794C}
   .chip{width:25mm;height:25mm;border-radius:50%;border:.5mm dashed #E5007E;background:rgba(229,0,126,.08)}
   .qrb{border:.5mm solid #E5007E}
   .leg{font-size:8.5pt;display:grid;gap:3mm;align-content:start} .leg div{display:flex;gap:2.5mm;align-items:flex-start} .sw{width:7mm;height:3.5mm;flex:none;margin-top:.6mm}
   table{width:100%;border-collapse:collapse;font-size:8.6pt} td{border-top:.2mm solid #DDD;padding:1.7mm 2mm;vertical-align:top} td:first-child{width:40%} td span{color:#686862;font-size:7.8pt}
   .cnt{columns:3;font-size:8pt;margin-top:2mm} .note{margin-top:4mm;padding:3mm;background:#FDF2E2;border-radius:2mm;font-size:8.4pt}
  </style></head><body>
  <div class="a4"><h1>NFC-табличка 10×15 см — техническое задание</h1><div class="sub">NFC卡 10×15厘米 — 技术要求 · NFC card 10×15 cm — print specification</div>
   <div class="wrap"><div class="fig">${card(templates[3])}
    <div class="ov bleed"></div><div class="ov trimL"></div><div class="ov safe"></div>
    <div class="ov chip" style="left:${cx - 12.5}mm;top:${cy - 12.5}mm"></div>
    <div class="ov qrb" style="left:${3 + qx}mm;top:${3 + qy}mm;width:34mm;height:34mm"></div></div>
    <div class="leg">
     <div><i class="sw" style="border:.4mm solid #00A3E0"></i><span><b>Файл с вылетами 106×156 мм</b><br>文件尺寸（含出血）· File size with bleed</span></div>
     <div><i class="sw" style="border:.4mm dashed #141518"></i><span><b>Обрез 100×150 мм</b>, вылет 3 мм с каждой стороны<br>成品尺寸，出血3毫米 · Trim size, 3 mm bleed</span></div>
     <div><i class="sw" style="border:.4mm dotted #17794C"></i><span><b>Безопасная зона</b> 6 мм от обреза<br>安全区 · Safe zone</span></div>
     <div><i class="sw" style="border:.5mm dashed #E5007E;border-radius:3mm"></i><span><b>Чип NTAG213 anti-metal, Ø 25 мм</b><br>центр: ${(cx - 3).toFixed(1)} мм от левого края, ${(cy - 3).toFixed(1)} мм от верхнего края обреза<br>芯片中心位置 · Chip center from trim top-left</span></div>
     <div><i class="sw" style="border:.5mm solid #E5007E"></i><span><b>QR 34×34 мм</b>: ${qx.toFixed(1)} мм слева, ${qy.toFixed(1)} мм сверху от обреза<br>二维码位置 · QR position from trim</span></div>
    </div></div></div>
  <div class="a4"><h2>Параметры · 参数 · Parameters</h2><table>
   ${row('Количество', '数量', 'Quantity', `<b>${n}</b> уникальных (production.pdf, ${n} стр.) + запас по шаблонам без QR (templates-spare.pdf)`)}
   ${row('Чип', '芯片', 'Chip', 'NTAG213 anti-metal (ферритовый слой), оригинальный NXP · 抗金属 · genuine NXP')}
   ${row('Материал', '材质', 'Material', 'PVC, влагостойкий, клей 3M на обороте · 防水PVC，背面3M胶 · waterproof PVC, 3M adhesive')}
   ${row('Печать', '印刷', 'Printing', 'Полноцвет, одна сторона. Файлы в RGB — перевести в CMYK; цвета полосы: Qazaq Oil #FF6600, GasEnergy #22C1A9, Меркурий #D83734, Газпром нефть #006FBA, Keruen Inn #FF6600')}
   ${row('Запись NFC', '写入NFC', 'NFC encoding', 'Тип записи URI (NDEF). Ссылка — из links.xlsx, колонка «Ссылка NFC». Страница N в production.pdf = строка N в Excel · 第N页 = Excel第N行 · page N = row N')}
   ${row('QR', '二维码', 'QR', 'Уже напечатан в production.pdf — ничего не менять. В QR ссылка с окончанием «-qr», в чипе — без него · 二维码已在文件中 · QR already in the file')}
   ${row('Блокировка чипа', '加锁', 'Lock', 'После записи и проверки — по согласованию с заказчиком · 写入后加锁需客户确认 · lock only after customer approval')}
   ${row('Проверка', '检测', 'Check', 'Каждый чип прочитать телефоном: открывается ссылка из Excel · 每张卡用手机测试 · read every chip with a phone')}
   ${row('Упаковка', '包装', 'Packing', 'Страницы одной АЗС идут подряд — упаковать по АЗС, подписать номер (например A-136) · 按加油站分开包装 · pack by station number')}
   ${row('Запасные', '备用', 'Spare', 'templates-spare.pdf: та же табличка без QR, чип не записывать — запишем на месте · 备用卡不印二维码、不写入 · spare cards: no QR, chip not encoded')}
  </table>
  <h2>Шаблоны и количество · 版本和数量 · Designs and quantities</h2>
  <div class="cnt">${templates.map(t => `<div>${t.id}: <b>${cnt[t.id] || 0}</b></div>`).join('')}</div>
  <div class="note">Файлы: production.pdf (печать как есть), templates.pdf (шаблоны для согласования), templates-spare.pdf (запасные), links.xlsx (ссылки для чипов), spec.pdf (это ТЗ).<br>文件：production.pdf（直接印刷）、templates.pdf、templates-spare.pdf、links.xlsx（NFC链接）、spec.pdf。</div>
  </div></body></html>`;
  const f = path.join(OUT, '_spec.html'); fs.writeFileSync(f, html); await page.goto('file://' + f); await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: path.join(OUT, 'spec.pdf'), width: '210mm', height: '297mm', printBackground: true, preferCSSPageSize: true }); fs.unlinkSync(f);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const render = async (name, body) => { const f = path.join(OUT, name + '.html'); fs.writeFileSync(f, doc(body)); await page.goto('file://' + f); await page.evaluate(() => document.fonts.ready);
    await page.pdf({ path: path.join(OUT, name + '.pdf'), width: '106mm', height: '156mm', printBackground: true, preferCSSPageSize: true }); fs.unlinkSync(f); };
  await render('templates', templates.map(t => card(t)).join(''));
  await render('templates-spare', templates.map(t => card({ ...t, spare: true })).join(''));
  // размеры для техзадания — меряем свёрстанный шаблон
  const f = path.join(OUT, '_m.html'); fs.writeFileSync(f, doc(card(templates[0])));
  await page.setViewportSize({ width: 420, height: 620 }); await page.goto('file://' + f); await page.evaluate(() => document.fonts.ready);
  const m = await page.evaluate(() => { const mm = v => Math.round(v / (96 / 25.4) * 10) / 10; const t = document.querySelector('.trim').getBoundingClientRect(); const box = e => { const r = document.querySelector(e).getBoundingClientRect(); return { x: mm(r.left - t.left), y: mm(r.top - t.top), w: mm(r.width), h: mm(r.height) } }; return { nfc: box('.nfc'), qr: box('.qr') } });
  // превью шаблонов
  await page.setViewportSize({ width: 401, height: 590 });
  for (const t of templates) { fs.writeFileSync(f, doc(card(t))); await page.goto('file://' + f); await page.evaluate(() => document.fonts.ready); await page.screenshot({ path: path.join(OUT, 'previews', t.id + '.png'), clip: { x: 0, y: 0, width: 401, height: 590 } }); }
  fs.unlinkSync(f);
  await render('production', prod.map(p => card({ brand: p.brand, zone: p.zone, qrUrl: p.qr, code: p.num })).join(''));
  await spec(page, m);
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ base: BASE, created: new Date().toISOString(), measure: m, templates, pages: prod }, null, 1));
  await browser.close();
  console.log(`templates: ${templates.length}, production pages: ${prod.length}, base: ${BASE}`, JSON.stringify(m));
})();
