'use strict';
// Oberfläche der Mannschaftskasse. Daten und Regeln liegen in store.js.
let state, view='overview', season, month, playerId=null;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur=v=>(v/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
const today=()=>{let d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const dateLabel=v=>new Date(v+'T12:00:00').toLocaleDateString('de-DE');
const shortDate=v=>new Date(v+'T12:00:00').toLocaleDateString('de-DE',{day:'numeric',month:'short'});
const monthLabel=v=>new Date(v+'-01T12:00:00').toLocaleDateString('de-DE',{month:'long',year:'numeric'});
const name=id=>state.players.find(p=>p.id===id)?.name??'';
const initials=n=>n.split(/\s+/).filter(Boolean).map(x=>x[0]).slice(0,2).join('').toUpperCase();
const hue=s=>[...s].reduce((h,c)=>(h*31+c.charCodeAt(0))%360,7);
const avatar=(n,photo)=>photo?`<img class="avatar photo" src="${esc(photo)}" alt="">`:`<span class="avatar" style="--h:${hue(n)}">${esc(initials(n))}</span>`;
const photoOf=id=>state.players.find(x=>x.id===id)?.photo||'';
const activeEntries=()=>state.entries.filter(e=>!e.cancelled);
const paid=id=>state.allocations.filter(a=>a.charge===id).reduce((s,a)=>s+a.cents,0);
const endSeason=()=>{let d=new Date(season+'-01T12:00:00');d.setFullYear(d.getFullYear()+1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`};
const inSeason=e=>e.date.slice(0,7)>=season&&e.date.slice(0,7)<endSeason();
const charges=(pid=null,m=null)=>activeEntries().filter(e=>e.kind==='charge'&&(!pid||e.player===pid)&&(m?e.date.startsWith(m):inSeason(e)));
const sum=(xs,key='cents')=>xs.reduce((s,e)=>s+e[key],0);
const openAmount=es=>es.reduce((s,e)=>s+e.cents-paid(e.id),0);
const options=(items,value,label,selected)=>items.map(i=>`<option value="${esc(value(i))}" ${String(value(i))===String(selected)?'selected':''}>${esc(label(i))}</option>`).join('');
const field=(label,html,cls='')=>`<div class="field ${cls}"><label>${label}</label>${html}</div>`;
const months=()=>{let d=new Date(season+'-01T12:00:00');return Array.from({length:12},()=>{let v=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;d.setMonth(d.getMonth()+1);return v})};
const labelOf=e=>{const m=/^Zahlung für (\d{4}-\d{2})$/.exec(e.label);return m?'Zahlung für '+monthLabel(m[1]):e.label};
const METHOD_LABELS={paypal:'PayPal',bar:'Bar',konto:'Überweisung'};
const payMethods=()=>Array.isArray(state.meta.payMethods)?state.meta.payMethods:[];
const methodField=(sel='')=>{const ms=payMethods();if(ms.length<2)return '';return field('Bezahlt per','<div class="segmented">'+ms.map((m,i)=>`<label><input type="radio" name="method" value="${m}" ${(sel?sel===m:!i)?'checked':''}><span>${METHOD_LABELS[m]}</span></label>`).join('')+'</div>')};
const kindLabel=k=>({charge:'Belastung',payment:'Zahlung',income:'Einnahme',expense:'Ausgabe',opening:'Anfangsbestand'})[k]||k;

// ---------- Icons ----------
const ICONS={
 copy:'<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M16 8V5.5A2.5 2.5 0 0 0 13.5 3h-8A2.5 2.5 0 0 0 3 5.5v8A2.5 2.5 0 0 0 5.5 16H8"/>',
 link:'<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
 play:'<path d="M8 5.5v13l10.5-6.5z"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8"/><path d="M12 17.2h.01"/>',
 tshirt:'<path d="M8.5 3 3 6l1.8 4L7 9v12h10V9l2.2 1L21 6l-5.5-3a3.5 3.5 0 0 1-7 0z"/>',
 jacket:'<path d="M9 3 5.5 4.5 3 20h3.2L7.5 12v9h9v-9l1.3 8H21L18.5 4.5 15 3"/><path d="M9 3l3 3.5L15 3M12 6.5V21"/>',
 pants:'<path d="M6.5 3h11l1.5 18h-5.2L12 10.5 10.2 21H5z"/><path d="M6.3 6.5h11.4"/>',
 chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
 book:'<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5V4.5M8 7h8M8 11h6"/>',
 home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/>',
 iosshare:'<path d="M12 3v12"/><path d="m8 7 4-4 4 4"/><path d="M7 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1"/>',heart:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',send:'<path d="M21 3 10 14"/><path d="M21 3l-7 18-4-7-7-4 18-7z"/>',
 football:'<circle cx="12" cy="12" r="9"/><path d="m12 7.5 4 2.9-1.5 4.7h-5L8 10.4z"/><path d="M12 3v4.5M16 10.4l4.3-1.4M14.5 15.1l2.6 3.7M9.5 15.1l-2.6 3.7M8 10.4 3.7 9"/>',
 kit:'<path d="M8 3 3.5 5.5 2 10l3.2 1.3L6 10v11h12V10l.8 1.3L22 10l-1.5-4.5L16 3c-.6 1.5-2.1 2.5-4 2.5S8.6 4.5 8 3z"/>',
 users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.4 3.5 5.2"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 wallet:'<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3"/><rect x="3.5" y="8" width="17" height="11.5" rx="2.5"/><circle cx="16" cy="13.8" r="1.2"/>',
 more:'<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
 clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
 chevron:'<path d="m9 6 6 6-6 6"/>',back:'<path d="m15 6-6 6 6 6"/>',
 search:'<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
 download:'<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
 upload:'<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>',
 lock:'<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
 printer:'<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14.5h10V21H7z"/>',
 edit:'<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/>',
 x:'<path d="M6 6l12 12M18 6 6 18"/>',
 check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
 sync:'<path d="M19.5 10A7.8 7.8 0 0 0 5.6 7.4L4 9.3"/><path d="M4 4.8v4.5h4.5"/><path d="M4.5 14a7.8 7.8 0 0 0 13.9 2.6l1.6-1.9"/><path d="M20 19.2v-4.5h-4.5"/>',
 arrowUp:'<path d="M12 19V5M6 11l6-6 6 6"/>',arrowDown:'<path d="M12 5v14M6 13l6 6 6-6"/>',
 beer:'<path d="M5 8h10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M15 10h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2M5 8a3 3 0 0 1 3-4 3 3 0 0 1 4.5.5A2.5 2.5 0 0 1 15 8"/>',
 whistle:'<rect x="6.5" y="3.5" width="11" height="16" rx="2" transform="rotate(12 12 11.5)"/>',
 alert:'<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4M12 17h0"/>',
 shield:'<path d="M12 3 5 6v5.5c0 4.4 3 7.8 7 9.5 4-1.7 7-5.1 7-9.5V6z"/>',
 bus:'<rect x="4" y="3.5" width="16" height="14" rx="3"/><path d="M4 11h16M8 21v-3.5M16 21v-3.5"/><circle cx="8" cy="14.5" r=".8"/><circle cx="16" cy="14.5" r=".8"/>',
 undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
 share:'<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>',
 flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
 down:'<path d="m7 10 5 5 5-5"/>'
};
// Symbole für den Strafenkatalog: Uicons by Flaticon (Auswahl, siehe vendor/uicons)
const CAT_ICONS=[["whistle", "Pfeife"], ["football", "Fußball"], ["goal-net", "Tor"], ["rectangle-vertical", "Karte"], ["shirt-running", "Trikot"], ["shirt", "Shirt"], ["socks", "Stutzen"], ["shoe-prints", "Schuhe"], ["running", "Laufen"], ["stopwatch", "Stoppuhr"], ["clock", "Uhr"], ["alarm-clock", "Wecker"], ["hourglass", "Sanduhr"], ["time-fast", "Zu spät"], ["calendar-xmark", "Abgesagt"], ["smartphone", "Handy"], ["phone-call", "Anruf"], ["comment-alt-dots", "Chat"], ["megaphone", "Megafon"], ["volume", "Laut"], ["microphone", "Mikro"], ["beer", "Bier"], ["beer-mug-empty", "Bierkrug"], ["glass-cheers", "Anstoßen"], ["drink-alt", "Getränk"], ["cocktail-alt", "Cocktail"], ["mug-hot", "Kaffee"], ["cup-straw", "Becher"], ["bottle-droplet", "Flasche"], ["water", "Wasser"], ["glass", "Glas"], ["pizza-slice", "Pizza"], ["hamburger-soda", "Essen"], ["ice-cream", "Eis"], ["cake-birthday", "Geburtstag"], ["party-horn", "Party"], ["gift", "Geschenk"], ["smoking", "Rauchen"], ["car-side", "Auto"], ["bus", "Bus"], ["bed", "Verschlafen"], ["door-open", "Tür"], ["sign-out-alt", "Gehen"], ["key", "Schlüssel"], ["ban", "Verbot"], ["cross", "Kreuz"], ["angry", "Wütend"], ["sad-tear", "Traurig"], ["heart-crack", "Herz"], ["flame", "Feuer"], ["bolt", "Blitz"], ["flag", "Fahne"], ["trophy", "Pokal"], ["medal", "Medaille"], ["ticket", "Ticket"], ["hand", "Hand"], ["hands-clapping", "Klatschen"], ["trash-xmark", "Müll"], ["user-slash", "Fehlt"], ["euro", "Euro"], ["coins", "Münzen"], ["receipt", "Beleg"], ["broom", "Besen"], ["umbrella", "Schirm"], ["snowflake", "Kälte"], ["sun", "Sonne"], ["moon", "Nacht"], ["camera", "Foto"], ["music", "Musik"], ["book", "Buch"], ["star", "Stern"], ["exclamation", "Achtung"], ["interrogation", "Frage"], ["triangle-warning", "Warnung"], ["dice", "Würfel"], ["bomb", "Bombe"], ["skull", "Totenkopf"], ["dizzy", "Schwindlig"]];
const CAT_HINTS=[[/gelb.?rot|rote? karte/i,'rectangle-vertical'],[/gelb|karte/i,'rectangle-vertical'],[/handy|telefon|klingel/i,'smartphone'],[/versp|zu sp|unpünkt|pünktlich/i,'time-fast'],[/verschlaf/i,'bed'],[/gegentor|tor\b|eigentor/i,'goal-net'],[/einwurf|ball|schuss|elfmeter/i,'football'],[/trikot|kleidung|outfit|schienbein|stutzen/i,'shirt-running'],[/schuh/i,'shoe-prints'],[/bier|beini|20er|runde|kiste/i,'beer'],[/getränk|wasser|cola|limo|saft/i,'drink-alt'],[/schnaps|kurzer|cocktail/i,'cocktail-alt'],[/kaffee/i,'mug-hot'],[/rauch|zigarette/i,'smoking'],[/geburtstag/i,'cake-birthday'],[/fehlen|abwesen|nicht da|abgesagt/i,'user-slash'],[/zaun|müll/i,'trash-xmark'],[/schiri|schiedsrichter|meckern|beleidig/i,'whistle'],[/auto|fahr/i,'car-side']];
const catIcon=c=>c?.icon||(CAT_HINTS.find(([r])=>r.test(c?.name||''))||[])[1]||(c?.unit==='Getränke'?'beer':'whistle');
// Farben für Katalogeinträge (leer = automatisch: Strafen orange, Getränke blau)
const CAT_COLORS=[['rot','Rot',4,75],['orange','Orange',24,85],['gelb','Gelb',45,90],['gruen','Grün',140,55],['tuerkis','Türkis',180,60],['blau','Blau',215,75],['lila','Lila',265,60],['pink','Pink',325,70],['grau','Grau',220,8]];
const catBadge=c=>{const k=CAT_COLORS.find(x=>x[0]===c?.color);return k?`badge-ico cc" style="--ch:${k[2]};--cs:${k[3]}%`:`badge-ico ${c?.unit==='Getränke'?'drink':'fine'}`};
const fi=n=>`<i class="fi fi-${esc(n)}" aria-hidden="true"></i>`;
const catByName=n=>state.catalog.find(c=>c.name===n);
const logoSrc=()=>typeof Theme!=='undefined'?Theme.logoUrl():'icons/logo.png';
const icon=(n,cls='')=>`<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||''}</svg>`;

// ---------- Grundgerüst ----------
const NAV=[['overview','home','Übersicht'],['players','users','Spieler'],['charge','plus','Erfassen'],['cash','wallet','Kasse'],['more','more','Mehr']];
const SIDE=[['overview','home','Übersicht'],['charge','plus','Erfassen'],['players','users','Spieler'],['cash','wallet','Kasse'],['recent','clock','Letzte Einträge'],['catalog','whistle','Strafenkatalog'],['funds','bus','Sonderkassen'],['report','file','Monatsbericht'],['stats','chart','Saison-Statistik'],['match','football','Spielergebnis'],['tally','beer','Strichliste'],['kit','kit','Kader & Größen'],['settings','settings','Verwaltung'],['help','help','Hilfe & Anleitungen']];
function shell(){
 $('#side').innerHTML=`<div class="brand"><img class="clublogo" src="${logoSrc()}" alt=""><div><b id="sideBrand">teamtaler</b><small id="sideTeam"></small></div></div><nav class="sidenav">${SIDE.map(([k,i,l])=>`<button data-view="${k}">${icon(i)}<span>${l}</span></button>`).join('')}</nav><div class="side-foot">${icon('shield')}<span id="sideNote">Daten nur auf diesem Gerät</span></div>`;
 $('#tabbar').innerHTML=NAV.map(([k,i,l])=>`<button data-view="${k}" class="${k==='charge'?'tab-main':''}" aria-label="${l}">${k==='charge'?`<span class="fab">${icon(i)}</span>`:icon(i)}<span>${l}</span></button>`).join('');
 $$('[data-view]').forEach(b=>b.onclick=()=>{if(b.dataset.view==='players')playerId=null;if(b.dataset.view==='funds')fundId=null;show(b.dataset.view)});
 $('#seasonSelect').onchange=e=>{season=e.target.value;render()};
 $('.top-team').insertAdjacentHTML('beforeend',icon('down','team-chev'));$('#topTeam').insertAdjacentHTML('afterend','<span id="topTitle" aria-hidden="true"></span>');$('#tabbar').insertAdjacentHTML('afterbegin','<span id="tabInk" aria-hidden="true"></span>');
 $('.top-team').onclick=()=>{if(teamList.length>1)teamSheet()};$('#side .brand').onclick=()=>{if(teamList.length>1)teamSheet()};
}
// Datumsfelder: Klick irgendwo ins Feld öffnet den Kalender (Chrome/Edge am PC öffnen ihn sonst nur über das kleine Symbol)
document.addEventListener('click',e=>{const i=e.target.closest?.('input[type=date],input[type=month]');if(!i||i.disabled||i.readOnly)return;try{i.showPicker()}catch{}});
function toast(text,error=false,undo=false){let t=$('#toast');if(t.showPopover){try{t.hidePopover()}catch{}try{t.showPopover()}catch{}}t.innerHTML=icon(error?'alert':'check')+`<span>${esc(text)}</span>`+(undo?`<button type="button" id="undoBtn">${icon('undo')}Rückgängig</button>`:'');t.className='show'+(error?' error':'')+(undo?' undo':'');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.className='',error?8000:undo?7000:3000);
 if(undo)$('#undoBtn').onclick=async()=>{t.className='';try{await Store.undo();syncFull();await load();render();toast('Rückgängig gemacht')}catch(e){toast(e.message,true)}}}
const pdfPrep=async()=>{await Store.pdfLib();return Theme.pdfLogo()};
const done=text=>{Motion.tap();toast(text,false,Store.canUndo())};
async function load(){state=await Store.load();try{drinkOk=new Set((await Store.getPrefs()).drinkOk||[])}catch{}}
let drinkOk=new Set();
const hasSync=()=>typeof Sync!=='undefined'&&Sync.enabled();
// Kürzel dieses Handys (nur mit Sync): steht an neuen Buchungen, damit man sieht, wer eingetragen hat
const myInitials=()=>{try{return localStorage.getItem('mk-initials')||''}catch{return ''}};
const byLabel=x=>x&&x!==myInitials()?x:'';
function initialsDialog(again=false){dialog(`<h2>${again?'Deine Initialen':'Wer trägt hier ein?'}</h2><p class="muted small">Deine Initialen stehen klein an jeder Buchung, die du einträgst. So seht ihr, wer was gebucht hat. Deine eigenen Einträge zeigt die App dir ohne Kürzel.</p>${field('Initialen',`<input name="ini" maxlength="3" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="z. B. DH" value="${esc(myInitials())}" required>`)}`,'Speichern',f=>{const v=String(f.get('ini')||'').replace(/[^A-Za-zÄÖÜäöüß]/g,'').slice(0,3).toUpperCase();if(!v){$('#formError').textContent='Bitte 1 bis 3 Buchstaben eingeben.';return null}try{localStorage.setItem('mk-initials',v)}catch{}closeSheet();render();toast('Gespeichert');return null})}
function askInitials(){try{if(!hasSync()||myInitials()||sessionStorage.getItem('mk-ini-asked')||$('#dialog').open)return;sessionStorage.setItem('mk-ini-asked','1')}catch{return}initialsDialog()}
async function post(action,data){if(hasSync()&&myInitials()&&data&&typeof data==='object')data={...data,by:myInitials()};const r=await Store.mutate(action,data);if(hasSync())Sync.queue({action,data});return r}
const syncFull=()=>{if(hasSync())Sync.queue({action:'__full'})};
async function save(action,data,button,again){if(button)button.disabled=true;try{await post(action,data);await load();if(!again)closeSheet();render();if(again)again();done('Gespeichert')}catch(e){const err=$('#formError');if(err)err.textContent=e.message;else toast(e.message,true)}finally{if(button)button.disabled=false}}
let settingsSec=null;
// Navigation mit Richtung, damit Seitenwechsel als Vor/Zurück-Bewegung erscheinen
let navLvl=0,pnBack=null;
const lvlOf=v=>(v==='players'&&playerId?1:['recent','catalog','funds','report','stats','match','tally','kit','settings','help'].includes(v)?1:0)+(v==='settings'&&settingsSec?1:0);
function nav(fn,lvl){const dir=lvl>navLvl?'forward':lvl<navLvl?'back':'fade';navLvl=lvl;Motion.go(()=>{fn();window.scrollTo(0,0)},dir)}
function showSec(k){if(k==='catalog')return show('catalog');nav(()=>{view='settings';settingsSec=k;render()},2)}
function show(v){if(v!==view)settingsSec=null;nav(()=>{view=v;render()},lvlOf(v))}
const parentOf=v=>['recent','catalog','funds','report','stats','match','tally','kit','settings','help'].includes(v)?'more':v;
const sideToggle=()=>$$('#side [data-view]').forEach(b=>{if(OPT_PAGES.some(x=>x[0]===b.dataset.view))b.hidden=!pageOn(b.dataset.view)});
function render(){sideToggle();
 $('#topTeam').textContent=state.meta.team;{const multi=teamList.length>1;for(const el of [$('.top-team'),$('#side .brand')]){el.classList.toggle('switchable',multi);if(multi){el.setAttribute('role','button');el.tabIndex=0;el.setAttribute('aria-label','Mannschaft wechseln')}else{el.removeAttribute('role');el.removeAttribute('tabindex');el.removeAttribute('aria-label')}}}$('#sideBrand').textContent=state.empty?'teamtaler':state.meta.team;$('#sideTeam').textContent=state.empty?'':'Mannschaftskasse';document.title=state.empty?'teamtaler':state.meta.team;$('#sideNote').textContent=hasSync()?'Cloud-Sync aktiv, verschlüsselt':'Daten nur auf diesem Gerät';
 const seasons=new Set([state.meta.season,season]);const start=state.meta.season.slice(5);state.entries.forEach(e=>{let y=+e.date.slice(0,4);if(e.date.slice(5,7)<start)y--;seasons.add(y+'-'+start)});
 $('#seasonSelect').innerHTML=options([...seasons].sort().reverse(),x=>x,x=>`${x.slice(0,4)}/${String(+x.slice(0,4)+1).slice(2)}`,season);
 $$('.sidenav [data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
 $$('#tabbar [data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===parentOf(view)));
 document.body.dataset.view=view;rlBadge();
 document.body.classList.toggle('demo',!!state.meta.demo);document.body.classList.toggle('landing',!!state.empty&&view==='overview');
 if(state.empty&&view==='overview')return welcomeView();
 if(state.empty&&!['more','settings','catalog','help'].includes(view))return setupFirstView();
 ({overview,charge:chargeView,funds:fundsView,recent:recentView,players:playersView,cash:cashView,report:reportView,stats:statsView,match:matchView,tally:tallyView,kit:kitView,settings:settingsView,catalog:catalogView,more:moreView,help:helpView}[view])();
 UI.after();
 Motion.counters(view+(view==='players'?playerId||'':'')+season);
 rlPublishSoon();
 if(state.meta.demo)$('#content').insertAdjacentHTML('afterbegin',`<div class="demobar"><span><b>Demo</b> mit erfundenen Beispieldaten</span><button class="textbtn" id="endDemo">Demo beenden</button></div>`),$('#endDemo').onclick=endDemo;
}
const head=(title,sub='',action='',back='')=>`<div class="pagehead">${back?`<button class="iconbtn back${back==='sub'?' sub':''}" id="backBtn" aria-label="Zurück">${icon('back')}</button>`:''}<div class="ph-text"><h1>${title}</h1>${sub?`<p>${sub}</p>`:''}</div>${action?`<div class="ph-actions">${action}</div>`:''}</div>`;
const empty=(text)=>`<div class="empty">${text}</div>`;
const notice=(text,kind='')=>`<div class="notice ${kind}">${icon(kind==='warn'?'alert':'shield')}<div>${text}</div></div>`;

// ---------- Sheets (Dialoge) ----------
function dialog(content,submit,handler,{danger=false,again=null}={}){
 // again: optional {label, run} – zweiter Knopf, der speichert und das Fenster für den nächsten Eintrag offen lässt
 $('#dialogContent').innerHTML=`<form id="modalForm" novalidate><div class="sheet-grip" tabindex="-1" autofocus></div>${content}<div id="formError" class="error-text" role="alert"></div><div class="sheet-actions"><button type="button" class="btn ghost" id="closeDialog">Abbrechen</button><button class="btn ${danger?'danger-solid':'primary'}" id="modalSubmit">${submit}</button></div>${again?`<button class="btn ghost sheet-again" id="modalAgain">${again.label}</button>`:''}</form>`;
 $('#closeDialog').onclick=closeSheet;
 $('#modalForm').onsubmit=e=>{e.preventDefault();if(!e.target.reportValidity())return;const r=handler(new FormData(e.target));const more=again&&e.submitter?.id==='modalAgain';if(r&&r.action)save(r.action,r.data,more?$('#modalAgain'):$('#modalSubmit'),more?()=>again.run(r):null)};
 const d=$('#dialog');if(!d.open)d.showModal();
}
let sheetT=null;
// Kleine UI-Bewegungen: schrumpfender Titel, gleitender Tab-Marker, gleitende Umschalter, Haken im Knopf
const UI=(()=>{const memo={};const mob=()=>!matchMedia('(min-width:900px)').matches;let h1=null,raf=0;
 const title=()=>{raf=0;const tb=$('.topbar'),t=$('#topTitle');if(!t)return;
  if(!h1||!h1.isConnected||!mob()){document.body.classList.remove('titled');return}
  const r=h1.getBoundingClientRect(),top=tb.getBoundingClientRect().bottom,p=Math.min(1,Math.max(0,(top-r.top)/(r.height||1)));
  h1.style.opacity=String(1-p*.9);h1.style.transform=p?`scale(${1-p*.08})`:'';document.body.classList.toggle('titled',p>.55)};
 addEventListener('scroll',()=>{document.body.classList.toggle('scrolled',scrollY>4);if(!raf)raf=requestAnimationFrame(title)},{passive:true});
 const ink=(anim=true)=>{const i=$('#tabInk'),b=$('#tabbar button.active');if(!i)return;
  if(!b||b.classList.contains('tab-main')){i.style.opacity='0';return}
  // Ziel = Mitte des Symbols, unabhängig vom Eindrück-Effekt beim Antippen (Skalierung um die Knopfmitte herausrechnen)
  const ic=b.querySelector('.ico'),br=b.getBoundingClientRect(),r=ic.getBoundingClientRect(),k=b.offsetWidth/(br.width||1),bx=br.left+br.width/2,by=br.top+br.height/2,cx=bx+(r.left+r.width/2-bx)*k,cy=by+(r.top+r.height/2-by)*k;
  // Ursprung des Markers ohne Verschiebung messen
  const old=i.style.transform,fresh=!anim||i.style.opacity!=='1';i.style.transition='none';i.style.transform='none';const o=i.getBoundingClientRect();i.style.transform=old;i.offsetWidth;
  if(!fresh)i.style.transition='';
  i.style.transform=`translate(${cx-o.left-o.width/2}px,${cy-o.top-o.height/2}px)`;i.style.opacity='1';
  i.offsetWidth;i.style.transition=''};
 const thumb=(seg,anim)=>{const l=seg.querySelector('input:checked')?.closest('label');let t=seg.querySelector(':scope>.segthumb');
  const key=seg.querySelector('input')?.name||'';
  if(!t){t=document.createElement('span');t.className='segthumb';t.setAttribute('aria-hidden','true');seg.prepend(t);anim=false;
   const m=memo[key];if(m&&l&&Date.now()-m.at<1500&&m.x!==l.offsetLeft){t.style.transition='none';t.style.width=m.w+'px';t.style.height=l.offsetHeight+'px';t.style.transform=`translate(${m.x}px,${l.offsetTop}px)`;t.style.opacity='1';t.offsetWidth;t.style.transition='';anim=true}}
  if(!l||!l.offsetWidth){t.style.opacity='0';return}
  if(!anim)t.style.transition='none';
  t.style.width=l.offsetWidth+'px';t.style.height=l.offsetHeight+'px';t.style.transform=`translate(${l.offsetLeft}px,${l.offsetTop}px)`;t.style.opacity='1';
  memo[key]={x:l.offsetLeft,w:l.offsetWidth,at:anim?Date.now():0};
  t.offsetWidth;t.style.transition=''};
 const thumbs=(anim=true)=>document.querySelectorAll('.segmented').forEach(g=>{g.classList.add('has-thumb');thumb(g,anim)});
 document.addEventListener('change',e=>{const g=e.target.closest&&e.target.closest('.segmented');if(!g)return;const m=memo[e.target.name];if(m)m.at=Date.now();g.classList.add('has-thumb');setTimeout(()=>{if(g.isConnected)thumb(g,true)})},true);
 let q=0;const later=()=>{if(!q)q=requestAnimationFrame(()=>{q=0;thumbs()})};
 for(const id of ['content','dialogContent'])new MutationObserver(later).observe(document.getElementById(id),{childList:true,subtree:true});
 addEventListener('resize',()=>{thumbs(false);ink(false)});
 if(window.ResizeObserver)new ResizeObserver(()=>ink(false)).observe(document.getElementById('tabbar'));
 const after=()=>{h1=$('#content .pagehead h1');const t=$('#topTitle');if(t)t.textContent=h1?h1.textContent:'';document.body.classList.remove('titled');title();ink();thumbs()};
 const ok=sel=>{const b=$(sel);if(!b||Motion.calm())return;b.style.setProperty('--okc',getComputedStyle(b).color);b.insertAdjacentHTML('beforeend','<svg class="okmark" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>');b.classList.add('okflash');setTimeout(()=>{b.classList.remove('okflash');b.querySelector('.okmark')?.remove();b.style.removeProperty('--okc')},950)};
 return {after,ok,ink}})();
// Fenster mit dem Finger nach unten wegziehen (nur Handy-Ansicht)
(()=>{const c=document.getElementById('dialogContent'),d=document.getElementById('dialog');let y0=null,dy=0,on=false,t0=0;
 const mobile=()=>!matchMedia('(min-width:900px)').matches;
 c.addEventListener('touchstart',e=>{if(!mobile()||e.touches.length>1||c.scrollTop>0||e.target.closest('textarea,select,input[type=range],.chips,.tiles,.qtylist,.tallylist'))return;y0=e.touches[0].clientY;t0=Date.now();dy=0;on=false},{passive:true});
 c.addEventListener('touchmove',e=>{if(y0==null)return;dy=e.touches[0].clientY-y0;
  if(!on){if(dy>10&&c.scrollTop<=0){on=true;c.style.transition='none';c.style.animation='none'}else if(dy<-6){y0=null;return}else return}
  e.preventDefault();const t=dy<0?dy*.2:dy;c.style.transform=`translateY(${t}px)`;d.style.setProperty('--sheet-drag',Math.max(0,1-dy/500))},{passive:false});
 const end=()=>{if(y0==null)return;y0=null;if(!on)return;on=false;const v=dy/Math.max(1,Date.now()-t0);
  if(dy>110||v>.7){c.style.transition='transform .15s cubic-bezier(.4,0,1,1)';c.style.transform='translateY(100%)';Motion.tap();setTimeout(()=>{d.close();c.style.transition='';c.style.transform='';c.style.animation='';d.style.removeProperty('--sheet-drag')},150)}
  else{c.style.transition='transform .3s cubic-bezier(.2,.9,.25,1.15)';c.style.transform='';d.style.removeProperty('--sheet-drag');setTimeout(()=>{c.style.transition='';c.style.animation=''},300)}};
 c.addEventListener('touchend',end);c.addEventListener('touchcancel',end);
})();
// Vom linken Rand zurückwischen, wenn es einen Zurück-Knopf gibt
(()=>{const m=document.getElementById('content');let x0=null,y0=0,dx=0,on=false,t0=0;
 document.addEventListener('touchstart',e=>{const t=e.touches[0];if(e.touches.length>1||t.clientX>24||$('#dialog').open||!$('#backBtn')||matchMedia('(min-width:900px)').matches)return;x0=t.clientX;y0=t.clientY;dx=0;on=false;t0=Date.now()},{passive:true});
 document.addEventListener('touchmove',e=>{if(x0==null)return;const t=e.touches[0];dx=t.clientX-x0;const dy=t.clientY-y0;
  if(!on){if(Math.abs(dy)>Math.abs(dx)+4){x0=null;return}if(dx>10){on=true;m.style.transition='none';document.body.classList.add('swiping')}else return}
  e.preventDefault();m.style.transform=`translateX(${Math.max(0,dx)}px)`;m.style.opacity=String(Math.max(.4,1-dx/(innerWidth*1.4)))},{passive:false});
 const end=()=>{if(x0==null)return;x0=null;if(!on)return;on=false;const v=dx/Math.max(1,Date.now()-t0),go=dx>innerWidth*.33||v>.6;
  m.style.transition='transform .16s cubic-bezier(.2,.8,.3,1),opacity .16s';
  if(go){m.style.transform='translateX(100%)';m.style.opacity='0';Motion.tap();setTimeout(()=>{Motion.skip=true;$('#backBtn')?.click();Motion.skip=false;m.style.transition='none';m.style.transform='translateX(-18px)';m.style.opacity='0';requestAnimationFrame(()=>{m.style.transition='transform .18s cubic-bezier(.2,.8,.3,1),opacity .18s';m.style.transform='';m.style.opacity='';setTimeout(()=>{m.style.transition='';document.body.classList.remove('swiping')},200)})},160)}
  else{m.style.transform='';m.style.opacity='';setTimeout(()=>{m.style.transition='';document.body.classList.remove('swiping')},240)}};
 document.addEventListener('touchend',end);document.addEventListener('touchcancel',end);
})();
function closeSheet(){const d=$('#dialog');if(!d.open)return;if(Motion.calm()){d.close();return}d.classList.add('closing');clearTimeout(sheetT);sheetT=setTimeout(()=>{d.classList.remove('closing');d.close()},150)}
// Klick neben das Fenster schließt es (nur wenn auch der Druck dort begann, damit Markieren im Feld nichts schließt)
(()=>{const d=document.getElementById('dialog');let downOut=false;d.addEventListener('pointerdown',e=>{downOut=e.target===d});d.addEventListener('click',e=>{if(downOut&&e.target===d)closeSheet();downOut=false})})();
new MutationObserver(()=>{const d=$('#dialog');if(d&&d.classList.contains('closing')){clearTimeout(sheetT);d.classList.remove('closing')}}).observe(document.getElementById('dialogContent'),{childList:true});
$('#dialog')?.addEventListener('click',e=>{if(e.target.id==='dialog')closeSheet()});

// ---------- Willkommen / Import ----------
function welcomeView(){
 const shot=(n,t)=>`<figure><img src="icons/welcome-${n}.webp" alt="${t}" loading="lazy" width="540" height="1080"><figcaption>${t}</figcaption></figure>`;
 $('#content').innerHTML=`<div class="welcome landing"><img class="clublogo big" src="${logoSrc()}" alt="teamtaler"><p class="brandword">teamtaler</p><h1>Die Mannschaftskasse, die einfach funktioniert.</h1>
 <p class="welcome-lead">Strafen, Getränke und Beiträge in Sekunden erfassen. Sehen, wer noch zahlen muss, und direkt per WhatsApp erinnern.</p>
 <div class="trust"><span>${icon('check')}Kostenlos</span><span>${icon('check')}Ohne Anmeldung</span><span>${icon('check')}Daten auf deinem Gerät</span><span>${icon('check')}Handy, Tablet und PC</span></div>
 <div class="shots">${shot(1,'Alles auf einen Blick')}${shot(2,'In Sekunden gebucht')}${shot(3,'Jedes Spielerkonto')}</div>
 <figure class="pcshot"><div class="pcframe"><img src="icons/welcome-pc.webp" alt="teamtaler am PC" loading="lazy" width="1100" height="687"></div><figcaption>Genauso am PC und Tablet, einfach im Browser</figcaption></figure>
 <div class="landing-cta"><button class="btn primary big" id="welcomeNew">${icon('plus')}Jetzt starten</button>
 <label class="btn big" for="welcomeFile">${icon('upload')}Bestehende Daten übernehmen<input type="file" id="welcomeFile" accept=".xlsx,.csv,.json,.sqlite,application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>
 <p class="small muted">Excel- oder CSV-Tabelle, oder eine teamtaler-Sicherung.</p>${typeof Sync!=='undefined'?`<button class="btn big" id="welcomeSync">${icon('lock')}Ich habe einen Sync-Code</button><p class="small muted">Für den zweiten Kassenwart: Code oder Einladung vom anderen Handy, dann ist alles da. ${soGehts('sync')}</p>`:''}</div>
 <p class="welcome-demo"><button class="textbtn" id="welcomeDemo">Erst mal mit Beispieldaten ansehen</button></p><p class="welcome-demo">${soGehts('setup')}</p></div>`;
 {const sh=$('.shots'),mid=sh&&sh.children[1];if(mid&&sh.scrollWidth>sh.clientWidth){const c=()=>{const m=mid.getBoundingClientRect(),r=sh.getBoundingClientRect();sh.scrollLeft+=(m.left+m.width/2)-(r.left+r.width/2)};c();requestAnimationFrame(c)}}
 $('#welcomeNew').onclick=setupWizard;if($('#welcomeSync'))$('#welcomeSync').onclick=()=>joinDialog('');$('#welcomeDemo').onclick=startDemo;$('#welcomeFile').onchange=e=>importFile(e.target.files[0]);
}
// ---------- Installieren-Hinweis (einmal, nach dem Einrichten) ----------
let installEvt=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;if(view==='overview'&&!state?.empty)render()});
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
// iPhone/iPad im Browser: Die App auf dem Home-Bildschirm hat dort einen eigenen Speicher.
const iosBrowser=()=>(/iP(hone|ad|od)/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1))&&!standalone();
// Sync-Code in Adresse und Start-Adresse legen, damit „Zum Home-Bildschirm“ ihn mitnimmt
function carrySync(){if(typeof Sync==='undefined'||!iosBrowser())return;try{if(Sync.enabled()){const c=Sync.code();history.replaceState(null,'',location.pathname+'#sync='+c);Theme.setStart('#sync='+c)}else{Theme.setStart('')}}catch{}}
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function installPanel(){
 if(standalone()||state.empty||state.meta.demo||localStorage.getItem('mk-install-hint'))return '';
 if(!isIOS()&&!installEvt)return '';
 const how=isIOS()?`Tippe in Safari auf ${icon('iosshare')} <b>Teilen</b> und dann auf <b>Zum Home-Bildschirm</b>.`:'Ein Tipp genügt, dann startet teamtaler wie eine App vom Home-Bildschirm.';
 return `<section class="panel installhint"><button class="iconbtn close" id="installClose" aria-label="Hinweis ausblenden">${icon('x')}</button><img class="clublogo sm" src="icons/apple-touch-icon.png" alt=""><div><b>teamtaler auf den Home-Bildschirm</b><p class="muted small">${how} Dann öffnet sie sich im Vollbild und funktioniert auch offline.</p>${installEvt&&!isIOS()?'<button class="btn primary small" id="installNow">Installieren</button>':''}</div></section>`;
}
function bindInstall(){
 const hide=()=>{localStorage.setItem('mk-install-hint','1');const p=$('.installhint');if(p){p.classList.add('leaving');setTimeout(()=>p.remove(),220)}};
 if($('#installClose'))$('#installClose').onclick=hide;
 if($('#installNow'))$('#installNow').onclick=async()=>{try{installEvt.prompt();const r=await installEvt.userChoice;installEvt=null;if(r.outcome==='accepted')hide()}catch{}};
}

// Demo: erfundene Beispielmannschaft, nur auf diesem Gerät, mit „Demo beenden“ wieder weg
async function startDemo(){
 const btn=$('#welcomeDemo');if(btn)btn.disabled=true;
 try{
  const t0=Store.demoBegin(),M=(a,b)=>Store.mutate(a,b);let seed=7;const rnd=()=>(seed=(seed*9301+49297)%233280)/233280,pick=xs=>xs[Math.floor(rnd()*xs.length)];
  const now=new Date(),y=now.getMonth()+1>=7?now.getFullYear():now.getFullYear()-1,iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  await M('setup',{team:'teamtaler united',season:y+'-07',starter:true});
  for(const n of ['Jonas Becker','Lukas Wagner','Tim Hoffmann','Niklas Schulz','Felix Koch','Leon Richter','Paul Klein','Ben Wolf','Elias Neumann','Moritz Schwarz','Jan Zimmermann','David Krüger'])await M('player',{name:n});
  let v=await Store.load();const ids=v.players.map(p=>p.id),cats=v.catalog;
  const start=new Date(now.getFullYear(),now.getMonth()-2,1);
  await M('cash',{kind:'opening',date:iso(start),amount:'80,00',label:'Anfangsbestand'});
  for(let d=new Date(start);d<=now;d.setDate(d.getDate()+1)){
   const wd=d.getDay();if(![2,4,0].includes(wd))continue;const n=1+Math.floor(rnd()*3),who=[...new Set(Array.from({length:n},()=>pick(ids)))],c=pick(cats);
   await M('charge',{date:iso(d),players:who,catalog:c.id,quantity:c.unit==='Getränke'?1+Math.floor(rnd()*3):1,context:wd===0?'Spiel':'Training',note:''});
  }
  v=await Store.load();const thisMonth=iso(now).slice(0,7);
  for(const pid of ids){for(const m of [...new Set(v.entries.filter(e=>e.kind==='charge'&&e.player===pid&&e.date.slice(0,7)<thisMonth).map(e=>e.date.slice(0,7)))]){
   if(rnd()<.25)continue;const open=v.entries.filter(e=>e.kind==='charge'&&!e.cancelled&&e.player===pid&&e.date.startsWith(m)).reduce((s,e)=>s+e.cents,0);if(!open)continue;
   const pd=new Date(m+'-01T12:00:00');pd.setMonth(pd.getMonth()+1);pd.setDate(2+Math.floor(rnd()*5));if(pd>now)continue;
   await M('payment',{date:iso(pd),month:m,player:pid,amount:(open/100).toFixed(2).replace('.',','),note:''});
  }}
  const ex=new Date(now.getFullYear(),now.getMonth()-1,15);await M('cash',{kind:'expense',date:iso(ex),amount:'42,50',label:'Getränke für die Kabine'});
  await Store.demoFinish(t0);await load();season=state.meta.season;playerId=null;view='overview';render();window.scrollTo(0,0);toast('Beispieldaten geladen. Oben kannst du die Demo jederzeit beenden.');
 }catch(e){toast(e.message,true);if(btn)btn.disabled=false}
}
function endDemo(){
 dialog(`<h2>Demo beenden?</h2><p class="muted">Alle Beispieldaten werden von diesem Gerät gelöscht. Danach richtest du deine eigene Mannschaft ein.</p>`,'Demo beenden',()=>({}),{danger:true});
 $('#modalForm').onsubmit=async e=>{e.preventDefault();try{await Store.demoEnd();await load();season=state.meta.season;playerId=null;view='overview';closeSheet();render();window.scrollTo(0,0);toast('Demo beendet')}catch(err){$('#formError').textContent=err.message}};
}
// Vor dem Einrichten: andere Ansichten verweisen auf den Assistenten statt leer zu sein
function setupFirstView(){
 const t=(SIDE.find(x=>x[0]===view)||[])[2]||'teamtaler';
 $('#content').innerHTML=head(esc(t))+`<section class="panel setupfirst"><img class="clublogo big" src="${logoSrc()}" alt=""><h2>Zuerst die Mannschaft einrichten</h2><p class="muted">Name, Saison und auf Wunsch ein Beispiel-Strafenkatalog. Das dauert etwa eine Minute, danach ist alles hier nutzbar.</p><div class="btnrow"><button class="btn primary" id="sfSetup">${icon('plus')}Jetzt einrichten</button><button class="btn" id="sfImport">${icon('upload')}Bestehende Daten übernehmen</button></div></section>`;
 $('#sfSetup').onclick=setupWizard;$('#sfImport').onclick=()=>show('overview');
}
// Farbauswahl: teamtaler und Vereinsfarbe als Kacheln, darunter die Farbtafel als Farbstreifen (Material)
function paletteField(label){
  const cur=Theme.find(Theme.get().palette).key,radio=p=>`<input type="radio" name="palette" value="${p.key}" ${cur===p.key?'checked':''}>`;
  const main=Theme.PALETTES.filter(p=>!p.hex),more=Theme.PALETTES.filter(p=>p.hex),sel=more.find(p=>p.key===cur);
  return `<div class="field"><label>${label}</label><div class="palettes">${main.map(p=>{const t=Theme.tokens(p,false);return `<label class="palette">${radio(p)}<i style="background:${Theme.swatch(p)};--dot:${t['--brand']}"></i><span>${p.name}</span></label>`}).join('')}</div>
  <div class="swatchhead"><span>Farbtafel</span><b id="swatchName">${sel?esc(sel.name):''}</b></div>
  <div class="swatches">${more.map(p=>`<label class="swatch" title="${p.name}" style="--c:${p.hex}">${radio(p)}<span>${p.name}</span></label>`).join('')}</div></div>`;
}
function paletteName(v){const n=$('#swatchName');if(n){const p=Theme.find(v);n.textContent=p.hex?p.name:''}}
function setupWizard(){
 const d=new Date(),y=d.getMonth()+1>=7?d.getFullYear():d.getFullYear()-1;let logo=null;
 dialog(`<h2>Neue Mannschaft einrichten</h2>${field('Name der Mannschaft',`<input name="team" required maxlength="100" placeholder="z. B. FC Musterstadt II" autocomplete="off">`)}${field('Beginn der Saison',`<input type="month" name="season" required value="${y}-07">`)}
 <div class="field"><label>Logo (optional)</label><div class="logo-edit"><img class="clublogo" id="wizLogo" src="${logoSrc()}" alt=""><label class="btn">${icon('upload')}Logo auswählen<input type="file" id="wizLogoFile" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" hidden></label></div></div>
 ${paletteField('Farbe')}
 <label class="checkline"><input type="checkbox" name="starter" checked><span>Beispiel-Strafenkatalog anlegen (z. B. Zu spät, Training verpasst, Getränk). Lässt sich danach frei ändern.</span></label>`,
 'Los geht’s',f=>{(async()=>{const btn=$('#modalSubmit');btn.disabled=true;try{await post('setup',{team:f.get('team'),season:f.get('season'),starter:!!f.get('starter')});await Theme.set({palette:f.get('palette')||Theme.get().palette,...(logo?{logo}:{})});await load();season=state.meta.season;closeSheet();Motion.go(()=>{view='players';render();window.scrollTo(0,0)});toast('Mannschaft angelegt. Jetzt die Spieler hinzufügen.')}catch(err){$('#formError').textContent=err.message;btn.disabled=false}})();return null});
 $$('#modalForm input[name=palette]').forEach(i=>i.onchange=()=>{paletteName(i.value);Theme.set({palette:i.value})});
 $('#wizLogoFile').onchange=async e=>{try{logo=await Theme.readLogo(e.target.files[0]);$('#wizLogo').src=logo}catch(err){$('#formError').textContent=err.message}};
}
async function importFile(f){
 if(!f)return toast('Bitte zuerst eine Datei auswählen.',true);
 if(/\.(xlsx|csv|txt)$/i.test(f.name)||/sheet|csv/.test(f.type))return Importer.open(f);
 let d;try{d=await Store.readBackupFile(f)}catch(err){return toast(err.message,true)}
 const s=Store.summarize(d);
 dialog(`<h2>Daten übernehmen?</h2><div class="summary-box"><b>${esc(s.team)}</b><span>${s.players} Spieler · ${s.catalog} Katalogeinträge · ${s.entries} Buchungen</span></div>${state.empty?'':'<p class="muted">Der aktuelle Datenstand auf diesem Gerät wird ersetzt. Er bleibt vorher unter „Verwaltung › Automatische Sicherungen“ erhalten.</p>'}`,'Übernehmen',()=>({}));
 $('#modalForm').onsubmit=async e=>{e.preventDefault();const btn=$('#modalSubmit');btn.disabled=true;try{await Store.restore(d);syncFull();await Theme.init();await load();season=state.meta.season;playerId=null;view='overview';closeSheet();render();toast('Daten übernommen')}catch(err){$('#formError').textContent=err.message;btn.disabled=false}};
}

// ---------- Übersicht ----------
function upcomingBirthdays(days=30){
 const t=new Date(today()+'T12:00:00');
 return state.players.filter(p=>p.active&&p.birthday).map(p=>{const b=new Date(p.birthday+'T12:00:00');let n=new Date(t.getFullYear(),b.getMonth(),b.getDate(),12);if(n<t)n=new Date(t.getFullYear()+1,b.getMonth(),b.getDate(),12);return {p,date:n,inDays:Math.round((n-t)/864e5),turns:n.getFullYear()-b.getFullYear()}}).filter(x=>x.inDays<=days).sort((a,b)=>a.inDays-b.inDays);
}
function birthdayPanel(){
 const list=upcomingBirthdays();if(!list.length)return '';
 const when=x=>x.inDays===0?'Heute':x.inDays===1?'Morgen':`in ${x.inDays} Tagen`;
 return `<section class="panel"><div class="panel-head"><h2>Nächste Geburtstage</h2><span class="muted small">30 Tage</span></div><div class="list">${list.slice(0,6).map(x=>`<button class="row account" data-id="${x.p.id}"><span class="badge-ico bday">${fi('cake-birthday')}</span><span class="row-main"><b>${esc(x.p.name)}</b><small>${x.date.toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'long'})} · wird ${x.turns}</small></span><span class="amount ${x.inDays===0?'warn':''}">${when(x)}</span></button>`).join('')}</div></section>`;
}
// ---------- Mehrere Mannschaften ----------
let teamList=[];
async function loadTeams(){try{teamList=await Store.teams()}catch{teamList=[]}}
async function teamSheet(){
 await loadTeams();
 dialog(`<h2>Mannschaft wechseln</h2><div class="list">${teamList.map(t=>`<button type="button" class="row teamrow" data-team="${esc(t.id)}"><img class="clublogo" src="${esc(t.logo||'icons/logo.png')}" alt=""><span class="row-main"><b>${esc(t.team)}</b><small>${t.setup?`${t.players} Spieler`:'noch nicht eingerichtet'}</small></span>${t.active?icon('check','chev'):''}</button>`).join('')}</div>
  <button type="button" class="btn wide" id="addTeam">${icon('plus')}Mannschaft hinzufügen</button><p class="muted small">Jede Mannschaft hat eigene Spieler, Strafen, Kasse, Sicherungen und einen eigenen Sync-Code.</p>`,'Fertig',()=>{closeSheet();return null});
 $$('.teamrow').forEach(b=>b.onclick=()=>{const id=b.dataset.team;if(id===Store.currentTeam())return closeSheet();Store.switchTeam(id);location.reload()});
 $('#addTeam').onclick=addTeam;
}
async function addTeam(){try{await Store.addTeam();sessionStorage.setItem('mk-newteam','1');location.reload()}catch(e){toast(e.message,true)}}
function removeTeamDialog(){
 dialog(`<h2>„${esc(state.meta.team)}“ entfernen?</h2><p class="muted">Spieler, Buchungen und Sicherungen dieser Mannschaft werden von diesem Gerät gelöscht. Andere Mannschaften bleiben unverändert${hasSync()?', die Kopie in der Cloud bleibt erhalten':''}.</p><button type="button" class="btn" id="rmBackup">${icon('download')}Vorher Sicherung herunterladen</button>`,'Entfernen',()=>null,{danger:true});
 $('#rmBackup').onclick=downloadBackup;
 $('#modalForm').onsubmit=async e=>{e.preventDefault();try{await Store.removeTeam(Store.currentTeam());location.reload()}catch(err){$('#formError').textContent=err.message}};
}
function teamsPanel(){
 const extra=!!Store.currentTeam();
 return `<section class="panel" id="teamsPanel"><div class="panel-head"><h2>Weitere Mannschaften</h2></div><p class="muted small">Kassenwart für mehrere Teams? Jede Mannschaft bekommt ihre eigene Kasse.${teamList.length>1?' Gewechselt wird oben über den Mannschaftsnamen.':''}</p><div class="btnrow">${teamList.length>1?`<button class="btn" id="teamSwitch">Mannschaft wechseln</button>`:''}<button class="btn" id="teamAdd">${icon('plus')}Mannschaft hinzufügen</button></div>${extra?`<button class="textbtn danger" id="teamRemove">Diese Mannschaft von diesem Gerät entfernen</button>`:''}</section>`;
}
// Erste Schritte: Checkliste auf der Übersicht, bis alles erledigt oder ausgeblendet ist
const START_STEPS=()=>[
 ['players','users','Spieler anlegen','Einzeln oder als Liste, z. B. aus der WhatsApp-Gruppe',state.players.length>0],
 ['catalog','whistle','Strafen und Getränke festlegen','Preise und Bezeichnungen wie in eurem Strafenkatalog',state.catalog.length>0],
 ['paypal','send','PayPal-Link eintragen','Erscheint in jeder Zahlungserinnerung',!!state.meta.paypal],
 ['charge','plus','Erste Strafe buchen','Über den Plus-Knopf unten',state.entries.some(e=>e.kind==='charge')],
 ['backup','shield','Daten sichern','Sicherungsdatei speichern oder Cloud-Sync einschalten',!!state.lastExport||hasSync()]];
const startHidden=()=>!!(state.meta.marks&&state.meta.marks.start);
function startPanel(){
 if(startHidden()||state.meta.demo)return '';const steps=START_STEPS(),n=steps.filter(s=>s[4]).length;if(n===steps.length)return '';
 return `<section class="panel startpanel"><div class="panel-head"><h2>Erste Schritte</h2><button class="textbtn" id="startHide">Ausblenden</button></div><p class="muted small">${n} von ${steps.length} erledigt</p><div class="bulkprog"><div style="width:${Math.round(n/steps.length*100)}%"></div></div><div class="list">${steps.map(([k,i,t,sub,ok])=>`<button class="row startstep ${ok?'done':''}" data-step="${k}" ${ok?'disabled':''}><span class="badge-ico">${icon(ok?'check':i)}</span><span class="row-main"><b>${t}</b><small>${ok?'Erledigt':sub}</small></span>${ok?'':icon('chevron','chev')}</button>`).join('')}</div></section>`;
}
function bindStartPanel(){
 if(!$('#startHide'))return;
 $('#startHide').onclick=async()=>{try{await post('mark',{key:'start',add:'hidden'});await load();render();done('Ausgeblendet')}catch(e){toast(e.message,true)}};
 const sec=k=>{showSec(k)};
 const go={players:()=>{playerId=null;show('players')},catalog:()=>sec('catalog'),paypal:()=>sec('team'),charge:()=>show('charge'),backup:()=>sec('backup')};
 $$('[data-step]').forEach(b=>b.onclick=()=>go[b.dataset.step]());
}
function overview(){
 const es=charges(),remaining=openAmount(es),payments=activeEntries().filter(e=>e.kind==='payment'&&!e.transfer&&inSeason(e));
 const cash=activeEntries().filter(e=>!e.transfer&&['opening','income','expense','payment'].includes(e.kind));const balance=cash.reduce((s,e)=>s+(e.kind==='expense'?-e.cents:e.cents),0),hasOpening=cash.some(e=>e.kind==='opening');
 const debtors=state.players.map(p=>({...p,open:openAmount(es.filter(e=>e.player===p.id))})).filter(p=>p.open>0).sort((a,b)=>b.open-a.open);
 const recent=state.entries.filter(inSeason).slice(0,6);
 $('#content').innerHTML=head('Übersicht',hasSync()?`<span id="syncState">${syncStateText()}</span>`:'',`${hasSync()?`<button class="btn syncbtn" id="syncBtn" aria-label="Jetzt synchronisieren">${icon('sync')}<span>Sync</span></button>`:''}<button class="btn primary desk-only" id="newCharge">${icon('plus')}Erfassen</button>`)+
 `<section class="hero"><div class="hero-label">Kassenstand</div><div class="hero-value">${eur(balance)}</div><div class="hero-sub">${hasOpening?'Über alle Saisons':'Ohne Anfangsbestand'}</div>
  <div class="hero-stats"><div><span>Eingezahlt</span><b>${eur(sum(payments))}</b></div><div><span>Noch offen</span><b>${eur(remaining)}</b></div></div></section>`+
 rlInboxPanel()+installPanel()+startPanel()+(backupDue()&&!startPanel()?notice(`${state.lastExport?'Deine letzte Sicherung ist über 30 Tage alt.':'Du hast noch keine Sicherung gespeichert.'} Die Daten liegen nur auf diesem Gerät. <button class="textbtn" id="quickBackup">Jetzt sichern</button>`,'warn'):'')+
 (!hasOpening?notice('Für den echten Kassenbestand fehlt noch der Anfangsbestand. <button class="textbtn" id="setOpening">Anfangsbestand eintragen</button>'):'')+
 birthdayPanel()+`<div class="cols"><section class="panel"><div class="panel-head"><h2>Wer muss noch zahlen?</h2><button class="textbtn" id="allPlayers">Alle</button></div>${debtors.length?`<div class="bulkrow"><button class="btn primary" id="bulkRemind">${icon('send')}Alle erinnern (${debtors.length})</button><button class="btn" id="debtImg">${icon('share')}Als PDF</button></div>`:''}
  <div class="list">${debtors.slice(0,8).map(p=>`<button class="row account" data-id="${p.id}">${avatar(p.name,p.photo||photoOf(p.id))}<span class="row-main"><b>${esc(p.name)}</b></span><span class="amount warn">${eur(p.open)}</span>${icon('chevron','chev')}</button>`).join('')||empty('Alles ausgeglichen. Niemand hat etwas offen.')}</div></section>
 <section class="panel"><div class="panel-head"><h2>Zuletzt erfasst</h2><button class="textbtn" id="goRecent">Alle</button></div><div class="list">${recent.map(entryRow).join('')||empty('Noch keine Buchungen.')}</div></section></div>
 <button class="report-link" id="goClose">${icon('flag')}<span><b>Monatsabschluss</b><small>Prüfen, erinnern, Bericht teilen, sichern</small></span>${icon('chevron','chev')}</button>`;
 if($('#bulkRemind'))$('#bulkRemind').onclick=()=>bulkRemind();if($('#debtImg'))$('#debtImg').onclick=()=>debtorPdf(debtors);$('#newCharge').onclick=()=>show('charge');if($('#syncBtn'))$('#syncBtn').onclick=syncTap;$('#allPlayers').onclick=()=>{playerId=null;show('players')};$('#goClose').onclick=()=>closeMonthDialog();$('#goRecent').onclick=()=>show('recent');
 if($('#setOpening'))$('#setOpening').onclick=()=>{show('cash');cashDialog('opening')};if($('#quickBackup'))$('#quickBackup').onclick=downloadBackup;bindStartPanel();bindInstall();rlBindInbox();
 $$('.account').forEach(b=>b.onclick=()=>{playerId=+b.dataset.id;show('players')});bindEntries();
}

// ---------- Buchungszeilen ----------
function entryRow(e,{account=false}={}){
 const isCharge=e.kind==='charge',drink=e.category==='Getränke',neg=e.kind==='expense',inflow=['payment','income','opening'].includes(e.kind);
 const ic=isCharge?(drink?'beer':'whistle'):(neg?'arrowUp':'arrowDown');
 const title=isCharge?(account?e.label:name(e.player)||e.label):(e.kind==='payment'&&!account?name(e.player):labelOf(e));
 const sub=[isCharge?(account?'':e.label):(e.transfer?'Übertrag':kindLabel(e.kind))+(e.method?' per '+(METHOD_LABELS[e.method]||e.method):''),shortDate(e.date),isCharge&&e.quantity>1?e.quantity+'×':'',byLabel(e.by)].filter(Boolean).join(' · ');
 const open=account&&isCharge&&!e.cancelled?e.cents-paid(e.id):null;
 return `<button class="row entry ${e.cancelled?'cancelled':''}" data-entry="${e.id}">${(()=>{const c=isCharge?(catByName(e.label)||{name:e.label,unit:drink?'Getränke':'fix'}):null;return `<span class="${isCharge?catBadge(c):'badge-ico '+(neg?'out':'in')}">${isCharge?fi(catIcon(c)):icon(ic)}</span>`})()}<span class="row-main"><b>${esc(title)}</b><small>${esc(sub)}${e.cancelled?' · storniert'+(byLabel(e.cancelledBy)?' von '+esc(e.cancelledBy):''):''}</small></span><span class="amount ${neg?'neg':inflow?'pos':''}">${neg?'−':inflow?'+':''}${eur(e.cents)}${open!==null?`<small>${open?'offen '+eur(open):'bezahlt'}</small>`:''}</span></button>`;
}
function bindEntries(){$$('[data-entry]').forEach(b=>b.onclick=()=>entrySheet(state.entries.find(e=>e.id===+b.dataset.entry)))}
function entrySheet(e){
 const rows=[['Art',e.cancelled?'Storniert':kindLabel(e.kind)],['Datum',dateLabel(e.date)],e.player?['Spieler',name(e.player)]:null,['Buchung',labelOf(e)],e.kind==='charge'?['Anzahl',e.quantity]:null,['Betrag',eur(e.cents)],e.kind==='charge'&&!e.cancelled?['Davon bezahlt',eur(paid(e.id))]:null,e.method?['Bezahlt per',METHOD_LABELS[e.method]||e.method]:null,e.note?['Notiz',e.note]:null,e.by?['Eingetragen von',e.by]:null,e.cancelledBy?['Storniert von',e.cancelledBy]:null,['Nr.','#'+e.id+(e.source?' · aus Excel übernommen':'')]].filter(Boolean);
 $('#dialogContent').innerHTML=`<div class="sheet-grip" tabindex="-1" autofocus></div><h2 class="sheet-title"><span>${esc(labelOf(e))}</span><button type="button" class="iconbtn sheet-x" id="sheetX" aria-label="Schließen">${icon('x')}</button></h2><dl class="details">${rows.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${e.receipt?`<img class="receipt" src="${e.receipt}" alt="Beleg">`:''}${e.kind==='expense'&&!e.cancelled?`<label class="receiptpick textbtn"><input type="file" accept="image/*" id="sheetReceipt" hidden>${icon('upload')}${e.receipt?'Beleg ersetzen':'Beleg-Foto anhängen'}</label>`:''}<div class="sheet-actions">${e.cancelled?'<button class="btn ghost" id="closeDialog">Schließen</button>':`<button class="btn ghost danger" id="sheetCancel">Stornieren</button><button class="btn primary" id="sheetEdit">${icon('edit')}Bearbeiten</button>`}</div><button class="textbtn danger-text" id="sheetDelete">Endgültig löschen</button>`;
 if($('#sheetReceipt'))$('#sheetReceipt').onchange=async ev=>{try{const r=await readReceipt(ev.target.files[0]);if(!r)return;await post('receipt',{id:e.id,receipt:r});await load();render();entrySheet(state.entries.find(x=>x.id===e.id));done('Beleg gespeichert')}catch(err){toast(err.message,true)}};
 $('#sheetX').onclick=closeSheet;if(e.cancelled)$('#closeDialog').onclick=closeSheet;else{$('#sheetEdit').onclick=()=>editDialog(e);$('#sheetCancel').onclick=()=>cancelDialog(e)}$('#sheetDelete').onclick=()=>deleteDialog(e);
 if(!$('#dialog').open)$('#dialog').showModal();
}
function deleteDialog(e){dialog(`<h2>Buchung endgültig löschen?</h2><div class="summary-box"><b>${esc(labelOf(e))}</b><span>${eur(e.cents)} · ${dateLabel(e.date)}${e.player?' · '+esc(name(e.player)):''}</span></div><p class="muted">Der Eintrag verschwindet komplett, auch aus Berichten und dem Verlauf der Buchungen. ${e.kind==='payment'?'Die damit bezahlten Beträge sind danach wieder offen. ':''}Wenn du nachvollziehbar bleiben willst, nimm lieber „Stornieren“. Eine automatische Sicherung des vorherigen Stands wird angelegt.</p>`,'Endgültig löschen',()=>({action:'delete',data:{id:e.id}}),{danger:true})}
function cancelDialog(e){dialog(`<h2>Buchung stornieren</h2><div class="summary-box"><b>${esc(e.label)}</b><span>${eur(e.cents)} · ${dateLabel(e.date)}</span></div><p class="muted">Der Eintrag bleibt sichtbar, wird aber nicht mehr berechnet. Eine stornierte Zahlung öffnet die zugehörigen Beträge wieder.</p>${field('Grund','<input name="reason" required maxlength="300" placeholder="z. B. doppelt erfasst">')}`,'Stornieren',f=>({action:'cancel',data:{id:e.id,reason:f.get('reason')}}),{danger:true})}
function editDialog(e){
 const cats=state.catalog.filter(c=>c.active);let body=field('Datum',`<input type="date" name="date" value="${e.date}" required>`);
 if(e.kind==='charge')body+=field('Spieler',`<select name="player">${options(state.players,p=>p.id,p=>p.name+(p.active?'':' (inaktiv)'),e.player)}</select>`)+field('Strafe / Getränk',`<select name="catalog" id="editCat"><option value="">Wie bisher: ${esc(e.label)}</option>${catOptions(cats)}</select>`)+field('Anzahl',stepper('quantity',e.quantity,'editQty'))+'<div class="summary-box" id="editHint"></div>';
 else if(e.kind!=='payment')body+=field('Buchungstext',`<input name="label" value="${esc(e.label)}" maxlength="300" required>`)+field('Betrag in Euro',`<input name="amount" value="${(e.cents/100).toFixed(2).replace('.',',')}" inputmode="decimal" required>`);
 else body+=`<p class="muted">Zahlung über ${eur(e.cents)}. Datum und Notiz sind änderbar. Für einen anderen Betrag die Zahlung stornieren und neu erfassen.</p>`;
 body+=field('Notiz',`<input name="note" value="${esc(e.note)}" maxlength="600">`);
 dialog(`<h2>Eintrag bearbeiten</h2>${body}`,'Speichern',f=>({action:'edit_entry',data:{id:e.id,date:f.get('date'),note:f.get('note'),player:f.get('player'),catalog:f.get('catalog')||null,quantity:f.get('quantity'),label:f.get('label'),amount:f.get('amount')}}));
 if(e.kind==='charge'){bindSteppers();const pv=()=>{const n=+$('#editQty').value,c=cats.find(c=>c.id===+$('#editCat').value);$('#editHint').innerHTML=n>0?`<b>${eur(c?c.cents*n:e.cents*n/e.quantity)}</b><span>${c?'Preis des gewählten Eintrags':'Bisheriger Einzelpreis bleibt erhalten'}</span>`:'<span>Bitte eine gültige Anzahl eingeben.</span>'};$('#editQty').oninput=pv;$('#editCat').onchange=pv;$('#modalForm').addEventListener('click',()=>setTimeout(pv));pv()}
}
const catOptions=(cats,sel)=>{const g=(t,xs)=>xs.length?`<optgroup label="${t}">${options(xs,c=>c.id,c=>`${c.name} · ${eur(c.cents)}`,sel)}</optgroup>`:'';return g('Strafen',cats.filter(c=>c.unit!=='Getränke'))+g('Getränke',cats.filter(c=>c.unit==='Getränke'))};
const stepper=(n,v,id)=>`<div class="stepper"><button type="button" class="step" data-step="-1" data-for="${id}" aria-label="Weniger">−</button><input type="number" name="${n}" id="${id}" min="1" max="10000" step="1" value="${v}" required inputmode="numeric"><button type="button" class="step" data-step="1" data-for="${id}" aria-label="Mehr">+</button></div>`;
function bindSteppers(){$$('.step').forEach(b=>b.onclick=()=>{const i=$('#'+b.dataset.for);i.value=Math.max(1,(+i.value||1)+(+b.dataset.step));i.dispatchEvent(new Event('input',{bubbles:true}))})}

// ---------- Erfassen ----------
function recentNotes(max=6){
 const ctx=['Training','Spiel','Sonstiges'],catNotes=new Set(state.catalog.map(c=>c.note).filter(Boolean)),out=[];
 for(const e of [...state.entries].sort((a,b)=>b.id-a.id)){if(e.kind!=='charge'||!e.note||e.source)continue;const seg=e.note.split(' · ');if(!ctx.includes(seg[0])||!seg[1]||catNotes.has(seg[1])||seg[1].startsWith('Automatisch'))continue;
  if(!out.includes(seg[1]))out.push(seg[1]);if(out.length>=max)break}
 return out;
}
function usageSorted(cats){
 const from=new Date();from.setDate(from.getDate()-120);const f=from.toISOString().slice(0,10),n={};
 for(const e of state.entries)if(e.kind==='charge'&&!e.cancelled&&e.date>=f)n[e.label]=(n[e.label]||0)+1;
 return [...cats].sort((a,b)=>(n[b.name]||0)-(n[a.name]||0)||a.name.localeCompare(b.name,'de'));
}
// Zuletzt benutztes Datum für einige Stunden merken (z. B. alles vom Spieltag nachtragen)
const lastDate=()=>{try{const o=JSON.parse(localStorage.getItem('mk-last-date')||'null');if(o&&Date.now()-o.t<6*36e5&&/^\d{4}-\d{2}-\d{2}$/.test(o.d))return o.d}catch{}return today()};
const rememberDate=d=>{try{localStorage.setItem('mk-last-date',JSON.stringify({d,t:Date.now()}))}catch{}};
// Letzte Buchung merken (nur bis zum Neuladen), damit Serien schnell gehen
let lastCharge=null;
const ctxFor=d=>{const w=new Date(d+'T12:00').getDay();return w===0||w===6?'Spiel':'Training'};
function chargeView(){
 const cats=usageSorted(state.catalog.filter(c=>c.active)),qtys={};
 // Spieler nach Häufigkeit (Buchungen der letzten 120 Tage) oder A–Z
 const pfrom=(()=>{const d=new Date();d.setDate(d.getDate()-120);return d.toISOString().slice(0,10)})(),pn={};for(const e of state.entries)if(e.kind==='charge'&&!e.cancelled&&e.date>=pfrom)pn[e.player]=(pn[e.player]||0)+1;
 const byName=(a,b)=>a.name.localeCompare(b.name,'de'),players=state.players.filter(p=>p.active).sort(byName),rankA=new Map(players.map((p,i)=>[p.id,i])),rankF=new Map([...players].sort((a,b)=>(pn[b.id]||0)-(pn[a.id]||0)||byName(a,b)).map((p,i)=>[p.id,i]));
 let psort=(()=>{try{return localStorage.getItem('mk-player-sort')==='az'?'az':'freq'}catch{return 'freq'}})();
 const keep=lastCharge&&cats.some(c=>c.id===+lastCharge.cat)?lastCharge:null,ctx0=keep?.ctx||ctxFor(lastDate());
 const quick=[];for(const e of [...state.entries].sort((a,b)=>b.id-a.id)){if(e.kind!=='charge'||e.cancelled||e.source)continue;const c=cats.find(c=>c.name===e.label);if(c&&!quick.includes(c))quick.push(c);if(quick.length>=3)break}
 const top=cats.slice(0,6);if(keep&&!top.some(c=>c.id===+keep.cat)){const k=cats.find(c=>c.id===+keep.cat);if(k)top.splice(Math.min(5,top.length),1,k)}
 const topIds=new Set(top.map(c=>c.id)),rest=cats.filter(c=>!topIds.has(c.id));
 const tile=c=>`<button type="button" class="tile" data-cat="${c.id}" data-name="${esc(c.name.toLowerCase())}" title="${esc(c.name)}"><span class="${catBadge(c)}">${fi(catIcon(c))}</span><span class="tile-main"><b>${esc(c.name)}</b><small>${eur(c.cents)}</small></span></button>`;
 $('#content').innerHTML=head('Erfassen','Erst antippen, was passiert ist, dann wer.')+
 `<form id="chargeForm" class="charge"><section class="panel"><div class="panel-head"><h2><span class="stepno">1</span>Was ist passiert?</h2></div>
  ${cats.length?`<div class="searchbox catsearch">${icon('search')}<input id="catSearch" type="search" placeholder="Strafe suchen" aria-label="Strafe oder Getränk suchen" enterkeyhint="done" autocomplete="off"></div>
  <div class="tiles">${[...top,...rest].map(tile).join('')}</div><p class="muted small" id="catNone" hidden>Nichts gefunden.</p>
  <select name="catalog" id="catalog" required hidden aria-hidden="true" tabindex="-1">${catOptions(cats)}</select>
  <div id="catNote" class="muted small catnote"></div>`:`<select name="catalog" id="catalog" hidden></select><p class="muted small" id="noCatalog">Noch keine Strafen oder Getränke im Katalog. <button type="button" class="textbtn" id="toCatalog">Katalog anlegen</button></p>`}
  <div class="metarow">
   <label class="metapill" id="datePill"><span id="dateText"></span><input type="date" name="date" id="chargeDate" value="${lastDate()}" required aria-label="Datum"></label>
   <label class="metapill"><span id="ctxText">${ctx0}</span>${icon('chevron','chev down')}<select name="context" id="ctxSel" aria-label="Kontext">${['Training','Spiel','Sonstiges'].map(c=>`<option ${c===ctx0?'selected':''}>${c}</option>`).join('')}</select></label>
   <div class="metapill ministep"><button type="button" class="step" data-step="-1" data-for="quantity" aria-label="Weniger">−</button><input type="number" name="quantity" id="quantity" min="1" max="10000" step="1" value="1" required inputmode="numeric" aria-label="Anzahl"><span class="x">×</span><button type="button" class="step" data-step="1" data-for="quantity" aria-label="Mehr">+</button></div>
   <button type="button" class="metapill" id="addNote" ${keep?.note?'hidden':''}>${icon('plus')}Notiz</button>
   <button type="button" class="metapill" id="addExtra">${icon('plus')}Weitere</button>
  </div>${lastDate()!==today()?'<p class="muted small" id="dateHint">Datum von deiner letzten Buchung übernommen.</p>':''}
  <div id="extras"></div>
  <div id="noteWrap" ${keep?.note?'':'hidden'}>${field('Gegner oder Notiz (optional)',`<input name="note" id="chargeNote" maxlength="300" placeholder="z. B. Heisinger SV" value="${esc(keep?.note||'')}">`)}${(()=>{const n=recentNotes();return n.length?`<div class="notesugs">${n.map(x=>`<button type="button" class="pchip notesug">${esc(x)}</button>`).join('')}</div>`:''})()}</div></section>
 <section class="panel"><div class="panel-head"><h2><span class="stepno">2</span>Wer?</h2><span class="pill" id="count">0 ausgewählt</span></div>
  <p class="muted small taphint">Mehrmals tippen zählt hoch, − zählt runter.</p><div class="searchbox">${icon('search')}<input id="playerSearch" type="search" placeholder="Spieler suchen" aria-label="Spieler suchen"></div>
  <div class="chips-actions"><button type="button" class="textbtn" id="selectAll">Alle sichtbaren</button><button type="button" class="textbtn" id="selectNone">Leeren</button><div class="segmented mini psort" role="radiogroup" aria-label="Sortierung">${[['freq','Häufig'],['az','A–Z']].map(([v,l])=>`<label><input type="radio" name="psort" value="${v}" ${psort===v?'checked':''}><span>${l}</span></label>`).join('')}</div></div>
  <div class="chips">${(()=>{const sn=shortNames(players);return players.map(p=>`<label class="chip" title="${esc(p.name)}" data-name="${esc(p.name.toLowerCase())}" style="order:${(psort==='az'?rankA:rankF).get(p.id)}"><input type="checkbox" name="players" value="${p.id}"><span>${esc(sn.get(p.id))}</span><em class="qtybadge" data-id="${p.id}"></em><b class="chipminus" role="button" aria-label="Weniger für ${esc(p.name)}">−</b></label>`).join('')})()||empty('Noch keine aktiven Spieler. <button type="button" class="textbtn" id="toPlayers">Spieler anlegen</button>')}</div>
  <div id="chargeError" class="error-text" role="alert"></div></section>
 <div class="savebar"><div><small id="selectionInfo">0 Spieler</small><b id="total">0,00 €</b></div><button class="btn primary" id="submitCharge">${icon('check')}Buchen</button></div></form>`;
 $('#toCatalog')&&($('#toCatalog').onclick=()=>{showSec('catalog')});$('#toPlayers')&&($('#toPlayers').onclick=()=>{playerId=null;show('players')});
 bindSteppers();
 if(keep)$('#catalog').value=keep.cat;
 $('#addNote').onclick=()=>{$('#addNote').hidden=true;$('#noteWrap').hidden=false;$('#chargeNote').focus()};
 const dateLabel=d=>{if(!d)return 'Datum';const t=new Date(today()+'T12:00'),x=new Date(d+'T12:00'),n=Math.round((t-x)/864e5);return n===0?'Heute':n===1?'Gestern':x.toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'numeric'})};
 const showMeta=()=>{$('#dateText').textContent=dateLabel($('#chargeDate').value);$('#ctxText').textContent=$('#ctxSel').value};
 let ctxTouched=!!keep;$('#ctxSel').addEventListener('change',()=>{ctxTouched=true;showMeta()});
 $('#chargeDate').addEventListener('change',e=>{if(!ctxTouched&&e.target.value)$('#ctxSel').value=ctxFor(e.target.value);showMeta()});showMeta();
 $$('.notesug').forEach(b=>b.onclick=()=>{$('#chargeNote').value=b.textContent;$$('.notesug').forEach(x=>x.classList.toggle('on',x===b))});
 const selected=()=>$$('input[name="players"]:checked').map(i=>+i.value);
 const extras=()=>$$('.extrarow').map(r=>({catalog:r.querySelector('select').value,quantity:r.querySelector('input').value})).filter(x=>x.catalog);
 function markCat(){const v=$('#catalog').value,c=cats.find(x=>x.id===+v);let inTiles=false;$$('.tile').forEach(x=>{const on=x.dataset.cat===v;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on);if(on&&!x.hidden)inTiles=true});
}
 const update=()=>{const c=cats.find(x=>x.id===+$('#catalog').value),ids=selected(),q=+$('#quantity').value||0,units=ids.reduce((s,id)=>s+(qtys[id]??q),0);
  const xs=extras(),xsum=xs.reduce((s,x)=>s+(cats.find(c=>c.id===+x.catalog)?.cents||0)*(Math.max(0,parseInt(x.quantity,10)||0)),0);
  $('#count').textContent=ids.length+' ausgewählt';$('#selectionInfo').textContent=`${ids.length} Spieler · ${units}× ${c?eur(c.cents):''}${xs.length?` + ${xs.length} weitere`:''}`;$('#total').textContent=eur(units*(c?.cents||0)+ids.length*xsum);$('#addExtra').hidden=xs.length>=9;
  $('#quantity').style.width=(String($('#quantity').value).length||1)+.3+'ch';markCat();$('#catNote')&&($('#catNote').textContent=c?[c.context,c.note,c.unit==='fix'?'Anzahl 1 = eine Strafe':''].filter(Boolean).join(' · '):'');
  $$('.qtybadge').forEach(b=>{const id=+b.dataset.id,n=qtys[id]??q;b.textContent=ids.includes(id)&&n>1?n+'×':''});$('#submitCharge').disabled=!ids.length||!c;$('#chargeForm .savebar').classList.toggle('away',!ids.length)};
 $('#chargeForm').oninput=update;$('#chargeForm').onchange=update;
 $$('.tile').forEach(b=>b.onclick=()=>{$('#catalog').value=b.dataset.cat;update()});
 const catFilter=()=>{const q=$('#catSearch').value.trim().toLowerCase();let n=0;$$('.tile').forEach(t=>{t.hidden=!!q&&!t.dataset.name.includes(q);if(!t.hidden)n++});$('#catNone').hidden=n>0;$('.tiles').scrollTop=0;tilesFade()};
 const tilesFade=()=>{const t=$('.tiles');if(!t)return;t.classList.toggle('more',t.scrollTop+t.clientHeight<t.scrollHeight-4);t.classList.toggle('scrolled',t.scrollTop>4)};
 if($('.tiles')){$('.tiles').addEventListener('scroll',tilesFade,{passive:true});requestAnimationFrame(tilesFade)}
 if($('#catSearch')){$('#catSearch').oninput=catFilter;$('#catSearch').onkeydown=e=>{if(e.key!=='Enter')return;e.preventDefault();const v=$$('.tile').filter(t=>!t.hidden);if(v.length)v[0].click();e.target.blur()}}
 $('#addExtra').onclick=()=>{const d=document.createElement('div');d.className='extrarow';d.innerHTML=`<select aria-label="Weitere Strafe oder Getränk">${catOptions(cats)}</select><input type="number" min="1" max="10000" step="1" value="1" inputmode="numeric" aria-label="Anzahl"><button type="button" class="iconbtn" aria-label="Zeile entfernen">${icon('x')}</button>`;d.querySelector('button').onclick=()=>{d.remove();update()};$('#extras').append(d);d.querySelector('select').focus();update()};
 $('#playerSearch').oninput=()=>{const q=$('#playerSearch').value.toLowerCase();$$('.chip').forEach(l=>l.hidden=!l.dataset.name.includes(q))};
 $('#selectAll').onclick=()=>{$$('.chip').filter(l=>!l.hidden).forEach(l=>l.querySelector('input').checked=true);update()};
 $('#selectNone').onclick=()=>{$$('input[name="players"]').forEach(i=>i.checked=false);Object.keys(qtys).forEach(k=>delete qtys[k]);update()};
 // Mehrmals auf einen Namen tippen = Anzahl für diesen Spieler erhöhen, Minus senkt sie (bei 1 abwählen)
 $('.chips').addEventListener('click',e=>{const l=e.target.closest('.chip');if(!l)return;e.preventDefault();const i=l.querySelector('input'),id=+i.value,q=Math.max(1,+$('#quantity').value||1);
  if(e.target.closest('.chipminus')){if(!i.checked)return;const n=(qtys[id]??q)-1;if(n<1){i.checked=false;delete qtys[id]}else qtys[id]=n===q?undefined:n;if(qtys[id]===undefined)delete qtys[id]}
  else if(!i.checked)i.checked=true;else{const n=Math.min(10000,(qtys[id]??q)+1);qtys[id]=n}
  navigator.vibrate?.(8);update()});
 // Reihenfolge: Gewählte oben, Rest nach Sortierung. Kurz warten, damit mehrfaches Tippen nicht danebengeht; sanft gleiten.
 let orderT=0;const applyOrder=()=>{clearTimeout(orderT);const cs=$$('.chips .chip'),vis=cs.filter(c=>!c.hidden),before=new Map(vis.map(c=>[c,c.getBoundingClientRect()])),R=psort==='az'?rankA:rankF;
  cs.forEach(c=>{const i=c.querySelector('input'),r=R.get(+i.value);c.style.order=i.checked?r-100000:r});
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;vis.forEach(c=>{const a=before.get(c),b=c.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;if(dx||dy)c.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:320,easing:'cubic-bezier(.3,.8,.3,1)'})})};
 const orderSoon=()=>{clearTimeout(orderT);orderT=setTimeout(applyOrder,900)};
 $('.chips').addEventListener('click',e=>{if(e.target.closest('.chip'))orderSoon()});
 $('#selectAll').addEventListener('click',applyOrder);$('#selectNone').addEventListener('click',applyOrder);
 $$('input[name=psort]').forEach(i=>i.addEventListener('change',()=>{psort=i.value;try{localStorage.setItem('mk-player-sort',psort)}catch{}applyOrder()}));
 $('#chargeForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),ids=selected(),btn=$('#submitCharge');btn.disabled=true;$('#chargeError').textContent='';
  try{const xs=extras();await post('charge',{date:f.get('date'),context:f.get('context'),catalog:f.get('catalog'),quantity:f.get('quantity'),note:f.get('note'),players:ids,quantities:Object.fromEntries(ids.filter(id=>qtys[id]!=null).map(id=>[id,qtys[id]])),extra:xs});rememberDate(f.get('date'));lastCharge={cat:f.get('catalog'),ctx:f.get('context'),note:f.get('note')||''};await load();render();UI.ok('#submitCharge');done(`Gebucht für ${ids.length} Spieler${xs.length?` (${xs.length+1} Posten)`:''}`)}catch(err){$('#chargeError').textContent=err.message;toast(err.message,true);btn.disabled=false}};
 update();
}

// ---------- Letzte Einträge ----------
let recentFilter='all';
function recentView(){
 const es=[...state.entries].sort((a,b)=>b.id-a.id).slice(0,500).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:b.id-a.id);
 const kindOf=e=>e.kind==='charge'?'charge':e.kind==='payment'?'payment':'cash';
 const recSum=xs=>{const c=sum(xs.filter(e=>e.kind==='charge')),p=sum(xs.filter(e=>e.kind==='payment'));return [c?'Gebucht '+eur(c):'',p?'Bezahlt '+eur(p):''].filter(Boolean).join(' · ')};
 const F=[['all','Alle'],['charge','Gebucht'],['payment','Zahlungen'],['cash','Kasse']];
 $('#content').innerHTML=head('Letzte Einträge','Über alle Saisons, neuestes Datum zuerst. Tippe auf einen Eintrag zum Bearbeiten oder Stornieren.','','back')+
 `<div class="searchbox">${icon('search')}<input id="recentSearch" type="search" placeholder="Spieler oder Buchung suchen" aria-label="Einträge suchen"></div>
 <div class="segmented filter">${F.map(([k,l])=>`<label><input type="radio" name="rf" value="${k}" ${recentFilter===k?'checked':''}><span>${l}</span></label>`).join('')}</div>
 <section class="panel">${monthGroups(es,recSum)||empty('Noch keine Einträge.')}<div id="recentNone" hidden>${empty('Keine passenden Einträge.')}</div></section>`;
 const byId=new Map(es.map(e=>[e.id,e]));
 const filter=()=>{const q=$('#recentSearch').value.trim().toLowerCase();recentFilter=$('input[name=rf]:checked').value;let any=false;
  $$('.mgroup').forEach(g=>{let n=0;g.querySelectorAll('[data-entry]').forEach(r=>{const e=byId.get(+r.dataset.entry),ok=(recentFilter==='all'||kindOf(e)===recentFilter)&&(!q||(name(e.player)+' '+e.label+' '+(e.note||'')).toLowerCase().includes(q));r.hidden=!ok;if(ok)n++});g.hidden=!n;if(n)any=true;const vis=[...g.querySelectorAll('[data-entry]:not([hidden])')].map(r=>byId.get(+r.dataset.entry)).filter(e=>!e.cancelled);g.querySelector('.mhead .msum').innerHTML=msum(recentFilter==='cash'?cashSum(vis):recSum(vis))});
  $('#recentNone').hidden=any||!es.length};
 $('#recentSearch').oninput=filter;$$('input[name=rf]').forEach(i=>i.onchange=filter);filter();
 bindBack('more');bindEntries();
}
// Buchungen nach Monat gruppieren, mit Überschrift und Summe
const msum=t=>String(t||'').split(' · ').map(x=>`<span>${x}</span>`).join('');
function monthGroups(es,summary,opts){
 const g=new Map();for(const e of es){const m=e.date.slice(0,7);if(!g.has(m))g.set(m,[]);g.get(m).push(e)}
 return [...g].map(([m,xs])=>`<div class="mgroup" data-month="${m}"><div class="mhead"><b>${monthLabel(m)}</b><span class="msum">${msum(summary(xs.filter(e=>!e.cancelled)))}</span></div><div class="list">${xs.map(e=>entryRow(e,opts)).join('')}</div></div>`).join('');
}
const cashSum=xs=>{const i=sum(xs.filter(e=>e.kind!=='expense')),o=sum(xs.filter(e=>e.kind==='expense'));return [i?'+'+eur(i):'',o?'−'+eur(o):''].filter(Boolean).join(' · ')||eur(0)};
function bindBack(to){const b=$('#backBtn');if(b)b.onclick=()=>show(to)}

// ---------- Spieler ----------
const parseNames=t=>String(t||'').split(/\r?\n/).map(l=>l.split('\t')[0].replace(/^[\s\-–•*·\d.)+]+/,'').replace(/\s+/g,' ').trim()).filter(l=>l&&/[a-zäöüß]/i.test(l));
function playersView(){
 const p=state.players.find(p=>p.id===playerId);if(p)return playerView(p);
 const byOpen=localStorage.getItem('mk-psort')!=='az';
 const rows=state.players.map(p=>{const es=charges(p.id);return {p,open:openAmount(es),total:sum(es)}}).sort((a,b)=>(b.p.active-a.p.active)||(byOpen?b.open-a.open:0)||a.p.name.localeCompare(b.p.name,'de'));
 $('#content').innerHTML=head('Spieler',`${state.players.filter(p=>p.active).length} aktiv · ${state.players.length} insgesamt`,`<button class="btn" id="addList">Liste</button><button class="btn primary" id="addPlayer">${icon('plus')}<span>Spieler</span></button>`)+
 `<div class="searchbox">${icon('search')}<input id="searchAccounts" type="search" placeholder="Spieler suchen" aria-label="Spieler suchen"></div>
 <div class="segmented filter"><label><input type="radio" name="pf" value="all" checked><span>Alle</span></label><label><input type="radio" name="pf" value="open"><span>Mit Offenem</span></label><label><input type="radio" name="pf" value="inactive"><span>Inaktiv</span></label></div>
 <section class="panel"><div class="panel-head"><h2>Kader</h2><button type="button" class="textbtn small" id="pSort">${byOpen?'Offen zuerst':'A bis Z'} ${icon('down')}</button></div><div class="list">${rows.map(({p,open,total})=>`<button class="row account" data-id="${p.id}" data-name="${esc(p.name.toLowerCase())}" data-open="${open>0?1:0}" data-active="${p.active}">${avatar(p.name,p.photo||photoOf(p.id))}<span class="row-main"><b>${esc(p.name)}</b><small>${p.number?'#'+esc(p.number)+' · ':''}${isStaff(p)?roleLabel(p)+' · ':''}${p.active?'':'Inaktiv · '}Saison ${eur(total)}${p.birthday&&p.birthday.slice(5)===today().slice(5)?' · hat heute Geburtstag':''}</small></span><span class="amount ${open>0?'warn':'ok'}">${open>0?eur(open):'Alles bezahlt'}</span>${icon('chevron','chev')}</button>`).join('')||empty('Noch keine Spieler.')}</div></section>`;
 const filter=()=>{const q=$('#searchAccounts').value.toLowerCase(),f=$('input[name=pf]:checked').value;$$('.row.account').forEach(r=>r.hidden=!r.dataset.name.includes(q)||(f==='open'&&r.dataset.open!=='1')||(f==='inactive'&&r.dataset.active!=='0'))};
 $('#searchAccounts').oninput=filter;$$('input[name=pf]').forEach(i=>i.onchange=filter);
 $('#pSort').onclick=()=>{localStorage.setItem('mk-psort',byOpen?'az':'open');playersView()};
 $('#addPlayer').onclick=()=>playerDialog();
 $('#addList').onclick=()=>{dialog(`<h2>Spieler per Liste anlegen</h2><p class="muted small">Einen Namen pro Zeile einfügen, z. B. aus Excel oder einer WhatsApp-Gruppe. Nummern, Aufzählungszeichen und Telefonnummern am Zeilenanfang werden entfernt. Vorhandene Namen werden übersprungen.</p>${field('Namen',`<textarea name="names" rows="10" placeholder="Max Mustermann\nErik Beispiel"></textarea>`)}<p class="muted small" id="listCount"></p>${state.players.length?`<div class="listlinks"><label class="textbtn small listprof">${icon('upload')}Größen, Geburtstage aus Excel/CSV<input type="file" id="listProfFile" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>${Importer.canPick()?`<button type="button" class="textbtn small listprof" id="listContacts">${icon('users')}Handynummern aus Kontakten</button>`:`<label class="textbtn small listprof">${icon('users')}Handynummern aus Kontakten (.vcf)<input type="file" id="listVcf" accept=".vcf,text/vcard,text/x-vcard" hidden></label><p class="muted small vcfhint">iPhone: In der Kontakte-App unter Listen „Alle Kontakte“ gedrückt halten, Exportieren, in Dateien sichern. Dann hier auswählen.</p>`}</div>`:''}`,'Anlegen',f=>{(async()=>{const b=$('#modalSubmit');b.disabled=true;try{const r=await post('players_bulk',{names:parseNames(f.get('names'))});await load();closeSheet();render();done(`${r.added} Spieler angelegt${r.skipped?`, ${r.skipped} schon vorhanden`:''}`)}catch(e){$('#formError').textContent=e.message;b.disabled=false}})();return null});if($('#listProfFile'))$('#listProfFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)Importer.open(f,'profile')};if($('#listContacts'))$('#listContacts').onclick=()=>Importer.contacts();if($('#listVcf'))$('#listVcf').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)Importer.contacts(f)}};$$('.account').forEach(b=>{const n=b.querySelector('.row-main b');if(n&&+b.dataset.id===pnBack)n.style.viewTransitionName='pn'+b.dataset.id;b.onclick=()=>{$$('.account .row-main b').forEach(x=>x.style.viewTransitionName='');if(n)n.style.viewTransitionName='pn'+b.dataset.id;nav(()=>{playerId=+b.dataset.id;render()},1)}});pnBack=null;
}
function playerView(p){
 const es=charges(p.id),entries=state.entries.filter(e=>e.player===p.id&&inSeason(e)),open=openAmount(es);
 $('#content').innerHTML=head(esc(p.name),p.active?'Spielerkonto · ausgewählte Saison':'Inaktiv · Buchungen bleiben erhalten',`<button class="iconbtn" id="editPlayer" aria-label="Spieler bearbeiten">${icon('edit')}</button>`,'sub')+
 (p.photo?`<div class="player-top"><img class="player-photo" src="${esc(p.photo)}" alt="">${profileChips(p)}</div>`:profileChips(p))+`<section class="hero small"><div class="hero-label">Noch offen</div><div class="hero-value">${eur(open)}</div><div class="hero-stats ${es.some(e=>!['Strafen','Getränke'].includes(e.category))?'three':''}"><div><span>Strafen</span><b>${eur(sum(es.filter(e=>e.category==='Strafen')))}</b></div><div><span>Getränke</span><b>${eur(sum(es.filter(e=>e.category==='Getränke')))}</b></div>${es.some(e=>!['Strafen','Getränke'].includes(e.category))?`<div><span>Beiträge & Übertrag</span><b>${eur(sum(es.filter(e=>!['Strafen','Getränke'].includes(e.category))))}</b></div>`:''}</div>
  <div class="acts${open>0?'':' one'}"><button class="btn light" id="pay">${icon('wallet')}<span>${open>0?'Zahlung':'Zahlung erfassen'}</span></button>${open>0?`<button class="btn light" id="remind">${icon('send')}<span>Erinnern</span></button><button class="btn light" id="payAll">${icon('check')}<span>Alles bezahlt</span></button>`:''}</div></section>
 <section class="panel"><div class="panel-head"><h2>Buchungen</h2><button class="textbtn small" id="playerCard">${icon('share')} Kontoauszug</button></div><div class="list">${entries.map(e=>entryRow(e,{account:true})).join('')||empty('Keine Buchungen in dieser Saison.')}</div></section>`;
 $('#backBtn').onclick=()=>{pnBack=p.id;nav(()=>{playerId=null;render()},0)};{const h=$('.pagehead h1');if(h)h.style.viewTransitionName='pn'+p.id}$('#editPlayer').onclick=()=>playerDialog(p);if($('#addProfile'))$('#addProfile').onclick=()=>playerDialog(p);$('#pay').onclick=()=>paymentDialog(p);$('#playerCard').onclick=()=>playerCard(p);if($('#remind'))$('#remind').onclick=()=>remindDialog(p,es);if($('#payAll'))$('#payAll').onclick=()=>payOpenDialog(p,es);bindEntries();
}
// Vorlagen für die Zahlungserinnerung. Platzhalter: {vorname} {name} {betrag} {monate} {monat} {link} {mannschaft} {aufstellung}
const REMINDER_TPLS=[
 ['Standard',`‼ AUFGEPASST, AUFGEPASST ‼
Mahlzeit {vorname}!

Es ist mal wieder Zeit: Die Strafen wollen abgerechnet werden. Offen ist bei dir noch etwas aus {monate}. Sollte es Fragen zu einzelnen Strafen geben, melde dich!

Deine Strafen inkl. Getränke betragen: *{betrag}*

Damit eine Mannschaft funktioniert, sollten solche Dinge einfach laufen. Damit es jetzt direkt gemacht werden kann, hier nochmal der Link. Einfach schnell überweisen:

{link}`],
 ['Kurz',`Hi {vorname} 👋
Kurze Erinnerung von der Mannschaftskasse: Bei dir sind noch *{betrag}* offen ({monate}).

Bitte schnell überweisen:
{link}

Danke dir! ⚽`],
 ['Dringend',`‼ LETZTE ERINNERUNG ‼
{vorname}, bei dir sind immer noch *{betrag}* offen ({monate}).

BITTE JETZT ÜBERWEISEN, wir müssen das Geld weitergeben. Wenn etwas ist, komm einfach auf uns zu. Wir regeln alles!

{link}

Danke! ‼`],
 ['Ausführlich',`Hi {vorname},

hier deine Übersicht aus der Mannschaftskasse. Offen ist noch etwas aus {monate}:

{aufstellung}

Zusammen: *{betrag}*

Am einfachsten direkt hier überweisen:
{link}

Wenn du Fragen zu einzelnen Posten hast, melde dich einfach. Danke dir!`]];
function reminderData(p,es){
 const open=openAmount(es),months=[...new Set(es.filter(e=>e.cents-paid(e.id)>0).map(e=>e.date.slice(0,7)))].sort(),pp=state.meta.paypal||'';
 const grp=new Map();for(const e of es){const o=e.cents-paid(e.id);if(o<=0)continue;const k=labelOf(e),g=grp.get(k)||{q:0,c:0};g.q+=e.quantity||1;g.c+=o;grp.set(k,g)}
 const aufstellung=[...grp].sort((a,b)=>b[1].c-a[1].c).map(([k,g])=>`• ${g.q>1?g.q+'× ':''}${k}: ${eur(g.c)}`).join('\n');
 return {aufstellung,vorname:p.name.split(' ')[0],name:p.name,betrag:eur(open),monate:months.map(monthLabel).join(', ').replace(/, ([^,]*)$/,' und $1')||'dieser Saison',monat:months.length?monthLabel(months[months.length-1]):'',mannschaft:state.meta.team,
  link:pp?(/paypal\.me\//i.test(pp)?pp.replace(/\/+$/,'')+'/'+(open/100).toFixed(2)+'EUR':pp):''};
}
// WhatsApp öffnen, mit Handynummer direkt im richtigen Chat
const waNumber=v=>{v=String(v||'').replace(/[^\d+]/g,'');if(!v)return '';if(v.startsWith('+'))return v.slice(1);if(v.startsWith('00'))return v.slice(2);if(v.startsWith('0'))return '49'+v.slice(1);return v};
function openWhatsApp(p,msg){const n=waNumber(p?.phone);window.open('https://wa.me/'+(n?n:'')+'?text='+encodeURIComponent(msg),'_blank')}
function fillTemplate(tpl,data){
 if(!data.link)tpl=tpl.replace(/[^\n]*:[ \t]*\n+[ \t]*\{link\}/g,'').replace(/\{link\}/g,'');
 let t=tpl.replace(/\{(\w+)\}/g,(m,k)=>k in data?data[k]:m);
 if(!data.link)t=t.replace(/\n{3,}/g,'\n\n');
 return t.trim();
}
function reminderTemplates(){return state.meta.reminderTpl?[['Eigene',state.meta.reminderTpl],...REMINDER_TPLS]:REMINDER_TPLS}
// ---------- Hilfe & Anleitungen (kurze Videos aus der echten App, dazu die Schritte zum Nachlesen) ----------
const HELP=[
 ['sync','Zweiten Kassenwart verbinden','Beide Handys zeigen dieselbe Kasse',[
  'Auf deinem Handy: Verwaltung öffnen und „Daten & Sicherheit“ tippen.',
  'Einmalig „Einschalten“ tippen. Deine Daten werden verschlüsselt gespeichert.',
  '„Gerät hinzufügen“ und dann „Einladung per WhatsApp senden“ tippen und den zweiten Kassenwart auswählen.',
  'Der zweite Kassenwart tippt in WhatsApp auf den Link. teamtaler öffnet sich und der Code ist schon eingefügt.',
  'Er tippt auf „Verbinden“. Fertig: Ab jetzt sehen beide Handys immer denselben Stand.']],
 ['setup','Erste Schritte','Mannschaft anlegen und loslegen',[
  'teamtaler.org öffnen und „Jetzt starten“ tippen.',
  'Namen der Mannschaft eingeben, Saisonbeginn prüfen und eine Farbe wählen. Ein Logo ist freiwillig.',
  'Den Haken beim Beispiel-Strafenkatalog drinlassen. Die Strafen kannst du später ändern.',
  '„Los geht’s“ tippen und danach die Spieler eintragen, am schnellsten mit „Liste“.']],
 ['charge','Strafe oder Getränk erfassen','In wenigen Sekunden gebucht',[
  'Unten auf das große Plus „Erfassen“ tippen.',
  'Zuerst die Strafe oder das Getränk antippen.',
  'Dann einen oder mehrere Spieler antippen. Mehrmals tippen zählt hoch.',
  'Unten auf „Buchen“ tippen. Vertippt? Einfach „Rückgängig“ tippen.']],
 ['pay','Zahlung eintragen','Wenn ein Spieler bezahlt hat',[
  'Unten „Spieler“ öffnen und den Spieler antippen.',
  '„Alles bezahlt“ tippen, wenn er alles bezahlt hat.',
  'Hat er nur einen Teil bezahlt, „Zahlung“ tippen und den Betrag eingeben.']],
 ['remind','Per WhatsApp erinnern','Freundlich an offene Beträge erinnern',[
  'Unten „Spieler“ öffnen und den Spieler antippen.',
  '„Erinnern“ tippen und eine Vorlage wählen, zum Beispiel „Ausführlich“ mit allen offenen Posten.',
  '„WhatsApp öffnen“ tippen und die Nachricht abschicken.',
  'Für alle auf einmal: In der Übersicht „Alle erinnern“ tippen.']],
 ['report','Monatsbericht teilen','Für die Kabine oder die WhatsApp-Gruppe',[
  'Unten „Mehr“ und dann „Monatsbericht“ öffnen.',
  'Oben den Monat auswählen.',
  '„Teilen“ tippen und die WhatsApp-Gruppe wählen. Oder „Drucken“ für die Kabine.']],
 ['backup','Sicherung','Damit nichts verloren geht',[
  'Verwaltung öffnen und „Daten & Sicherheit“ tippen.',
  '„Sicherung herunterladen“ tippen. Die Datei am besten in der Cloud oder per Mail an dich selbst ablegen.',
  'Neues Handy? Dort teamtaler.org öffnen, „Bestehende Daten übernehmen“ tippen und die Sicherungsdatei auswählen.']],
 ['install','App auf den Startbildschirm','Wie eine richtige App öffnen',[
  'iPhone: teamtaler.org in Safari öffnen, unten auf das Teilen-Symbol tippen und „Zum Home-Bildschirm“ wählen.',
  'Android: teamtaler.org in Chrome öffnen, oben rechts auf die drei Punkte tippen und „App installieren“ wählen.',
  'Ab jetzt teamtaler einfach über das Symbol auf dem Startbildschirm öffnen.'],0]];
function helpView(){
 $('#content').innerHTML=head('Hilfe & Anleitungen','Kurze Videos, Schritt für Schritt erklärt.','','back')+`<section class="panel"><div class="list">${HELP.map(([k,t,sub])=>`<button class="row nav-row" data-help="${k}">${HELP.find(x=>x[0]===k)[4]===0?`<span class="badge-ico">${icon('help')}</span>`:`<span class="badge-ico play">${icon('play')}</span>`}<span class="row-main"><b>${t}</b><small>${sub}</small></span>${icon('chevron','chev')}</button>`).join('')}</div></section>
 <p class="muted small helpfoot">Noch Fragen? Frag am besten den, der teamtaler bei euch eingerichtet hat.</p>`;
 bindBack('more');$$('[data-help]').forEach(b=>b.onclick=()=>helpSheet(b.dataset.help));
}
function helpSheet(k){
 const h=HELP.find(x=>x[0]===k);if(!h)return;
 dialog(`<h2>${h[1]}</h2>${h[4]===0?'':`<div class="helpvideo"><video src="help/${k}.mp4" poster="help/${k}.jpg" controls playsinline preload="none"></video></div>`}<ol class="helpsteps">${h[3].map(x=>`<li>${x}</li>`).join('')}</ol>`,'Fertig',()=>{closeSheet();return null});
 const v=$('.helpvideo video');if(v)v.onerror=()=>{v.parentElement.innerHTML=`<p class="muted small">Das Video konnte nicht geladen werden. Bist du offline? Die Schritte unten gelten trotzdem.</p>`};
}
const soGehts=k=>`<button type="button" class="textbtn small sogehts" data-howto="${k}">${icon('play')}So geht's</button>`;
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-howto]');if(b){e.preventDefault();helpSheet(b.dataset.howto)}});
// ---------- Kontoauszug und Saisonbilanz als PDF für die WhatsApp-Gruppe oder die Kabine ----------
// Schlichte Bildkarte (wie der Monatsbericht) zum Teilen per WhatsApp
async function shareCard(card){
 try{const opt={...Theme.pdfColors(),logo:await pdfPrep()},f=Store.cardPdf(card,'file',opt);
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:card.title});return}catch(e){if(e.name==='AbortError')return}}
  Store.cardPdf(card,'download',opt);toast('PDF gespeichert')}catch(e){toast(e.message||'Das PDF konnte nicht erstellt werden.',true)}
}
// Kurznamen fürs Erfassen: nur Vorname, bei doppelten Vornamen mit Anfangsbuchstaben des Nachnamens
function shortNames(ps){const parts=p=>String(p.name).trim().split(/\s+/),first=p=>parts(p)[0],last=p=>parts(p).length>1?parts(p).at(-1):'';
 const cnt=new Map();for(const p of ps){const k=first(p).toLowerCase();cnt.set(k,(cnt.get(k)||0)+1)}
 const out=new Map(),ini=new Map();for(const p of ps){if(cnt.get(first(p).toLowerCase())>1&&last(p)){const k=(first(p)+' '+last(p)[0]).toLowerCase();ini.set(k,(ini.get(k)||0)+1)}}
 for(const p of ps){const f=first(p),l=last(p);if(cnt.get(f.toLowerCase())<2||!l){out.set(p.id,f);continue}out.set(p.id,ini.get((f+' '+l[0]).toLowerCase())>1?f+' '+l:f+' '+l[0]+'.')}
 return out}
const seasonLbl=s=>s.slice(0,4)+'/'+String(+s.slice(0,4)+1).slice(2);
function playerCard(p){
 const open=charges(p.id).filter(e=>e.cents-paid(e.id)>0).sort((a,b)=>a.date<b.date?-1:1),n=open.length,shown=open.slice(0,12);
 const rows=shown.map(e=>[labelOf(e)+(e.quantity>1?` (${e.quantity}×)`:''),eur(e.cents-paid(e.id)),shortDate(e.date)]);if(n>shown.length)rows.push([`und ${n-shown.length} weitere`,eur(open.slice(12).reduce((s,e)=>s+e.cents-paid(e.id),0))]);
 shareCard({docName:'Kontoauszug '+p.name,head:['Offene Posten','Datum','Offen'],title:p.name,sub:'Kontoauszug · Stand '+dateLabel(today())+' · Saison '+seasonLbl(season),rows,total:['Offen',eur(openAmount(open))],foot:n?(state.meta.paypal?'Bitte zahlen: '+state.meta.paypal.replace(/^https?:\/\/(www\.)?/,''):'Bitte bei der Mannschaftskasse begleichen.'):'Alles bezahlt. Danke!',file:'Kontoauszug_'+Store.safeName(p.name)+'.png'});
}
async function debtorPdf(list){
 try{const opt={...Theme.pdfColors(),logo:await pdfPrep(),season:season.slice(0,4)+'/'+String(+season.slice(0,4)+1).slice(2)},f=Store.debtorsPdf(list,'file',opt);
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:'Offene Beträge'});return}catch(e){if(e.name==='AbortError')return}}
  Store.debtorsPdf(list,'download',opt);toast('PDF gespeichert')}catch(e){toast(e.message||'Das PDF konnte nicht erstellt werden.',true)}
}
async function catalogCard(){
 try{const opt={...Theme.pdfColors(),logo:await pdfPrep()},f=Store.catalogPdf('file',opt);
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:'Strafenkatalog'});return}catch(e){if(e.name==='AbortError')return}}
  Store.catalogPdf('download',opt);toast('PDF gespeichert')}catch(e){toast(e.message||'Das PDF konnte nicht erstellt werden.',true)}
}
function seasonCard(cur){shareCard(seasonCardData(cur))}
function seasonCardData(cur){
 const end=String(+cur.slice(0,4)+1)+cur.slice(4),inS=e=>e.date.slice(0,7)>=cur&&e.date.slice(0,7)<end,es=activeEntries().filter(e=>e.kind==='charge'&&!e.transfer&&inS(e));
 const pen=es.filter(e=>e.category==='Strafen'),drk=es.filter(e=>e.category==='Getränke'),pays=activeEntries().filter(e=>e.kind==='payment'&&!e.transfer&&inS(e));
 const topBy=(xs,key)=>{const m=new Map();for(const e of xs){const k=key(e);const o=m.get(k)||{k,c:0,q:0};o.c+=e.cents;o.q+=e.quantity||1;m.set(k,o)}return [...m.values()].sort((a,b)=>b.c-a.c)[0]};
 const king=topBy(pen,e=>e.player),thirst=topBy(drk,e=>e.player),topFine=(()=>{const m=new Map();for(const e of pen)m.set(e.label,(m.get(e.label)||0)+(e.quantity||1));const t=[...m].sort((a,b)=>b[1]-a[1])[0];return t&&{k:t[0],q:t[1]}})();
 const bal=activeEntries().filter(e=>!e.transfer&&['opening','income','expense','payment'].includes(e.kind)).reduce((s,e)=>s+(e.kind==='expense'?-e.cents:e.cents),0);
 const rows=[['Strafen',eur(sum(pen))],['Getränke',eur(sum(drk))],['Eingezahlt',eur(sum(pays))],king?['Strafenkönig: '+name(king.k),eur(king.c)]:null,thirst?['Durstigster: '+name(thirst.k),eur(thirst.c)]:null,topFine?['Häufigste Strafe: '+topFine.k,topFine.q+'×']:null].filter(Boolean);
 return ({head:['Überblick','Betrag'],title:'Saisonbilanz '+seasonLbl(cur),sub:es.length+' Buchungen · '+new Set(es.map(e=>e.player)).size+' Spieler',hero:eur(sum(es)),heroLabel:'Gebucht in der Saison',rows,total:['Kassenstand',eur(bal)],file:'Saisonbilanz_'+cur.slice(0,4)+'.png'});
}
// ---------- Monatsabschluss: Schritt für Schritt ----------
const getClose=m=>Object.fromEntries(markOf('close-'+m).map(k=>[k,1]));
function markClose(m,k){return markAdd('close-'+m,k)}
const RECUR_HINT={1:'Jeden Monat bekommt jeder aktive Spieler diesen Betrag als Buchung.',12:'Einmal pro Saison, immer im Startmonat, bekommt jeder aktive Spieler diesen Betrag als Buchung.'};
const recurNext=r=>{let m=r.start;if(r.last&&r.last>=r.start){m=r.last;for(let i=0;i<(r.every===12?12:1);i++){let [y,mo]=m.split('-').map(Number);mo++;if(mo>12){mo=1;y++}m=`${y}-${String(mo).padStart(2,'0')}`}}return m};
function recurDialog(r){const ev=r?.every===12?12:1;
 dialog(`<h2>${r?'Beitrag bearbeiten':'Wiederkehrender Beitrag'}</h2>${field('Bezeichnung',`<input name="label" required maxlength="100" value="${esc(r?.label||'')}" placeholder="z. B. Monatsbeitrag">`)}${field('Wie oft?','<div class="segmented">'+[[1,'Monatlich'],[12,'Pro Saison']].map(([v,l])=>`<label><input type="radio" name="every" value="${v}" ${v===ev?'checked':''}><span>${l}</span></label>`).join('')+'</div>')}<div class="formgrid">${field('Betrag pro Spieler',`<input name="amount" required inputmode="decimal" value="${r?(r.cents/100).toFixed(2).replace('.',','):''}" placeholder="0,00">`)}${field('Ab Monat',`<input type="month" name="start" required value="${r?.start||today().slice(0,7)}">`)}</div>
 <p class="muted small"><span id="recurHint">${RECUR_HINT[ev]}</span> Er erscheint wie Strafen in den offenen Beträgen und Erinnerungen.</p>${r?`<label class="checkline"><input type="checkbox" name="paused" ${r.active?'':'checked'}><span>Pausieren</span></label><button type="button" class="textbtn danger-text" id="recurDel">Beitrag entfernen</button>`:''}`,
 'Speichern',f=>{(async()=>{const b=$('#modalSubmit');b.disabled=true;try{await post('recurring',{id:r?.id,label:f.get('label'),amount:f.get('amount'),start:f.get('start'),every:+f.get('every'),active:!f.get('paused')});await load();closeSheet();render();toast('Gespeichert');await runRecurring()}catch(e){$('#formError').textContent=e.message;b.disabled=false}})();return null});
 $$('input[name=every]').forEach(i=>i.onchange=()=>{const v=+i.value;$('#recurHint').textContent=RECUR_HINT[v];const st=$('input[name=start]');if(v===12&&!r&&st.value===today().slice(0,7))st.value=state.meta.season;if(!r)$('input[name=label]').placeholder=v===12?'z. B. Saisonbeitrag':'z. B. Monatsbeitrag'});
 if($('#recurDel'))$('#recurDel').onclick=async()=>{try{await post('recurring',{remove:r.id});await load();closeSheet();render();toast('Beitrag entfernt. Bereits gebuchte Beträge bleiben.')}catch(e){toast(e.message,true)}};
}
// Einmalig: bisherige Merker aus dem Browser in die Kassendaten übernehmen
async function migrateMarks(){try{if(localStorage.getItem('mk-marks-moved'))return;const m=monthKey(),todo=[];
 const rd=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}};
 for(const [ls,key] of [['mk-sent-'+m,'sent-'+m],['mk-sent-'+m+'-skip','skip-'+m],['mk-sent-'+m+'-paid','paid-'+m]]){const a=rd(ls);if(Array.isArray(a))for(const v of a)if(!markOf(key).includes(String(v)))todo.push([key,v])}
 for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);let mm;if((mm=/^mk-close-(\d{4}-\d{2})$/.exec(k))){const o=rd(k)||{};for(const s of Object.keys(o))todo.push(['close-'+mm[1],s])}else if((mm=/^mk-fsent-(\d+)$/.exec(k))){for(const v of rd(k)||[])todo.push(['fsent-'+mm[1],v])}}
 for(const [k,v] of todo)await post('mark',{key:k,add:String(v)});if(todo.length)await load();localStorage.setItem('mk-marks-moved','1')}catch{}}
async function runRecurring(){
 const m=today().slice(0,7);if(!(state.meta.recurring||[]).some(r=>r.active&&recurNext(r)<=m))return;
 try{const r=await post('recurring_run',{month:today().slice(0,7)});if(r.made&&r.made.length){await load();render();const n=r.made.length;done(n===1?`${r.made[0].label} für ${monthLabel(r.made[0].month)} gebucht (${r.made[0].players} Spieler)`:`${n} wiederkehrende Beiträge gebucht`)}}catch(e){toast(e.message,true)}
}
function seasonCloseDialog(){
 const cur=state.meta.season,next=String(+cur.slice(0,4)+1)+cur.slice(4),lbl=s=>s.slice(0,4)+'/'+String(+s.slice(0,4)+1).slice(2);
 const old=activeEntries().filter(e=>e.kind==='charge'&&e.date.slice(0,7)>=cur&&e.date.slice(0,7)<next),openSum=openAmount(old),debt=new Set(old.filter(e=>e.cents-paid(e.id)>0).map(e=>e.player)).size;
 const bal=activeEntries().filter(e=>!e.transfer&&['opening','income','expense','payment'].includes(e.kind)).reduce((s,e)=>s+(e.kind==='expense'?-e.cents:e.cents),0);
 dialog(`<h2>Saison ${lbl(cur)} abschließen</h2>${field('Neue Saison beginnt',`<input type="month" name="season" required value="${next}">`)}
 <label class="checkline"><input type="checkbox" name="pdf" checked><span><b>Jahresübersicht als PDF</b><br><small class="muted">Alle Spieler mit Strafen, Getränken, Beiträgen, Bezahlt und Offen.</small></span></label>
 <label class="checkline"><input type="checkbox" name="carry" ${openSum?'checked':'disabled'}><span><b>Offene Beträge übernehmen</b><br><small class="muted">${openSum?`${eur(openSum)} von ${debt} Spieler${debt===1?'':'n'} werden als „Übertrag“ in die neue Saison gebucht. Ohne Haken bleiben sie in der alten Saison stehen.`:'In dieser Saison ist nichts mehr offen.'}</small></span></label>
 <label class="checkline"><input type="checkbox" name="payout" id="payoutBox"><span><b>Kassenstand ausbuchen</b><br><small class="muted">Nur wenn das Geld abgegeben wird (z. B. an den Verein oder für die Abschlussfeier). Bucht ${eur(Math.max(bal,0))} als Ausgabe. Ohne Haken läuft der Kassenstand einfach weiter.</small></span></label>
 <div id="payoutWrap" hidden>${field('Wofür?','<input name="payoutLabel" maxlength="300" placeholder="z. B. An den Verein abgegeben">')}</div>`,
 'Saison abschließen',f=>{(async()=>{const b=$('#modalSubmit');b.disabled=true;
  try{if(f.get('pdf'))Store.seasonPdf(cur,'download',{...Theme.pdfColors(),logo:await pdfPrep()});
   const closed=cur,card=seasonCardData(cur);await post('season_close',{season:f.get('season'),carry:!!f.get('carry'),payout:!!f.get('payout'),payoutLabel:f.get('payoutLabel')});await load();season=state.meta.season;render();
   dialog(`<h2>Saison ${lbl(closed)} abgeschlossen</h2><p class="muted">Die neue Saison ${lbl(season)} läuft. Magst du die Bilanz der alten Saison mit der Mannschaft teilen?</p><div class="summary-box"><b>Saisonbilanz ${lbl(closed)}</b><span>Gesamtsumme, Strafenkönig, durstigster Spieler, häufigste Strafe und Kassenstand als PDF</span></div>`,'Saisonbilanz teilen',()=>{shareCard(card);closeSheet();return null});$('#closeDialog').textContent='Später';}
  catch(e){$('#formError').textContent=e.message;b.disabled=false}})();return null});
 $('#payoutBox').onchange=e=>$('#payoutWrap').hidden=!e.target.checked;
}
function closeMonthDialog(m){
 if(!m){const d=new Date();if(d.getDate()<=10)d.setDate(0);m=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`}const c=getClose(m),es=charges(null,m);
 const debtors=state.players.filter(p=>openAmount(charges(p.id))>0).length,noCharges=!es.length;
 const exported=state.lastExport&&state.lastExport.slice(0,7)>=m;
 const step=(k,ok,n,t,sub,btn)=>`<div class="closestep ${ok?'ok':''}"><span class="stepno">${ok?icon('check'):n}</span><div><b>${t}</b><small>${sub}</small></div>${btn}</div>`;
 const ms=months().filter(x=>x<=today().slice(0,7));if(!ms.includes(m))ms.push(m);
 dialog(`<h2>Monatsabschluss</h2>${field('Monat',`<select id="closeMonth">${options(ms.reverse(),x=>x,monthLabel,m)}</select>`)}
 <div class="closesteps">
 ${step('charges',c.charges,1,'Alles erfasst?',noCharges?'In diesem Monat ist noch nichts gebucht.':`${es.length} Buchungen, ${eur(sum(es))}`,`<button type="button" class="btn small" data-close="charges">${c.charges?'Ansehen':'Prüfen'}</button>`)}
 ${step('remind',c.remind||!debtors,2,'Alle erinnern',debtors?`${debtors} Spieler mit offenem Betrag`:'Niemand hat etwas offen',debtors?`<button type="button" class="btn small" data-close="remind">Starten</button>`:'')}
 ${step('report',c.report,3,'Monatsbericht teilen','PDF in die WhatsApp-Gruppe oder ausdrucken',`<button type="button" class="btn small" data-close="report">Teilen</button>`)}
 ${step('backup',c.backup||exported,4,'Sicherung speichern',state.lastExport?'Zuletzt '+esc(state.lastExport.slice(0,10).split('-').reverse().join('.')):'Noch keine Sicherung',`<button type="button" class="btn small" data-close="backup">Sichern</button>`)}
 </div>`,'Fertig',()=>{closeSheet();return null});
 $('#closeMonth').onchange=e=>closeMonthDialog(e.target.value);
 $$('[data-close]').forEach(b=>b.onclick=async()=>{const k=b.dataset.close;
  if(k==='charges'){await markClose(m,'charges');closeSheet();show('recent')}
  else if(k==='remind'){await markClose(m,'remind');bulkRemind()}
  else if(k==='report'){if(await shareReport(m))closeMonthDialog(m)}
  else if(k==='backup'){await downloadBackup();await markClose(m,'backup');closeMonthDialog(m)}});
}
// ---------- Monatsabrechnung: alle Spieler mit offenem Betrag nacheinander erinnern ----------
// Merker liegen in den Kassendaten (state.meta.marks) und laufen so über den Sync auf alle Geräte
const markOf=k=>(state.meta.marks||{})[k]||[];
async function markAdd(k,v){try{await post('mark',{key:k,add:String(v)});await load()}catch(e){toast(e.message,true)}}
async function markReset(...ks){try{for(const k of ks)await post('mark',{key:k,reset:true});await load()}catch(e){toast(e.message,true)}}
const monthKey=()=>today().slice(0,7);
const getSent=()=>markOf('sent-'+monthKey()).map(Number);
const getSkip=()=>markOf('skip-'+monthKey()).map(Number);
const getPaid=()=>markOf('paid-'+monthKey()).map(Number);
let bulkTpl=0;
function bulkRemind(){
 const pd=getPaid(),list=state.players.map(p=>{const es=charges(p.id);return {p,es,open:openAmount(es)}}).filter(x=>x.open>0||pd.includes(x.p.id)).sort((a,b)=>a.p.name.localeCompare(b.p.name,'de'));
 const tpls=reminderTemplates();if(bulkTpl>=tpls.length)bulkTpl=0;
 const sent=getSent(),skip=getSkip(),isDone=x=>!x.open||sent.includes(x.p.id)||skip.includes(x.p.id),next=list.find(x=>!isDone(x)),ndone=list.filter(isDone).length;
 const msg=next?fillTemplate(tpls[bulkTpl][1],reminderData(next.p,next.es)):'';
 dialog(`<h2>Alle erinnern</h2><div class="bulkprog"><div style="width:${list.length?Math.round(ndone/list.length*100):0}%"></div></div><p class="muted small">${ndone} von ${list.length} erledigt${state.meta.paypal?'':' · Tipp: PayPal-Link in der Verwaltung hinterlegen'}</p>
 <div class="chips tplchips">${tpls.map(([n],i)=>`<button type="button" class="chip ${i===bulkTpl?'checked':''}" data-btpl="${i}">${esc(n)}</button>`).join('')}</div>
 ${next?`<div class="bulknext">${avatar(next.p.name,next.p.photo)}<div><b>${esc(next.p.name)}</b><small>${eur(next.open)} offen</small></div><span class="bulkbtns"><button type="button" class="textbtn" id="bulkPaid">Hat bezahlt</button><button type="button" class="textbtn" id="bulkSkip">Überspringen</button></span></div>${field('Nachricht',`<textarea name="msg" rows="7">${esc(msg)}</textarea>`)}`:`<div class="summary-box"><b>Alle erledigt</b><span>Für diesen Monat ist niemand mehr übrig.</span></div>`}
 <div class="bulklist">${list.map(x=>`<div><span>${esc(x.p.name)}</span>${x.open?`<button type="button" class="textbtn paidbtn" data-paid="${x.p.id}">Hat bezahlt</button>`:''}<span class="amount ${!x.open||sent.includes(x.p.id)?'ok':skip.includes(x.p.id)?'':'warn'}">${!x.open?'bezahlt':sent.includes(x.p.id)?'erinnert · '+eur(x.open):skip.includes(x.p.id)?'übersprungen':eur(x.open)}</span></div>`).join('')}</div>
 ${ndone?'<button type="button" class="textbtn" id="bulkReset">Liste zurücksetzen</button>':''}`,
 next?`WhatsApp an ${esc(next.p.name.split(' ')[0])}`:'Fertig',f=>{
  if(!next){closeSheet();return null}
  openWhatsApp(next.p,f.get('msg'));markAdd('sent-'+monthKey(),next.p.id).then(bulkRemind);return null});
 $$('[data-btpl]').forEach(b=>b.onclick=()=>{bulkTpl=+b.dataset.btpl;bulkRemind()});
 if($('#bulkSkip'))$('#bulkSkip').onclick=()=>markAdd('skip-'+monthKey(),next.p.id).then(bulkRemind);
 if($('#bulkPaid'))$('#bulkPaid').onclick=()=>payOpenDialog(next.p,next.es,bulkRemind);
 $$('[data-paid]').forEach(b=>b.onclick=()=>{const x=list.find(x=>x.p.id===+b.dataset.paid);payOpenDialog(x.p,x.es,bulkRemind)});
 if($('#bulkReset'))$('#bulkReset').onclick=()=>markReset('sent-'+monthKey(),'skip-'+monthKey(),'paid-'+monthKey()).then(bulkRemind);
}
function confirmReplace(t){t.select();toast('Feld ist nicht leer – erst leeren, dann übernehmen.');return false}
function remindDialog(p,es,idx=0){
 const tpls=reminderTemplates(),data=reminderData(p,es),text=fillTemplate(tpls[idx][1],data);
 dialog(`<h2>Zahlungserinnerung</h2><div class="chips tplchips">${tpls.map(([n],i)=>`<button type="button" class="chip ${i===idx?'checked':''}" data-tpl="${i}">${esc(n)}</button>`).join('')}</div>${field('Nachricht',`<textarea name="msg" rows="11">${esc(text)}</textarea>`)}<p class="muted small">„WhatsApp öffnen“ startet WhatsApp${p.phone?` direkt im Chat mit ${esc(data.vorname)}`:`, dort wählst du ${esc(data.vorname)} aus (oder Handynummer im Profil hinterlegen)`}.${state.meta.paypal?'':' Tipp: In der Verwaltung kannst du einen PayPal-Link hinterlegen.'} Eigene Vorlage: Verwaltung → Zahlungserinnerung.</p><button type="button" class="btn ghost" id="copyMsg" style="width:100%">Text kopieren</button>`,'WhatsApp öffnen',f=>{openWhatsApp(p,f.get('msg'));closeSheet();return null});
 $$('[data-tpl]').forEach(b=>b.onclick=()=>remindDialog(p,es,+b.dataset.tpl));
 $('#copyMsg').onclick=async()=>{try{await navigator.clipboard.writeText($('#modalForm').msg.value);toast('Text kopiert')}catch{toast('Kopieren nicht möglich',true)}};
}
const isStaff=p=>p.role==='staff'||p.role==='both',roleLabel=p=>({staff:'Trainer/Staff',both:'Spieler & Trainer/Staff'})[p.role]||'Spieler';
function profileChips(p){
 const bd=p.birthday?`${new Date(p.birthday+'T12:00:00').toLocaleDateString('de-DE',{day:'numeric',month:'long'})} · ${age(p.birthday)} Jahre`:'';
 const items=[p.number?['shirt-running','Nr. '+p.number]:null,bd?['cake-birthday',bd]:null,p.shirt?['@tshirt','Trikot '+p.shirt]:null,p.jacket?['@jacket','Jacke/Pulli '+p.jacket]:null,p.shorts?['@pants','Hose '+p.shorts]:null].filter(Boolean);
 return `<div class="profile-chips">${[[isStaff(p)?'whistle':'football',roleLabel(p)],...items].map(([i,t])=>`<span class="pchip">${i[0]==='@'?icon(i.slice(1)):fi(i)}${esc(t)}</span>`).join('')}${items.length?'':`<button class="profile-empty pchip" id="addProfile">${icon('plus')}Nummer, Geburtstag, Größen</button>`}</div>`;
}
// Alles Offene eines Spielers in einem Schritt als bezahlt buchen
function payOpenDialog(p,es,back){
 const open=openAmount(es),ms=[...new Set(es.filter(e=>e.cents-paid(e.id)>0).map(e=>e.date.slice(0,7)))].sort();
 dialog(`<h2>${esc(p.name)} hat bezahlt</h2><div class="summary-box"><b>${eur(open)}</b><span>${ms.map(monthLabel).join(', ')}</span></div>${field('Datum',`<input type="date" name="date" value="${today()}" required>`)}${methodField()}<p class="muted small">Alle offenen Beträge werden als bezahlt gebucht, je Monat eine Zahlung. Teilzahlungen gehen weiter über „Zahlung“.</p>`,'Als bezahlt buchen',f=>{(async()=>{const b=$('#modalSubmit');b.disabled=true;
  try{await post('pay_open',{player:p.id,months:ms,date:f.get('date'),method:f.get('method')});await load();
   if(back){await markAdd('paid-'+monthKey(),p.id);render();back()}else{closeSheet();render()}done(`${p.name.split(' ')[0]}: ${eur(open)} bezahlt`)}
  catch(e){$('#formError').textContent=e.message;b.disabled=false}})();return null});
 if(back){const c=$('#closeDialog');c.textContent='Zurück';c.onclick=back}
}
function paymentDialog(p){
 const ms=[...new Set(activeEntries().filter(e=>e.kind==='charge'&&e.player===p.id).map(e=>e.date.slice(0,7)))].sort().reverse();const selected=ms.find(m=>openAmount(charges(p.id,m))>0)||month;
 dialog(`<h2>Zahlung von ${esc(p.name)}</h2>${field('Für welchen Monat?',`<select name="month" id="payMonth">${options(ms.length?ms:[month],x=>x,x=>{const o=openAmount(charges(p.id,x));return monthLabel(x)+(o?' · offen '+eur(o):' · bezahlt')},selected)}</select>`)}<p class="muted small">Die Zahlung wird im gewählten Monat zuerst den ältesten offenen Buchungen zugeordnet. Teilzahlungen sind möglich.</p><div class="formgrid">${field('Betrag in Euro','<input name="amount" id="payAmount" inputmode="decimal" required>')}${field('Datum',`<input type="date" name="date" value="${today()}" required>`)}</div>${methodField()}${field('Notiz (optional)','<input name="note" maxlength="300" placeholder="z. B. bar bezahlt">')}`,'Zahlung speichern',f=>({action:'payment',data:{player:p.id,month:f.get('month'),date:f.get('date'),amount:f.get('amount'),note:f.get('note'),method:f.get('method')}}));
 const update=()=>{const amount=openAmount(charges(p.id,$('#payMonth').value));$('#payAmount').value=(amount/100).toFixed(2).replace('.',',')};$('#payMonth').onchange=update;update();
}
const SIZES=['XS','S','M','L','XL','XXL','3XL','4XL'];
const sizeSelect=(n,v)=>`<select name="${n}"><option value="">–</option>${options(SIZES,x=>x,x=>x,v)}${v&&!SIZES.includes(v)?`<option selected>${esc(v)}</option>`:''}</select>`;
const age=b=>{if(!b)return null;const d=new Date(b+'T12:00:00'),n=new Date();let a=n.getFullYear()-d.getFullYear();if(n.getMonth()<d.getMonth()||(n.getMonth()===d.getMonth()&&n.getDate()<d.getDate()))a--;return a};
const hasEntries=p=>state.entries.some(e=>e.player===p.id);
// Beleg-Foto: lange Seite max. 1100 px, JPEG, damit Sicherung und Sync klein bleiben
async function readReceipt(file){
 if(!file)return '';if(!/^image\//.test(file.type))throw Error('Bitte ein Bild auswählen.');
 const url=URL.createObjectURL(file);
 try{const img=await new Promise((ok,bad)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>bad(Error('Das Bild konnte nicht gelesen werden.'));i.src=url});
  let q=.7,max=1100,out='';for(let n=0;n<4;n++){const k=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);
   const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);out=c.toDataURL('image/jpeg',q);if(out.length<300000)break;q-=.15;max-=200}
  if(out.length>=300000)throw Error('Das Foto ist zu groß.');return out}
 finally{URL.revokeObjectURL(url)}
}
async function readPhoto(file){
 if(!file)return '';if(!/^image\//.test(file.type))throw Error('Bitte ein Bild auswählen.');
 const url=URL.createObjectURL(file);
 try{const img=await new Promise((ok,bad)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>bad(Error('Das Bild konnte nicht gelesen werden.'));i.src=url});
  const S=240,w=img.naturalWidth,h=img.naturalHeight,m=Math.min(w,h),c=document.createElement('canvas');c.width=c.height=S;
  c.getContext('2d').drawImage(img,(w-m)/2,(h-m)/2,m,m,0,0,S,S);return c.toDataURL('image/jpeg',0.8)}
 finally{URL.revokeObjectURL(url)}
}
function playerDialog(p){
 let photo=p?.photo||'';
 dialog(`<h2>${p?'Spieler bearbeiten':'Neuer Spieler'}</h2><div class="photo-edit"><span id="photoPrev">${avatar(p?.name||'?',photo)}</span><label class="btn">${icon('upload')}Profilbild<input type="file" id="photoFile" accept="image/*" hidden></label><button type="button" class="btn ghost" id="photoDel" ${photo?'':'hidden'}>Entfernen</button></div>${field('Name',`<input name="name" value="${esc(p?.name||'')}" maxlength="100" required autocomplete="off">`)}
 ${field('Kategorie','<div class="segmented">'+[['player','Spieler'],['staff','Trainer/Staff'],['both','Beides']].map(([v,l])=>`<label><input type="radio" name="role" value="${v}" ${(['staff','both'].includes(p?.role)?p.role:'player')===v?'checked':''}><span>${l}</span></label>`).join('')+'</div>')}
 <div class="formgrid">${field('Trikotnummer',`<input name="number" value="${esc(p?.number||'')}" inputmode="numeric" maxlength="3" placeholder="z. B. 10">`)}${field('Geburtstag',`<input type="date" name="birthday" value="${esc(p?.birthday||'')}" min="1900-01-01" max="${today()}">`)}</div>
 ${field('Handynummer (optional, für WhatsApp-Erinnerungen)',`<input name="phone" type="tel" value="${esc(p?.phone||'')}" maxlength="20" placeholder="z. B. 0171 1234567" autocomplete="off">`)}
 <div class="formgrid three">${field('Trikot',sizeSelect('shirt',p?.shirt))}${field('Jacke/Pullover',sizeSelect('jacket',p?.jacket))}${field('Hose',sizeSelect('shorts',p?.shorts))}</div>
 ${p?field('Status','<div class="segmented">'+`<label><input type="radio" name="active" value="1" ${p.active?'checked':''}><span>Aktiv</span></label><label><input type="radio" name="active" value="0" ${!p.active?'checked':''}><span>Inaktiv</span></label>`+'</div><p class="muted small">Inaktive Spieler behalten ihre Buchungen.</p>'):''}
 ${p?`<button type="button" class="btn ghost danger" id="deletePlayer" style="width:100%">Spieler löschen</button>`:''}`,'Speichern',f=>({action:'player',data:{id:p?.id,name:f.get('name'),active:f.get('active')!=='0',role:f.get('role'),number:f.get('number'),birthday:f.get('birthday'),photo,shirt:f.get('shirt'),jacket:f.get('jacket'),shorts:f.get('shorts'),phone:f.get('phone')}}));
 const setPhoto=v=>{photo=v;$('#photoPrev').innerHTML=avatar($('#modalForm input[name=name]').value||p?.name||'?',photo);$('#photoDel').hidden=!photo};
 $('#photoFile').onchange=async e=>{try{setPhoto(await readPhoto(e.target.files[0]))}catch(err){$('#formError').textContent=err.message}};
 $('#photoDel').onclick=()=>setPhoto('');
 if(p)$('#deletePlayer').onclick=()=>deletePlayerDialog(p);
}
function deletePlayerDialog(p){
 if(hasEntries(p)){dialog(`<h2>${esc(p.name)} löschen?</h2><p class="muted">Dieser Spieler hat Buchungen. Damit Kasse und alte Monatsberichte stimmen, kann er nicht gelöscht werden. Du kannst ihn stattdessen auf inaktiv setzen: Er verschwindet aus der Schnelleingabe, seine Historie bleibt erhalten.</p>`,p.active?'Inaktiv setzen':'Schließen',()=>p.active?{action:'player',data:{id:p.id,name:p.name,active:false}}:(closeSheet(),null));return}
 dialog(`<h2>${esc(p.name)} löschen?</h2><p class="muted">Der Spieler hat keine Buchungen und wird endgültig entfernt. Eine automatische Sicherung des vorherigen Stands wird angelegt.</p>`,'Endgültig löschen',()=>({action:'player_delete',data:{id:p.id}}),{danger:true});
 $('#modalForm').addEventListener('submit',()=>{playerId=null},{once:true});
}

// ---------- Kasse ----------
function cashView(){
 const es=state.entries.filter(e=>e.kind!=='charge'&&!e.transfer&&inSeason(e)),all=activeEntries().filter(e=>e.kind!=='charge'&&!e.transfer);const balance=all.reduce((s,e)=>s+(e.kind==='expense'?-e.cents:e.cents),0),opening=all.some(e=>e.kind==='opening');
 $('#content').innerHTML=head('Kasse','Echte Geldbewegungen, getrennt von offenen Beträgen.')+
 `<section class="hero"><div class="hero-label">${opening?'Kassenbestand':'Erfasste Geldbewegungen'}</div><div class="hero-value">${eur(balance)}</div><div class="hero-sub">Über alle Saisons</div><div class="hero-stats"><div><span>Einnahmen Saison</span><b>${eur(sum(es.filter(e=>!e.cancelled&&['income','payment'].includes(e.kind))))}</b></div><div><span>Ausgaben Saison</span><b>${eur(sum(es.filter(e=>!e.cancelled&&e.kind==='expense')))}</b></div></div></section>
 <div class="cashacts"><div class="duo"><button class="btn tile" id="income">${icon('arrowDown')}Einnahme</button><button class="btn tile" id="expense">${icon('arrowUp')}Ausgabe</button></div>
 <div class="duo cashtools"><button type="button" class="btn tile" id="ppStart">${icon('upload')}PayPal-Abgleich</button><button type="button" class="btn tile" id="cashbook">${icon('book')}Kassenbuch</button></div></div><input type="file" id="ppFile" accept=".csv,text/csv,text/plain" hidden>
 ${!opening?notice('Der Anfangsbestand fehlt. Trage den Bestand vor den hier erfassten Geldbewegungen ein. <button class="textbtn" id="opening">Anfangsbestand erfassen</button>'):''}
 <section class="panel"><div class="panel-head"><h2>Geldbewegungen</h2><button type="button" class="textbtn small" id="csvCash">${icon('download')} Als CSV</button></div>${monthGroups(es,cashSum)||empty('Noch keine Geldbewegungen in dieser Saison.')}</section>`;
 $('#ppStart').onclick=ppHelp;
 $('#ppFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)paypalImport(f)};
 $('#cashbook').onclick=async()=>{try{Store.cashbookPdf(season,'download',{...Theme.pdfColors(),logo:await pdfPrep()})}catch(err){toast(err.message,true)}};
 $('#csvCash').onclick=()=>Store.csv();$('#income').onclick=()=>cashDialog('income');$('#expense').onclick=()=>cashDialog('expense');if($('#opening'))$('#opening').onclick=()=>cashDialog('opening');bindEntries();
}
// ---------- PayPal-Abgleich ----------
function ppHelp(){dialog(`<h2>PayPal-Abgleich</h2><p class="muted">Zahlungen, die per PayPal eingegangen sind, verbucht teamtaler aus einer Umsatzliste von PayPal. Die PayPal-App kann diese Liste nicht exportieren, daher im Browser:</p><ol class="steps"><li>paypal.com öffnen und anmelden</li><li><b>Aktivitäten</b> › <b>Kontoauszüge</b> bzw. <b>Aktivitäten herunterladen</b></li><li>Format <b>CSV</b> und den Zeitraum wählen, z. B. letzter Monat</li><li>Unten „Datei auswählen“ tippen und die Liste öffnen</li></ol><p class="muted small">teamtaler ordnet die Zahlungen den Spielern zu und merkt sich jede Zuordnung. Schon gebuchte Zahlungen werden übersprungen. Die Datei bleibt auf deinem Gerät.</p>`,'Datei auswählen',()=>{closeSheet();$('#ppFile').click();return null})}
function parseCsv(text){
 text=text.replace(/^\uFEFF/,'');const first=text.split(/\r?\n/)[0]||'',sep=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?';':(first.match(/\t/g)||[]).length>(first.match(/,/g)||[]).length?'\t':',';
 const rows=[];let row=[],cell='',q=false;
 for(let i=0;i<text.length;i++){const ch=text[i];
  if(q){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=ch}
  else if(ch==='"')q=true;else if(ch===sep){row.push(cell);cell=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}else cell+=ch}
 if(cell||row.length){row.push(cell);rows.push(row)}
 return rows.filter(r=>r.some(c=>c.trim()));
}
const ppMoney=v=>{v=String(v||'').replace(/[^\d,.\-]/g,'');if(!v)return NaN;const c=v.lastIndexOf(','),d=v.lastIndexOf('.');if(c>d)v=v.replace(/\./g,'').replace(',','.');else v=v.replace(/,/g,'');return Math.round(parseFloat(v)*100)};
const ppDate=v=>{v=String(v||'').trim();let m;
 if((m=/^(\d{4})-(\d{2})-(\d{2})/.exec(v)))return `${m[1]}-${m[2]}-${m[3]}`;
 if((m=/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/.exec(v)))return `${m[3].length===2?'20'+m[3]:m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
 if((m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(v))){let [a,b]=[+m[1],+m[2]];if(a>12)[a,b]=[b,a];return `${m[3]}-${String(a).padStart(2,'0')}-${String(b).padStart(2,'0')}`}
 return ''};
const fold=t=>String(t||'').toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean);
function ppMatch(nameText,noteText,players){
 const nt=fold(nameText),xt=fold(noteText);let best=null,bs=0,tie=false;
 for(const p of players){const pt=fold(p.name);if(!pt.length)continue;let sc=0;
  for(const t of pt){if(nt.includes(t))sc+=2;else if(xt.includes(t))sc+=1}
  if(nt.join(' ')===pt.join(' '))sc+=5;if(pt.length>1&&nt.includes(pt[pt.length-1])&&nt.includes(pt[0]))sc+=2;
  if(sc>bs){best=p;bs=sc;tie=false}else if(sc&&sc===bs)tie=true}
 return bs>=2&&!tie?best:null}
const playerOpen=pid=>{const es=activeEntries().filter(e=>e.kind==='charge'&&e.player===pid);return {open:openAmount(es),months:[...new Set(es.filter(e=>e.cents-paid(e.id)>0).map(e=>e.date.slice(0,7)))].sort()}};
async function paypalImport(file){
 let rows;try{rows=parseCsv(await file.text())}catch{return toast('Die Datei konnte nicht gelesen werden.',true)}
 if(rows.length<2)return toast('In der Datei wurden keine Buchungen gefunden.',true);
 const h=rows[0].map(x=>x.trim().toLowerCase()),col=(...ns)=>{for(const n of ns){const i=h.findIndex(x=>x===n);if(i>=0)return i}for(const n of ns){const i=h.findIndex(x=>x.includes(n));if(i>=0)return i}return -1};
 const C={date:col('datum','date'),name:col('name'),gross:col('brutto','gross','betrag','amount'),status:col('status'),type:col('typ','type','beschreibung','description'),tx:col('transaktionscode','transaction id','transaktions-id','transaktion'),note:col('hinweis','note','betreff','subject','nachricht','message'),cur:col('währung','currency')};
 if(C.gross<0||C.name<0||C.date<0)return toast('Das sieht nicht nach einem PayPal-Export aus. Es fehlen die Spalten Datum, Name oder Brutto.',true);
 const booked=new Set(state.meta.paypalTx||[]),players=state.players,map={...(()=>{try{return JSON.parse(localStorage.getItem('mk-pp-map')||'{}')}catch{return {}}})(),...(state.meta.ppMap||{})};
 let skipped=0,known=0;const items=[];
 for(const r of rows.slice(1)){const g=ppMoney(r[C.gross]),st=C.status>=0?String(r[C.status]||''):'',ty=C.type>=0?String(r[C.type]||''):'',cur=C.cur>=0?String(r[C.cur]||'EUR').trim():'EUR';
  if(!(g>0)||(st&&!/abgeschlossen|completed|erfolgreich|gutgeschrieben/i.test(st))||/bank|umrechnung|conversion|einbehalt|hold|rückbuchung|reversal|erstattung|refund/i.test(ty)||(cur&&cur!=='EUR')){skipped++;continue}
  const tx=C.tx>=0?String(r[C.tx]||'').trim():'',date=ppDate(r[C.date]);if(!date){skipped++;continue}
  if(tx&&booked.has(tx)){known++;continue}
  const nm=String(r[C.name]||'').trim(),note=C.note>=0?String(r[C.note]||''):'',mapped=players.find(p=>p.id===map[nm.toLowerCase()]);
  const p=mapped||ppMatch(nm,note,players);items.push({date,name:nm,note,cents:g,tx,player:p?.id||''})}
 items.sort((a,b)=>(a.player?1:0)-(b.player?1:0));const unclear=items.filter(x=>!x.player).length;
 if(!items.length)return toast(known?`Alle ${known} Zahlungen aus der Datei sind schon gebucht.`:'Keine passenden PayPal-Eingänge in der Datei gefunden.',known?false:true);
 const opts=sel=>`<option value="">Nicht zuordnen</option>`+players.map(p=>`<option value="${p.id}" ${p.id===sel?'selected':''}>${esc(p.name)}${p.active?'':' (inaktiv)'}</option>`).join('');
 dialog(`<h2>PayPal-Abgleich</h2><p class="muted small">${items.length} Eingänge gefunden${unclear?` (<b>${unclear} unklar</b>, oben)`:', alle erkannt'}${known?`, ${known} schon gebucht`:''}${skipped?`, ${skipped} andere Buchungen ignoriert`:''}. Prüfe die Zuordnung. Gebucht wird höchstens der offene Betrag, älteste Monate zuerst.</p>
  <div class="pplist">${items.map((it,i)=>`<div class="pprow"><label class="checkline"><input type="checkbox" name="use${i}" ${it.player?'checked':''}><span><b>${esc(it.name||'Unbekannt')}</b> · ${eur(it.cents)} · ${it.date.split('-').reverse().join('.')}${it.note?`<br><small class="muted">${esc(it.note.slice(0,80))}</small>`:''}</span></label><select name="p${i}" aria-label="Spieler für ${esc(it.name)}">${opts(it.player)}</select><small class="ppinfo muted" id="ppi${i}"></small></div>`).join('')}</div>`,'Zahlungen buchen',f=>{(async()=>{
   const btn=$('#modalSubmit');btn.disabled=true;let n=0,sum=0,rest=0;const errs=[];const mp={...map};
   for(const [i,it] of items.entries()){const pid=+f.get('p'+i);if(!f.get('use'+i)||!pid)continue;const o=playerOpen(pid);
    if(it.name)mp[it.name.toLowerCase()]=pid;
    if(o.open<=0){errs.push(`${name(pid)}: nichts offen`);continue}
    const amt=Math.min(it.cents,o.open);
    try{await post('pay_open',{player:pid,months:o.months,date:it.date,amount:(amt/100).toFixed(2),tx:it.tx,method:payMethods().includes('paypal')?'paypal':'',note:'PayPal'+(it.note?' · '+it.note.slice(0,80):'')});await load();n++;sum+=amt;rest+=it.cents-amt}catch(e){errs.push(`${name(pid)}: ${e.message}`)}}
   const nmap={};for(const [k,v] of Object.entries(mp))if((state.meta.ppMap||{})[k]!==v)nmap[k]=v;if(Object.keys(nmap).length){try{await post('pp_map',{map:nmap});await load()}catch{}}try{localStorage.removeItem('mk-pp-map')}catch{}
   closeSheet();render();
   if(errs.length||rest)dialog(`<h2>${n} Zahlungen gebucht</h2><div class="summary-box"><b>${eur(sum)}</b><span>verbucht</span></div>${rest?`<p class="muted">${eur(rest)} lagen über dem offenen Betrag und wurden nicht verbucht (z. B. Guthaben oder Sonderkasse). Die kannst du bei Bedarf als Einnahme erfassen.</p>`:''}${errs.length?`<p class="muted">Nicht gebucht:</p><ul class="muted small">${errs.map(e=>`<li>${esc(e)}</li>`).join('')}</ul>`:''}`,'Fertig',()=>{closeSheet();return null});
   else done(`${n} PayPal-Zahlungen gebucht (${eur(sum)})`)})();return null});
 const info=i=>{const pid=+$(`[name=p${i}]`).value,el=$('#ppi'+i);if(!pid){el.textContent='';return}const o=playerOpen(pid);el.textContent=o.open>0?`offen ${eur(o.open)}${items[i].cents>o.open?` · ${eur(items[i].cents-o.open)} zu viel`:''}`:'nichts offen'};
 items.forEach((_,i)=>{info(i);$(`[name=p${i}]`).onchange=()=>{info(i);$(`[name=use${i}]`).checked=!!$(`[name=p${i}]`).value}});
}
function cashDialog(kind){dialog(`<h2>${kindLabel(kind)}</h2>${kind==='opening'?'<p class="muted">Bestand vor den bereits erfassten Einnahmen und Ausgaben. Das ist kein neuer Zahlungseingang.</p>':''}<div class="formgrid">${field('Betrag in Euro','<input name="amount" required inputmode="decimal" placeholder="0,00">')}${field('Datum',`<input type="date" name="date" required value="${kind==='opening'?season+'-01':today()}">`)}</div>${field('Wofür?',`<input name="label" required maxlength="300" value="${kind==='opening'?'Anfangsbestand':''}" placeholder="z. B. Mannschaftsabend">`)}${field('Notiz (optional)','<input name="note" maxlength="300">')}${kind==='expense'?`<label class="receiptpick"><input type="file" accept="image/*" id="receiptFile" hidden><span class="btn wide">${icon('upload')}<span id="receiptLbl">Beleg-Foto anhängen (optional)</span></span></label><img id="receiptPrev" class="receipt" alt="" hidden>`:''}`,'Speichern',f=>{(async()=>{const b=$('#modalSubmit');b.disabled=true;try{await post('cash',{kind,date:f.get('date'),amount:f.get('amount'),label:f.get('label'),note:f.get('note'),receipt:rc});await load();closeSheet();render();done(kindLabel(kind)+' gespeichert')}catch(e){$('#formError').textContent=e.message;b.disabled=false}})();return null});
 let rc='';const rf=$('#receiptFile');if(rf)rf.onchange=async()=>{try{rc=await readReceipt(rf.files[0]);$('#receiptPrev').src=rc;$('#receiptPrev').hidden=!rc;$('#receiptLbl').textContent=rc?'Anderes Foto wählen':'Beleg-Foto anhängen (optional)'}catch(e){toast(e.message,true)}}}

// ---------- Saison-Statistik ----------
function statsView(){
 const es=charges(),pen=es.filter(e=>e.category==='Strafen'),drk=es.filter(e=>e.category==='Getränke'),sp=sum(pen),sd=sum(drk),total=sum(es);
 const bar=(v,max,cls='')=>`<span class="sbar ${cls}"><i style="width:${max?Math.max(2,Math.round(v/max*100)):0}%"></i></span>`;
 const group=(xs,key)=>{const m=new Map();for(const e of xs){const k=key(e);const o=m.get(k)||{k,cents:0,qty:0};o.cents+=e.cents;o.qty+=e.quantity||1;m.set(k,o)}return [...m.values()].sort((a,b)=>b.cents-a.cents)};
 const top=group(pen,e=>e.label).slice(0,8),kings=group(pen,e=>e.player).slice(0,3),drinkers=group(drk,e=>e.player).slice(0,3);
 const start=season,months=[];for(let i=0;i<12;i++){const d=new Date(+start.slice(0,4),+start.slice(5,7)-1+i,1),m=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;if(m>today().slice(0,7)&&months.length)break;months.push(m)}
 const mrows=months.map(m=>({m,p:sum(pen.filter(e=>e.date.startsWith(m))),d:sum(drk.filter(e=>e.date.startsWith(m)))})),mmax=Math.max(1,...mrows.map(r=>r.p+r.d));
 const podium=(xs,lbl)=>xs.length?`<div class="podium">${xs.map((x,i)=>`<div class="pod p${i+1}">${avatar(name(x.k),state.players.find(p=>p.id===x.k)?.photo)}<b>${esc(name(x.k).split(' ')[0])}</b><small>${eur(x.cents)}</small><em class="rank">${i+1}</em></div>`).join('')}</div>`:empty('Noch keine '+lbl+' in dieser Saison.');
 const share=total?Math.round(sp/total*100):0;
 $('#content').innerHTML=head('Saison-Statistik',`Saison ${season.slice(0,4)}/${String(+season.slice(0,4)+1).slice(2)} · ${es.length} Buchungen`,'','back')+
 (total?`<div class="duo statsacts"><button class="btn primary" id="statsShare">${icon('share')}Als PDF teilen</button><button class="btn" id="statsPrint">${icon('printer')}Drucken</button></div>`:'')+
 `<section class="hero"><div class="hero-label">Gebucht in der Saison</div><div class="hero-value">${eur(total)}</div><div class="hero-sub">${state.players.filter(p=>p.active).length?'Ø '+eur(Math.round(total/Math.max(1,new Set(es.map(e=>e.player)).size)))+' pro Spieler':''}</div><div class="hero-stats"><div><span>Strafen</span><b>${eur(sp)}</b></div><div><span>Getränke</span><b>${eur(sd)}</b></div></div></section>
 <div class="cols"><div>
 <section class="panel"><div class="panel-head"><h2>Strafen oder Getränke?</h2></div>${total?`<div class="splitbar"><i class="pen" style="width:${share}%"></i><i class="drk" style="width:${100-share}%"></i></div><div class="legend"><span><i class="pen"></i>Strafen ${share} %</span><span><i class="drk"></i>Getränke ${100-share} %</span></div>`:empty('Noch keine Buchungen in dieser Saison.')}</section>
 <section class="panel"><div class="panel-head"><h2>Strafenkönig</h2></div>${podium(kings,'Strafen')}</section>
 <section class="panel"><div class="panel-head"><h2>Durstigster Spieler</h2></div>${podium(drinkers,'Getränke')}</section>
 </div><div>
 <section class="panel"><div class="panel-head"><h2>Top-Strafen</h2></div>${top.length?`<div class="statlist toplist">${top.map(t=>`<div class="statrow"><span class="sl"><b>${esc(t.k)}</b><small>${t.qty}×</small></span>${bar(t.cents,top[0].cents,'pen')}<span class="sv">${eur(t.cents)}</span></div>`).join('')}</div>`:empty('Noch keine Strafen in dieser Saison.')}</section>
 <section class="panel"><div class="panel-head"><h2>Verlauf pro Monat</h2></div><div class="legend"><span><i class="pen"></i>Strafen</span><span><i class="drk"></i>Getränke</span></div><div class="statlist">${mrows.map(r=>`<div class="statrow"><span class="sl"><b>${monthLabel(r.m).replace(/ \d{4}$/,'')}</b></span><span class="sbar stack">${r.p?`<i class="pen" style="width:${r.p/mmax*100}%"></i>`:''}${r.d?`<i class="drk" style="width:${r.d/mmax*100}%"></i>`:''}</span><span class="sv">${eur(r.p+r.d)}</span></div>`).join('')}</div></section>
 </div></div>`;
 bindBack('more');
 if(!total)return;
 const hx=(h,s,l)=>{s/=100;l/=100;const f=n=>{const k=(n+h/30)%12,c=l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1));return Math.round(c*255).toString(16).padStart(2,'0')};return '#'+f(0)+f(8)+f(4)};
 const pod=xs=>xs.map(x=>{const n=name(x.k),h=hue(n);return {name:n.split(' ')[0],ini:initials(n),cents:x.cents,bg:hx(h,55,90),fg:hx(h,45,28),photo:state.players.find(p=>p.id===x.k)?.photo||''}});
 const data=()=>({season:seasonLbl(season),count:es.length,total,pen:sp,drk:sd,avg:state.players.filter(p=>p.active).length?Math.round(total/Math.max(1,new Set(es.map(e=>e.player)).size)):0,
  kings:pod(kings),drinkers:pod(drinkers),top:top.map(t=>({k:t.k,qty:t.qty,cents:t.cents})),months:mrows.map(r=>({label:monthLabel(r.m).slice(0,3),p:r.p,d:r.d}))});
 const pdf=async m=>{try{const opt={...Theme.pdfColors(),logo:await pdfPrep()};
  if(m==='share'){const f=Store.statsPdf(data(),'file',opt);if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:'Saison-Statistik '+seasonLbl(season)});return}catch(e){if(e.name==='AbortError')return}}
   Store.statsPdf(data(),'download',opt);toast('PDF gespeichert')}else Store.statsPdf(data(),'open',opt)}catch(e){toast(e.message||'Das PDF konnte nicht erstellt werden.',true)}};
 $('#statsShare').onclick=()=>pdf('share');$('#statsPrint').onclick=()=>pdf('open');
}

// ---------- Getränke-Strichliste ----------
let tallyCat=null;
// Vorschlag: aktueller Monat, ab dem 20. schon der nächste (die Liste wird meist zum Monatswechsel neu aufgehängt)
const tallyMonthDefault=()=>{const d=new Date();if(d.getDate()>=20)d.setMonth(d.getMonth()+1,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
function tallyView(){
 const drinks=usageSorted(state.catalog.filter(c=>c.active&&c.unit==='Getränke')),players=state.players.filter(p=>p.active).sort((a,b)=>a.name.localeCompare(b.name,'de'));
 if(!drinks.some(c=>c.id===tallyCat))tallyCat=drinks[0]?.id??null;const cat=drinks.find(c=>c.id===tallyCat);
 $('#content').innerHTML=head('Getränke-Strichliste','Zum Aufhängen in der Kabine. Am Monatsende die Striche hier eintragen.','','back')+
 (!drinks.length?notice('Im Katalog gibt es noch kein Getränk. <button class="textbtn" id="tallyCatalog">Getränk anlegen</button>'):
 `${field('Monat auf dem Blatt',`<input type="month" id="tallyMonth" value="${tallyMonthDefault()}">`)}<div class="duo"><button class="btn primary" id="tallyPdf">${icon('download')}PDF laden</button><button class="btn" id="tallyPrint">${icon('printer')}Drucken</button></div>
 <form id="tallyForm"><section class="panel"><div class="panel-head"><h2>Striche eintragen</h2></div>
 <div class="formgrid">${drinks.length>1?field('Getränk',`<select id="tallyDrink">${options(drinks,c=>c.id,c=>`${c.name} · ${eur(c.cents)}`,tallyCat)}</select>`):field('Getränk',`<input value="${esc(cat.name)} · ${eur(cat.cents)}" disabled>`)}${field('Datum',`<input type="date" id="tallyDate" value="${today()}" required>`)}</div>
 <div class="list tallylist">${players.map(p=>`<div class="row tallyrow">${avatar(p.name,p.photo)}<span class="row-main"><b>${esc(p.name)}</b></span><div class="tstep"><button type="button" class="iconbtn" data-t="-1" data-id="${p.id}" aria-label="Weniger">−</button><input inputmode="numeric" class="tcount" data-id="${p.id}" value="0" aria-label="Striche ${esc(p.name)}"><button type="button" class="iconbtn" data-t="1" data-id="${p.id}" aria-label="Mehr">+</button></div></div>`).join('')||empty('Noch keine aktiven Spieler.')}</div></section>
 <section class="panel"><div class="panel-head"><h2>Getränke auf der Liste</h2><button type="button" class="btn small" id="tallyAddDrink">${icon('plus')}Getränk</button></div><p class="muted small">Jedes Getränk ist eine Spalte auf dem PDF.${drinks.length>4?' Es passen die 4 meistgenutzten drauf.':''}</p><div class="list">${drinks.map((c,i)=>`<button type="button" class="row tallyDrinkEdit" data-id="${c.id}"><span class="${catBadge(c)}">${fi(catIcon(c))}</span><span class="row-main"><b>${esc(c.name)}</b>${i>=4?'<small>Nicht auf dem PDF</small>':''}</span><span class="amount">${eur(c.cents)}</span></button>`).join('')}</div></section>
 <div class="savebar away"><div><small id="tallyInfo">0 Striche</small><b id="tallyTotal">0,00 €</b></div><button class="btn primary" id="tallySave">${icon('check')}Buchen</button></div></form>`);
 bindBack('more');
 if($('#tallyCatalog'))$('#tallyCatalog').onclick=()=>{showSec('catalog')};
 if(!drinks.length)return;
 const pdf=async m=>{try{const hx=(h,s,l)=>{s/=100;l/=100;const f=n=>{const k=(n+h/30)%12,c=l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1));return Math.round(c*255).toString(16).padStart(2,'0')};return '#'+f(0)+f(8)+f(4)};
  const qty=new Map();for(const e of charges())if(e.category==='Getränke')qty.set(e.player,(qty.get(e.player)||0)+(e.quantity||1));
  const rows=players.map(p=>({name:p.name,qty:qty.get(p.id)||0,ini:initials(p.name),bg:hx(hue(p.name),55,90),fg:hx(hue(p.name),45,28),photo:p.photo||''})).sort((a,b)=>b.qty-a.qty||a.name.localeCompare(b.name,'de'));
  Store.tallyPdf(m,{...Theme.pdfColors(),logo:await pdfPrep(),drinks:drinks.slice(0,4),rows,season:seasonLbl(season),month:$('#tallyMonth').value?monthLabel($('#tallyMonth').value):'',from:$('#tallyMonth').value>today().slice(0,7)?new Date($('#tallyMonth').value+'-01T12:00:00').toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}):''})}catch(err){toast(err.message,true)}};
 $('#tallyPdf').onclick=()=>pdf('download');$('#tallyPrint').onclick=()=>pdf('open');
 $('#tallyAddDrink').onclick=()=>catalogDialog(null,'Getränke');$$('.tallyDrinkEdit').forEach(b=>b.onclick=()=>catalogDialog(state.catalog.find(c=>c.id===+b.dataset.id)));
 if($('#tallyDrink'))$('#tallyDrink').onchange=e=>{tallyCat=+e.target.value;upd()};
 const counts=()=>$$('.tcount').map(i=>[+i.dataset.id,Math.max(0,parseInt(i.value,10)||0)]).filter(([,n])=>n>0);
 const upd=()=>{const c=drinks.find(x=>x.id===tallyCat),n=counts().reduce((s,[,q])=>s+q,0);$('#tallyInfo').textContent=`${n} Strich${n===1?'':'e'} · ${counts().length} Spieler`;$('#tallyTotal').textContent=eur(n*(c?.cents||0));$('#tallySave').disabled=!n;$('#tallyForm .savebar').classList.toggle('away',!n)};
 $$('.tstep [data-t]').forEach(b=>b.onclick=()=>{const i=$(`.tcount[data-id="${b.dataset.id}"]`);i.value=Math.max(0,(parseInt(i.value,10)||0)+(+b.dataset.t));upd()});
 $$('.tcount').forEach(i=>{i.oninput=upd;i.onfocus=()=>i.select()});upd();
 $('#tallyForm').onsubmit=async e=>{e.preventDefault();const cs=counts();if(!cs.length)return;const btn=$('#tallySave');btn.disabled=true;
  try{await post('charge',{date:$('#tallyDate').value,players:cs.map(([id])=>id),catalog:tallyCat,quantity:1,quantities:Object.fromEntries(cs),context:'Sonstiges',note:'Strichliste'});await load();rememberDate($('#tallyDate').value);tallyView();window.scrollTo(0,0);UI.ok('#tallySave');done(`${cs.reduce((s,[,q])=>s+q,0)} Striche für ${cs.length} Spieler gebucht`)}
  catch(err){toast(err.message,true);btn.disabled=false}};
}
// ---------- Spielergebnis (Grafik für Instagram) ----------
// Konfigurator: links/oben die Live-Vorschau, darunter alle Eingaben. Entwurf bleibt in diesem Browser gespeichert.
const MC_KEY='mk-match',MC_LOGOS='mk-match-logos';
let mcPhoto=null,mcFile=null,mcRaf=0,mcImgs={};
const mcLoad=()=>{try{return JSON.parse(localStorage.getItem(MC_KEY)||'null')||{}}catch{return {}}};
const mcStore=d=>{try{localStorage.setItem(MC_KEY,JSON.stringify(d))}catch{}};
const mcLogos=()=>{try{return JSON.parse(localStorage.getItem(MC_LOGOS)||'{}')}catch{return {}}};
function mcSaveLogo(name,src){const m=mcLogos(),k=name.trim().toLowerCase();if(!k)return;if(src)m[k]=src;else delete m[k];
 const ks=Object.keys(m);while(ks.length>40)delete m[ks.shift()];try{localStorage.setItem(MC_LOGOS,JSON.stringify(m))}catch{toast('Das Logo ist zu groß zum Merken.',true)}}
const mcOppLogo=name=>mcLogos()[String(name||'').trim().toLowerCase()]||null;
// Letzter Spieltag: am Wochenende heute, sonst der letzte Sonntag
function mcDefaultDate(){const d=new Date(),w=d.getDay();if(w!==0&&w!==6)d.setDate(d.getDate()-w);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
const mcName=n=>{const p=String(n).trim().split(/\s+/);return p.length>1?`${p[0][0]}. ${p.slice(1).join(' ')}`:p[0]};
const mcMins=s=>String(s||'').split(/[^0-9+]+/).filter(Boolean).map(m=>m+"'").join(' ');
function mcOppScorers(s){return String(s||'').split(/[,;\n]+/).map(t=>t.trim()).filter(Boolean).map(t=>{const m=t.match(/^(.*?)((?:\s+\d+(?:\+\d+)?'?)*)$/);return {n:(m?m[1]:t).trim()||t,m:mcMins(m?m[2]:'')}})}
const mcImg=src=>src?(mcImgs[src]||(mcImgs[src]=new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src}))):Promise.resolve(null);
function matchView(){
 const d=Object.assign({fmt:'post',design:'trikot',date:mcDefaultDate(),away:false,comp:'',md:'',opp:'',us:0,them:0,goals:{},mins:{},oppGoals:'',focus:50},mcLoad());
 const ps=state.players.filter(p=>p.active).sort((a,b)=>a.name.localeCompare(b.name,'de')),sn=shortNames(ps);
 const known=Object.keys(mcLogos()),opps=[...new Set([...(d.recent||[]),...known.map(k=>k)])];
 const seg=(name,items,val)=>`<div class="segmented" role="radiogroup">${items.map(([v,l])=>`<label><input type="radio" name="${name}" value="${v}" ${String(val)===v?'checked':''}><span>${l}</span></label>`).join('')}</div>`;
 const stepper2=(id,v,label)=>`<div class="mc-score"><span class="mc-team" id="${id}Lbl">${esc(label)}</span><div class="stepper"><button type="button" class="step" data-mc="${id}" data-d="-1" aria-label="Weniger">−</button><input type="number" id="${id}" min="0" max="99" value="${v}" inputmode="numeric"><button type="button" class="step" data-mc="${id}" data-d="1" aria-label="Mehr">+</button></div></div>`;
 $('#content').innerHTML=head('Spielergebnis','Grafik fürs Wochenend-Ergebnis, als Beitrag oder Story für Instagram.','','back')+
 `<div class="mc">
  <div class="mc-side"><div class="mc-preview" data-fmt="${d.fmt}"><canvas id="mcCanvas" width="1080" height="1080" aria-label="Vorschau der Grafik"></canvas></div>
   <div class="duo mc-acts"><button class="btn primary" id="mcShare">${icon('iosshare')}Teilen</button><button class="btn" id="mcSave">${icon('download')}Bild speichern</button></div></div>
  <div class="mc-form">
   <section class="panel"><div class="panel-head"><h2>Format und Design</h2></div>
    ${seg('mcFmt',[['post','Beitrag 1:1'],['story','Story 9:16']],d.fmt)}
    <div class="mc-designs">${[['trikot','Trikot','Ohne Foto'],['sammel','Sammelbild','Mit Foto'],['tiefe','Tiefe','Mit Foto']].map(([v,l,s])=>`<label class="mc-design"><input type="radio" name="mcDesign" value="${v}" ${d.design===v?'checked':''}><span><b>${l}</b><small>${s}</small></span></label>`).join('')}</div></section>
   <section class="panel"><div class="panel-head"><h2>Spiel</h2></div>
    <div class="cols mc-cols">${field('Datum',`<input type="date" id="mcDate" value="${esc(d.date)}">`)}${field('Spielort',seg('mcAway',[['0','Heim'],['1','Auswärts']],d.away?'1':'0'))}</div>
    <div class="cols mc-cols">${field('Wettbewerb (optional)',`<input id="mcComp" maxlength="40" placeholder="z. B. Kreisliga A" value="${esc(d.comp)}">`)}${field('Spieltag (optional)',`<input id="mcMd" type="number" min="1" max="99" inputmode="numeric" placeholder="z. B. 15" value="${esc(d.md)}">`)}</div></section>
   <section class="panel"><div class="panel-head"><h2>Gegner</h2></div>
    ${field('Name',`<input id="mcOpp" maxlength="40" list="mcOppList" placeholder="z. B. FC Musterstadt" autocomplete="off" value="${esc(d.opp)}"><datalist id="mcOppList">${opps.map(o=>`<option value="${esc(o)}">`).join('')}</datalist>`)}
    <div class="mc-logo"><div class="mc-logobox" id="mcOppLogoBox"></div><div class="mc-logotext"><b>Logo vom Gegner</b><small class="muted" id="mcLogoHint">Wird für diesen Gegner gemerkt. Ohne Logo erscheint ein Kürzel.</small></div>
     <label class="btn ghost filebtn">${icon('upload')}<span id="mcLogoBtn">Logo wählen</span><input type="file" id="mcLogoFile" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label><button type="button" class="textbtn" id="mcLogoDel" hidden>Entfernen</button></div></section>
   <section class="panel"><div class="panel-head"><h2>Ergebnis</h2></div><div class="mc-scores" id="mcScores"></div></section>
   <section class="panel charge mc-goals"><div class="panel-head"><h2>Torschützen</h2><span class="muted small" id="mcGoalSum"></span></div>
    <p class="muted small">Antippen für ein Tor, nochmal antippen für ein weiteres. Minuten sind freiwillig.</p>
    <div class="chips">${ps.map(p=>`<label class="chip" title="${esc(p.name)}"><input type="checkbox" name="mcP" value="${p.id}" ${d.goals[p.id]?'checked':''}><span>${esc(sn.get(p.id))}</span><em class="qtybadge" data-id="${p.id}">${d.goals[p.id]>1?d.goals[p.id]+'×':''}</em><b class="chipminus" role="button" aria-label="Ein Tor weniger für ${esc(p.name)}">−</b></label>`).join('')||empty('Noch keine aktiven Spieler.')}</div>
    <div class="mc-mins" id="mcMins"></div>
    ${field('Torschützen Gegner (optional)',`<input id="mcOppGoals" maxlength="120" placeholder="z. B. Krüger 61, Meier 80" value="${esc(d.oppGoals)}">`)}</section>
   <section class="panel"><div class="panel-head"><h2>Spieltagsfoto (optional)</h2></div>
    <p class="muted small">Für die Designs Sammelbild und Tiefe. Das Foto bleibt nur auf diesem Gerät.</p>
    <label class="btn ghost filebtn">${icon('upload')}<span id="mcPhotoBtn">${mcPhoto?'Anderes Foto wählen':'Foto wählen'}</span><input type="file" id="mcPhotoFile" accept="image/*" hidden></label>
    <div id="mcPhotoOpts" ${mcPhoto?'':'hidden'}>${field('Bildausschnitt',`<input type="range" id="mcFocus" min="0" max="100" value="${d.focus}">`)}<button type="button" class="textbtn" id="mcPhotoDel">Foto entfernen</button></div></section>
   <button type="button" class="textbtn mc-reset" id="mcReset">${icon('undo')}Neues Ergebnis beginnen</button>
  </div></div>`;
 bindBack('more');
 const canvas=$('#mcCanvas'),save=()=>mcStore(d);
 const teamShort=()=>state.meta.team||'Wir';
 const scores=()=>{const us=stepper2('mcUs',d.us,teamShort()),them=stepper2('mcThem',d.them,d.opp||'Gegner');$('#mcScores').innerHTML=d.away?them+'<span class="mc-colon">:</span>'+us:us+'<span class="mc-colon">:</span>'+them;
  $$('#mcScores input').forEach(i=>i.oninput=()=>{const v=Math.max(0,Math.min(99,parseInt(i.value)||0));d[i.id==='mcUs'?'us':'them']=v;mins();upd()});
  $$('#mcScores .step').forEach(b=>b.onclick=()=>{const i=$('#'+b.dataset.mc),k=i.id==='mcUs'?'us':'them';d[k]=Math.max(0,Math.min(99,(+d[k]||0)+ +b.dataset.d));i.value=d[k];Motion.tap?.();mins();upd()})};
 const mins=()=>{const sel=ps.filter(p=>d.goals[p.id]);$('#mcMins').innerHTML=sel.map(p=>`<div class="mc-min"><span><b>${esc(mcName(p.name))}</b>${d.goals[p.id]>1?` <em>${d.goals[p.id]}×</em>`:''}</span><input data-id="${p.id}" maxlength="24" inputmode="numeric" placeholder="Minute${d.goals[p.id]>1?'n, z. B. 54 78':', z. B. 12'}" value="${esc(d.mins[p.id]||'')}" aria-label="Minuten für ${esc(p.name)}"></div>`).join('');
  $$('#mcMins input').forEach(i=>i.oninput=()=>{d.mins[i.dataset.id]=i.value;upd()});
  const n=Object.values(d.goals).reduce((s,x)=>s+x,0);$('#mcGoalSum').textContent=n?`${n} ${n===1?'Tor':'Tore'}${n!==+d.us?` · Ergebnis: ${d.us}`:''}`:''};
 const logoBox=()=>{const src=mcOppLogo(d.opp);$('#mcOppLogoBox').innerHTML=src?`<img src="${src}" alt="">`:`<span>${esc(MatchCard.initials(d.opp||'Gegner'))}</span>`;
  $('#mcLogoDel').hidden=!src;$('#mcLogoBtn').textContent=src?'Anderes Logo':'Logo wählen';$('#mcLogoFile').disabled=!d.opp.trim();$('#mcLogoFile').closest('label').classList.toggle('disabled',!d.opp.trim());
  $('#mcLogoHint').textContent=d.opp.trim()?'Wird für diesen Gegner gemerkt. Ohne Logo erscheint ein Kürzel.':'Erst den Namen eintragen.'};
 async function draw(){
  const [logo,opp]=await Promise.all([mcImg(await (draw.own||(draw.own=Theme.pdfLogo()))),mcImg(mcOppLogo(d.opp))]);
  const v=Theme.PALETTES.find(p=>p.key==='verein');
  const scorers=ps.filter(p=>d.goals[p.id]).map(p=>({n:mcName(p.name),m:mcMins(d.mins[p.id])||(d.goals[p.id]>1?d.goals[p.id]+'×':'')}));
  MatchCard.render(canvas,{fmt:d.fmt,design:d.design,date:d.date,comp:d.comp.trim(),md:d.md,away:d.away,team:state.meta.team,opp:d.opp.trim()||'Gegner',us:d.us,them:d.them,scorers,oppScorers:mcOppScorers(d.oppGoals),
   logo,oppLogo:opp,photo:mcPhoto,focus:d.focus/100,color:v?{h:v.h,s:v.s,l:v.l}:null});
  $('.mc-preview').dataset.fmt=d.fmt;
  mcFile=null;canvas.toBlob(b=>{if(b)mcFile=new File([b],`Ergebnis_${Store.safeName(state.meta.team)}_${d.date}_${d.fmt==='story'?'Story':'Beitrag'}.png`,{type:'image/png'})},'image/png');
 }
 function upd(){save();cancelAnimationFrame(mcRaf);mcRaf=requestAnimationFrame(()=>draw())}
 MatchCard.ready().then(()=>upd());scores();logoBox();mins();
 $$('input[name=mcFmt]').forEach(i=>i.onchange=()=>{d.fmt=i.value;upd()});
 $$('input[name=mcDesign]').forEach(i=>i.onchange=()=>{d.design=i.value;upd()});
 $$('input[name=mcAway]').forEach(i=>i.onchange=()=>{d.away=i.value==='1';scores();upd()});
 $('#mcDate').onchange=e=>{d.date=e.target.value||mcDefaultDate();upd()};
 $('#mcComp').oninput=e=>{d.comp=e.target.value;upd()};$('#mcMd').oninput=e=>{d.md=e.target.value.replace(/\D/g,'').slice(0,2);upd()};
 $('#mcOpp').oninput=e=>{d.opp=e.target.value;const l=$('#mcThemLbl');if(l)l.textContent=d.opp||'Gegner';logoBox();upd()};
 $('#mcOppGoals').oninput=e=>{d.oppGoals=e.target.value;upd()};
 $('#mcLogoFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||!d.opp.trim())return;try{const src=await Theme.readLogo(f);mcSaveLogo(d.opp,src);logoBox();upd();Motion.tap?.()}catch(err){toast(err.message,true)}};
 $('#mcLogoDel').onclick=()=>{mcSaveLogo(d.opp,null);logoBox();upd()};
 // Tippen = Tor, nochmal tippen = weiteres Tor, Minus = eins weniger
 $$('.mc-goals .chip').forEach(ch=>{const inp=ch.querySelector('input'),id=inp.value,badge=ch.querySelector('.qtybadge');
  const set=n=>{if(n>0)d.goals[id]=n;else{delete d.goals[id];delete d.mins[id]}inp.checked=n>0;badge.textContent=n>1?n+'×':'';mins();upd()};
  ch.addEventListener('click',e=>{e.preventDefault();if(e.target.closest('.chipminus'))return set((d.goals[id]||0)-1);set((d.goals[id]||0)+1);Motion.tap?.()})});
 $('#mcPhotoFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(!/^image\//.test(f.type))return toast('Bitte ein Foto auswählen.',true);
  try{const url=URL.createObjectURL(f),img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(Error('Das Foto konnte nicht gelesen werden.'));i.src=url});
   // auf höchstens 2160 px verkleinern, damit das Zeichnen schnell bleibt
   const k=Math.min(1,2160/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
   mcPhoto=c;if(d.design==='trikot'){d.design='tiefe';const r=$('input[name=mcDesign][value=tiefe]');if(r)r.checked=true}
   $('#mcPhotoOpts').hidden=false;$('#mcPhotoBtn').textContent='Anderes Foto wählen';upd()}catch(err){toast(err.message,true)}};
 $('#mcFocus').oninput=e=>{d.focus=+e.target.value;upd()};
 $('#mcPhotoDel').onclick=()=>{mcPhoto=null;$('#mcPhotoOpts').hidden=true;$('#mcPhotoBtn').textContent='Foto wählen';upd()};
 $('#mcReset').onclick=()=>{const keep={fmt:d.fmt,design:d.design,comp:d.comp,md:d.md?String(+d.md+1):''};mcPhoto=null;mcStore(keep);matchView()};
 const fileNow=()=>mcFile;
 $('#mcShare').onclick=async()=>{const f=fileNow();if(!f)return toast('Die Grafik wird noch erstellt. Bitte gleich nochmal tippen.',true);
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]});return}catch(e){if(e.name==='AbortError')return}}
  mcDownload(f);toast('Teilen geht hier nicht, das Bild wurde gespeichert.')};
 $('#mcSave').onclick=()=>{const f=fileNow();if(!f)return toast('Die Grafik wird noch erstellt. Bitte gleich nochmal tippen.',true);mcDownload(f);toast('Bild gespeichert')};
}
function mcDownload(f){const a=document.createElement('a'),u=URL.createObjectURL(f);a.href=u;a.download=f.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}

// ---------- Mehr ----------
// Optionale Seiten erscheinen nur, wenn sie gebraucht werden; unter Verwaltung › Seiten im Menü umschaltbar
const OPT_PAGES=[['funds','Sonderkassen','Extra-Töpfe wie die Mannschaftsfahrt'],['stats','Saison-Statistik','Top-Strafen, Strafenkönig, Verlauf'],['match','Spielergebnis','Grafik fürs Ergebnis für Instagram'],['tally','Getränke-Strichliste','PDF zum Aufhängen und Striche eintragen'],['kit','Kader & Größen','Nummern und Größen für Bestellungen']];
const pageAuto=k=>k==='funds'?state.funds.length>0:k==='tally'?state.catalog.some(c=>c.active&&c.unit==='Getränke'):k==='kit'?state.players.some(p=>p.number||p.shirt||p.jacket||p.shorts):true;
const pageOn=k=>{const m=state.meta.menu||{};return k in m?!!m[k]:pageAuto(k)};
function moreView(){
 const item=(k,i,t,s)=>`<button class="row nav-row" data-go="${k}"><span class="badge-ico">${icon(i)}</span><span class="row-main"><b>${t}</b><small>${s}</small></span>${icon('chevron','chev')}</button>`;
 $('#content').innerHTML=head('Mehr')+`<section class="panel"><div class="list">${item('recent','clock','Letzte Einträge','Bearbeiten und stornieren')}${item('catalog','whistle','Strafenkatalog','Strafen, Getränke und Preise')}${pageOn('funds')?item('funds','bus','Sonderkassen','Z. B. Mannschaftsfahrt pro Kopf'):''}${item('report','file','Monatsbericht','PDF für die Kabine')}${pageOn('stats')?item('stats','chart','Saison-Statistik','Top-Strafen, Strafenkönig, Verlauf'):''}${pageOn('match')?item('match','football','Spielergebnis','Grafik für Instagram, Beitrag oder Story'):''}${pageOn('tally')?item('tally','beer','Getränke-Strichliste','Zum Aufhängen, dann Striche eintragen'):''}${pageOn('kit')?item('kit','kit','Kader & Größen','Nummern und Größen für Bestellungen'):''}${item('settings','settings','Verwaltung','Saison, Darstellung, PIN, Sicherungen')}</div></section>
 <div class="notice">${icon('shield')}<div>${cloudSafe()?'Die Daten werden verschlüsselt in der Cloud gesichert und auf deinen Geräten abgeglichen.':'Alle Daten liegen nur in diesem Browser auf diesem Gerät. Lade regelmäßig unter „Verwaltung“ eine Sicherung herunter.'}</div></div>`;
 $('#content').insertAdjacentHTML('beforeend',`<button class="helplink" data-go="help">${icon('help')}Hilfe & Anleitungen</button>`);
 $$('[data-go]').forEach(b=>b.onclick=()=>show(b.dataset.go));
}

// ---------- Sonderkassen (z. B. Mannschaftsfahrt) ----------
let fundId=null;
const fundStats=f=>{const paidIds=f.players.filter(pid=>f.paid[pid]),inn=paidIds.reduce((s,pid)=>s+(f.paid[pid].cents??f.cents),0),out=f.expenses.reduce((s,x)=>s+x.cents,0);return {paidIds,open:f.players.length-paidIds.length,inn,out,balance:inn-out,target:f.players.length*f.cents}};
function fundsView(){
 const f=state.funds.find(x=>x.id===fundId);if(f)return fundView(f);
 const card=f=>{const st=fundStats(f);return `<button class="row fundrow" data-fund="${f.id}"><span class="badge-ico">${icon('bus')}</span><span class="row-main"><b>${esc(f.name)}</b><small>${eur(f.cents)} pro Kopf · ${st.paidIds.length} von ${f.players.length} bezahlt${f.due?' · bis '+dateLabel(f.due):''}${f.closed?' · abgeschlossen':''}</small><span class="bulkprog"><span style="width:${f.players.length?Math.round(st.paidIds.length/f.players.length*100):0}%"></span></span></span><span class="amount">${eur(st.balance)}</span>${icon('chevron','chev')}</button>`};
 const open=state.funds.filter(f=>!f.closed),closed=state.funds.filter(f=>f.closed);
 $('#content').innerHTML=head('Sonderkassen','Extra-Töpfe neben der Strafenkasse, z. B. Mannschaftsfahrt oder Saisonabschluss.',`<button class="btn primary" id="newFund">${icon('plus')}<span>Neu</span></button>`,'back')+
 `<section class="panel"><div class="list">${open.map(card).join('')||empty('Noch keine Sonderkasse. Lege z. B. „Mannschaftsfahrt“ mit einem Betrag pro Kopf an.')}</div></section>${closed.length?`<section class="panel"><details><summary>Abgeschlossen (${closed.length})</summary><div class="list">${closed.map(card).join('')}</div></details></section>`:''}
 <p class="muted small">Sonderkassen laufen getrennt von Strafen und Kassenbestand.</p>`;
 bindBack('more');$('#newFund').onclick=()=>fundDialog();$$('[data-fund]').forEach(b=>b.onclick=()=>{fundId=+b.dataset.fund;render();window.scrollTo(0,0)});
}
function fundView(f){
 const st=fundStats(f),ps=f.players.map(pid=>state.players.find(p=>p.id===pid)).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'de'));
 $('#content').innerHTML=head(esc(f.name),`${eur(f.cents)} pro Kopf${f.due?' · fällig bis '+dateLabel(f.due):''}`,`<button class="iconbtn" id="editFund" aria-label="Bearbeiten">${icon('edit')}</button>`,'sub')+
 `<section class="hero small"><div class="hero-label">Stand der Sonderkasse</div><div class="hero-value">${eur(st.balance)}</div><div class="hero-stats"><div><span>Eingesammelt</span><b>${eur(st.inn)} von ${eur(st.target)}</b></div><div><span>Ausgaben</span><b>${eur(st.out)}</b></div></div>
  ${st.open?`<div class="duo"><button class="btn light" id="fundRemind">${icon('send')}Erinnern (${st.open})</button></div>`:''}</section>
  ${f.note?`<p class="muted small">${esc(f.note)}</p>`:''}
 <section class="panel"><div class="panel-head"><h2>Teilnehmer</h2><span class="muted small">Tippen = bezahlt / nicht bezahlt</span></div><div class="list">${ps.map(p=>{const pd=f.paid[p.id];return `<button class="row fundpay" data-pid="${p.id}">${avatar(p.name,p.photo)}<span class="row-main"><b>${esc(p.name)}</b><small>${pd?'bezahlt am '+dateLabel(pd.date)+(pd.method?' per '+(METHOD_LABELS[pd.method]||pd.method):''):'noch offen'}</small></span><span class="amount ${pd?'ok':'warn'}">${pd?icon('check')+eur(pd.cents??f.cents):eur(f.cents)}</span></button>`}).join('')||empty('Noch keine Teilnehmer. Über „Bearbeiten“ auswählen.')}</div></section>
 <section class="panel"><div class="panel-head"><h2>Ausgaben</h2><button class="btn small" id="fundExpense">${icon('plus')}Ausgabe</button></div><div class="list">${f.expenses.map(x=>`<div class="row"><span class="badge-ico out">${icon('arrowUp')}</span><span class="row-main"><b>${esc(x.label)}</b><small>${dateLabel(x.date)}</small></span><span class="amount neg">−${eur(x.cents)}</span><button type="button" class="iconbtn" data-rmexp="${x.id}" aria-label="Ausgabe entfernen">${icon('x')}</button></div>`).join('')||empty('Noch keine Ausgaben, z. B. Bus oder Unterkunft.')}</div></section>`;
 $('#backBtn').onclick=()=>{fundId=null;render()};$('#editFund').onclick=()=>fundDialog(f);
 if($('#fundRemind'))$('#fundRemind').onclick=()=>fundRemind(f);
 $('#fundExpense').onclick=()=>dialog(`<h2>Ausgabe aus „${esc(f.name)}“</h2><div class="formgrid">${field('Betrag in Euro','<input name="amount" required inputmode="decimal" placeholder="0,00">')}${field('Datum',`<input type="date" name="date" required value="${today()}">`)}</div>${field('Wofür?','<input name="label" required maxlength="300" placeholder="z. B. Anzahlung Bus">')}`,'Speichern',fd=>({action:'fund_expense',data:{fund:f.id,amount:fd.get('amount'),date:fd.get('date'),label:fd.get('label')}}));
 $$('[data-rmexp]').forEach(b=>b.onclick=async()=>{try{await post('fund_expense',{fund:f.id,remove:+b.dataset.rmexp});await load();render();done('Ausgabe entfernt')}catch(e){toast(e.message,true)}});
 $$('.fundpay').forEach(b=>b.onclick=async()=>{const pid=+b.dataset.pid,p=state.players.find(x=>x.id===pid),was=!!f.paid[pid];
  const go=async method=>{try{await post('fund_pay',{fund:f.id,player:pid,paid:!was,date:today(),method});await load();render();done(was?`${p.name}: wieder offen`:`${p.name}: bezahlt`)}catch(e){toast(e.message,true)}};
  if(!was&&payMethods().length>1)dialog(`<h2>${esc(p.name)} hat bezahlt</h2><div class="summary-box"><b>${eur(f.cents)}</b><span>${esc(f.name)}</span></div>${methodField()}`,'Als bezahlt markieren',fd=>{closeSheet();go(fd.get('method'));return null});else go('')});
}
function fundDialog(f){
 const sel=new Set(f?f.players:state.players.filter(p=>p.active).map(p=>p.id)),list=state.players.filter(p=>p.active||sel.has(p.id));
 dialog(`<h2>${f?'Sonderkasse bearbeiten':'Neue Sonderkasse'}</h2>${field('Name',`<input name="name" required maxlength="100" value="${esc(f?.name||'')}" placeholder="z. B. Mannschaftsfahrt 2027">`)}<div class="formgrid">${field('Betrag pro Kopf',`<input name="amount" required inputmode="decimal" value="${f?(f.cents/100).toFixed(2).replace('.',','):''}" placeholder="0,00">`)}${field('Fällig bis (optional)',`<input type="date" name="due" value="${f?.due||''}">`)}</div>${field('Notiz (optional)',`<input name="note" maxlength="300" value="${esc(f?.note||'')}">`)}
 <div class="field"><label>Teilnehmer</label>${list.length?`<p class="muted small">Tippe Namen an, um einzelne Spieler aus- oder abzuwählen.</p><div class="chips-actions"><button type="button" class="textbtn" id="fAll">Alle</button><button type="button" class="textbtn" id="fNone">Keiner</button></div><div class="chips">${list.map(p=>`<label class="chip"><input type="checkbox" name="players" value="${p.id}" ${sel.has(p.id)?'checked':''}><span>${esc(p.name)}</span></label>`).join('')}</div>`:'<p class="muted small">Noch keine aktiven Spieler. Lege sie zuerst unter „Spieler“ an, dann kannst du hier alle oder nur einzelne auswählen.</p>'}</div>
 ${f?`<label class="checkline"><input type="checkbox" name="closed" ${f.closed?'checked':''}><span>Abgeschlossen (wird unten in der Liste abgelegt)</span></label><button type="button" class="textbtn danger-text" id="fundDel">Sonderkasse löschen</button>`:''}`,
 'Speichern',fd=>({action:'fund',data:{id:f?.id,name:fd.get('name'),amount:fd.get('amount'),due:fd.get('due'),note:fd.get('note'),players:fd.getAll('players'),closed:!!fd.get('closed')}}));
 if($('#fAll')){$('#fAll').onclick=()=>$$('#modalForm input[name=players]').forEach(i=>i.checked=true);$('#fNone').onclick=()=>$$('#modalForm input[name=players]').forEach(i=>i.checked=false)}
 if($('#fundDel'))$('#fundDel').onclick=()=>dialog(`<h2>„${esc(f.name)}“ löschen?</h2><p class="muted">Die Sonderkasse mit allen Zahlungen und Ausgaben wird entfernt. Eine automatische Sicherung wird angelegt.</p>`,'Löschen',()=>{(async()=>{try{await post('fund_delete',{id:f.id});fundId=null;await load();closeSheet();render();done('Sonderkasse gelöscht')}catch(e){$('#formError').textContent=e.message}})();return null},{danger:true});
}
const FUND_TPL=`‼ {kasse} ‼
Hey {vorname}, für *{kasse}* fehlt bei dir noch *{betrag}*{bis}.

Hier der Link zum Bezahlen:
{link}

Danke dir! ⚽`;
function fundRemind(f){
 const todo=f.players.filter(pid=>!f.paid[pid]).map(pid=>state.players.find(p=>p.id===pid)).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'de'));
 const key='fsent-'+f.id,get=()=>markOf(key).map(Number);
 const sent=get(),next=todo.find(p=>!sent.includes(p.id)),pp=state.meta.paypal||'';
 const msg=next?fillTemplate(FUND_TPL,{kasse:f.name,vorname:next.name.split(' ')[0],betrag:eur(f.cents),bis:f.due?' (bis '+dateLabel(f.due)+')':'',link:pp?(/paypal\.me\//i.test(pp)?pp.replace(/\/+$/,'')+'/'+(f.cents/100).toFixed(2)+'EUR':pp):''}):'';
 dialog(`<h2>Erinnern: ${esc(f.name)}</h2><p class="muted small">${todo.filter(p=>sent.includes(p.id)).length} von ${todo.length} erinnert</p>${next?`<div class="bulknext">${avatar(next.name,next.photo)}<div><b>${esc(next.name)}</b><small>${eur(f.cents)} offen</small></div><button type="button" class="textbtn" id="fSkip">Überspringen</button></div>${field('Nachricht',`<textarea name="msg" rows="7">${esc(msg)}</textarea>`)}`:`<div class="summary-box"><b>Alle erinnert</b><span>Bei Bedarf die Liste zurücksetzen.</span></div>`}${sent.length?'<button type="button" class="textbtn" id="fReset">Liste zurücksetzen</button>':''}`,
 next?`WhatsApp an ${esc(next.name.split(' ')[0])}`:'Fertig',fd=>{if(!next){closeSheet();return null}openWhatsApp(next,fd.get('msg'));markAdd(key,next.id).then(()=>fundRemind(state.funds.find(x=>x.id===f.id)||f));return null});
 if($('#fSkip'))$('#fSkip').onclick=()=>markAdd(key,next.id).then(()=>fundRemind(f));if($('#fReset'))$('#fReset').onclick=()=>markReset(key).then(()=>fundRemind(f));
}

// ---------- Monatsbericht ----------
function reportView(){
 if(!months().includes(month))month=months()[0];
 const rows=state.players.map(p=>{const es=charges(p.id,month);return {p,fine:sum(es.filter(e=>e.category==='Strafen')),drinks:sum(es.filter(e=>e.category==='Getränke')),other:sum(es.filter(e=>!['Strafen','Getränke'].includes(e.category))),total:sum(es),paid:sum(es)-openAmount(es),open:openAmount(es),count:es.length}}).filter(r=>r.p.active||r.count);
 const tot=k=>rows.reduce((s,r)=>s+r[k],0),cols=['fine','drinks',...(tot('other')?['other']:[]),'total','paid','open'],colName={fine:'Strafen',drinks:'Getränke',other:'Beiträge',total:'Gesamt',paid:'Bezahlt',open:'Offen'};
 $('#content').innerHTML=head('Monatsbericht','Die Übersicht zum Ausdrucken und Aushängen.','','back')+
 `<div class="toolbar"><select id="reportMonth" aria-label="Berichtsmonat">${options(months(),x=>x,x=>monthLabel(x),month)}</select></div>
 <div class="duo"><button class="btn primary" id="sharePdf">${icon('share')}Teilen</button><button class="btn" id="downloadPdf">${icon('download')}PDF laden</button><button class="btn" id="openPdf">${icon('printer')}Drucken</button></div>
 <div class="kpis"><div><span>Gesamt</span><b>${eur(tot('total'))}</b></div><div><span>Bezahlt</span><b>${eur(tot('paid'))}</b></div><div><span>Offen</span><b>${eur(tot('open'))}</b></div></div>
 <article class="report-sheet"><div class="report-top"><div><small>${esc(state.meta.team)}</small><h2>${monthLabel(month)}</h2></div><img class="clublogo" src="${logoSrc()}" alt=""></div><p class="muted small">Zahlungsstand ${dateLabel(today())}. „Offen“ bezieht sich nur auf diesen Monat.</p>
 <div class="tablewrap"><table><thead><tr><th>Spieler</th>${cols.map(k=>`<th class="num">${colName[k]}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.p.name)}</td>${cols.map(k=>`<td class="num">${eur(r[k])}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><td>Summe</td>${cols.map(k=>`<td class="num">${eur(tot(k))}</td>`).join('')}</tr></tfoot></table></div></article>`;
 bindBack('more');$('#reportMonth').onchange=e=>{month=e.target.value;reportView()};const pdf=async m=>{try{Store.reportPdf(month,m,{...Theme.pdfColors(),logo:await pdfPrep()})}catch(err){toast(err.message,true)}};$('#downloadPdf').onclick=()=>pdf('download');$('#openPdf').onclick=()=>pdf('open');$('#sharePdf').onclick=()=>shareReport(month);
}
async function shareReport(m){
 try{const f=Store.reportPdf(m,'file',{...Theme.pdfColors(),logo:await pdfPrep()});
  if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'Monatsbericht '+monthLabel(m),text:`${state.meta.team}: Monatsbericht ${monthLabel(m)}`});await markClose(m,'report');return true}
  Store.reportPdf(m,'download',{...Theme.pdfColors(),logo:await pdfPrep()});await markClose(m,'report');toast('Teilen geht hier nicht, das PDF wurde geladen.');return true}
 catch(e){if(e.name!=='AbortError')toast(e.message,true);return false}
}

// ---------- Kader & Größen ----------
let kitAll=false;
function kitView(){
 const rows=Store.kitRows(kitAll),missing=rows.filter(r=>!r.shirt||!r.shorts||!r.number).length;
 const counts=(t,k)=>{const c=Store.sizeCounts(rows,k),m=rows.filter(r=>!r[k]).length;return `<div class="sizecount"><b>${t}</b><div>${c.map(([x,n])=>`<span class="pchip">${esc(x)} <em>${n}×</em></span>`).join('')||'<span class="muted small">noch keine Angaben</span>'}${m&&c.length?`<span class="muted small">${m} ohne Angabe</span>`:''}</div></div>`};
 $('#content').innerHTML=head('Kader & Größen','Trikotnummern und Größen, z. B. für eine Bestellung.','','back')+
 `<div class="toolbar"><div class="segmented"><label><input type="radio" name="kitAll" value="0" ${kitAll?'':'checked'}><span>Aktive</span></label><label><input type="radio" name="kitAll" value="1" ${kitAll?'checked':''}><span>Alle</span></label></div></div>
 <div class="duo"><button class="btn primary" id="kitPdf">${icon('download')}PDF laden</button><button class="btn" id="kitOpen">${icon('printer')}Drucken</button></div>
 <label class="btn ghost filebtn kitimport">${icon('upload')}Aus Excel oder CSV übernehmen<input type="file" id="kitFile" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>
 <section class="panel"><div class="panel-head"><h2>Anzahl pro Größe</h2></div>${counts('Trikot','shirt')}${counts('Jacke/Pullover','jacket')}${counts('Hose','shorts')}</section>
 ${missing?`<div class="notice">${icon('alert')}<div>Bei ${missing} ${missing===1?'Spieler fehlt':'Spielern fehlen'} noch Nummer oder Größe. Tippe auf einen Namen, um es zu ergänzen.</div></div>`:''}
 <section class="panel"><div class="tablewrap"><table class="kit"><thead><tr><th class="num">Nr.</th><th>Spieler</th><th>Trikot</th><th>Jacke/Pulli</th><th>Hose</th></tr></thead><tbody>${rows.map(r=>{const p=state.players.find(x=>x.name===r.name);return `<tr class="kitrow" data-id="${p?.id}"><td class="num">${esc(r.number)||'–'}</td><td>${esc(r.name)}${r.active?'':' <small class="muted">inaktiv</small>'}</td><td>${esc(r.shirt)||'–'}</td><td>${esc(r.jacket)||'–'}</td><td>${esc(r.shorts)||'–'}</td></tr>`}).join('')||`<tr><td colspan="5">${empty('Noch keine Spieler.')}</td></tr>`}</tbody></table></div></section>`;
 bindBack('more');
 $$('input[name=kitAll]').forEach(i=>i.onchange=()=>{kitAll=i.value==='1';kitView()});
 $$('.kitrow').forEach(tr=>tr.onclick=()=>{const p=state.players.find(x=>x.id===+tr.dataset.id);if(p)playerDialog(p)});
 const pdf=async m=>{try{Store.kitPdf(m,{...Theme.pdfColors(),logo:await pdfPrep()},kitAll)}catch(err){toast(err.message,true)}};$('#kitPdf').onclick=()=>pdf('download');$('#kitOpen').onclick=()=>pdf('open');
 $('#kitFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)Importer.open(f,'profile')};
}

// ---------- Strafe-melden-Link (Meldungen aus der WhatsApp-Gruppe prüfen und buchen) ----------
let inbox=[],rlPick=new Map(),rlBusy=false,rlPubT=0;
const rlLink=()=>typeof RL!=='undefined'&&state&&!state.empty?state.meta.reportLink||null:null;
function rlRoster(){
 const ps=state.players.filter(p=>p.active).sort((a,b)=>a.name.localeCompare(b.name,'de')),sn=shortNames(ps),logo=Theme.get().logo;
 return {v:1,team:state.meta.team,palette:Theme.get().palette,logo:logo&&logo.length<250000?logo:null,players:ps.map(p=>({i:p.id,n:sn.get(p.id)})),
  fines:usageSorted(state.catalog.filter(c=>c.active&&!c.noLink)).map(c=>{const k=CAT_COLORS.find(x=>x[0]===c.color);return {i:c.id,n:c.name,c:c.cents,ic:catIcon(c),x:['Training','Spiel'].includes(c.context)?c.context:'Beides',b:k?[k[2],k[3]]:c.unit==='Getränke'?'drink':'fine'}})};
}
// Liste für die Meldeseite aktuell halten (nur hochladen, wenn sich Namen, Strafen, Farben oder Logo geändert haben)
function rlPublishSoon(){clearTimeout(rlPubT);rlPubT=setTimeout(async()=>{const l=rlLink();if(!l||!navigator.onLine)return;
 const r=rlRoster(),j=JSON.stringify(r),k='mk-rl-pub-'+l.id;try{if(localStorage.getItem(k)===j)return}catch{}
 try{await RL.publish(l,r);localStorage.setItem(k,j)}catch{}},1500)}
async function rlFetch(){const l=rlLink();if(!l||rlBusy)return;
 try{const xs=await RL.inbox(l),bad=xs.filter(x=>x.bad).map(x=>x.rid);if(bad.length)RL.done(l,bad,'x').catch(()=>{});
  const next=xs.filter(x=>!x.bad),changed=next.map(x=>x.rid).join()!==inbox.map(x=>x.rid).join();inbox=next;
  for(const k of [...rlPick.keys()])if(!inbox.some(x=>x.rid===k))rlPick.delete(k);
  rlBadge();if(changed&&!$('#dialog').open&&(view==='overview'||view==='settings'&&settingsSec==='melden'))render()}catch{}}
function rlStart(){rlFetch();document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')rlFetch()});window.addEventListener('online',rlFetch);setInterval(()=>{if(document.visibilityState==='visible')rlFetch()},60000)}
// Doppelt? Gleiche Strafe, gleicher Spieler, gleicher Tag: schon gebucht oder schon in einer früheren Meldung
function rlCheck(){const out=new Map(),seen=new Map();
 for(const r of inbox){const cat=state.catalog.find(c=>c.id===r.f&&c.active),info=new Map();
  for(const pid of r.p||[]){const p=state.players.find(x=>x.id===pid&&x.active);if(!p)continue;const key=r.d+'|'+r.f+'|'+pid;let dup='';
   if(cat&&state.entries.some(e=>e.kind==='charge'&&!e.cancelled&&e.player===pid&&e.date===r.d&&e.label===cat.name))dup='schon gebucht';
   else if(seen.has(key))dup='doppelt';
   seen.set(key,1);const pick=rlPick.get(r.rid);info.set(pid,{p,dup,on:cat?pick&&pick.has(pid)?pick.get(pid):!dup:false})}
  out.set(r.rid,{r,cat,info})}
 return out}
const rlWhen=r=>{const d=new Date(r.at),t=d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});return (d.toDateString()===new Date().toDateString()?'heute':d.toLocaleDateString('de-DE',{weekday:'short',day:'numeric',month:'numeric'}))+', '+t};
function rlInboxPanel(){
 if(!rlLink()||!inbox.length||state.meta.demo)return '';
 const chk=rlCheck(),n=[...chk.values()].reduce((s,x)=>s+[...x.info.values()].filter(i=>i.on).reduce((a,i)=>a+(x.r.q?.[i.p.id]>1?+x.r.q[i.p.id]:1),0),0);
 return `<section class="panel rl-inbox" id="rlInbox"><div class="panel-head"><h2>Neue Meldungen</h2><span class="pill">${inbox.length}</span></div>
 <p class="muted small">Aus der WhatsApp-Gruppe. Durchgestrichene Namen werden nicht gebucht, antippen schaltet um.</p>
 <div class="rl-items">${[...chk.values()].map(({r,cat,info})=>`<div class="rl-item" data-rid="${r.rid}"><div class="rl-top"><span class="${catBadge(cat||{})}">${fi(cat?catIcon(cat):'whistle')}</span><span class="row-main"><b>${esc(r.fn)}</b><small>${r.ctx?esc(r.ctx)+' · ':''}${cat?eur(cat.cents)+' · ':''}von ${esc(r.byn||'?')} · ${rlWhen(r)}${r.d!==r.at.slice(0,10)&&r.d!==today()?' · für '+r.d.split('-').reverse().join('.'):''}</small></span><button type="button" class="textbtn small danger-text" data-strike="${r.rid}">Streichen</button></div>
  ${r.note?`<p class="small rl-note">„${esc(r.note)}“</p>`:''}${cat?'':'<p class="small error-text">Diese Strafe gibt es nicht mehr im Katalog. Bitte streichen oder selbst erfassen.</p>'}
  <div class="rl-ps">${[...info.values()].map(i=>`<button type="button" class="pchip rl-p${i.on?' on':''}" data-pid="${i.p.id}" aria-pressed="${i.on}" ${cat?'':'disabled'}>${r.q?.[i.p.id]>1?r.q[i.p.id]+'× ':''}${esc(shortNames(state.players.filter(p=>p.active)).get(i.p.id)||i.p.name)}${i.dup?`<em>${i.dup}</em>`:''}</button>`).join('')||'<span class="muted small">Spieler nicht mehr aktiv.</span>'}</div></div>`).join('')}</div>
 <button type="button" class="btn primary wide" id="rlTake" ${rlBusy?'disabled':''}>${icon('check')}${n?`${n} ${n===1?'Strafe':'Strafen'} buchen`:'Alle streichen'}</button></section>`;
}
function rlBindInbox(){
 if(!$('#rlInbox'))return;
 $$('#rlInbox .rl-p').forEach(b=>b.onclick=()=>{const rid=+b.closest('.rl-item').dataset.rid,pid=+b.dataset.pid,m=rlPick.get(rid)||new Map();m.set(pid,!b.classList.contains('on'));rlPick.set(rid,m);Motion.tap?.();render()});
 $$('#rlInbox [data-strike]').forEach(b=>b.onclick=()=>rlStrike(+b.dataset.strike));
 $('#rlTake').onclick=rlTake;
}
async function rlStrike(rid){const l=rlLink();if(!l||rlBusy)return;rlBusy=true;
 try{await RL.done(l,[rid],'x');inbox=inbox.filter(x=>x.rid!==rid);rlPick.delete(rid);toast('Meldung gestrichen')}catch(e){toast(e.message==='offline'?'Keine Verbindung. Bitte gleich nochmal versuchen.':e.message,true)}
 finally{rlBusy=false;render()}}
async function rlTake(){const l=rlLink();if(!l||rlBusy)return;rlBusy=true;$('#rlTake').disabled=true;
 // Vorher frisch holen: Hat ein zweiter Kassenwart inzwischen etwas erledigt oder kam etwas dazu, erst neu anzeigen.
 try{const fresh=(await RL.inbox(l)).filter(x=>!x.bad);if(fresh.map(x=>x.rid).join()!==inbox.map(x=>x.rid).join()){inbox=fresh;rlBusy=false;render();return toast('Die Meldungen haben sich gerade geändert. Bitte kurz prüfen und nochmal tippen.')}}catch(e){rlBusy=false;render();return toast(e.message==='offline'?'Keine Verbindung. Bitte gleich nochmal versuchen.':e.message,true)}
 const chk=[...rlCheck().values()],book=chk.filter(x=>x.cat&&[...x.info.values()].some(i=>i.on)),strike=chk.filter(x=>!book.includes(x));
 let n=0,err=null;
 try{
  // Erst auf dem Server als erledigt markieren: Was ein zweiter Kassenwart schon übernommen hat, kommt nicht zurück und wird nicht doppelt gebucht.
  const got=book.length?new Set(await RL.done(l,book.map(x=>x.r.rid),'b')):new Set();
  for(const {r,cat,info} of book){if(!got.has(r.rid))continue;const ids=[...info.values()].filter(i=>i.on).map(i=>i.p.id);
   try{await post('charge',{date:r.d,context:['Training','Spiel'].includes(r.ctx)?r.ctx:cat.context==='Spiel'||cat.context==='Training'?cat.context:ctxFor(r.d),catalog:cat.id,quantity:1,quantities:Object.fromEntries(ids.filter(id=>r.q?.[id]>1).map(id=>[id,Math.min(20,parseInt(r.q[id],10)||1)])),note:('Gemeldet von '+(r.byn||'?')+(r.note?' · '+r.note:'')).slice(0,300),players:ids});n+=ids.reduce((a,id)=>a+(r.q?.[id]>1?Math.min(20,+r.q[id]):1),0)}catch(e){err=e}}
  if(strike.length)await RL.done(l,strike.map(x=>x.r.rid),'x');
  const doneIds=new Set([...got,...strike.map(x=>x.r.rid)]);inbox=inbox.filter(x=>!doneIds.has(x.rid));for(const k of doneIds)rlPick.delete(k);
 }catch(e){err=e}
 rlBusy=false;await load();render();
 if(err)toast(err.message==='offline'?'Keine Verbindung. Bitte gleich nochmal versuchen.':err.message,true);else{Motion.tap?.(true);toast(n?`${n} ${n===1?'Strafe':'Strafen'} gebucht`:'Meldungen gestrichen')}
 rlFetch();
}
// Kurzer Satz mit Link zum Anpinnen in der WhatsApp-Gruppe
const rlPinText=()=>'Strafen bitte hier melden: '+RL.url(rlLink());
async function rlCopyStr(str,msg){try{await navigator.clipboard.writeText(str);Motion.tap?.();toast(msg)}catch{const t=document.createElement('textarea');t.value=str;t.setAttribute('readonly','');t.style.cssText='position:fixed;opacity:0';document.body.append(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch{}t.remove();toast(ok?msg:'Kopieren hat nicht geklappt, bitte von Hand markieren',!ok)}}
// Zahl der wartenden Meldungen am Übersicht-Knopf (Tab-Leiste und Seitenleiste)
function rlBadge(){const n=rlLink()&&!state.meta.demo?inbox.length:0,txt=n>99?'99+':String(n);
 $$('#tabbar [data-view="overview"],.sidenav [data-view="overview"]').forEach(b=>{let e=b.querySelector('.navbadge');
  if(!n){if(e)e.remove();b.setAttribute('aria-label','Übersicht');return}
  if(!e){e=document.createElement('b');e.className='navbadge';e.setAttribute('aria-hidden','true');b.append(e)}
  if(e.textContent!==txt){e.textContent=txt;e.classList.remove('pop');void e.offsetWidth;e.classList.add('pop')}
  b.setAttribute('aria-label',`Übersicht, ${n} ${n===1?'neue Meldung':'neue Meldungen'}`)})}
function rlPanel(){
 if(typeof RL==='undefined')return '';const l=rlLink();
 const info=`<div class="notice">${icon('shield')}<div>Mit dem Link sieht man nur Vornamen und Strafen, keine Beträge und keine Kontostände. Alles liegt verschlüsselt auf dem Server, der Schlüssel steckt nur im Link. Gebucht wird erst, wenn du es bestätigst.</div></div>`;
 if(!l)return `<section class="panel" id="rlPanel"><div class="panel-head"><h2>Strafe-melden-Link</h2></div>
  <p class="muted small">Ein Link für eure WhatsApp-Gruppe. Wer ihn antippt, wählt einmal aus, wer er ist, und meldet dann Strafen, ohne App und ohne Anmeldung. Die Meldungen erscheinen bei dir in der Übersicht. Dort streichst du Doppeltes und buchst den Rest mit einem Tipp.</p>${info}
  ${state.meta.demo?'<p class="muted small">In der Demo nicht verfügbar.</p>':`<button type="button" class="btn primary" id="rlCreate">${icon('send')}Link erstellen</button>`}</section>`;
 return `<section class="panel" id="rlPanel"><div class="panel-head"><h2>Strafe-melden-Link</h2></div>
  <p class="muted small"><span class="pill ok">Aktiv</span> Am besten in der WhatsApp-Gruppe anpinnen. ${inbox.length?`<b>${inbox.length} ${inbox.length===1?'Meldung wartet':'Meldungen warten'}</b> in der Übersicht.`:'Neue Meldungen siehst du in der Übersicht.'}</p>
  ${field('Link',`<input id="rlUrl" readonly value="${esc(RL.url(l))}">`)}
  ${l.t?'':`<div class="notice">${icon('link')}<div>Es gibt jetzt einen kürzeren Link. Tippe unten auf „Neuen Link erstellen“ und teile ihn einmal neu in der Gruppe.</div></div>`}
  <div class="field"><label>Text zum Anpinnen</label><p class="rl-pin" id="rlPin">${esc(rlPinText())}</p></div>
  <div class="btnrow rl-btns"><button type="button" class="btn primary" id="rlShare">${icon('send')}In WhatsApp teilen</button><button type="button" class="btn" id="rlCopyText">${icon('copy')}Text kopieren</button><button type="button" class="btn" id="rlCopy">${icon('link')}Link kopieren</button></div>${info}
  <div class="btnrow"><button type="button" class="textbtn" id="rlRenew">Neuen Link erstellen</button><button type="button" class="textbtn danger-text" id="rlOff">Ausschalten</button></div></section>`+rlCatPanel();
}
// Strafen im Link: Kontext und Sichtbarkeit je Strafe mit einem Tipp, ohne jeden Eintrag einzeln zu öffnen
function rlCatPanel(){
 const cats=usageSorted(state.catalog.filter(c=>c.active)),ctxOf=c=>['Training','Spiel'].includes(c.context)?c.context:'Beides',n=cats.filter(c=>!c.noLink).length;
 return `<section class="panel" id="rlCatPanel"><div class="panel-head"><h2>Strafen im Link</h2><span class="pill">${n} von ${cats.length}</span></div>
 <p class="muted small">Wähle, ob eine Strafe zum Training, zum Spiel oder zu beidem gehört. Strafen, die nur ihr Kassenwarte eintragt, schaltest du bei „Im Link“ aus. In der App kannst du sie weiter ganz normal erfassen.</p>
 <div class="rl-cats">${cats.map(c=>`<div class="rl-cat${c.noLink?' off':''}" data-id="${c.id}"><div class="rl-cat-top"><span class="${catBadge(c)}">${fi(catIcon(c))}</span><b>${esc(c.name)}</b><label class="rl-cat-sw"><span>Im Link</span><input type="checkbox" class="switch" data-link ${c.noLink?'':'checked'} aria-label="${esc(c.name)} im Link anzeigen"></label></div>
  <div class="segmented mini rl-cat-ctx" role="radiogroup" aria-label="Kontext für ${esc(c.name)}">${['Training','Spiel','Beides'].map(k=>`<label><input type="radio" name="rlc${c.id}" value="${k}" ${ctxOf(c)===k?'checked':''}><span>${k}</span></label>`).join('')}</div></div>`).join('')||empty('Noch keine Strafen im Katalog.')}</div></section>`;
}
function rlBindPanel(){
 if(!$('#rlPanel'))return;
 const setCat=async(el,data,msg)=>{const id=+el.closest('.rl-cat').dataset.id;try{await post('catalog_link',{id,...data});await load();rlPublishSoon();Motion.tap?.();const row=el.closest('.rl-cat'),c=state.catalog.find(x=>x.id===id);row.classList.toggle('off',!!c.noLink);const pill=$('#rlCatPanel .pill');if(pill){const cs=state.catalog.filter(c=>c.active);pill.textContent=`${cs.filter(c=>!c.noLink).length} von ${cs.length}`}toast(msg(c))}catch(e){toast(e.message,true);render()}};
 $$('#rlCatPanel [data-link]').forEach(i=>i.onchange=()=>setCat(i,{link:i.checked},c=>i.checked?`„${c.name}“ erscheint im Link`:`„${c.name}“ nur für Kassenwarte`));
 $$('#rlCatPanel .rl-cat-ctx input').forEach(i=>i.onchange=()=>setCat(i,{context:i.value},c=>`„${c.name}“: ${i.value==='Beides'?'Training und Spiel':i.value}`));
 const create=async()=>{const l=await RL.newLink(),r=rlRoster();await RL.publish(l,r);try{localStorage.setItem('mk-rl-pub-'+l.id,JSON.stringify(r))}catch{}await post('report_link',{link:l});inbox=[];rlPick.clear();await load();return l};
 const err=e=>e.message==='offline'?'Keine Verbindung zum Server.':e.message;
 if($('#rlCreate'))$('#rlCreate').onclick=async()=>{const b=$('#rlCreate');b.disabled=true;try{await create();render();Motion.tap?.(true);toast('Link erstellt. Jetzt in der Gruppe teilen.')}catch(e){toast(err(e),true);b.disabled=false}};
 if($('#rlShare'))$('#rlShare').onclick=()=>openWhatsApp(null,`Strafen ab jetzt bitte hier melden, dann geht nichts verloren und nichts wird doppelt gezählt:\n\n${RL.url(rlLink())}\n\nBeim ersten Öffnen einmal auswählen, wer du bist. Danach Strafe und Spieler antippen und „Melden“.`);
 if($('#rlCopy'))$('#rlCopy').onclick=()=>rlCopyStr(RL.url(rlLink()),'Link kopiert');
 if($('#rlCopyText'))$('#rlCopyText').onclick=()=>rlCopyStr(rlPinText(),'Text kopiert. In WhatsApp einfügen und anpinnen.');
 if($('#rlRenew'))$('#rlRenew').onclick=()=>dialog(`<h2>Neuen Link erstellen?</h2><p class="muted">Der bisherige Link funktioniert danach nicht mehr. Sinnvoll, wenn er in falsche Hände geraten ist. Den neuen Link musst du in der Gruppe neu teilen.${inbox.length?` <b>${inbox.length} offene ${inbox.length===1?'Meldung geht':'Meldungen gehen'} dabei verloren</b>, also vorher in der Übersicht buchen.`:''}</p>`,'Neuen Link erstellen',()=>{(async()=>{const b=$('#modalSubmit');b.disabled=true;const old=rlLink();try{await create();RL.drop(old).catch(()=>{});closeSheet();render();toast('Neuer Link erstellt. Der alte geht nicht mehr.')}catch(e){$('#formError').textContent=err(e);b.disabled=false}})();return null});
 if($('#rlOff'))$('#rlOff').onclick=()=>dialog(`<h2>Strafe-melden-Link ausschalten?</h2><p class="muted">Der Link funktioniert danach nicht mehr und die Liste wird vom Server gelöscht.${inbox.length?` <b>${inbox.length} offene ${inbox.length===1?'Meldung geht':'Meldungen gehen'} verloren.</b>`:''}</p>`,'Ausschalten',()=>{(async()=>{const b=$('#modalSubmit');b.disabled=true;try{await RL.drop(rlLink());await post('report_link',{link:null});inbox=[];await load();closeSheet();render();toast('Link ausgeschaltet')}catch(e){$('#formError').textContent=err(e);b.disabled=false}})();return null},{danger:true});
}

// ---------- Verwaltung ----------
// Freiwillige Unterstützung (alles bleibt kostenlos). Leer = Knopf ausgeblendet.
const SUPPORT_URL='https://www.paypal.me/HeineDamian';
const SETTINGS_SECS=[['team','users','Mannschaft & Saison','Name, Saison, PayPal-Link, Saisonabschluss',['Mannschaft & Saison','Saisonabschluss','Weitere Mannschaften']],
 ['catalog','whistle','Strafenkatalog','Strafen, Getränke, Preise, Symbole und Farben',['Strafenkatalog','Übernahme aus Excel']],
 ['melden','send','Strafe-melden-Link','Link für die WhatsApp-Gruppe, Strafen zuordnen',['Strafe-melden-Link','Strafen im Link']],
 ['look','settings','Darstellung','Farben, hell oder dunkel, Logo',['Darstellung']],
 ['backup','shield','Daten & Sicherheit','Sicherung, Cloud-Sync, PIN-Sperre, Änderungsverlauf',['Sicherungen','Cloud-Synchronisation','PIN-Sperre','Änderungsverlauf']],
 ['fees','wallet','Zahlungsarten & Beiträge','Bar, Überweisung, Monats- oder Saisonbeiträge',['Zahlungsarten','Wiederkehrende Beiträge'],1],
 ['remind','send','Zahlungserinnerung','Eigene WhatsApp-Vorlage',['Zahlungserinnerung'],1],
 ['pages','file','Seiten im Menü','Was unter „Mehr“ angezeigt wird',['Seiten im Menü'],1]];

function settingsSections(){
 const sec=SETTINGS_SECS.find(x=>x[0]===settingsSec);
 const own=view==='catalog';
 if(own){$('.pagehead h1').textContent='Strafenkatalog';const p=$('.pagehead p');if(p)p.textContent='Strafen und Getränke mit Preisen.';$$('#content .cols section.panel>.panel-head>h2').forEach(h=>{if(h.textContent.trim()==='Strafenkatalog'){h.hidden=true;h.parentElement.classList.add('noh2')}})}
 else if(sec){$('.pagehead h1').textContent=sec[2];const p=$('.pagehead p');if(p)p.textContent='Verwaltung';$$('#content .cols section.panel>.panel-head>h2').forEach(h=>{const ph=h.parentElement;if(h.textContent.trim()===sec[2]&&ph.children.length===1)ph.hidden=true})}
 else{$('.pagehead h1').textContent='Verwaltung';const p=$('.pagehead p');if(p)p.textContent='Wähle einen Bereich.'}
 const cols=$('#content > .cols');
 $$('#content .cols section.panel').forEach(el=>{const t=(el.querySelector('h2,summary')?.textContent||'').trim();const g=SETTINGS_SECS.find(x=>x[4].some(h=>t.startsWith(h)));el.hidden=!sec||!g||g!==sec});
 const cr=$('#content .credits');if(cr)cr.hidden=!sec||sec[0]!=='catalog';
 if(!sec){const due=backupDue(),row=([k,i,t,sub])=>`<button class="row nav-row" data-sec="${k}"><span class="badge-ico">${icon(i)}</span><span class="row-main"><b>${t}</b><small>${sub}</small></span>${k==='backup'&&due?'<span class="pill warn">Sicherung fällig</span>':''}${icon('chevron','chev')}</button>`;
  cols.insertAdjacentHTML('beforebegin',`<section class="panel"><div class="list">${SETTINGS_SECS.filter(x=>x[0]!=='catalog').map(row).join('')}</div></section><section class="panel support"><h2>teamtaler unterstützen</h2><p class="muted">teamtaler ist und bleibt kostenlos, ohne Werbung und ohne eingeschränkte Funktionen. Ich entwickle die App in meiner Freizeit, weil es mir Spaß macht und ich sie gerne zur Verfügung stelle. Wenn sie eurer Mannschaft hilft, freue ich mich über eine kleine Unterstützung.</p>${SUPPORT_URL?`<a class="btn" href="${SUPPORT_URL}" target="_blank" rel="noopener">${icon('heart')}Unterstützen</a>`:''}</section>`);
  $$('[data-sec]').forEach(b=>b.onclick=()=>nav(()=>{settingsSec=b.dataset.sec;settingsView()},2));cols.hidden=true}
 else{cols.classList.toggle('single',true);if(sec[4].length>1){const c1=cols.firstElementChild;sec[4].forEach(h=>$$('#content .cols section.panel').forEach(el=>{if(!el.hidden&&(el.querySelector('h2,summary')?.textContent||'').trim().startsWith(h))c1.appendChild(el)}))}if(own)bindBack('more');else{$('#backBtn').classList.add('sub');$('#backBtn').onclick=()=>nav(()=>{settingsSec=null;settingsView()},1)}}
}
function catalogView(){settingsSec='catalog';settingsView()}
function settingsView(){
 const imported=state.entries.filter(e=>e.source).length;
 const catRow=c=>`<button class="row editCatalog" data-id="${c.id}"><span class="${catBadge(c)}">${fi(catIcon(c))}</span><span class="row-main"><b>${esc(c.name)}</b><small>${esc(({'fix':'je Vorkommnis','Anzahl':'je Einheit','Getränke':'je Getränk'})[c.unit]||c.unit)}${c.active?'':' · inaktiv'}${c.note?' · '+esc(c.note):''}</small></span><span class="amount">${eur(c.cents)}</span>${icon('chevron','chev')}</button>`;
 $('#content').innerHTML=head('Verwaltung','Mannschaft, Katalog, PIN und Sicherungen.','','back')+
 `<div class="cols"><div>
 <section class="panel"><div class="panel-head"><h2>Mannschaft & Saison</h2></div><form id="settingsForm">${field('Mannschaft',`<input name="team" required maxlength="100" value="${esc(state.meta.team)}">`)}${field('Beginn der aktuellen Saison',`<input type="month" name="season" required value="${state.meta.season}">`)}${field('PayPal-Link für Zahlungen (optional)',`<input name="paypal" maxlength="200" inputmode="url" autocomplete="off" placeholder="paypal.me/deinname" value="${esc(state.meta.paypal||'')}">`)}<p class="muted small">Eine neue Saison ändert nur den angezeigten Zeitraum. Alte Buchungen bleiben erhalten, der Kassenbestand läuft weiter.</p><button class="btn primary">Speichern</button></form></section>
<section class="panel" id="recurPanel"><div class="panel-head"><h2>Wiederkehrende Beiträge</h2><button class="btn small" id="newRecur">${icon('plus')}Beitrag</button></div><p class="muted small">Wird monatlich oder einmal pro Saison automatisch für alle aktiven Spieler gebucht, sobald die App geöffnet wird. Verpasste Monate werden nachgeholt.</p>
 <div class="list">${(state.meta.recurring||[]).map(r=>`<button class="row editRecur" data-id="${r.id}"><span class="badge-ico">${icon('clock')}</span><span class="row-main"><b>${esc(r.label)}</b><small>${r.every===12?'pro Saison':'monatlich'} ab ${monthLabel(r.start)}${r.active?'':' · pausiert'}${r.last&&r.last>=r.start?' · zuletzt '+monthLabel(r.last):''}</small></span><span class="amount">${eur(r.cents)}</span>${icon('chevron','chev')}</button>`).join('')||empty('Keine. Z. B. „Monatsbeitrag“ 5 € für alle.')}</div></section>
 <section class="panel" id="seasonPanel"><div class="panel-head"><h2>Saisonabschluss</h2></div><p class="muted small">Neue Saison starten und dabei auswählen, was mitgenommen wird.</p><button class="btn" id="seasonClose">${icon('flag')}Saison ${state.meta.season.slice(0,4)}/${String(+state.meta.season.slice(0,4)+1).slice(2)} abschließen</button></section>
<section class="panel" id="methodPanel"><div class="panel-head"><h2>Zahlungsarten</h2><span class="muted small">optional</span></div><p class="muted small">Wenn ihr Zahlungen nach Art unterscheiden wollt, hier einschalten. Bei mehreren Arten fragt die App beim Bezahlen nach. Ist nur eine an, wird sie automatisch vermerkt.</p>
 ${Object.entries(METHOD_LABELS).map(([k,l])=>`<label class="switchline"><span>${l}</span><input type="checkbox" class="switch" data-method="${k}" ${payMethods().includes(k)?'checked':''}></label>`).join('')}</section>
${teamsPanel()}${syncPanel()}${rlPanel()}
 <section class="panel" id="reminderPanel"><div class="panel-head"><h2>Zahlungserinnerung</h2></div><form id="reminderForm">${field('Eigene Vorlage (optional)',`<textarea name="template" rows="10" maxlength="3000" placeholder="Leer lassen, um nur die mitgelieferten Vorlagen zu nutzen.">${esc(state.meta.reminderTpl||'')}</textarea>`)}<p class="muted small">Platzhalter: <code>{vorname}</code> <code>{name}</code> <code>{betrag}</code> <code>{monate}</code> <code>{monat}</code> <code>{link}</code> <code>{mannschaft}</code> <code>{aufstellung}</code> (Liste der offenen Posten). Mit *Sternchen* wird Text in WhatsApp fett.</p><div class="btnrow"><button class="btn primary">Speichern</button><button type="button" class="btn ghost" id="tplFromDefault">„Standard“ als Start übernehmen</button></div></form></section>
 <section class="panel" id="pagesPanel"><div class="panel-head"><h2>Seiten im Menü</h2></div><p class="muted small">Ohne Haken erscheint die Seite nicht unter „Mehr“. Sonderkassen, Strichliste und Kader zeigt die App von selbst, sobald du sie nutzt.</p>${OPT_PAGES.map(([k,t,sub])=>`<label class="checkline"><input type="checkbox" class="pageToggle" data-page="${k}" ${pageOn(k)?'checked':''}><span><b>${t}</b><br><small class="muted">${sub}</small></span></label>`).join('')}</section><section class="panel" id="lookPanel"><div class="panel-head"><h2>Darstellung</h2></div>
  ${paletteField('Farbpalette')}
  ${field('Hell oder dunkel','<div class="segmented">'+[['system','Automatisch'],['light','Hell'],['dark','Dunkel']].map(([k,l])=>`<label><input type="radio" name="mode" value="${k}" ${Theme.get().mode===k?'checked':''}><span>${l}</span></label>`).join('')+'</div>')}
  <div class="field"><label>Logo</label><div class="logo-edit"><img class="clublogo" src="${logoSrc()}" alt="Aktuelles Logo"><div class="muted small">Erscheint in der Kopfzeile, auf dem Sperrbildschirm und in den PDFs. Das App-Symbol auf dem Home-Bildschirm bleibt das teamtaler-Logo.</div></div>
  <div class="btnrow"><label class="btn">${icon('upload')}Eigenes Logo hochladen<input type="file" id="logoFile" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" hidden></label>${Theme.get().logo?'<button class="btn ghost" id="logoReset">Standardlogo</button>':''}</div></div></section>
 <section class="panel"><div class="panel-head"><h2>${icon('lock')}PIN-Sperre</h2></div><p class="muted small" id="pinState">…</p><div class="btnrow" id="pinActions"></div></section>
 <section class="panel"><div class="panel-head"><h2>${icon('shield')}Sicherungen</h2></div>${cloudSafe()?`<div class="notice">${icon('shield')}<div>Die Cloud-Synchronisation ist aktiv. Deine Daten liegen damit zusätzlich verschlüsselt in der Cloud. Eine Sicherungsdatei ist trotzdem gut, z. B. einmal pro Saison.</div></div>`:'<p class="muted small">Die Daten liegen nur in diesem Browser. Wenn Website-Daten gelöscht werden oder du das Gerät wechselst, brauchst du eine Sicherungsdatei.</p>'}
  <div class="summary-box"><span>Letzte heruntergeladene Sicherung</span><b>${state.lastExport?esc(state.lastExport.replace('T',', ').slice(0,17))+' Uhr':'noch keine'}</b></div>
  <div class="btnrow"><button class="btn primary" id="downloadBackup">${icon('download')}Sicherung herunterladen</button><button class="btn" id="csvExport">CSV exportieren</button></div>
  <label class="btn ghost filebtn">${icon('upload')}Sicherung oder Tabelle übernehmen<input type="file" id="restoreFile" accept=".json,.xlsx,.csv,.sqlite,application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>
  <details id="localBackups"><summary>Automatische Sicherungen auf diesem Gerät</summary><p class="muted small">Vor jeder Änderung wird der vorherige Stand gespeichert (die letzten 30). Sie ersetzen keine heruntergeladene Sicherung.</p><div id="backupList" class="list">Wird geladen …</div></details></section>
 </div><div>
 <section class="panel"><div class="panel-head"><h2>Strafenkatalog</h2><div class="ph-actions">${state.catalog.some(c=>c.active)?`<button class="textbtn small" id="catalogCard">${icon('share')} Als PDF</button>`:''}<button class="btn small" id="newCatalog">${icon('plus')}Eintrag</button></div></div><p class="muted small">Preisänderungen gelten nur für neue Buchungen.</p>${(()=>{const xs=state.catalog.filter(looksDrink);return xs.length?`<div class="notice">${icon('alert')}<div>${xs.length===1?'Dieser Eintrag ist als Strafe angelegt, klingt aber':'Diese Einträge sind als Strafe angelegt, klingen aber'} nach Getränk: <b>${xs.map(c=>esc(c.name)).join(', ')}</b>. Stimmt das so? Getränke werden in Berichten getrennt von Strafen gezählt.<div class="notice-actions"><button class="btn small" id="fixDrinks">Sind Getränke</button><button class="btn small ghost" id="keepFines">${xs.length===1?'Ist eine Strafe':'Sind Strafen'}</button></div></div></div>`:''})()}<div class="list">${state.catalog.map(catRow).join('')||empty('Noch keine Einträge.')}</div></section>
 ${imported?`<section class="panel"><div class="panel-head"><h2>Übernahme aus Excel</h2></div><p class="muted small">${imported} Buchungen stammen aus der ursprünglichen Excel-Datei. „Bezahlt“-Haken für leere Monate wurden nicht als Zahlung übernommen. Zusätzliche Kisten aus dem Katalog sind nur Hinweise und werden nicht berechnet.</p></section>`:''}
 <p class="muted small credits">Symbole im Strafenkatalog: <a href="https://www.flaticon.com/uicons" target="_blank" rel="noopener">Uicons von Flaticon</a>. Bibliotheken: jsPDF, jsPDF-AutoTable, sql.js.</p>
 <section class="panel"><details><summary>Änderungsverlauf (letzte 200)</summary><div class="audit">${state.audit.map(a=>`<div><small>${esc(a.time.replace('T',' '))} · ${esc(({charge:'Buchung',players_bulk:'Spieler importiert',payment:'Zahlung',cash:'Kassenbuch',cancel:'Stornierung',edit_entry:'Korrektur',player:'Spieler',player_delete:'Spieler gelöscht',reminder:'Erinnerungsvorlage',delete:'Buchung gelöscht',setup:'Einrichtung',widget:'fussball.de-Widget',catalog:'Katalog',settings:'Einstellungen',restore:'Wiederherstellung',recurring:'Wiederkehrender Beitrag',recurring_run:'Beiträge gebucht',season_close:'Saisonabschluss',undo:'Rückgängig',pay_open:'Alles bezahlt',paymethods:'Zahlungsarten',fund:'Sonderkasse',fund_pay:'Sonderkasse Zahlung',fund_expense:'Sonderkasse Ausgabe',fund_delete:'Sonderkasse gelöscht',import:'Excel-Übernahme',report_link:'Strafe-melden-Link',catalog_link:'Katalog (Kontext/Link)'})[a.action]||a.action)}</small><code>${esc(a.details)}</code></div>`).join('')||empty('Noch keine Änderungen.')}</div></details></section>
 </div></div>`;
 bindBack('more');
 if($('#keepFines'))$('#keepFines').onclick=async()=>{for(const c of state.catalog.filter(looksDrink))drinkOk.add(c.id);await Store.setPrefs({drinkOk:[...drinkOk]});render();toast('Hinweis ausgeblendet')};
 if($('#fixDrinks'))$('#fixDrinks').onclick=()=>{const xs=state.catalog.filter(looksDrink),n=xs.reduce((s,c)=>s+usedCount(c),0);
  dialog(`<h2>Als Getränke einstufen?</h2><p class="muted small">Berechnung wird „Getränk je Stück“, der Preis bleibt gleich. Wähle aus, was wirklich ein Getränk ist.</p>${xs.map(c=>`<label class="checkline"><input type="checkbox" name="c${c.id}" checked><span>${esc(c.name)} <small class="muted">(${usedCount(c)} Buchungen)</small></span></label>`).join('')}<hr><label class="checkline"><input type="checkbox" name="recat" checked><span>Auch die bisherigen Buchungen umstellen. Ohne Haken zählen nur neue Buchungen als Getränke.</span></label>`,'Umstellen',f=>{(async()=>{const b=$('#modalSubmit');b.disabled=true;try{const sel=xs.filter(c=>f.get('c'+c.id));if(!sel.length)throw Error('Bitte mindestens einen Eintrag auswählen.');for(const c of sel)await post('catalog',{id:c.id,name:c.name,amount:(c.cents/100).toFixed(2),unit:'Getränke',context:c.context,note:c.note,active:!!c.active,icon:c.icon||'',color:c.color||'',recategorize:!!f.get('recat')});await load();closeSheet();render();done(sel.length+(sel.length===1?' Eintrag':' Einträge')+' als Getränke eingestuft')}catch(e){$('#formError').textContent=e.message;b.disabled=false}})();return null})};
 $('#newCatalog').onclick=()=>catalogDialog();if($('#catalogCard'))$('#catalogCard').onclick=catalogCard;$$('.editCatalog').forEach(b=>b.onclick=()=>catalogDialog(state.catalog.find(c=>c.id===+b.dataset.id)));
 bindSyncPanel();rlBindPanel();
 $('#newRecur').onclick=()=>recurDialog();$$('.editRecur').forEach(b=>b.onclick=()=>recurDialog((state.meta.recurring||[]).find(r=>r.id===+b.dataset.id)));$('#seasonClose').onclick=seasonCloseDialog;
 $$('[data-method]').forEach(i=>i.onchange=async()=>{try{await post('paymethods',{methods:$$('[data-method]').filter(x=>x.checked).map(x=>x.dataset.method)});await load();toast('Zahlungsarten gespeichert')}catch(e){toast(e.message,true)}});
 $('#reminderForm').onsubmit=async e=>{e.preventDefault();try{await post('reminder',{template:new FormData(e.target).get('template')});await load();render();toast('Vorlage gespeichert')}catch(err){toast(err.message,true)}};
 $('#tplFromDefault').onclick=()=>{const t=$('#reminderForm').template;if(!t.value.trim()||confirmReplace(t))t.value=REMINDER_TPLS[0][1]};
 $$('.pageToggle').forEach(i=>i.onchange=async()=>{try{await post('menu',{page:i.dataset.page,on:i.checked});await load();sideToggle()}catch(err){toast(err.message,true);i.checked=!i.checked}});
 $('#settingsForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),b=e.target.querySelector('button');b.disabled=true;try{await post('settings',{team:f.get('team'),season:f.get('season'),paypal:f.get('paypal')});season=f.get('season');await load();render();toast('Einstellungen gespeichert')}catch(err){toast(err.message,true);b.disabled=false}};
 $('#downloadBackup').onclick=downloadBackup;pinSettings();
 $$('input[name=palette]').forEach(i=>i.onchange=async()=>{paletteName(i.value);await Theme.set({palette:i.value});toast('Farbpalette „'+Theme.PALETTES.find(p=>p.key===i.value).name+'“ aktiv')});
 $$('input[name=mode]').forEach(i=>i.onchange=()=>Theme.set({mode:i.value}));
 $('#logoFile').onchange=async e=>{try{const d=await Theme.readLogo(e.target.files[0]);await Theme.set({logo:d});settingsView();toast('Logo übernommen')}catch(err){toast(err.message,true)}};
 if($('#logoReset'))$('#logoReset').onclick=async()=>{await Theme.set({logo:null});settingsView();toast('Standardlogo wiederhergestellt')};$('#csvExport').onclick=()=>Store.csv();$('#restoreFile').onchange=e=>importFile(e.target.files[0]);
 settingsSections();
 $('#localBackups').ontoggle=async()=>{if(!$('#localBackups').open)return;const list=await Store.backups();
  $('#backupList').innerHTML=list.length?list.map(b=>`<button class="row restoreLocal" data-i="${b.index}"><span class="row-main"><b>${esc(b.time.replace('T',', '))}</b><small>${b.entries} Buchungen</small></span><span class="textbtn">Wiederherstellen</span></button>`).join(''):empty('Noch keine automatischen Sicherungen.');
  $$('.restoreLocal').forEach(btn=>btn.onclick=()=>{const b=list[+btn.dataset.i];dialog(`<h2>Stand wiederherstellen?</h2><div class="summary-box"><b>${esc(b.time.replace('T',', '))}</b><span>${b.entries} Buchungen</span></div><p class="muted">Der aktuelle Stand wird vorher ebenfalls gesichert.</p>`,'Wiederherstellen',()=>({}));$('#modalForm').onsubmit=async e=>{e.preventDefault();try{await Store.restoreLocal(b.index);syncFull();await load();season=state.meta.season;closeSheet();render();toast('Stand wiederhergestellt')}catch(err){$('#formError').textContent=err.message}}})};
}
async function pinSettings(){
 const on=await Store.hasLock();if(!$('#pinState'))return;
 $('#pinState').textContent=on?'Aktiv. Die PIN wird beim Öffnen und nach 5 Minuten im Hintergrund abgefragt.':'Aus. Wer dein entsperrtes Gerät in der Hand hat, kann die Kasse öffnen.';
 $('#pinActions').innerHTML=on?'<button class="btn" id="pinChange">PIN ändern</button><button class="btn ghost danger" id="pinOff">PIN entfernen</button>':'<button class="btn primary" id="pinChange">PIN festlegen</button>';
 $('#pinChange').onclick=()=>{dialog(`<h2>PIN ${on?'ändern':'festlegen'}</h2><p class="muted">4 bis 8 Ziffern. Wer die PIN vergisst, muss die Website-Daten löschen und eine Sicherung neu einlesen.</p>${field('Neue PIN','<input name="pin" type="password" inputmode="numeric" maxlength="8" required>')}${field('PIN wiederholen','<input name="pin2" type="password" inputmode="numeric" maxlength="8" required>')}`,'Speichern',()=>({}));
  $('#modalForm').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);if(f.get('pin')!==f.get('pin2'))return $('#formError').textContent='Die beiden PINs stimmen nicht überein.';try{await Store.setLock(f.get('pin'));closeSheet();pinSettings();toast('PIN gespeichert')}catch(err){$('#formError').textContent=err.message}}};
 if(on)$('#pinOff').onclick=()=>{dialog('<h2>PIN entfernen?</h2>'+field('Aktuelle PIN','<input name="pin" type="password" inputmode="numeric" maxlength="8" required>'),'PIN entfernen',()=>({}),{danger:true});$('#modalForm').onsubmit=async e=>{e.preventDefault();if(!(await Store.checkPin(new FormData(e.target).get('pin'))))return $('#formError').textContent='Falsche PIN.';await Store.setLock(null);closeSheet();pinSettings();toast('PIN entfernt')}};
}
const usedCount=c=>state.entries.filter(e=>e.kind==='charge'&&e.label===c.name&&['Strafen','Getränke'].includes(e.category)).length;
const DRINK_RE=/bier|kiste|getränk|wasser|cola|limo|saft|schnaps|kurzer|cocktail|kaffee|mexikaner|pils|radler|shot/i;
const looksDrink=c=>c.unit!=='Getränke'&&!drinkOk.has(c.id)&&DRINK_RE.test(c.name)&&!/verschütt|\bkeine?\b|vergess|nicht|ohne|spät|kaputt/i.test(c.name);
function catalogDialog(c,preset){dialog(`<h2>${c?'Eintrag bearbeiten':'Neuer Eintrag'}</h2>${field('Bezeichnung',`<input name="name" value="${esc(c?.name||'')}" required maxlength="180">`)}<div class="formgrid">${field('Preis in Euro',`<input name="amount" value="${c?(c.cents/100).toFixed(2).replace('.',','):''}" inputmode="decimal" required>`)}${field('Berechnung',`<select name="unit">${options(['fix','Anzahl','Getränke'],x=>x,x=>({'fix':'Strafe je Vorkommnis','Anzahl':'Strafe je Einheit / Gegentor','Getränke':'Getränk je Stück'})[x],c?.unit||preset)}</select>`)}</div>${field('Kontext',`<select name="context">${options(['Beides','Training','Spiel'],x=>x,x=>x,c?.context)}</select>`)}${field('Symbol',`<div class="iconpick"><label title="Automatisch"><input type="radio" name="icon" value="" ${c?.icon?'':'checked'}><span class="auto">Auto</span></label>${CAT_ICONS.map(([k,l])=>`<label title="${esc(l)}"><input type="radio" name="icon" value="${k}" ${c?.icon===k?'checked':''}><span>${fi(k)}</span></label>`).join('')}</div><p class="muted small">„Auto“ wählt ein passendes Symbol anhand des Namens. Icons: Uicons von Flaticon.</p>`)}${field('Farbe',`<div class="colorpick"><label title="Automatisch"><input type="radio" name="color" value="" ${c?.color?'':'checked'}><span class="auto">Auto</span></label>${CAT_COLORS.map(([k,l,h,sat])=>`<label title="${l}"><input type="radio" name="color" value="${k}" ${c?.color===k?'checked':''}><span style="--ch:${h};--cs:${sat}%" aria-label="${l}"></span></label>`).join('')}</div><p class="muted small">„Auto“: Strafen orange, Getränke blau.</p>`)}${c?`<label class="checkline" id="recatBox" hidden><input type="checkbox" name="recat"><span>Auch die bisherigen ${usedCount(c)} Buchungen „${esc(c.name)}“ umstellen (zählen dann in Berichten als ${c.unit==='Getränke'?'Strafen':'Getränke'})</span></label>`:''}${field('Hinweis (optional)',`<input name="note" value="${esc(c?.note||'')}" maxlength="300">`)}${c?field('Status','<div class="segmented">'+`<label><input type="radio" name="active" value="1" ${c.active?'checked':''}><span>Aktiv</span></label><label><input type="radio" name="active" value="0" ${!c.active?'checked':''}><span>Inaktiv</span></label>`+'</div>'):''}`,'Speichern',f=>({action:'catalog',data:{id:c?.id,name:f.get('name'),amount:f.get('amount'),unit:f.get('unit'),context:f.get('context'),note:f.get('note'),active:f.get('active')!=='0',icon:f.get('icon')||'',color:f.get('color')||'',recategorize:!!f.get('recat')}}),c?{}:{again:{label:'Speichern & weiteren anlegen',run:r=>{catalogDialog(null,r.data.unit);const ctx=$('#modalForm [name=context]');if(ctx)ctx.value=r.data.context;$('#dialogContent').scrollTop=0;$('#modalForm [name=name]').focus({preventScroll:true})}}});
 if(c){const box=$('#recatBox'),sel=$('#modalForm').unit,upd=()=>{box.hidden=(sel.value==='Getränke')===(c.unit==='Getränke')};sel.onchange=upd;upd()}}
const cloudSafe=()=>{if(!hasSync())return false;const st=Sync.status();return !!st&&!st.error&&!!st.last&&Date.now()-new Date(st.last).getTime()<14*864e5};
async function downloadBackup(){try{await Store.exportBackup();await load();render();toast('Sicherung heruntergeladen')}catch(err){toast(err.message,true)}}
function backupDue(){if(state.empty||state.meta.demo||(!state.players.length&&!state.entries.length))return false;if(cloudSafe())return false;if(!state.lastExport)return true;return Date.now()-new Date(state.lastExport).getTime()>30*864e5}

// ---------- Sperre & Start ----------
async function unlock(){
 if(!(await Store.hasLock()))return;
 hideSplash();document.body.classList.add('locked');const box=document.createElement('div');box.id='lockscreen';
 box.innerHTML=`<form id="lockForm"><img class="clublogo big" src="${logoSrc()}" alt="Vereinslogo"><h2>${esc(state&&!state.empty?state.meta.team:'teamtaler')}</h2><p class="muted">Bitte PIN eingeben</p><input id="lockPin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="8" aria-label="PIN"><div id="lockError" class="error-text" role="alert"></div><button class="btn primary">Entsperren</button></form>`;
 document.body.append(box);$('#lockPin').focus();
 await new Promise(res=>{$('#lockForm').onsubmit=async e=>{e.preventDefault();if(await Store.checkPin($('#lockPin').value)){box.remove();document.body.classList.remove('locked');res()}else{$('#lockError').textContent='Falsche PIN';$('#lockPin').value='';$('#lockPin').focus()}}});
}
let hiddenAt=0;document.addEventListener('visibilitychange',async()=>{if(document.hidden){hiddenAt=Date.now();return}if(hiddenAt&&Date.now()-hiddenAt>5*60e3&&!$('#lockscreen')){closeSheet();await unlock()}});
// Standardlogo ist das teamtaler-Logo. Ein eigenes Vereinslogo kann unter Verwaltung → Aussehen hochgeladen werden.
async function migrateLogo(){try{const p=await Store.getPrefs();if(!p.neutral)await Store.setPrefs({neutral:1})}catch{}}
// ---------- Optionale Cloud-Synchronisation ----------
let syncBusy=false;
async function syncNow(manual){
 if(!hasSync()||syncBusy)return;syncBusy=true;
 try{const ch=await Sync.flush();if(ch){await Theme.init();await load();render();if(!manual)toast('Neue Daten aus der Cloud übernommen')}else if(manual&&view==='settings')settingsView();if(manual)toast('Synchronisiert')}
 catch(e){if(manual)toast(e.message==='offline'?'Keine Verbindung. Änderungen werden später übertragen.':e.message,true);if(view==='settings')settingsView()}
 finally{syncBusy=false}
}
// Sync-Knopf auf der Übersicht: sofort abgleichen, Stand unter der Überschrift
function syncStateText(){const st=hasSync()&&Sync.status();if(!st)return '';
 if(st.pending)return st.pending===1?'1 Änderung noch nicht übertragen':st.pending+' Änderungen noch nicht übertragen';
 if(st.error)return 'Nicht synchronisiert';if(!st.last)return '';
 const d=new Date(st.last),hm=d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
 return 'Synchronisiert '+(d.toDateString()===new Date().toDateString()?'um '+hm:'am '+d.toLocaleDateString('de-DE',{day:'numeric',month:'numeric'})+', '+hm)}
function syncStateRefresh(){const el=$('#syncState');if(el){el.textContent=syncStateText();el.classList.toggle('warn',!!(Sync.status()||{}).error)}}
document.addEventListener('mk-sync',syncStateRefresh);
async function syncTap(){const b=$('#syncBtn');if(!b||b.classList.contains('busy'))return;Motion.tap();b.classList.add('busy');b.setAttribute('aria-busy','true');
 const t0=Date.now();let ch=false,err=null;try{ch=await Sync.flush()}catch(e){err=e}
 await new Promise(r=>setTimeout(r,Math.max(0,650-(Date.now()-t0))));
 if(ch){await Theme.init();await load();render()}
 const nb=$('#syncBtn');if(nb){nb.classList.remove('busy');nb.removeAttribute('aria-busy');if(!err){Motion.tap(true);const ic=nb.querySelector('.ico');if(ic){ic.innerHTML=ICONS.check;nb.classList.add('synced');setTimeout(()=>{ic.innerHTML=ICONS.sync;nb.classList.remove('synced')},1500)}}}
 syncStateRefresh();
 if(err)toast(err.message==='offline'?'Keine Verbindung. Änderungen werden später übertragen.':err.message,true);else toast(ch?'Synchronisiert, neue Daten übernommen':'Alles synchronisiert')}
async function startSync(){
 if(typeof Sync==='undefined')return;
 try{await Sync.init()}catch{return}
 if(Sync.enabled()&&view==='overview'&&!state.empty&&!$('#syncBtn'))render();
 Sync.setOnChange(async()=>{await Theme.init();await load();render()});
 syncNow();
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syncNow()});
 window.addEventListener('online',()=>syncNow());
 setInterval(()=>{if(document.visibilityState==='visible')syncNow()},60000);
 const h=location.hash.match(/sync=(MK1-[A-Za-z0-9_-]+)/);if(h){history.replaceState(null,'',location.pathname);if(!(Sync.enabled()&&Sync.code()===h[1]))joinDialog(h[1])}
 carrySync();
 setTimeout(askInitials,800);
}
function syncPanel(){
 if(typeof Sync==='undefined')return '';
 const st=Sync.status(),def=Sync.defaultServer();
 if(!st)return `<section class="panel" id="syncPanel"><div class="panel-head"><h2>${icon('sync')}Cloud-Synchronisation</h2>${soGehts('sync')}</div>
  <p class="muted small">Standardmäßig liegen alle Daten nur auf diesem Gerät. Mit der Cloud-Synchronisation nutzt ihr die Kasse auf mehreren Handys, z. B. mit einem Co-Kassenwart. Die Daten werden vorher auf dem Gerät verschlüsselt. Ohne den Sync-Code kann niemand sie lesen.</p>
  <details ${def.url?'':'open'} class="syncserver"><summary>${def.url?'Eigenen Server verwenden (optional)':'Server'}</summary>${field('Supabase Project URL',`<input id="syncUrl" inputmode="url" autocomplete="off" placeholder="https://xyz.supabase.co" value="${esc(def.url)}">`)}${field('Anon / publishable key',`<input id="syncKey" autocomplete="off" value="${esc(def.key)}">`)}<p class="muted small">${def.url?'Nur nötig, wenn ihr einen eigenen Supabase-Server nutzen wollt. Sonst einfach „Einschalten“ tippen.':'Einmalig ein kostenloses Supabase-Projekt anlegen und das Einrichtungs-Skript ausführen (siehe README).'}</p></details>
  <div class="btnrow"><button class="btn primary" id="syncCreate">${icon('upload')}Einschalten</button><button class="btn" id="syncJoin">Mit Sync-Code verbinden</button></div></section>`;
 const when=st.last?new Date(st.last).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'noch nie';
 return `<section class="panel" id="syncPanel"><div class="panel-head"><h2>${icon('sync')}Cloud-Synchronisation</h2><span class="ph-actions">${soGehts('sync')}<span class="pill ${st.error?'warn':'ok'}">${st.error?'Problem':'Aktiv'}</span></span></div>
  <p class="muted small">Zuletzt synchronisiert: ${when}${st.pending?` · ${st.pending} Änderung${st.pending===1?'':'en'} warten auf Übertragung`:''}</p>${st.error?`<p class="error-text">${esc(st.error)}</p>`:''}
  <div class="btnrow"><button class="btn primary" id="syncNowBtn">Jetzt synchronisieren</button><button class="btn" id="syncShare">Gerät hinzufügen</button></div>
  <p class="muted small inirow">Deine Initialen an Buchungen: <b>${esc(myInitials()||'noch keine')}</b> <button class="textbtn" id="syncIni">${myInitials()?'Ändern':'Festlegen'}</button></p>
  <button class="textbtn danger-text" id="syncOff">Auf diesem Gerät ausschalten</button></section>`;
}
function bindSyncPanel(){
 if(!$('#syncPanel'))return;
 if($('#syncCreate'))$('#syncCreate').onclick=()=>dialog(`<h2>Cloud-Synchronisation einschalten?</h2><p class="muted">Der aktuelle Stand dieses Geräts wird verschlüsselt in die Cloud geladen. Danach kannst du weitere Geräte mit dem Sync-Code verbinden.</p>`,'Einschalten',()=>{(async()=>{const b=$('#modalSubmit');b.disabled=true;try{await Sync.create({url:$('#syncUrl')?.value||Sync.defaultServer().url,key:$('#syncKey')?.value||Sync.defaultServer().key});closeSheet();settingsView();toast('Cloud-Synchronisation ist aktiv');shareDialog()}catch(e){$('#formError').textContent=e.message;b.disabled=false}})();return null});
 if($('#syncJoin'))$('#syncJoin').onclick=()=>joinDialog('');
 if($('#teamAdd'))$('#teamAdd').onclick=addTeam;if($('#teamSwitch'))$('#teamSwitch').onclick=teamSheet;if($('#teamRemove'))$('#teamRemove').onclick=removeTeamDialog;
 if($('#syncNowBtn'))$('#syncNowBtn').onclick=()=>syncNow(true);
 if($('#syncShare'))$('#syncShare').onclick=shareDialog;
 if($('#syncIni'))$('#syncIni').onclick=()=>initialsDialog(true);
 if($('#syncOff'))$('#syncOff').onclick=()=>dialog(`<h2>Synchronisation ausschalten?</h2><p class="muted">Dieses Gerät gleicht dann nicht mehr mit der Cloud ab. Die Daten bleiben auf dem Gerät erhalten. Andere Geräte synchronisieren weiter.</p>`,'Ausschalten',()=>{(async()=>{await Sync.disable();closeSheet();settingsView();toast('Synchronisation ausgeschaltet')})();return null},{danger:true});
}
function shareDialog(){
 const c=Sync.code(),link=location.origin+location.pathname+'#sync='+c;
 dialog(`<h2>Weiteres Gerät verbinden</h2><p class="muted small">Am einfachsten per Einladung. Oder auf dem anderen Handy teamtaler.org öffnen, „Ich habe einen Sync-Code“ tippen und diesen Code einfügen. <b>Nur an Personen geben, die die Kasse führen dürfen</b>: Mit dem Code kann man alles lesen und ändern.</p>${field('Sync-Code',`<textarea readonly rows="4" id="syncCode" spellcheck="false">${esc(c)}</textarea>`)}<button type="button" class="btn primary wide" id="inviteWa">${icon('send')}Einladung per WhatsApp senden</button><p class="muted small">Der andere tippt auf den Link, die App öffnet sich mit dem Code, dann nur noch „Verbinden“ drücken.</p><div class="btnrow"><button type="button" class="btn" id="copyCode">Code kopieren</button>${navigator.share?'<button type="button" class="btn" id="shareCode">Teilen</button>':''}</div>`,'Fertig',()=>{closeSheet();return null});
 $('#inviteWa').onclick=()=>openWhatsApp(null,`Hier ist die Einladung für unsere Mannschaftskasse ${state.meta.team} in teamtaler. Einfach auf den Link tippen und „Verbinden“ drücken:\n\n${link}\n\nBitte nicht weiterleiten, mit dem Link kann man die Kasse bearbeiten.`);
 $('#copyCode').onclick=async()=>{try{await navigator.clipboard.writeText(c);toast('Code kopiert')}catch{$('#syncCode').select();toast('Code markiert, bitte kopieren')}};
 if($('#shareCode'))$('#shareCode').onclick=()=>navigator.share({title:'Sync-Code Mannschaftskasse',text:c}).catch(()=>{});
}
function homeHint(){dialog(`<h2>Jetzt zum Home-Bildschirm hinzufügen</h2><p>Tippe in Safari auf <b>Teilen</b> und dann auf <b>Zum Home-Bildschirm</b>.</p><p class="muted small">Der Sync-Code wird dabei mitgenommen. Öffne danach teamtaler über das neue Symbol und tippe dort einmal auf „Verbinden“. Die App auf dem Home-Bildschirm hat bei Apple einen eigenen Speicher, deshalb ist dieser eine Schritt nötig.</p>`,'Verstanden',()=>{closeSheet()})}
function joinDialog(pre){
 dialog(`<h2>Mit Sync-Code verbinden</h2><p class="muted small">${pre?'Der Code aus der Einladung ist schon eingefügt. Einfach auf „Verbinden“ tippen.':'Den Code vom anderen Handy hier einfügen: lange ins Feld tippen und „Einsetzen“ wählen.'}${state&&!state.empty?' <b>Die Daten auf diesem Gerät werden durch den Stand aus der Cloud ersetzt</b> (vorher wird automatisch gesichert).':''}</p>${field('Sync-Code',`<textarea name="code" rows="4" spellcheck="false" placeholder="MK1-…">${esc(pre||'')}</textarea>`)}`,'Verbinden',f=>{(async()=>{const b=$('#modalSubmit');b.disabled=true;try{await Sync.join(f.get('code'));await Theme.init();await load();season=state.meta.season;playerId=null;view='overview';closeSheet();render();toast('Verbunden. Die Kasse ist jetzt synchron.');carrySync();setTimeout(iosBrowser()?homeHint:askInitials,600)}catch(e){$('#formError').textContent=e.message;b.disabled=false}})();return null});
}
// Startschutz: zeigt bei Problemen eine Meldung mit Reparatur-Knopf statt einer leeren Seite.
let booted=false;
function hideSplash(){try{localStorage.removeItem('mk-splash')}catch{}}
function bootError(msg){hideSplash();if(booted)return;const c=$('#content');if(!c)return;document.body.classList.remove('locked');$('#lockscreen')?.remove();
 c.innerHTML=`<div class="panel" style="margin-top:24px"><h2>Die App konnte nicht starten</h2><p class="muted">${esc(msg||'Unbekannter Fehler')}</p><p class="muted small">Deine Daten sind nicht betroffen. „Reparieren“ lädt die App-Dateien neu und lässt die Daten auf dem Gerät unangetastet.</p><div class="btnrow"><button class="btn primary" id="repairBtn">Reparieren und neu laden</button></div></div>`;
 $('#repairBtn').onclick=async()=>{try{for(const r of (await navigator.serviceWorker?.getRegistrations?.())||[])await r.unregister();for(const k of (await caches?.keys?.())||[])await caches.delete(k)}catch{}location.reload()}}
window.addEventListener('error',e=>bootError(e.message));
window.addEventListener('unhandledrejection',e=>bootError(e.reason?.message||String(e.reason)));
const withTimeout=(pr,ms)=>Promise.race([pr,new Promise(r=>setTimeout(r,ms))]);
try{shell()}catch(e){bootError(e.message)}
withTimeout(typeof Theme!=='undefined'?Theme.init():Promise.resolve(),4000).then(unlock).then(()=>withTimeout(load(),8000)).then(()=>withTimeout(loadTeams(),3000)).then(()=>{if(!state)throw Error('Der Gerätespeicher antwortet nicht. Bitte die App komplett schließen und neu öffnen.');season=state.meta.season;month=(()=>{const d=new Date();if(d.getDate()<=10)d.setDate(0);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`})();render();booted=true;hideSplash();setTimeout(()=>Store.pdfLib().catch(()=>{}),5000);if(state.empty&&sessionStorage.getItem('mk-newteam')){sessionStorage.removeItem('mk-newteam');setupWizard()}migrateLogo();startSync();rlStart();runRecurring();migrateMarks()}).catch(e=>bootError(e.message));
if('serviceWorker' in navigator&&location.protocol!=='file:'){navigator.serviceWorker.register('sw.js').then(r=>{document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})}).catch(()=>{});
 // Neue Version: sofort neu laden, aber nie mitten in einer Eingabe (dann beim nächsten Zurückkehren)
 let hadSw=!!navigator.serviceWorker.controller,pendingReload=false;const tryReload=()=>{if($('dialog[open],.sheet.open,#modal[open]'))return false;location.reload();return true};
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!hadSw){hadSw=true;return}if(!tryReload())pendingReload=true});
 document.addEventListener('visibilitychange',()=>{if(pendingReload&&document.hidden)location.reload()})}
