'use strict';
// Import-Assistent: übernimmt Strafen, Zahlungen und Spieler aus fremden Tabellen (Excel .xlsx oder CSV).
// Erkennt zwei Aufbauten: Liste (eine Zeile pro Buchung) und Tabelle (Spieler in Zeilen, Monate oder Strafen in Spalten).
const Importer=(()=>{
 // ---------- .xlsx lesen (ZIP + XML, ohne Fremdbibliothek) ----------
 async function unzip(buf){
  const v=new DataView(buf),u8=new Uint8Array(buf),files={};let eocd=-1;
  for(let i=buf.byteLength-22;i>=Math.max(0,buf.byteLength-66000);i--)if(v.getUint32(i,true)===0x06054b50){eocd=i;break}
  if(eocd<0)throw Error('Die Datei ist keine gültige Excel-Datei (.xlsx).');
  let p=v.getUint32(eocd+16,true);const n=v.getUint16(eocd+10,true);
  for(let k=0;k<n;k++){
   if(v.getUint32(p,true)!==0x02014b50)break;
   const method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),el=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),off=v.getUint32(p+42,true);
   const name=new TextDecoder().decode(u8.subarray(p+46,p+46+nl));p+=46+nl+el+cl;
   files[name]={method,size,off};
  }
  const read=async name=>{const f=files[name];if(!f)return null;const ln=v.getUint16(f.off+26,true),le=v.getUint16(f.off+28,true),data=u8.subarray(f.off+30+ln+le,f.off+30+ln+le+f.size);
   if(f.method===0)return new TextDecoder().decode(data);
   if(f.method!==8||typeof DecompressionStream==='undefined')throw Error('Diese Excel-Datei kann auf diesem Gerät nicht gelesen werden. Bitte als CSV speichern.');
   const out=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();return new TextDecoder().decode(out)};
  return {read,names:Object.keys(files)};
 }
 const xml=t=>new DOMParser().parseFromString(t,'application/xml');
 const tags=(n,t)=>[...n.getElementsByTagNameNS('*',t)];
 const colIdx=ref=>{const m=/^[A-Z]+/.exec(ref||'');if(!m)return -1;let x=0;for(const ch of m[0])x=x*26+ch.charCodeAt(0)-64;return x-1};
 const serialDate=n=>{const d=new Date(Date.UTC(1899,11,30)+Math.round(n*864e5));return d.toISOString().slice(0,10)};
 async function readXlsx(buf){
  const z=await unzip(buf);
  const ss=[];const sst=await z.read('xl/sharedStrings.xml');if(sst)for(const si of tags(xml(sst),'si'))ss.push(tags(si,'t').map(t=>t.textContent).join(''));
  // Datumsformate erkennen
  const dateStyles=new Set();const st=await z.read('xl/styles.xml');
  if(st){const doc=xml(st),custom={};for(const f of tags(doc,'numFmt'))custom[f.getAttribute('numFmtId')]=f.getAttribute('formatCode')||'';
   const xfs=tags(doc,'cellXfs')[0];if(xfs)[...xfs.children].forEach((xf,i)=>{const id=+xf.getAttribute('numFmtId');const code=(custom[id]||'').replace(/"[^"]*"|\[[^\]]*\]/g,'');if((id>=14&&id<=22)||(id>=45&&id<=47)||/[dy]/i.test(code)||(/m/i.test(code)&&!/[h:s]/i.test(code)&&/[dmy]/i.test(code)))dateStyles.add(i)})}
  const wb=xml(await z.read('xl/workbook.xml')||'<x/>'),rels=xml(await z.read('xl/_rels/workbook.xml.rels')||'<x/>'),target={};
  for(const r of tags(rels,'Relationship'))target[r.getAttribute('Id')]=r.getAttribute('Target');
  const sheets=[];
  for(const s of tags(wb,'sheet')){
   const rid=s.getAttribute('r:id')||s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');let t=target[rid]||'';
   t=t.startsWith('/')?t.slice(1):'xl/'+t.replace(/^\.\//,'');const txt=await z.read(t);if(!txt)continue;
   const rows=[];for(const row of tags(xml(txt),'row')){const r=[];let auto=0;for(const c of tags(row,'c')){let i=colIdx(c.getAttribute('r'));if(i<0)i=auto;auto=i+1;
     const ty=c.getAttribute('t'),vv=tags(c,'v')[0]?.textContent??'';let val;
     if(ty==='s')val=ss[+vv]??'';else if(ty==='inlineStr')val=tags(c,'t').map(x=>x.textContent).join('');else if(ty==='str'||ty==='e')val=vv;else if(ty==='b')val=vv==='1'?'ja':'nein';
     else{val=vv===''?'':+vv;if(typeof val==='number'&&dateStyles.has(+c.getAttribute('s'))&&val>20000&&val<80000)val=serialDate(val)}
     r[i]=val}
    const ri=+row.getAttribute('r')||rows.length+1;rows[ri-1]=r}
   sheets.push({name:s.getAttribute('name')||'Tabelle',rows:[...rows].map(r=>r?[...r].map(x=>x??''):[])});
  }
  if(!sheets.length)throw Error('In der Excel-Datei wurde keine Tabelle gefunden.');
  return sheets;
 }
 async function readFile(file){
  if(file.size>15000000)throw Error('Die Datei ist zu groß.');
  const buf=await file.arrayBuffer(),h=new Uint8Array(buf.slice(0,4));
  if(h[0]===0x50&&h[1]===0x4b)return readXlsx(buf);
  if(h[0]===0xd0&&h[1]===0xcf)throw Error('Das ist eine alte Excel-Datei (.xls). Bitte in Excel als .xlsx oder CSV speichern und erneut auswählen.');
  const text=new TextDecoder(/�/.test(new TextDecoder().decode(buf.slice(0,4000)))?'windows-1252':'utf-8').decode(buf);
  return [{name:file.name,rows:parseCsv(text)}];
 }

 // ---------- Aufbau erkennen ----------
 const low=v=>String(v??'').trim().toLowerCase();
 const MONTHS=['jan','feb','mär','apr','mai','jun','jul','aug','sep','okt','nov','dez'],MONTHS2=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
 const ROLE={
  name:/^(name|spieler|spielername|mitglied|person|wer|spieler\/in)\b|^name des|spieler ?name/,first:/^vorname/,last:/^(nachname|familienname)/,
  date:/datum|^date|^tag$|wann/,label:/strafe|grund|bezeichnung|vergehen|^art$|beschreibung|^text|^was|vorfall|kategorie|getränk/,
  amount:/betrag|euro|^€|eur\b|preis|kosten|wert|^summe$|höhe/,qty:/anzahl|menge|stück|^stk|^x$/,paid:/bezahlt|beglichen|erledigt|^status|gezahlt|eingezahlt/,note:/notiz|bemerkung|kommentar|gegner|hinweis/};
 // Spielerdaten: Geburtstag, Trikotnummer, Größen. „Nr.“ allein nur im Größen-Modus (sonst oft nur eine laufende Nummer).
 const PROF={phone:/handy|telefon|mobil|^tel\b|phone|whats ?app/,number:/trikot ?-?n(r|ummer)|r(ü|ue)cken ?-?n(r|ummer)/,birthday:/geburt|^geb\b|birthday/,jacket:/jacke|pulli|pullover|hoodie|sweat/,shorts:/hose|short/,shirt:/trikot|shirt|oberteil|^gr(ö|oe)(ß|ss)e$|^size$/};
 const PROF_LABELS=[['birthday','Geburtstag'],['number','Trikotnummer'],['shirt','Trikotgröße'],['jacket','Jacke/Pulli'],['shorts','Hose'],['phone','Handynummer']];
 const IGNORE=/summe|gesamt|total|offen|saldo|rest|übertrag|^nr\.?$|nummer|^#$|trikot|geburt|telefon|mail/;
 const toCents=v=>{if(typeof v==='number')return Math.round(v*100);const s=String(v??'').replace(/[^\d,.\-]/g,'');if(!s||!/\d/.test(s))return NaN;return ppMoney(s)};
 const toDate=v=>{if(typeof v==='number'&&v>20000&&v<80000)return serialDate(v);return ppDate(v)};
 // Geburtstag lesen: '' = leer, null = nicht lesbar
 const toBirthday=v=>{if(v===''||v==null)return '';let s;
  if(typeof v==='number'){if(v<1000||v>80000)return null;s=serialDate(v)}
  else{const t=String(v).trim();if(!t||/^[-–]$/.test(t))return '';let m;
   if((m=/^(\d{1,2})\.(\d{1,2})\.(\d{2})$/.exec(t))){const yy=+m[3];s=`${yy>new Date().getFullYear()%100?1900+yy:2000+yy}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`}else s=ppDate(t)}
  if(!s)return null;const dt=new Date(s+'T12:00:00');return isNaN(dt)||dt.toISOString().slice(0,10)!==s||+s.slice(0,4)<1900||dt>new Date()?null:s};
 const SIZE_ALIAS={XXXL:'3XL','2XL':'XXL',XXXXL:'4XL','2XS':'XS',XXS:'XS'};
 const toSize=v=>{const s=String(v??'').trim().replace(/^(gr\.?|gr(ö|oe)(ß|ss)e)\s*/i,'');if(!s||/^[-–]$/.test(s))return '';const u=s.toUpperCase().replace(/\s+/g,'');return (SIZE_ALIAS[u]||(/^(X{0,2}S|M|X{0,4}L|[2-4]XL)$/.test(u)?u:s)).slice(0,12)};
 // Handynummer: Excel-Zahlen verlieren die führende 0, daher ergänzen. '' = leer, null = nicht lesbar
 const toPhone=v=>{if(v===''||v==null)return '';let t=typeof v==='number'?String(Math.round(v)):String(v).trim();if(!t||/^[-–]$/.test(t))return '';
  t=t.replace(/[\s\/().-]/g,'').replace(/^00/,'+');if(typeof v==='number')t=/^49\d{9,}/.test(t)?'+'+t:/^0/.test(t)?t:'0'+t;return /^\+?\d{6,16}$/.test(t)?t:null};
 const toNumber=v=>{const s=String(v??'').trim().replace(/^#/,'');return /^\d{1,3}$/.test(s)?String(+s):''};
 // Vorhandenen Spieler finden: gleicher Name, auch „Nachname, Vorname“ und ohne Umlaute
 const nameKey=n=>fold(n).sort().join(' ');
 function resolver(){const exact={},loose={};for(const p of state.players){exact[p.name.toLowerCase()]=p.name;const k=nameKey(p.name);if(k)loose[k]=k in loose?null:p.name}
  return n=>exact[n.toLowerCase()]||loose[nameKey(n)]||null}
 function monthOf(h,seasonStart){
  if(typeof h==='number'&&h>20000&&h<80000)return serialDate(h).slice(0,7);
  const s=low(h);let m;
  if((m=/^(\d{4})-(\d{2})/.exec(s)))return `${m[1]}-${m[2]}`;
  if((m=/^(\d{1,2})[./](\d{2}|\d{4})$/.exec(s))){const y=m[2].length===2?'20'+m[2]:m[2];return `${y}-${m[1].padStart(2,'0')}`}
  let i=MONTHS.findIndex(x=>s.startsWith(x));if(i<0)i=MONTHS2.findIndex(x=>s.startsWith(x));if(s.startsWith('maer')||s.startsWith('mrz'))i=2;if(i<0)return '';
  const y=(m=/(\d{4}|\d{2})\s*$/.exec(s))?(m[1].length===2?'20'+m[1]:m[1]):null;
  if(y)return `${y}-${String(i+1).padStart(2,'0')}`;
  const sy=+seasonStart.slice(0,4),sm=+seasonStart.slice(5,7);return `${i+1>=sm?sy:sy+1}-${String(i+1).padStart(2,'0')}`;
 }
 function analyze(rows,seasonStart,mode){
  rows=rows.filter(r=>r.some(c=>String(c).trim()!==''));
  if(rows.length<2)return null;
  // Kopfzeile: unter den ersten 10 Zeilen die mit den meisten Textzellen
  let hi=0,best=-1;rows.slice(0,10).forEach((r,i)=>{const t=r.filter(c=>typeof c==='string'&&c.trim()&&!/^[\d.,\s€-]+$/.test(c)).length;if(t>best){best=t;hi=i}});
  const head=rows[hi].map(x=>typeof x==='number'?x:String(x).trim()),body=rows.slice(hi+1),W=Math.max(...rows.map(r=>r.length));
  const taken=new Set(),find=re=>{for(let i=0;i<W;i++)if(!taken.has(i)&&typeof head[i]==='string'&&re.test(low(head[i])))return i;return -1};
  const prof={};for(const k of ['phone','number','birthday','jacket','shorts','shirt']){let i=find(PROF[k]);if(i<0&&k==='number'&&mode==='profile')i=find(/^(nr\.?|nummer|#)$/);prof[k]=i;if(i>=0)taken.add(i)}
  // Nur eine Oberteil-Größe in der Tabelle: standardmäßig für Trikot und Jacke/Pulli
  if(prof.jacket<0)prof.jacket=prof.shirt;else if(prof.shirt<0)prof.shirt=prof.jacket;
  const map={name:find(ROLE.name),first:find(ROLE.first),last:find(ROLE.last),date:find(ROLE.date),label:find(ROLE.label),amount:find(ROLE.amount),qty:find(ROLE.qty),paid:find(ROLE.paid),note:find(ROLE.note)};
  if(map.name<0&&map.first<0&&map.last<0){ // Namensspalte raten: meiste Texte, keine Zahlen
   let bi=-1,bs=0;for(let i=0;i<W;i++){if(taken.has(i))continue;const vs=body.map(r=>r[i]).filter(v=>v!==''&&v!=null);const t=vs.filter(v=>typeof v==='string'&&/[a-zäöüß]{2}/i.test(v)&&!toDate(v)).length;if(t>bs&&t>=vs.length*.8){bs=t;bi=i}}map.name=bi}
  // Monate als Spaltenköpfe → Tabelle
  const monthCols=[];for(let i=0;i<W;i++)if(head[i]!==''&&monthOf(head[i],seasonStart))monthCols.push(i);
  const used=new Set([...Object.values(map),...taken].filter(i=>i>=0));
  const numericCols=[];for(let i=0;i<W;i++){if(used.has(i)&&!monthCols.includes(i))continue;if(head[i]===''||head[i]==null)continue;const vs=body.map(r=>r[i]).filter(v=>v!==''&&v!=null);if(vs.length&&vs.filter(v=>!isNaN(toCents(v))).length>=vs.length*.7)numericCols.push(i)}
  const isList=(map.amount>=0||map.label>=0)&&(map.date>=0||map.label>=0)&&!monthCols.length;
  if(!isList&&map.paid>=0&&!numericCols.includes(map.paid))numericCols.push(map.paid);
  const cols={};for(const i of numericCols){const h=low(head[i]);cols[i]=IGNORE.test(h)?'ignore':ROLE.paid.test(h)?'paid':'charge'}
  const layout=mode==='profile'?'players':isList?'list':(Object.values(cols).some(v=>v!=='ignore')?'matrix':'players');
  return {hi,head,body,W,map,layout,cols,prof};
 }
 const rawName=(r,m)=>{const n=m.name>=0?String(r[m.name]??'').trim():[m.first>=0?String(r[m.first]??'').trim():'',m.last>=0?String(r[m.last]??'').trim():''].filter(Boolean).join(' ');return /^(summe|gesamt|total|kasse)/i.test(n)?'':n};
 const isYes=v=>{if(typeof v==='number')return v>0;const s=low(v);return !!s&&!/^(nein|no|offen|-|0|false|n)$/.test(s)};
 function build(a,opt){
  const players=new Set(),charges=[],payments=[],cat={},m=a.map,today=opt.date,res=resolver(),unknown=new Set();
  const nameOf=(r,mm)=>{const n=rawName(r,mm);if(!n)return '';const hit=res(n);if(hit)return hit;if(opt.noNew){unknown.add(n);return ''}return n};
  if(a.layout==='list'){
   for(const r of a.body){const p=nameOf(r,m);if(!p)continue;players.add(p);
    const q=m.qty>=0?Math.max(1,Math.round(+String(r[m.qty]).replace(',','.'))||1):1;
    let cents=m.amount>=0?toCents(r[m.amount]):NaN;const label=m.label>=0?String(r[m.label]??'').trim():'';
    if(isNaN(cents)||cents<=0)continue;const date=(m.date>=0&&toDate(r[m.date]))||today;
    const unit=m.qty>=0&&q>1&&cents%q===0?cents/q:cents;   // Betrag meist schon Gesamtbetrag
    charges.push({player:p,date,label:label||'Übernahme',amount:(cents/100).toFixed(2),quantity:1,note:m.note>=0?String(r[m.note]??'').trim().slice(0,300):''});
    if(label){(cat[label]=cat[label]||{}),cat[label][unit]=(cat[label][unit]||0)+1}
    if(m.paid>=0&&isYes(r[m.paid])){const pd=toDate(r[m.paid]);payments.push({player:p,date:pd&&pd>=date?pd:date,amount:(cents/100).toFixed(2)})}
   }
  }else if(a.layout==='matrix'){
   for(const r of a.body){const p=nameOf(r,m);if(!p)continue;players.add(p);
    for(const [i,role] of Object.entries(a.cols)){if(role==='ignore')continue;const cents=toCents(r[i]);if(isNaN(cents)||cents<=0)continue;
     if(role==='paid'){payments.push({player:p,date:today,amount:(cents/100).toFixed(2)});continue}
     const mo=monthOf(a.head[i],opt.season);
     charges.push({player:p,date:mo?mo+'-01':today,label:mo?'Übernahme '+monthLabel(mo):String(a.head[i]).trim().slice(0,180),amount:(cents/100).toFixed(2),quantity:1,note:''})}
   }
  }else for(const r of a.body){const p=nameOf(r,m);if(p)players.add(p)}
  // Spielerdaten je Spieler (leere Zellen überschreiben nichts)
  const profiles={},PARSE={birthday:toBirthday,number:toNumber,shirt:toSize,jacket:toSize,shorts:toSize,phone:toPhone};const bad={birthday:0,phone:0};
  if(Object.values(a.prof||{}).some(i=>i>=0))for(const r of a.body){const p=nameOf(r,m);if(!p)continue;players.add(p);const o=profiles[p]||(profiles[p]={player:p});
   for(const [k,i] of Object.entries(a.prof)){if(i<0)continue;const v=PARSE[k](r[i]);if(v===null){bad[k]=(bad[k]||0)+1;continue}if(v)o[k]=v}}
  const catalog=opt.catalog?Object.entries(cat).map(([name,prices])=>({name,amount:(+Object.entries(prices).sort((x,y)=>y[1]-x[1])[0][0]/100).toFixed(2),drink:/bier|getränk|wasser|cola|kiste|drink|schnaps|runde/i.test(name)})):[];
  return {players:[...players],charges,payments,catalog,profiles:Object.values(profiles).filter(o=>Object.keys(o).length>1),unknown:[...unknown],bad,noNew:!!opt.noNew};
 }

 // ---------- Dialog ----------
 const ROLE_LABELS=[['name','Spieler'],['date','Datum'],['label','Strafe / Grund'],['amount','Betrag in €'],['qty','Anzahl'],['paid','Bezahlt'],['note','Notiz']];
 // mode 'profile': nur Größen, Nummern und Geburtstage zu vorhandenen Spielern übernehmen
 async function open(file,mode){
  let sheets;try{sheets=await readFile(file)}catch(e){return toast(e.message,true)}
  const prof=mode==='profile';
  if(prof&&!state.players.length)return toast('Lege zuerst die Spieler an.',true);
  const setupNeeded=!prof&&state.empty;let si=0,a=null;
  const seasonNow=()=>setupNeeded?($('#imSeason')?.value||state.meta.season):state.meta.season;
  const ranked=sheets.map((s,i)=>({i,n:s.rows.reduce((t,r)=>t+r.filter(c=>c!=='').length,0)})).sort((x,y)=>y.n-x.n);si=ranked[0].i;
  const colOpts=(sel,both)=>`<option value="-1">–</option>`+(both?`<option value="-2" selected>Vorname + Nachname</option>`:'')+a.head.map((h,i)=>`<option value="${i}" ${i===sel?'selected':''}>${esc(String(h===''?'Spalte '+(i+1):h).slice(0,40))}</option>`).join('');
  const LAYOUTS={list:'Liste: eine Zeile pro Strafe oder Buchung',matrix:'Tabelle: Spieler in Zeilen, Monate oder Strafen in Spalten',players:'Nur Spielerliste'};
  const nameSel=()=>{const both=a.map.name<0&&a.map.first>=0&&a.map.last>=0;return field('Spieler',`<select data-role="name">${colOpts(both?-9:a.map.name>=0?a.map.name:a.map.last,both)}</select>`)};
  const hasProf=()=>Object.values(a.prof).some(i=>i>=0);
  const profFields=()=>PROF_LABELS.map(([k,l])=>field(l,`<select data-prof="${k}">${colOpts(a.prof[k])}</select>`,k==='birthday'||k==='phone'?'span2':'')).join(''),profGrid=()=>`<div class="formgrid imgrid">${profFields()}</div>`;
  const sheetSel=()=>sheets.length>1?field('Tabellenblatt',`<select id="imSheet">${sheets.map((s,i)=>`<option value="${i}" ${i===si?'selected':''}>${esc(s.name)}</option>`).join('')}</select>`):'';
  function body(){
   if(!a)return `<p class="muted">In dieser Tabelle stehen zu wenige Daten.</p>`;
   if(prof)return `${sheetSel()}${nameSel()}${profGrid()}
    <label class="checkline"><input type="checkbox" id="imNew"><span>Unbekannte Namen als neue Spieler anlegen</span></label>
    <div class="summary-box" id="imSum"></div>${preview()}`;
   const mapping=a.layout==='list'?`<div class="formgrid imgrid">${nameSel()}${ROLE_LABELS.filter(([k])=>k!=='name').map(([k,l])=>field(l,`<select data-role="${k}">${colOpts(a.map[k])}</select>`)).join('')}</div>`
    :a.layout==='matrix'?`${nameSel()}<div class="imcols">${Object.keys(a.cols).map(i=>`<label class="imcol"><span>${esc(String(a.head[i]).slice(0,40))}</span><select data-col="${i}"><option value="charge" ${a.cols[i]==='charge'?'selected':''}>Belastung</option><option value="paid" ${a.cols[i]==='paid'?'selected':''}>Zahlung</option><option value="ignore" ${a.cols[i]==='ignore'?'selected':''}>Nicht übernehmen</option></select></label>`).join('')}</div><p class="muted small">Zahlen in den Zellen werden als Euro-Beträge gelesen. Spalten mit Monatsnamen werden dem Monat zugeordnet, andere Spalten werden zur Bezeichnung.</p>`
    :nameSel();
   return `${sheetSel()}
    ${field('Aufbau',`<select id="imLayout">${Object.entries(LAYOUTS).map(([k,l])=>`<option value="${k}" ${k===a.layout?'selected':''}>${l}</option>`).join('')}</select>`)}
    ${mapping}${hasProf()?`<p class="imsub">Spielerdaten</p>${profGrid()}`:''}${a.layout!=='players'?field('Datum, wo keins in der Tabelle steht',`<input type="date" id="imDate" value="${today()}">`):''}
    ${a.layout==='list'?'<label class="checkline"><input type="checkbox" id="imCatalog" checked><span>Strafen auch in den Katalog übernehmen (Preis = häufigster Betrag)</span></label>':''}
    <div class="summary-box" id="imSum"></div>${preview()}`;
  }
  function preview(){const rows=a.body.slice(0,4);return `<div class="tablewrap impreview"><table><thead><tr>${a.head.slice(0,8).map(h=>`<th>${esc(String(h).slice(0,18))}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${a.head.slice(0,8).map((_,i)=>`<td>${esc(String(r[i]??'').slice(0,18))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
  function readOpts(){
   if(!a)return null;$$('#imBody [data-role]').forEach(s=>{const k=s.dataset.role,v=+s.value;if(k==='name'){if(v!==-2){a.map.name=v;a.map.first=-1;a.map.last=-1}}else a.map[k]=v});
   $$('#imBody [data-col]').forEach(s=>a.cols[s.dataset.col]=s.value);
   $$('#imBody [data-prof]').forEach(s=>a.prof[s.dataset.prof]=+s.value);
   return build(a,{date:$('#imDate')?.value||today(),season:seasonNow(),catalog:!!$('#imCatalog')?.checked,noNew:prof&&!$('#imNew')?.checked});
  }
  const profText=r=>{const c=k=>r.profiles.filter(o=>o[k]).length,parts=[[c('birthday'),'Geburtstage','Geburtstag'],[c('number'),'Nummern','Nummer'],[c('shirt')+c('jacket')+c('shorts'),'Größen','Größe'],[c('phone'),'Handynummern','Handynummer']].filter(x=>x[0]).map(([n,pl,sg])=>`${n} ${n===1?sg:pl}`);
   const b=[[r.bad.birthday,'Geburtstag','Geburtstage'],[r.bad.phone,'Handynummer','Handynummern']].filter(x=>x[0]).map(([n,sg,pl])=>`${n} ${n===1?sg:pl} nicht lesbar`);
   return [...parts,...b].join(' · ')};
  function summary(){const r=readOpts();if(!r)return;
   if(prof){const known=new Set(state.players.map(p=>p.name.toLowerCase())),nw=r.players.filter(p=>!known.has(p.toLowerCase())).length,upd=r.profiles.filter(o=>known.has(o.player.toLowerCase())).length;
    $('#imSum').innerHTML=`<b>${upd} Spieler gefunden${nw?` · ${nw} neu`:''}</b><span>${profText(r)||'Keine Größen oder Geburtstage erkannt'}</span>${r.unknown.length?`<span>Nicht gefunden: ${esc(r.unknown.slice(0,8).join(', '))}${r.unknown.length>8?` und ${r.unknown.length-8} weitere`:''}</span>`:''}`;
    $('#modalSubmit').disabled=!r.profiles.length;return}const known=new Set(state.players.map(p=>p.name.toLowerCase())),nw=r.players.filter(p=>!known.has(p.toLowerCase())).length;
   const sum=r.charges.reduce((s,c)=>s+Math.round(+c.amount*100),0),ps=r.payments.reduce((s,c)=>s+Math.round(+c.amount*100),0);
   $('#imSum').innerHTML=`<b>${r.players.length} Spieler${nw&&!setupNeeded?` (${nw} neu)`:''}</b><span>${r.charges.length} Buchungen · ${eur(sum)}${r.payments.length?` · ${r.payments.length} Zahlungen · ${eur(ps)}`:''}${r.catalog.length?` · ${r.catalog.length} Katalogeinträge`:''}</span>${r.profiles.length?`<span>${profText(r)}</span>`:''}`;
   $('#modalSubmit').disabled=!r.players.length}
  function bind(){
   $('#imSheet')&&($('#imSheet').onchange=e=>{si=+e.target.value;refresh()});
   $('#imLayout')&&($('#imLayout').onchange=e=>{readOpts();a.layout=e.target.value;if(a.layout==='matrix'&&!Object.keys(a.cols).length){for(let i=0;i<a.W;i++)if(i!==a.map.name&&a.head[i]!==''&&a.head[i]!=null)a.cols[i]='charge'}draw()});
   $$('#imBody select,#imBody input').forEach(x=>{if(x.id!=='imSheet'&&x.id!=='imLayout')x.onchange=summary});if(a)summary();else $('#modalSubmit').disabled=true;
  }
  function draw(){$('#imBody').innerHTML=body();bind()}
  function refresh(){a=analyze(sheets[si].rows,seasonNow(),mode);draw()}
  dialog(`<h2>${prof?'Größen und Geburtstage übernehmen':'Tabelle übernehmen'}</h2><p class="muted small">${esc(file.name)} · ${prof?'Die Namen werden den vorhandenen Spielern zugeordnet. Leere Zellen ändern nichts.':'Prüfe, ob die Spalten richtig erkannt wurden.'} Übernommen wird erst nach dem Tippen auf „Übernehmen“.</p>
   ${setupNeeded?`<div class="formgrid">${field('Name der Mannschaft','<input id="imTeam" required maxlength="100" placeholder="z. B. FC Musterstadt II" autocomplete="off">')}${field('Beginn der Saison',`<input type="month" id="imSeason" required value="${state.meta.season}">`)}</div>`:''}
   <div id="imBody"></div>`,'Übernehmen',()=>null);
  refresh();
  if($('#imSeason'))$('#imSeason').onchange=()=>refresh();
  $('#modalForm').onsubmit=async e=>{e.preventDefault();const btn=$('#modalSubmit'),r=readOpts();if(!r)return;
   if(setupNeeded&&!$('#imTeam').value.trim()){$('#formError').textContent='Bitte den Namen der Mannschaft eingeben.';return}
   btn.disabled=true;
   try{if(setupNeeded)await post('setup',{team:$('#imTeam').value,season:$('#imSeason').value,starter:false});
    const res=await post('import_table',{...r,file:file.name.slice(0,120)});await load();season=state.meta.season;playerId=null;closeSheet();
    if(prof){render();done(`${res.profiles} Spieler aktualisiert${res.players?`, ${res.players} neu angelegt`:''}`);return}
    view=state.players.length?'overview':'players';render();window.scrollTo(0,0);
    done(`Übernommen: ${r.players.length} Spieler, ${r.charges.length} Buchungen`)}
   catch(err){$('#formError').textContent=err.message;btn.disabled=false}};
 }
 // ---------- Handynummern aus den Kontakten ----------
 // Android/Chrome: Kontaktauswahl des Handys. Sonst (z. B. iPhone): exportierte Kontakte als .vcf-Datei.
 const canPick=()=>'contacts' in navigator&&'ContactsManager' in window;
 function parseVcf(text){
  const out=[];text=text.replace(/\r?\n[ \t]/g,'');let c=null;
  for(const line of text.split(/\r?\n/)){const u=line.toUpperCase();
   if(u.startsWith('BEGIN:VCARD'))c={name:[],tel:[]};
   else if(u.startsWith('END:VCARD')){if(c)out.push(c);c=null}
   else if(c){const i=line.indexOf(':');if(i<0)continue;const key=u.slice(0,i),val=line.slice(i+1).replace(/\\,/g,',').replace(/\\;/g,';').trim();
    if(/^(ITEM\d+\.)?FN\b/.test(key))c.name.unshift(val);
    else if(/^(ITEM\d+\.)?N\b/.test(key)){const [last,first]=val.split(';');const n=[first,last].filter(Boolean).join(' ').trim();if(n)c.name.push(n)}
    else if(/^(ITEM\d+\.)?TEL\b/.test(key))c.tel.push({v:val.replace(/^tel:/i,''),cell:/CELL|IPHONE|MOBILE/.test(key)})}}
  return out.map(c=>({name:c.name,tel:c.tel.sort((a,b)=>b.cell-a.cell).map(t=>t.v)}));
 }
 // Handynummer bevorzugen (deutsche Mobilnummern beginnen mit 015, 016, 017)
 const bestTel=tels=>{const ok=tels.map(t=>toPhone(String(t))).filter(Boolean);return ok.find(t=>/^(\+49|0)1[5-7]/.test(t))||ok[0]||''};
 function matchContacts(list){
  const res=resolver(),players=state.players.map(p=>({p,toks:fold(p.name)})),found=new Map();let none=0;
  for(const c of list){const tel=bestTel(c.tel||[]);if(!tel)continue;let hit=null;
   for(const n of c.name||[]){const r=res(String(n));if(r){hit=state.players.find(p=>p.name===r);break}}
   if(!hit){const ct=new Set((c.name||[]).flatMap(n=>fold(n)));const cand=players.filter(x=>x.toks.length>1&&x.toks.every(t=>ct.has(t)));if(cand.length===1)hit=cand[0].p}
   if(hit){if(!found.has(hit.id))found.set(hit.id,{p:hit,tel})}else none++}
  return {rows:[...found.values()].sort((a,b)=>a.p.name.localeCompare(b.p.name,'de')),none};
 }
 function contactsDialog({rows,none}){
  const nr=t=>esc(t.replace(/^\+49/,'0'));
  const isNew=r=>(r.p.phone||'')!==r.tel;
  dialog(`<h2>Handynummern aus Kontakten</h2><p class="muted small">Die Kontakte werden nur auf diesem Gerät gelesen. Gespeichert werden nur die Nummern der Spieler mit Haken.</p>
   <div class="summary-box"><b>${rows.length} Spieler gefunden</b>${none?`<span>${none} ${none===1?'Kontakt gehört':'Kontakte gehören'} zu keinem Spieler</span>`:''}</div>
   ${rows.length?`<div class="contactlist">${rows.map((r,i)=>`<label class="checkline"><input type="checkbox" data-ci="${i}" ${isNew(r)?'checked':''}><span><b>${esc(r.p.name)}</b><br><small class="muted">${nr(r.tel)}${!isNew(r)?' · schon eingetragen':r.p.phone?' · ersetzt '+nr(r.p.phone):''}</small></span></label>`).join('')}</div>`:'<p class="muted">Kein Kontakt passt zu einem Spielernamen. Die Namen im Telefonbuch müssen Vor- und Nachname des Spielers enthalten.</p>'}`,'Übernehmen',()=>null);
  const upd=()=>$('#modalSubmit').disabled=!$$('#modalForm [data-ci]:checked').length;$$('#modalForm [data-ci]').forEach(x=>x.onchange=upd);upd();
  $('#modalForm').onsubmit=async e=>{e.preventDefault();const btn=$('#modalSubmit');btn.disabled=true;
   const profiles=$$('#modalForm [data-ci]:checked').map(x=>rows[+x.dataset.ci]).map(r=>({player:r.p.name,phone:r.tel}));
   try{const res=await post('import_table',{players:[],profiles,noNew:true,file:'Kontakte'});await load();closeSheet();render();done(`${res.profiles} Handynummern eingetragen`)}
   catch(err){$('#formError').textContent=err.message;btn.disabled=false}};
 }
 async function contacts(file){
  if(!state.players.length)return toast('Lege zuerst die Spieler an.',true);
  let list;
  try{if(file){if(file.size>20000000)throw Error('Die Datei ist zu groß.');list=parseVcf(await file.text());if(!list.length)throw Error('In der Datei wurden keine Kontakte gefunden.')}
   else list=await navigator.contacts.select(['name','tel'],{multiple:true})}
  catch(e){if(file)toast(e.message,true);return}
  if(!list||!list.length)return;
  contactsDialog(matchContacts(list));
 }
 return {open,readFile,analyze,build,contacts,canPick,parseVcf};
})();
