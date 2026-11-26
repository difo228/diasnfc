/* =====================================================================
   Экспорт в Excel (.xlsx)
   Листы: «Общий рейтинг АЗС», «Проблемы и нарушения», «Аналитика»,
          «Сравнение сетей», «Региональная статистика».
   Источники — те же, что на сайте:
     реальные: база АЗС (data/stations.js), тайный покупатель 07.2026 и журнал жалоб
               январь–сентябрь 2026 (data/insights.js);
     демо:     отзывы NFC и алерты (генерируются в прототипе) — помечены «демо» в каждом заголовке.
   Ничего не досчитывается «на глаз»: где данных нет, ячейка пустая и это подписано.
   Библиотеки (vendor/exceljs, vendor/jszip) грузятся только при первом экспорте.
   Диаграммы ExcelJS не умеет — они дописываются в файл как стандартные DrawingML-части.
   Скрипт подключается после основного: использует ST, INS, FEED, PROBLEMS, t(), loc() и др.
   ===================================================================== */
(function(){
'use strict';
const X=(k,p)=>t('xl.'+k,p);

/* ---------- состояние окна ---------- */
const XS={cat:'all',brand:'all',fil:'all',sev:'all',status:'all',sort:'ms',from:0,to:null,usePage:true,page:null,busy:false,last:null};

/* ---------- загрузка библиотек ---------- */
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error(X('err.lib')));document.head.appendChild(s)})}
async function libs(){
  if(!window.JSZip)await loadScript('vendor/jszip/jszip.min.js');
  if(!window.ExcelJS)await loadScript('vendor/exceljs/exceljs.min.js');
}

/* ---------- справочники ---------- */
const SEV_ORDER={high:0,mid:1,low:2,none:3};
const sevLbl=k=>k==='none'?X('sev.none'):t('pr.sev.'+k);
const TYPE2P={};PROBLEMS.forEach(p=>p.types.forEach(ty=>{TYPE2P[ty]=p}));               // тип жалобы → проблема с критичностью и ответственными
const NFC2P={};PROBLEMS.forEach(p=>p.nfc.forEach(([z,c])=>{const k=z+'|'+c;if(!NFC2P[k]||SEV_ORDER[p.sev]<SEV_ORDER[NFC2P[k].sev])NFC2P[k]=p}));
const months=()=>INS?INS.complaints.period.months:[];
const monthName=i=>mName(months()[i]);
const periodTxt=()=>INS?`${mName(INS.complaints.period.from)}–${mName(INS.complaints.period.to)} ${INS.complaints.period.year}`:'';
const statusTxt=s=>s==='open'?t('stat.open'):t('stat.'+s);
const svcTxt=s=>[s.market&&t('svc.shop'),s.cafe&&t('svc.cafe'),s.wc&&t('svc.wc')].filter(Boolean).join(', ');
const cmtTxt=c=>{if(!c)return'';if(typeof c==='string')return c;const v=t(c.k);return Array.isArray(v)?(v[c.i]||''):v};
const topKey=o=>{let b=null,v=0;for(const k in o||{})if(o[k]>v){v=o[k];b=k}return b};
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const r1=v=>v==null?null:Math.round(v*10)/10, r2=v=>v==null?null:Math.round(v*100)/100, r3=v=>v==null?null:Math.round(v*1000)/1000;

/* ---------- фильтры ---------- */
function scopeTxt(){return ROLE==='ceo'?t('cab.net'):ROLE==='fil'?loc(FIL[2].name):`${brandName(B522.brand)} ${B522.num}`}
function pageFilters(){   // фильтры текущей страницы → параметры экспорта
  const f={},d=[];
  if(CUR==='rating'){if(RT.q.trim()){f.q=RT.q.trim();d.push(X('pf.q',{q:RT.q.trim()}))}if(RT.fil){f.fil=RT.fil;d.push(filCode(+RT.fil))}if(RT.onlyMs){f.onlyMs=true;d.push(X('pf.onlyMs'))}if(['ms','cp','nfc'].includes(RT.sort))f.sort=RT.sort}
  if(CUR==='problems'&&PF!=='all'){f.sev=PF;d.push(t('pr.sev.'+PF))}
  if(CUR==='alerts'&&AF!=='all'){f.status=AF==='done'?'done':'open';d.push(X('st.'+f.status))}
  if(FILTER_BR!=='all'&&['cabinet','analytics','map'].includes(CUR)){f.brand=FILTER_BR;d.push(brandName(FILTER_BR))}
  return{f,d};
}
function opts(){
  const o={brand:XS.brand,fil:XS.fil,sev:XS.sev,status:XS.status,sort:XS.sort,from:XS.from,to:XS.to==null?months().length-1:XS.to,q:'',onlyMs:false};
  if(XS.usePage&&XS.page){const f=XS.page.f;if(f.q)o.q=f.q;if(f.onlyMs)o.onlyMs=true}
  if(o.from>o.to)[o.from,o.to]=[o.to,o.from];
  return o;
}
const stOk=(s,o)=>s&&inScope(s)&&!s.hotel&&(o.brand==='all'||s.brand===o.brand)&&(o.fil==='all'||String(s.fil)===String(o.fil))&&(!o.q||[s.num,s.city.ru,s.city.kk].join(' ').toLowerCase().includes(o.q.toLowerCase()));
const sevOk=(sev,o)=>o.sev==='all'||sev===o.sev;
const statusOk=(st,o)=>o.status==='all'||(o.status==='open'?st!=='done':st===o.status);

/* ---------- модель данных ---------- */
function model(o){
  const ms=INS?INS.ms.rating.stations:{},bs=INS?INS.complaints.byStation:{};
  const stations=ST.filter(s=>stOk(s,o));
  const alertsAll=FEED.filter(r=>r.r<=2&&inScope(r.z.st));
  // рейтинг
  let rating=stations.map(s=>{const a=sAgg(s),cp=bs[s.num];const al=alertsAll.filter(r=>r.z.st===s);
    return{num:s.num,brand:brandName(s.brand),fil:s.fil,city:loc(s.city),addr:loc(s.addr),format:s.format||'',status:statusTxt(s.status),svc:svcTxt(s),
      ms:ms[s.num]?ms[s.num].score:null,cp:INS?sumObj(cp):null,types:cp?Object.keys(cp).length:0,top:cp&&topKey(cp)?t('ct.'+topKey(cp)):'',
      nfc:a.avg,n:a.n,low:a.n?a.low/a.n:null,open:al.filter(r=>r.status!=='done').length}});
  // АЗС из отчёта ТП, которых нет в базе (8 шт.) — только для всей сети без фильтра по сети
  if(INS&&ROLE==='ceo'&&o.brand==='all'&&!o.q)Object.entries(ms).forEach(([k,v])=>{if(ST.some(s=>s.num===k))return;if(o.fil!=='all'&&String(v.branch)!==String(o.fil))return;const cp=bs[k];
    rating.push({num:k,brand:'',fil:v.branch,city:(v.label||'').split(',')[0],addr:v.label||'',format:'',status:X('notInBase'),svc:'',ms:v.score,cp:sumObj(cp),types:cp?Object.keys(cp).length:0,top:cp&&topKey(cp)?t('ct.'+topKey(cp)):'',nfc:null,n:0,low:null,open:0,ext:true})});
  if(o.onlyMs)rating=rating.filter(r=>r.ms!=null);
  const key={ms:r=>r.ms,cp:r=>r.cp,nfc:r=>r.nfc}[o.sort]||(r=>r.ms),dir=o.sort==='cp'?1:-1;   // жалобы: меньше — лучше
  rating.sort((a,b)=>{const va=key(a),vb=key(b);if(va==null&&vb==null)return(a.cp??1e9)-(b.cp??1e9)||a.num.localeCompare(b.num);if(va==null)return 1;if(vb==null)return-1;return(va-vb)*dir||a.num.localeCompare(b.num)});
  let place=0;rating.forEach(r=>{r.place=key(r)!=null?++place:null});
  const msSorted=rating.filter(r=>r.ms!=null).slice().sort((a,b)=>b.ms-a.ms);msSorted.forEach((r,i)=>r.msPlace=i+1);
  rating.forEach(r=>{const f=[];if(r.ms!=null&&r.ms<60)f.push(t('rt.flag.ms'));if(r.cp>=20)f.push(t('rt.flag.cp'));if(r.nfc!=null&&(r.nfc-1)/4*100<80)f.push(t('rt.flag.nfc'));r.flags=f.join(', ')});

  // проблемы: журнал жалоб (реальные, без статусов и дат по АЗС)
  const journal=[];
  if(INS&&o.status==='all'){
    const add=(num,brand,fil,city,obj)=>{for(const [ty,n] of Object.entries(obj||{})){if(!n)continue;const p=TYPE2P[ty];const sev=p?p.sev:'none';if(!sevOk(sev,o))continue;
      journal.push({num,brand,fil,city,cat:p?t('pr.'+p.k+'.t'):X('cat.other'),type:t('ct.'+ty),n,period:periodTxt(),status:X('st.unknown'),sev,owner:p?t('pr.'+p.k+'.o'):'',src:X('src.journal')})}};
    stations.forEach(s=>add(s.num,brandName(s.brand),s.fil,loc(s.city),bs[s.num]));
    rating.filter(r=>r.ext).forEach(r=>add(r.num,'',r.fil,r.city,bs[r.num]));
    journal.sort((a,b)=>SEV_ORDER[a.sev]-SEV_ORDER[b.sev]||b.n-a.n||a.num.localeCompare(b.num));
  }
  // проблемы: алерты NFC (демо) — дата, статус, время реакции
  const alerts=alertsAll.filter(r=>stOk(r.z.st,o)&&statusOk(r.status,o)).map(r=>{let p=null;r.chips.forEach(c=>{const q=NFC2P[r.z.k+'|'+c];if(q&&(!p||SEV_ORDER[q.sev]<SEV_ORDER[p.sev]))p=q});const sev=p?p.sev:'none';
    return{t:new Date(r.t),num:r.z.st.num,brand:brandName(r.z.st.brand),fil:r.z.st.fil,city:loc(r.z.st.city),zone:zn(r.z.k,'n'),rating:r.r,chips:r.chips.map(c=>chip(c)).join(', '),comment:cmtTxt(r.comment),
      cat:p?t('pr.'+p.k+'.t'):X('cat.other'),status:r.status,sev,react:r.status==='done'&&r.doneAt?Math.round((r.doneAt-r.t)/60000):null,late:r.status!=='done'&&now()-r.t>2*H,owner:X('owner.mgr'),ch:r.ch.toUpperCase()}})
    .filter(a=>sevOk(a.sev,o)).sort((a,b)=>b.t-a.t);

  // сети
  const nets=BRANDS.filter(b=>!ST.some(s=>s.brand===b&&s.hotel)).map(b=>{const a=ST.filter(s=>s.brand===b&&stOk(s,o));if(!a.length)return null;
    const m=a.filter(s=>ms[s.num]).map(s=>ms[s.num].score),cps=a.map(s=>bs[s.num]).filter(Boolean),cpTot={};cps.forEach(x=>{for(const k in x)cpTot[k]=(cpTot[k]||0)+x[k]});
    let n=0,sum=0,low=0;a.forEach(s=>{const g=sAgg(s);n+=g.n;sum+=g.sum;low+=g.low});
    return{b:brandName(b),st:a.length,open:a.filter(s=>s.status==='open').length,msN:m.length,ms:avg(m),cp:INS?sumObj(cpTot):null,top:topKey(cpTot)?t('ct.'+topKey(cpTot)):'',nfc:n?sum/n:null,n,low:n?low/n:null,alerts:alertsAll.filter(r=>a.includes(r.z.st)&&r.status!=='done').length}}).filter(Boolean);

  // регионы (филиалы)
  const regions=Object.values(FIL).sort((a,b)=>a.id-b.id).map(f=>{const a=stations.filter(s=>s.fil===f.id);if(o.fil!=='all'&&String(f.id)!==String(o.fil))return null;if(!a.length&&(ROLE!=='ceo'||o.brand!=='all'||o.q))return null;
    const m=a.filter(s=>ms[s.num]).length,cpTot={};a.forEach(s=>{const x=bs[s.num];for(const k in x||{})cpTot[k]=(cpTot[k]||0)+x[k]});
    let n=0,sum=0;a.forEach(s=>{const g=sAgg(s);n+=g.n;sum+=g.sum});
    const filtered=o.brand!=='all'||!!o.q;   // индекс филиала из отчёта ТП относится ко всем его АЗС
    return{code:loc(f.code),name:loc(f.name),cities:loc(f.cities),st:a.length,msN:m,ms25:filtered||!INS?null:INS.ms.branches2025[f.id]??null,ms26:filtered||!INS?null:INS.ms.rating.branches[f.id]??null,
      cp:INS?sumObj(cpTot):null,top:topKey(cpTot)?t('ct.'+topKey(cpTot)):'',nfc:n?sum/n:null}}).filter(Boolean);

  // динамика жалоб по месяцам выбранного периода (журнал ведётся по всей сети)
  const dyn=[];if(INS)for(let i=o.from;i<=o.to;i++)dyn.push({m:monthName(i),n:INS.complaints.byMonth[i]||0});
  const typesP={};if(INS)for(const [ty,arr] of Object.entries(INS.complaints.typeMonth))for(let i=o.from;i<=o.to;i++)typesP[ty]=(typesP[ty]||0)+(arr[i]||0);
  const topTypes=Object.entries(typesP).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,n])=>({k,name:t('ct.'+k),n}));
  return{o,stations,rating,journal,alerts,nets,regions,dyn,topTypes,typesP};
}

/* ---------- выводы: только то, что прямо следует из цифр ---------- */
function findings(M){
  const out=[],o=M.o;
  if(INS){const ms=INS.ms;out.push(X('f.msIndex',{v:f1(ms.total),p:f1(ms.totalPrev),d:f1(ms.total-ms.totalPrev)}));
    const br=Object.entries(ms.rating.branches),best=br.slice().sort((a,b)=>b[1]-a[1])[0],worst=br.slice().sort((a,b)=>a[1]-b[1])[0];
    if(best[1]<80)out.push(X('f.no80',{b:loc(FIL[best[0]].code),v:f1(best[1])}));
    out.push(X('f.worstFil',{b:loc(FIL[worst[0]].code),v:f1(worst[1]),d:f1(worst[1]-(ms.branches2025[worst[0]]??worst[1]))}));}
  const withMs=M.rating.filter(r=>r.ms!=null);
  if(M.stations.length)out.push(X('f.cover',{m:withMs.filter(r=>!r.ext).length,n:M.stations.length,p:pct(withMs.filter(r=>!r.ext).length/M.stations.length)}));
  if(M.dyn.length){const peak=M.dyn.slice().sort((a,b)=>b.n-a.n)[0],tot=M.dyn.reduce((a,b)=>a+b.n,0);out.push(X('f.peak',{m:peak.m,n:fmt(peak.n),tot:fmt(tot),a:M.dyn[0].m,b:M.dyn[M.dyn.length-1].m}))}
  if(M.topTypes.length){const tot=Object.values(M.typesP).reduce((a,b)=>a+b,0);out.push(X('f.topType',{k:M.topTypes[0].name,n:fmt(M.topTypes[0].n),p:pct(M.topTypes[0].n/tot)}))}
  const pairs=withMs.filter(r=>r.cp!=null);
  if(pairs.length>=10){const rho=spearman(pairs.map(r=>r.ms),pairs.map(r=>r.cp));out.push(X('f.rho',{r:f2(rho),n:pairs.length}))}
  const nets=M.nets.filter(n=>n.st>=5&&n.cp!=null);
  if(nets.length>1){const s=nets.slice().sort((a,b)=>b.cp/b.st-a.cp/a.st);out.push(X('f.nets',{a:s[0].b,av:f1(s[0].cp/s[0].st),b:s[s.length-1].b,bv:f1(s[s.length-1].cp/s[s.length-1].st)}))}
  const crit=M.journal.filter(j=>j.sev==='high').reduce((a,b)=>a+b.n,0),jt=M.journal.reduce((a,b)=>a+b.n,0);
  if(jt)out.push(X('f.crit',{n:fmt(crit),p:pct(crit/jt)}));
  if(M.alerts.length){const d=M.alerts.filter(a=>a.status==='done').length;out.push(X('f.alerts',{d,n:M.alerts.length,p:pct(d/M.alerts.length)}))}
  return out;
}

/* ---------- оформление ---------- */
const C={ink:'FF141518',ink2:'FF3A3C41',gray:'FF686862',line:'FFE4E4DF',soft:'FFF5F5F2',head:'FF141518',demo:'FF4A4F5C',accent:'FF2B59E8',
  red:'FFC8282E',redBg:'FFFCEBEB',org:'FF9A4D00',orgBg:'FFFDF2E2',grn:'FF17794C',grnBg:'FFE7F5EC',white:'FFFFFFFF',blueBg:'FFEBF0FD'};
const FONT='Calibri';
const colL=n=>{let s='';while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
const qs=name=>`'${name.replace(/'/g,"''")}'`;
function titleBlock(ws,ncol,title,sub,note){
  ws.mergeCells(1,1,1,ncol);ws.mergeCells(2,1,2,ncol);ws.mergeCells(3,1,3,ncol);
  const a=ws.getCell(1,1);a.value=title;a.font={name:FONT,size:16,bold:true,color:{argb:C.ink}};a.alignment={vertical:'middle'};ws.getRow(1).height=28;
  const b=ws.getCell(2,1);b.value=sub;b.font={name:FONT,size:10,color:{argb:C.gray}};
  const c=ws.getCell(3,1);c.value=note;c.font={name:FONT,size:9,italic:true,color:{argb:C.gray}};c.alignment={wrapText:true,vertical:'top'};ws.getRow(3).height=note&&note.length>140?30:16;
}
/* таблица: заголовок в строке hr, данные ниже, строка итогов (SUBTOTAL — учитывает фильтр) над заголовком */
function table(ws,{hr,cols,rows,totals=true,filter=true}){
  const n=cols.length,first=hr+1,last=hr+Math.max(rows.length,1);
  cols.forEach((c,i)=>{const col=ws.getColumn(i+1);if(c.w)col.width=c.w;
    const h=ws.getCell(hr,i+1);h.value=c.demo?`${c.h} (${X('demo')})`:c.h;
    h.font={name:FONT,size:10,bold:true,color:{argb:C.white}};h.fill={type:'pattern',pattern:'solid',fgColor:{argb:c.demo?C.demo:C.head}};
    h.alignment={vertical:'middle',horizontal:c.num?'right':'left',wrapText:true};h.border={bottom:{style:'thin',color:{argb:C.ink}}}});
  ws.getRow(hr).height=34;
  if(!rows.length){const e=ws.getCell(first,1);ws.mergeCells(first,1,first,n);e.value=X('empty');e.font={name:FONT,size:10,italic:true,color:{argb:C.gray}};return{first,last:first,empty:true}}
  rows.forEach((r,ri)=>{const row=ws.getRow(first+ri);cols.forEach((c,i)=>{const cell=row.getCell(i+1);let v=c.v(r);
      if(v===undefined||v===''||(typeof v==='number'&&!isFinite(v)))v=null;cell.value=v;
      cell.font={name:FONT,size:10,color:{argb:c.demo?C.ink2:C.ink},bold:!!c.bold};
      if(c.fmt)cell.numFmt=c.fmt;cell.alignment={vertical:'top',horizontal:c.num?'right':'left',wrapText:!!c.wrap};
      cell.border={bottom:{style:'hair',color:{argb:C.line}}};if(c.demo)cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:C.soft}}})});
  if(filter)ws.autoFilter={from:{row:hr,column:1},to:{row:last,column:n}};
  if(totals){const tr=hr-1,lbl=ws.getCell(tr,1);lbl.value=X('totals');lbl.font={name:FONT,size:9,bold:true,color:{argb:C.gray}};
    cols.forEach((c,i)=>{if(!c.tot)return;const L=colL(i+1),rng=`${L}${first}:${L}${last}`,fn={sum:109,avg:101,count:103}[c.tot];
      const vals=rows.map(c.v).filter(v=>typeof v==='number'),res=c.tot==='sum'?vals.reduce((a,b)=>a+b,0):c.tot==='avg'?(vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:0):rows.filter(r=>c.v(r)!=null&&c.v(r)!=='').length;
      const cell=ws.getCell(tr,i+1);cell.value={formula:`SUBTOTAL(${fn},${rng})`,result:res};cell.numFmt=c.tfmt||c.fmt||'#,##0';
      cell.font={name:FONT,size:10,bold:true,color:{argb:C.ink}};cell.alignment={horizontal:'right'};cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:C.blueBg}}});
    ws.getCell(tr,1).fill={type:'pattern',pattern:'solid',fgColor:{argb:C.blueBg}};}
  return{first,last,ref:(key)=>{const i=cols.findIndex(c=>c.key===key)+1;const L=colL(i);return{L,rng:`${L}${first}:${L}${last}`,i}}};
}
const msScale=(ws,rng)=>ws.addConditionalFormatting({ref:rng,rules:[{type:'colorScale',priority:1,cfvo:[{type:'num',value:50},{type:'num',value:70},{type:'num',value:90}],color:[{argb:'FFF4A4A6'},{argb:'FFFDE7B0'},{argb:'FFA8DDB9'}]}]});
const nfcScale=(ws,rng)=>ws.addConditionalFormatting({ref:rng,rules:[{type:'colorScale',priority:2,cfvo:[{type:'num',value:3.5},{type:'num',value:4.1},{type:'num',value:4.6}],color:[{argb:'FFF4A4A6'},{argb:'FFFDE7B0'},{argb:'FFA8DDB9'}]}]});
const bars=(ws,rng,color='FF7B97FF')=>ws.addConditionalFormatting({ref:rng,rules:[{type:'dataBar',priority:3,minLength:0,maxLength:100,gradient:false,cfvo:[{type:'num',value:0},{type:'max'}],color:{argb:color}}]});
function sevRules(ws,rng,colLetter,first){const s=(txt,fg,bg,p)=>({type:'expression',priority:p,formulae:[`$${colLetter}${first}="${txt.replace(/"/g,'""')}"`],style:{font:{color:{argb:fg},bold:true},fill:{type:'pattern',pattern:'solid',bgColor:{argb:bg}}}});
  ws.addConditionalFormatting({ref:rng,rules:[s(t('pr.sev.high'),C.red,C.redBg,4),s(t('pr.sev.mid'),C.org,C.orgBg,5)]})}
function sheetBase(wb,name,tab,ySplit,xSplit=0){
  return wb.addWorksheet(name,{properties:{tabColor:{argb:tab},defaultRowHeight:16},views:[{state:'frozen',xSplit,ySplit,showGridLines:false,zoomScale:100}],
    pageSetup:{orientation:'landscape',paperSize:9,fitToPage:true,fitToWidth:1,fitToHeight:0,margins:{left:.4,right:.4,top:.5,bottom:.5,header:.2,footer:.2}},headerFooter:{oddFooter:'&L&8Petroretail NFC&R&8&P / &N'}});
}

/* ---------- листы ---------- */
function sRating(wb,M,meta){
  const ws=sheetBase(wb,X('sh.rating'),'FF2B59E8',5,2),r=M.rating;
  const cols=[
    {key:'place',h:X('c.place'),w:7,num:1,v:x=>x.place},
    {key:'num',h:X('c.num'),w:10,bold:1,v:x=>x.num,tot:'count',tfmt:'#,##0'},
    {key:'brand',h:X('c.brand'),w:13,v:x=>x.brand||X('na')},
    {key:'fil',h:X('c.fil'),w:9,v:x=>filCode(x.fil)},
    {key:'city',h:X('c.city'),w:18,v:x=>x.city},
    {key:'addr',h:X('c.addr'),w:40,wrap:1,v:x=>x.addr},
    {key:'format',h:X('c.format'),w:9,v:x=>x.format},
    {key:'status',h:X('c.status'),w:14,v:x=>x.status},
    {key:'svc',h:X('c.svc'),w:18,v:x=>x.svc},
    {key:'ms',h:X('c.ms'),w:11,num:1,fmt:'0.0',v:x=>r1(x.ms),tot:'avg',tfmt:'0.0'},
    {key:'msPlace',h:X('c.msPlace'),w:9,num:1,v:x=>x.msPlace},
    {key:'cp',h:X('c.cp',{p:periodTxt()}),w:12,num:1,fmt:'#,##0',v:x=>x.cp,tot:'sum'},
    {key:'types',h:X('c.types'),w:10,num:1,fmt:'#,##0',v:x=>x.types,tot:'avg',tfmt:'0.0'},
    {key:'top',h:X('c.top'),w:22,v:x=>x.top},
    {key:'nfc',h:X('c.nfc'),w:11,num:1,fmt:'0.00',demo:1,v:x=>r2(x.nfc),tot:'avg',tfmt:'0.00'},
    {key:'n',h:X('c.n'),w:10,num:1,fmt:'#,##0',demo:1,v:x=>x.n,tot:'sum'},
    {key:'low',h:X('c.low'),w:10,num:1,fmt:'0.0%',demo:1,v:x=>r3(x.low),tot:'avg',tfmt:'0.0%'},
    {key:'open',h:X('c.open'),w:10,num:1,fmt:'#,##0',demo:1,v:x=>x.open,tot:'sum'},
    {key:'flags',h:X('c.flags'),w:26,wrap:1,v:x=>x.flags},
  ];
  titleBlock(ws,cols.length,X('t.rating'),meta.sub,X('n.rating',{sort:X('sort.'+M.o.sort)}));
  const T=table(ws,{hr:5,cols,rows:r});
  if(!T.empty){msScale(ws,T.ref('ms').rng);nfcScale(ws,T.ref('nfc').rng);bars(ws,T.ref('cp').rng,'FFF2A53A')}
  return{ws,rows:r.length};
}
function sProblems(wb,M,meta){
  const ws=sheetBase(wb,X('sh.problems'),'FFC8282E',5,1);
  const cols=[
    {key:'num',h:X('c.num'),w:10,bold:1,v:x=>x.num,tot:'count'},
    {key:'brand',h:X('c.brand'),w:13,v:x=>x.brand||X('na')},
    {key:'fil',h:X('c.fil'),w:9,v:x=>filCode(x.fil)},
    {key:'city',h:X('c.city'),w:17,v:x=>x.city},
    {key:'cat',h:X('c.cat'),w:34,wrap:1,v:x=>x.cat},
    {key:'type',h:X('c.ctype'),w:24,wrap:1,v:x=>x.type},
    {key:'n',h:X('c.cnt'),w:10,num:1,fmt:'#,##0',v:x=>x.n,tot:'sum'},
    {key:'period',h:X('c.found'),w:14,v:x=>x.period},
    {key:'status',h:X('c.stat'),w:16,v:x=>x.status},
    {key:'sev',h:X('c.sev'),w:15,v:x=>sevLbl(x.sev)},
    {key:'owner',h:X('c.owner'),w:30,wrap:1,v:x=>x.owner},
    {key:'src',h:X('c.src'),w:20,v:x=>x.src},
  ];
  titleBlock(ws,cols.length,X('t.problems'),meta.sub,M.o.status==='all'?X('n.journal'):X('n.journalOff'));
  const T=table(ws,{hr:5,cols,rows:M.journal});
  if(!T.empty){const s=T.ref('sev');sevRules(ws,s.rng,s.L,T.first);bars(ws,T.ref('n').rng,'FFF2A53A')}
  // второй блок — алерты NFC (демо) с датами и статусами
  const start=(T.empty?T.first:T.last)+3;
  const h=ws.getCell(start,1);ws.mergeCells(start,1,start,cols.length);h.value=X('t.alerts');h.font={name:FONT,size:13,bold:true,color:{argb:C.ink}};
  const n2=ws.getCell(start+1,1);ws.mergeCells(start+1,1,start+1,cols.length);n2.value=X('n.alerts');n2.font={name:FONT,size:9,italic:true,color:{argb:C.gray}};n2.alignment={wrapText:true};ws.getRow(start+1).height=26;
  const stTxt=s=>t('rs.'+s);
  const acols=[
    {key:'t',h:X('c.date'),w:10,fmt:'dd.mm.yyyy hh:mm',demo:1,v:x=>x.t},
    {key:'num',h:X('c.num'),bold:1,demo:1,v:x=>x.num,tot:'count'},
    {key:'brand',h:X('c.brand'),demo:1,v:x=>x.brand},
    {key:'fil',h:X('c.fil'),demo:1,v:x=>filCode(x.fil)},
    {key:'cat',h:X('c.cat'),demo:1,wrap:1,v:x=>x.cat},
    {key:'desc',h:X('c.desc'),demo:1,wrap:1,v:x=>[`${x.zone} · ${x.rating}/5`,x.chips,x.comment?`«${x.comment}»`:''].filter(Boolean).join(' · ')},
    {key:'rating',h:X('c.rate'),num:1,fmt:'0',demo:1,v:x=>x.rating,tot:'avg',tfmt:'0.00'},
    {key:'react',h:X('c.react'),num:1,fmt:'#,##0',demo:1,v:x=>x.react,tot:'avg',tfmt:'#,##0'},
    {key:'status',h:X('c.stat'),demo:1,v:x=>stTxt(x.status)+(x.late?' · '+X('late'):'')},
    {key:'sev',h:X('c.sev'),demo:1,v:x=>sevLbl(x.sev)},
    {key:'owner',h:X('c.owner'),demo:1,wrap:1,v:x=>x.owner},
    {key:'ch',h:X('c.ch'),demo:1,v:x=>x.ch},
  ];
  const A=table(ws,{hr:start+3,cols:acols,rows:M.alerts,filter:false});
  if(!A.empty){sevRules(ws,A.ref('sev').rng,A.ref('sev').L,A.first);
    ws.addConditionalFormatting({ref:A.ref('status').rng,rules:[{type:'expression',priority:6,formulae:[`LEFT($${A.ref('status').L}${A.first},${t('rs.done').length})<>"${t('rs.done')}"`],style:{font:{color:{argb:C.red},bold:true}}}]})}
  ws.getColumn(1).width=Math.max(ws.getColumn(1).width||10,16);
  return{ws,rows:M.journal.length+M.alerts.length};
}
function sAnalytics(wb,M,meta,charts){
  const ws=sheetBase(wb,X('sh.analytics'),'FF17794C',3);
  [34,16,16,4,30,14,14].forEach((w,i)=>ws.getColumn(i+1).width=w);
  titleBlock(ws,7,X('t.analytics'),meta.sub,X('n.analytics'));
  let r=5;
  const sec=(txt)=>{const c=ws.getCell(r,1);c.value=txt;c.font={name:FONT,size:13,bold:true,color:{argb:C.ink}};ws.getRow(r).height=22;r++};
  const kv=(k,v,fmt,src,demo)=>{const a=ws.getCell(r,1),b=ws.getCell(r,2),c=ws.getCell(r,3);a.value=k;b.value=v==null?null:v;c.value=v==null?X('na'):(demo?X('demo'):src||'');
    a.font={name:FONT,size:10,color:{argb:C.ink2}};b.font={name:FONT,size:11,bold:true,color:{argb:C.ink}};b.alignment={horizontal:'right'};if(fmt)b.numFmt=fmt;
    c.font={name:FONT,size:9,italic:true,color:{argb:demo?C.demo:C.gray}};[a,b,c].forEach(x=>x.border={bottom:{style:'hair',color:{argb:C.line}}});r++};
  // 1. общая статистика
  sec(X('a.summary'));
  const S=M.stations,open=S.filter(s=>s.status==='open').length;
  kv(X('a.st'),S.length,'#,##0',X('src.base'));
  kv(X('a.open'),open,'#,##0',X('src.base'));
  kv(X('a.notOpen'),S.length-open,'#,##0',X('src.base'));
  kv(X('a.nets'),M.nets.length,'#,##0',X('src.base'));
  if(INS){kv(X('a.msNet'),r1(INS.ms.total),'0.0',X('src.ms'));kv(X('a.msPrev'),r1(INS.ms.totalPrev),'0.0',X('src.ms'))}
  const wm=M.rating.filter(x=>x.ms!=null&&!x.ext);kv(X('a.msVisited'),wm.length,'#,##0',X('src.ms'));
  kv(X('a.msAvg'),r1(avg(wm.map(x=>x.ms))),'0.0',X('src.ms'));
  const jt=M.journal.reduce((a,b)=>a+b.n,0);
  kv(X('a.cpSt',{p:periodTxt()}),INS?M.rating.reduce((a,b)=>a+(b.cp||0),0):null,'#,##0',X('src.journal'));
  kv(X('a.cpPeriod',{a:M.dyn.length?M.dyn[0].m:'',b:M.dyn.length?M.dyn[M.dyn.length-1].m:''}),INS?M.dyn.reduce((a,b)=>a+b.n,0):null,'#,##0',X('src.journalNet'));
  // 2. проблемы и их решение
  r++;sec(X('a.problems'));
  kv(X('a.jRows'),M.journal.length,'#,##0',X('src.journal'));
  kv(X('a.jTotal'),jt,'#,##0',X('src.journal'));
  ['high','mid','low','none'].forEach(k=>{const v=M.journal.filter(j=>j.sev===k).reduce((a,b)=>a+b.n,0);kv(X('a.jSev',{s:sevLbl(k)}),v,'#,##0',X('src.journal'))});
  kv(X('a.jStatus'),null,null,X('src.journal'));
  const al=M.alerts,done=al.filter(a=>a.status==='done').length;
  kv(X('a.alTotal'),al.length,'#,##0',null,true);
  kv(X('a.alDone'),done,'#,##0',null,true);
  kv(X('a.alOpen'),al.length-done,'#,##0',null,true);
  kv(X('a.alDoneP'),al.length?r3(done/al.length):null,'0.0%',null,true);
  kv(X('a.alLate'),al.filter(a=>a.late).length,'#,##0',null,true);
  const rt=al.filter(a=>a.react!=null).map(a=>a.react).sort((a,b)=>a-b);kv(X('a.alReact'),rt.length?rt[Math.floor(rt.length/2)]:null,'#,##0',null,true);
  // 3. динамика
  r++;sec(X('a.dyn',{a:M.dyn.length?M.dyn[0].m:'',b:M.dyn.length?M.dyn[M.dyn.length-1].m:''}));
  const dynHr=r;[X('c.month'),X('c.cpNet')].forEach((h,i)=>{const c=ws.getCell(r,i+1);c.value=h;c.font={name:FONT,size:10,bold:true,color:{argb:C.white}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:C.head}};c.alignment={horizontal:i?'right':'left'}});r++;
  const dynFirst=r;M.dyn.forEach(d=>{ws.getCell(r,1).value=d.m;const c=ws.getCell(r,2);c.value=d.n;c.numFmt='#,##0';c.alignment={horizontal:'right'};[1,2].forEach(i=>{ws.getCell(r,i).border={bottom:{style:'hair',color:{argb:C.line}}};ws.getCell(r,i).font={name:FONT,size:10}});r++});
  const dynLast=r-1;
  if(M.dyn.length){const tl=ws.getCell(r,1),tv=ws.getCell(r,2);tl.value=X('total');tl.font={name:FONT,size:10,bold:true};tv.value={formula:`SUM(B${dynFirst}:B${dynLast})`,result:M.dyn.reduce((a,b)=>a+b.n,0)};tv.numFmt='#,##0';tv.font={name:FONT,size:10,bold:true};tv.alignment={horizontal:'right'};
    [tl,tv].forEach(x=>x.fill={type:'pattern',pattern:'solid',fgColor:{argb:C.blueBg}});r++;
    charts.push({sheet:ws.name,type:'col',title:X('ch.dyn'),cats:`${qs(ws.name)}!$A$${dynFirst}:$A$${dynLast}`,catVals:M.dyn.map(d=>d.m),series:[{name:X('c.cpNet'),ref:`${qs(ws.name)}!$B$${dynFirst}:$B$${dynLast}`,vals:M.dyn.map(d=>d.n),color:'2B59E8'}],from:{c:4,r:dynHr-1},to:{c:7,r:dynHr+15}});}
  // 4. типы жалоб за период
  r=Math.max(r,dynHr+16)+1;sec(X('a.types'));
  const tyHr=r;[X('c.ctype'),X('c.cnt')].forEach((h,i)=>{const c=ws.getCell(r,i+1);c.value=h;c.font={name:FONT,size:10,bold:true,color:{argb:C.white}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:C.head}};c.alignment={horizontal:i?'right':'left'}});r++;
  const tyFirst=r;M.topTypes.forEach(d=>{ws.getCell(r,1).value=d.name;const c=ws.getCell(r,2);c.value=d.n;c.numFmt='#,##0';c.alignment={horizontal:'right'};[1,2].forEach(i=>{ws.getCell(r,i).border={bottom:{style:'hair',color:{argb:C.line}}};ws.getCell(r,i).font={name:FONT,size:10}});r++});
  const tyLast=r-1;
  if(M.topTypes.length)charts.push({sheet:ws.name,type:'bar',title:X('ch.types'),cats:`${qs(ws.name)}!$A$${tyFirst}:$A$${tyLast}`,catVals:M.topTypes.map(d=>d.name),series:[{name:X('c.cnt'),ref:`${qs(ws.name)}!$B$${tyFirst}:$B$${tyLast}`,vals:M.topTypes.map(d=>d.n),color:'F2A53A'}],from:{c:4,r:tyHr-1},to:{c:7,r:tyHr+15}});
  // 5. лучшие и худшие по ТП
  r=Math.max(r,tyHr+16)+1;
  const ms=M.rating.filter(x=>x.ms!=null).slice().sort((a,b)=>b.ms-a.ms);
  const list=(title,arr,cStart)=>{let rr=r;const h=ws.getCell(rr,cStart);h.value=title;h.font={name:FONT,size:12,bold:true,color:{argb:C.ink}};rr++;
    [X('c.num')+' · '+X('c.city'),X('c.ms')].forEach((x,i)=>{const c=ws.getCell(rr,cStart+i);c.value=x;c.font={name:FONT,size:10,bold:true,color:{argb:C.white}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:C.head}};c.alignment={horizontal:i?'right':'left'}});rr++;
    const f=rr;arr.forEach(x=>{ws.getCell(rr,cStart).value=`${x.num} · ${x.city}`;const v=ws.getCell(rr,cStart+1);v.value=r1(x.ms);v.numFmt='0.0';v.alignment={horizontal:'right'};[0,1].forEach(i=>{ws.getCell(rr,cStart+i).font={name:FONT,size:10};ws.getCell(rr,cStart+i).border={bottom:{style:'hair',color:{argb:C.line}}}});rr++});
    if(arr.length)msScale(ws,`${colL(cStart+1)}${f}:${colL(cStart+1)}${rr-1}`);if(!arr.length){ws.getCell(rr,cStart).value=X('na');rr++}return rr};
  const e1=list(X('a.best'),ms.slice(0,10),1),e2=list(X('a.worst'),ms.slice(-10).reverse(),5);r=Math.max(e1,e2)+1;
  // 6. выводы
  sec(X('a.findings'));
  findings(M).forEach((f,i)=>{ws.mergeCells(r,1,r,7);const c=ws.getCell(r,1);c.value=`${i+1}. ${f}`;c.font={name:FONT,size:10.5,color:{argb:C.ink}};c.alignment={wrapText:true,vertical:'top'};ws.getRow(r).height=f.length>120?30:17;r++});
  ws.getCell(r+1,1).value=X('n.findings');ws.getCell(r+1,1).font={name:FONT,size:9,italic:true,color:{argb:C.gray}};
  return{ws,rows:M.dyn.length+M.topTypes.length};
}
function sNets(wb,M,meta,charts){
  const ws=sheetBase(wb,X('sh.nets'),'FFF2A53A',5,1);
  const cols=[
    {key:'b',h:X('c.brand'),w:16,bold:1,v:x=>x.b,tot:'count'},
    {key:'st',h:X('c.st'),w:10,num:1,fmt:'#,##0',v:x=>x.st,tot:'sum'},
    {key:'open',h:X('c.stOpen'),w:10,num:1,fmt:'#,##0',v:x=>x.open,tot:'sum'},
    {key:'share',h:X('c.share'),w:11,num:1,fmt:'0.0%',v:x=>r3(x.st/Math.max(1,M.stations.length))},
    {key:'msN',h:X('c.msN'),w:10,num:1,fmt:'#,##0',v:x=>x.msN,tot:'sum'},
    {key:'ms',h:X('c.msAvg'),w:12,num:1,fmt:'0.0',v:x=>r1(x.ms)},
    {key:'cp',h:X('c.cp',{p:periodTxt()}),w:12,num:1,fmt:'#,##0',v:x=>x.cp,tot:'sum'},
    {key:'cpSt',h:X('c.cpSt'),w:11,num:1,fmt:'0.0',v:x=>x.cp==null?null:r1(x.cp/x.st)},
    {key:'top',h:X('c.top'),w:24,v:x=>x.top},
    {key:'nfc',h:X('c.nfc'),w:11,num:1,fmt:'0.00',demo:1,v:x=>r2(x.nfc)},
    {key:'low',h:X('c.low'),w:10,num:1,fmt:'0.0%',demo:1,v:x=>r3(x.low)},
    {key:'alerts',h:X('c.open'),w:10,num:1,fmt:'#,##0',demo:1,v:x=>x.alerts,tot:'sum'},
  ];
  titleBlock(ws,cols.length,X('t.nets'),meta.sub,X('n.nets'));
  const T=table(ws,{hr:5,cols,rows:M.nets});
  if(!T.empty){msScale(ws,T.ref('ms').rng);bars(ws,T.ref('cpSt').rng,'FFF2A53A');
    charts.push({sheet:ws.name,type:'col',title:X('ch.nets'),cats:`${qs(ws.name)}!$A$${T.first}:$A$${T.last}`,catVals:M.nets.map(n=>n.b),series:[{name:X('c.cpSt'),ref:`${qs(ws.name)}!$H$${T.first}:$H$${T.last}`,vals:M.nets.map(n=>n.cp==null?null:r1(n.cp/n.st)),color:'F2A53A'}],from:{c:0,r:T.last+2},to:{c:7,r:T.last+20}})}
  return{ws,rows:M.nets.length};
}
function sRegions(wb,M,meta,charts){
  const ws=sheetBase(wb,X('sh.regions'),'FF686862',5,2);
  const cols=[
    {key:'code',h:X('c.code'),w:8,bold:1,v:x=>x.code,tot:'count'},
    {key:'name',h:X('c.filName'),w:40,wrap:1,v:x=>x.name},
    {key:'cities',h:X('c.cities'),w:26,wrap:1,v:x=>x.cities},
    {key:'st',h:X('c.st'),w:10,num:1,fmt:'#,##0',v:x=>x.st,tot:'sum'},
    {key:'msN',h:X('c.msN'),w:10,num:1,fmt:'#,##0',v:x=>x.msN,tot:'sum'},
    {key:'ms25',h:X('c.ms25'),w:11,num:1,fmt:'0.0',v:x=>r1(x.ms25),tot:'avg',tfmt:'0.0'},
    {key:'ms26',h:X('c.ms26'),w:11,num:1,fmt:'0.0',v:x=>r1(x.ms26),tot:'avg',tfmt:'0.0'},
    {key:'d',h:X('c.delta'),w:11,num:1,fmt:'+0.0;-0.0;0.0',v:x=>x.ms25==null||x.ms26==null?null:r1(x.ms26-x.ms25)},
    {key:'cp',h:X('c.cp',{p:periodTxt()}),w:12,num:1,fmt:'#,##0',v:x=>x.cp,tot:'sum'},
    {key:'cpSt',h:X('c.cpSt'),w:11,num:1,fmt:'0.0',v:x=>x.cp==null||!x.st?null:r1(x.cp/x.st)},
    {key:'top',h:X('c.top'),w:24,v:x=>x.top},
    {key:'nfc',h:X('c.nfc'),w:11,num:1,fmt:'0.00',demo:1,v:x=>r2(x.nfc)},
  ];
  titleBlock(ws,cols.length,X('t.regions'),meta.sub,X(M.o.brand!=='all'||M.o.q?'n.regionsF':'n.regions'));
  const T=table(ws,{hr:5,cols,rows:M.regions});
  if(!T.empty){
    // изменение к 2025 — формулой, чтобы пересчитывалось при правке индексов
    const a=T.ref('ms25').L,b=T.ref('ms26').L,d=T.ref('d').L;M.regions.forEach((x,i)=>{const row=T.first+i;if(x.ms25!=null&&x.ms26!=null)ws.getCell(`${d}${row}`).value={formula:`${b}${row}-${a}${row}`,result:r1(x.ms26-x.ms25)}});
    msScale(ws,T.ref('ms26').rng);msScale(ws,T.ref('ms25').rng);bars(ws,T.ref('cpSt').rng,'FFF2A53A');
    ws.addConditionalFormatting({ref:T.ref('d').rng,rules:[{type:'cellIs',operator:'lessThan',priority:7,formulae:['0'],style:{font:{color:{argb:C.red},bold:true}}},{type:'cellIs',operator:'greaterThan',priority:8,formulae:['0'],style:{font:{color:{argb:C.grn},bold:true}}}]});
    if(M.regions.some(x=>x.ms26!=null))charts.push({sheet:ws.name,type:'bar',title:X('ch.regions'),cats:`${qs(ws.name)}!$A$${T.first}:$A$${T.last}`,catVals:M.regions.map(x=>x.code),
      series:[{name:X('c.ms25'),ref:`${qs(ws.name)}!$F$${T.first}:$F$${T.last}`,vals:M.regions.map(x=>r1(x.ms25)),color:'B9B9B2'},{name:X('c.ms26'),ref:`${qs(ws.name)}!$G$${T.first}:$G$${T.last}`,vals:M.regions.map(x=>r1(x.ms26)),color:'2B59E8'}],from:{c:0,r:T.last+2},to:{c:8,r:T.last+26}});
  }
  return{ws,rows:M.regions.length};
}

/* ---------- диаграммы: DrawingML-части поверх файла ExcelJS ---------- */
const xe=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function chartXml(ch){
  const n=ch.catVals.length,horiz=ch.type==='bar';
  const cat=`<c:cat><c:strRef><c:f>${xe(ch.cats)}</c:f><c:strCache><c:ptCount val="${n}"/>${ch.catVals.map((v,i)=>`<c:pt idx="${i}"><c:v>${xe(v)}</c:v></c:pt>`).join('')}</c:strCache></c:strRef></c:cat>`;
  const ser=ch.series.map((s,i)=>`<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${xe(s.name)}</c:v></c:tx><c:spPr><a:solidFill><a:srgbClr val="${s.color}"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>
    <c:dLbls><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="800"><a:solidFill><a:srgbClr val="3A3C41"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="ru-RU"/></a:p></c:txPr><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>
    ${cat}<c:val><c:numRef><c:f>${xe(s.ref)}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${n}"/>${s.vals.map((v,j)=>v==null?'':`<c:pt idx="${j}"><c:v>${v}</c:v></c:pt>`).join('')}</c:numCache></c:numRef></c:val></c:ser>`).join('');
  const txt=(sz,b,col)=>`<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}"${b?' b="1"':''}><a:solidFill><a:srgbClr val="${col}"/></a:solidFill></a:defRPr></a:pPr><a:endParaRPr lang="ru-RU"/></a:p></c:txPr>`;
  const line='<c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="D2D2CC"/></a:solidFill></a:ln></c:spPr>';
  return`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<c:roundedCorners val="0"/>
<c:chart>
<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1200" b="1"/></a:pPr><a:r><a:rPr lang="ru-RU" sz="1200" b="1"><a:solidFill><a:srgbClr val="141518"/></a:solidFill></a:rPr><a:t>${xe(ch.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>
<c:autoTitleDeleted val="0"/>
<c:plotArea><c:layout/>
<c:barChart><c:barDir val="${horiz?'bar':'col'}"/><c:grouping val="clustered"/><c:varyColors val="0"/>${ser}<c:gapWidth val="${ch.series.length>1?80:55}"/><c:overlap val="${ch.series.length>1?-10:0}"/><c:axId val="5001"/><c:axId val="5002"/></c:barChart>
<c:catAx><c:axId val="5001"/><c:scaling><c:orientation val="${horiz?'maxMin':'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${horiz?'l':'b'}"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>${line}${txt(900,0,'3A3C41')}<c:crossAx val="5002"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>
<c:valAx><c:axId val="5002"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${horiz?'t':'l'}"/><c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="ECECE8"/></a:solidFill></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="#,##0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln><a:noFill/></a:ln></c:spPr>${txt(800,0,'686862')}<c:crossAx val="5001"/><c:crosses val="${horiz?'max':'autoZero'}"/><c:crossBetween val="between"/></c:valAx>
<c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>
</c:plotArea>
<c:legend><c:legendPos val="b"/><c:overlay val="0"/>${txt(900,0,'3A3C41')}</c:legend>
<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/>
</c:chart>
<c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="6350"><a:solidFill><a:srgbClr val="E4E4DF"/></a:solidFill></a:ln></c:spPr>
<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr><a:latin typeface="Calibri"/></a:defRPr></a:pPr><a:endParaRPr lang="ru-RU"/></a:p></c:txPr>
</c:chartSpace>`;
}
async function addCharts(buf,charts,sheetNames){
  if(!charts.length)return buf;
  const zip=await JSZip.loadAsync(buf);
  let ct=await zip.file('[Content_Types].xml').async('string');
  const bySheet={};charts.forEach((c,i)=>{c.no=i+1;(bySheet[c.sheet]=bySheet[c.sheet]||[]).push(c)});
  let dn=0;
  for(const [sheet,list] of Object.entries(bySheet)){
    const idx=sheetNames.indexOf(sheet)+1,sp=`xl/worksheets/sheet${idx}.xml`,rp=`xl/worksheets/_rels/sheet${idx}.xml.rels`;
    if(!zip.file(sp))continue;dn++;
    const anchors=list.map((c,i)=>`<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${c.from.c}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${c.from.r}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${c.to.c}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${c.to.r}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i+2}" name="${xe(c.title)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId${i+1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`).join('');
    zip.file(`xl/drawings/drawing${dn}.xml`,`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${anchors}</xdr:wsDr>`);
    zip.file(`xl/drawings/_rels/drawing${dn}.xml.rels`,`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map((c,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${c.no}.xml"/>`).join('')}</Relationships>`);
    list.forEach(c=>{zip.file(`xl/charts/chart${c.no}.xml`,chartXml(c));ct=ct.replace('</Types>',`<Override PartName="/xl/charts/chart${c.no}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/></Types>`)});
    ct=ct.replace('</Types>',`<Override PartName="/xl/drawings/drawing${dn}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`);
    // связь листа с рисунком
    const rid='rIdPrChart'+dn,rel=`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${dn}.xml"/>`;
    if(zip.file(rp)){const x=await zip.file(rp).async('string');zip.file(rp,x.replace('</Relationships>',rel+'</Relationships>'))}
    else zip.file(rp,`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel}</Relationships>`);
    let sx=await zip.file(sp).async('string');
    if(!/xmlns:r=/.test(sx.slice(0,600)))sx=sx.replace('<worksheet ','<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ');
    // <drawing> по схеме идёт сразу после pageMargins/pageSetup/headerFooter/rowBreaks/colBreaks/ignoredErrors.
    // Искать «первый extLst» нельзя: у правил dataBar есть вложенный extLst внутри conditionalFormatting.
    const tag=`<drawing r:id="${rid}"/>`;
    const endOf=re=>{let e=-1,m;re.lastIndex=0;while((m=re.exec(sx)))e=m.index+m[0].length;return e};
    const at=Math.max(endOf(/<pageMargins\b[^>]*\/>/g),endOf(/<pageSetup\b[^>]*\/>/g),endOf(/<headerFooter\b[\s\S]*?<\/headerFooter>|<headerFooter\b[^>]*\/>/g),
      endOf(/<rowBreaks\b[\s\S]*?<\/rowBreaks>/g),endOf(/<colBreaks\b[\s\S]*?<\/colBreaks>/g),endOf(/<ignoredErrors\b[\s\S]*?<\/ignoredErrors>/g));
    sx=at>0?sx.slice(0,at)+tag+sx.slice(at):sx.replace('</worksheet>',tag+'</worksheet>');
    zip.file(sp,sx);
  }
  zip.file('[Content_Types].xml',ct);
  return zip.generateAsync({type:'uint8array',compression:'DEFLATE',compressionOptions:{level:6}});
}

/* ---------- сборка файла ---------- */
const SHEETS={all:['rating','problems','analytics','nets','regions'],rating:['rating'],problems:['problems'],analytics:['analytics','nets','regions']};
async function build(cat,o){
  await libs();
  const M=model(o),wb=new ExcelJS.Workbook();
  wb.creator='Petroretail NFC';wb.created=new Date();wb.modified=new Date();wb.title=X('fileTitle');wb.calcProperties.fullCalcOnLoad=true;
  const f=[];if(o.brand!=='all')f.push(X('flt.brand',{v:brandName(o.brand)}));if(o.fil!=='all')f.push(X('flt.fil',{v:filCode(+o.fil)}));if(o.sev!=='all')f.push(X('flt.sev',{v:t('pr.sev.'+o.sev)}));
  if(o.status!=='all')f.push(X('flt.status',{v:X('st.'+o.status)}));if(o.q)f.push(X('flt.q',{v:o.q}));if(o.onlyMs)f.push(X('pf.onlyMs'));
  const meta={sub:`${X('generated',{d:new Date().toLocaleString(NUMLOC(),{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})})} · ${X('scope')}: ${scopeTxt()} · ${f.length?f.join(' · '):X('noFilters')}`};
  const charts=[],done=[];
  for(const s of SHEETS[cat]){const fn={rating:sRating,problems:sProblems,analytics:sAnalytics,nets:sNets,regions:sRegions}[s];const res=fn(wb,M,meta,charts);done.push({name:res.ws.name,rows:res.rows})}
  const names=wb.worksheets.map(w=>w.name);
  let buf=await wb.xlsx.writeBuffer();
  buf=await addCharts(buf,charts,names);
  const d=new Date(),pad=v=>String(v).padStart(2,'0');
  // имя файла — латиницей: кириллицу в имени браузеры и почтовые клиенты иногда заменяют на «download»
  const file=`Petroretail_${{all:'report',rating:'rating',problems:'problems',analytics:'analytics'}[cat]}_${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}.xlsx`;
  return{blob:new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),file,sheets:done,charts:charts.length};
}
function download(res){const a=document.createElement('a');a.href=URL.createObjectURL(res.blob);a.download=res.file;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}

/* ---------- окно экспорта ---------- */
const opt=(v,l,cur)=>`<option value="${esc(String(v))}"${String(cur)===String(v)?' selected':''}>${esc(l)}</option>`;
function body(){
  const ms=months(),o=XS;
  const cats=[['all',X('cat.all'),X('cat.allS')],['rating',X('sh.rating'),X('cat.ratingS')],['problems',X('sh.problems'),X('cat.problemsS')],['analytics',X('cat.analytics'),X('cat.analyticsS')]];
  const pf=XS.page&&XS.page.d.length?XS.page.d.join(' · '):'';
  return`<div class="xl-h"><span class="xl-ic" aria-hidden="true">${xlIcon()}</span><div><h2 id="xlTitle">${X('title')}</h2><div class="small muted">${X('lead')}</div></div><button type="button" class="x" onclick="closeModal()" aria-label="${esc(X('close'))}">×</button></div>
  <div class="xl-b" id="xlBody">
   <fieldset class="xl-cats"><legend class="lbl">${X('what')}</legend>
    ${cats.map(([k,l,s])=>`<label class="xl-cat${o.cat===k?' on':''}"><input type="radio" name="xlCat" value="${k}"${o.cat===k?' checked':''}><span><b>${esc(l)}</b><small>${esc(s)}</small></span></label>`).join('')}
   </fieldset>
   <div class="xl-grid">
    <label><span class="lbl">${X('f.brand')}</span><select class="inp" id="xlBrand">${opt('all',X('all.brand'),o.brand)}${BRANDS.filter(b=>!ST.some(s=>s.brand===b&&s.hotel)).map(b=>opt(b,brandName(b),o.brand)).join('')}</select></label>
    <label><span class="lbl">${X('f.fil')}</span><select class="inp" id="xlFil">${opt('all',X('all.fil'),o.fil)}${Object.values(FIL).sort((a,b)=>a.id-b.id).map(f=>opt(f.id,loc(f.code)+' · '+loc(f.cities),o.fil)).join('')}</select></label>
    <label><span class="lbl">${X('f.sev')}</span><select class="inp" id="xlSev">${opt('all',X('all.sev'),o.sev)}${['high','mid','low'].map(k=>opt(k,t('pr.sev.'+k),o.sev)).join('')}</select></label>
    <label><span class="lbl">${X('f.status')} <span class="xl-tag">${X('demo')}</span></span><select class="inp" id="xlStatus">${opt('all',X('all.status'),o.status)}${['open','new','work','done'].map(k=>opt(k,X('st.'+k),o.status)).join('')}</select></label>
    <label><span class="lbl">${X('f.sort')}</span><select class="inp" id="xlSort">${['ms','cp','nfc'].map(k=>opt(k,X('sort.'+k),o.sort)).join('')}</select></label>
    <div><span class="lbl">${X('f.period')}</span><div class="xl-per"><select class="inp" id="xlFrom" aria-label="${esc(X('f.from'))}">${ms.map((m,i)=>opt(i,mName(m),o.from)).join('')}</select><span aria-hidden="true">—</span><select class="inp" id="xlTo" aria-label="${esc(X('f.to'))}">${ms.map((m,i)=>opt(i,mName(m),o.to==null?ms.length-1:o.to)).join('')}</select></div></div>
   </div>
   ${pf?`<label class="xl-page"><input type="checkbox" id="xlPage"${o.usePage?' checked':''}><span>${X('usePage')}: <b>${esc(pf)}</b></span></label>`:''}
   <div class="xl-note">${X('scopeNote',{s:esc(scopeTxt())})} ${X('dataNote')}</div>
  </div>
  <div class="xl-f" id="xlFoot"><span class="small muted" id="xlInfo"></span><span class="sp"></span><button type="button" class="btn sec" onclick="closeModal()">${X('cancel')}</button><button type="button" class="btn" id="xlGo">${xlIcon()} ${X('make')}</button></div>`;
}
function readForm(){
  const v=id=>{const e=document.getElementById(id);return e?e.value:null};
  XS.cat=(document.querySelector('input[name="xlCat"]:checked')||{}).value||'all';
  XS.brand=v('xlBrand');XS.fil=v('xlFil');XS.sev=v('xlSev');XS.status=v('xlStatus');XS.sort=v('xlSort');XS.from=+v('xlFrom');XS.to=+v('xlTo');
  const p=document.getElementById('xlPage');XS.usePage=p?p.checked:false;
}
function info(){readForm();const M=model(opts());const s=SHEETS[XS.cat].map(k=>({rating:M.rating.length,problems:M.journal.length+M.alerts.length,analytics:null,nets:M.nets.length,regions:M.regions.length})[k]).filter(v=>v!=null);
  const el=document.getElementById('xlInfo');if(el)el.textContent=X('preview',{s:SHEETS[XS.cat].length,r:fmt(s.reduce((a,b)=>a+b,0))})}
function bind(){
  const m=$('#modal');
  m.querySelectorAll('input[name="xlCat"]').forEach(i=>i.addEventListener('change',()=>{m.querySelectorAll('.xl-cat').forEach(l=>l.classList.toggle('on',l.contains(i)&&i.checked));info()}));
  m.querySelectorAll('select,#xlPage').forEach(e=>e.addEventListener('change',info));
  $('#xlGo').addEventListener('click',run);
  info();
}
async function run(){
  if(XS.busy)return;readForm();XS.busy=true;
  const go=$('#xlGo');go.disabled=true;go.innerHTML=`<span class="xl-spin" aria-hidden="true"></span> ${X('making')}`;$('#xlInfo').textContent='';
  try{
    const res=await build(XS.cat,opts());XS.last=res;download(res);
    const rows=res.sheets.reduce((a,b)=>a+b.rows,0);
    $('#xlBody').innerHTML=`<div class="xl-ok" role="status"><span class="xl-okic" aria-hidden="true">✓</span><div><b>${X('ready')}</b><div class="small muted">${esc(res.file)} · ${fmt(res.blob.size/1024)} ${X('kb')}</div></div></div>
      <ul class="xl-list">${res.sheets.map(s=>`<li><span>${esc(s.name)}</span><span class="muted">${s.rows!=null?X('rowsN',{n:fmt(s.rows)}):''}</span></li>`).join('')}${res.charts?`<li><span>${X('charts')}</span><span class="muted">${res.charts}</span></li>`:''}</ul>
      <div class="xl-note">${X('readyNote')}</div>`;
    $('#xlFoot').innerHTML=`<span class="sp"></span><button type="button" class="btn sec" id="xlAgain">${X('again')}</button><button type="button" class="btn sec" id="xlBack">${X('back')}</button><button type="button" class="btn" onclick="closeModal()">${X('done')}</button>`;
    $('#xlAgain').addEventListener('click',()=>download(XS.last));$('#xlBack').addEventListener('click',()=>openExport(XS.cat,true));
    toast(X('toast',{f:res.file}));
  }catch(e){
    console.error(e);go.disabled=false;go.innerHTML=`${xlIcon()} ${X('retry')}`;
    $('#xlInfo').innerHTML=`<span class="t-bad">${esc(X('err',{m:e.message||String(e)}))}</span>`;
  }finally{XS.busy=false}
}
window.openExport=function(cat,keep){
  if(!keep){XS.cat=SHEETS[cat]?cat:'all';XS.page=pageFilters();const f=XS.page.f;XS.usePage=true;
    XS.brand=f.brand||'all';XS.fil=f.fil||'all';XS.sev=f.sev||'all';XS.status=f.status||'all';XS.sort=f.sort||'ms';XS.from=0;XS.to=null;}
  const m=$('#modal');m.innerHTML=body();m.classList.add('xl');m.setAttribute('aria-labelledby','xlTitle');
  m.classList.add('on');$('#mov').classList.add('on');bind();
  setTimeout(()=>{const c=m.querySelector('input[name="xlCat"]:checked');if(c)c.focus()},50);
};
// модальное окно общее — снимаем класс экспорта при закрытии
const _close=window.closeModal;window.closeModal=function(){$('#modal').classList.remove('xl');_close()};
// для автоматической проверки: собрать файл без окна
window.__xlBuild=(cat,o)=>build(cat,Object.assign({brand:'all',fil:'all',sev:'all',status:'all',sort:'ms',from:0,to:months().length-1,q:'',onlyMs:false},o||{}));
window.__xlModel=o=>model(Object.assign({brand:'all',fil:'all',sev:'all',status:'all',sort:'ms',from:0,to:months().length-1,q:'',onlyMs:false},o||{}));
})();
