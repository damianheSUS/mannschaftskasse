'use strict';
// Meldeseite für die WhatsApp-Gruppe: Wer bist du? → Was ist passiert? → Wer? → Melden.
// Kein Konto, keine App. Nur melden und sehen, was heute schon gemeldet wurde. Keine Beträge, keine Kontostände.
(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const eur=c=>(c/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
const fi=n=>`<i class="fi fi-${esc(n)}" aria-hidden="true"></i>`;
const ICO={check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',alert:'<path d="M12 3 2 21h20z"/><path d="M12 10v5M12 18h.01"/>',plus:'<path d="M12 5v14M5 12h14"/>',send:'<path d="M21 3 10 14"/><path d="M21 3 14 21l-4-7-7-4z"/>'};
const icon=n=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICO[n]||''}</svg>`;
const store={get:k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
function toast(text,error=false){const t=$('#toast');try{t.hidePopover()}catch{}try{t.showPopover()}catch{}t.innerHTML=(error?icon('alert'):icon('check'))+`<span>${esc(text)}</span>`;t.className='show'+(error?' error':'');clearTimeout(toast.t);toast.t=setTimeout(()=>t.className='',error?6000:2600)}
const link=RL.parse(location.hash);
let roster=null,reports=[],me=null,cat=null,ctx=(()=>{const w=new Date().getDay();return w===0||w===6?'Spiel':'Training'})(),picked=new Map(),note='',busy=false,meEdit=false;
const kMe=()=>'mk-rl-me-'+link.id,kMine=()=>'mk-rl-mine-'+link.id;
function theme(){
  try{const dark=matchMedia('(prefers-color-scheme: dark)').matches,p=Theme.PALETTES.find(x=>x.key===roster?.palette)||Theme.PALETTES[0],t=Theme.tokens(p,dark),root=document.documentElement;
    for(const [k,v] of Object.entries(t))root.style.setProperty(k,v);root.toggleAttribute('data-dark',dark);root.toggleAttribute('data-hero-light',!dark&&!p.bold);root.style.colorScheme=dark?'dark':'light';
    $$('meta[name="theme-color"]').forEach(m=>m.setAttribute('content',t['--bg']))}catch{}
}
const logo=()=>roster?.logo||(matchMedia('(prefers-color-scheme: dark)').matches?'icons/logo-weiss.png':'icons/logo.png');
const badge=f=>Array.isArray(f.b)?`badge-ico cc" style="--ch:${+f.b[0]};--cs:${+f.b[1]}%`:`badge-ico ${f.b==='drink'?'drink':'fine'}`;
const player=id=>roster.players.find(p=>p.i===id);
const meName=()=>me?.i?player(me.i)?.n||me.n:me?.n||'';
function fail(msg){$('#content').innerHTML=`<div class="rl-loading"><img class="clublogo" src="${logo()}" alt=""><h2>Link funktioniert nicht</h2><p class="muted">${esc(msg)}</p></div>`}

async function boot(){
  theme();
  if(!link)return fail('Der Link ist unvollständig. Bitte den ganzen Link aus der WhatsApp-Gruppe öffnen.');
  try{await RL.resolve(link)}catch{return fail('Dein Browser ist zu alt für diese Seite. Bitte einen aktuellen Browser verwenden.')}
  try{({roster,reports}=await RL.open(link))}catch(e){return fail(e.message==='offline'?'Keine Internetverbindung. Bitte gleich nochmal versuchen.':e.message)}
  theme();document.title='Strafe melden · '+roster.team;
  me=store.get(kMe());if(me?.i&&!player(me.i))me=null;
  render();
  setInterval(()=>{if(document.visibilityState==='visible')refresh()},30000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh()});
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{theme();$$('img.clublogo').forEach(i=>i.src=logo())});
}
async function refresh(){if(busy)return;try{({roster,reports}=await RL.open(link));if(me?.i&&!player(me.i))me=null;if(!$('#rlNote:focus,#rlSearch:focus,#rlOther:focus'))render(true)}catch{}}

const head=sub=>`<header class="rl-head"><img class="clublogo" src="${logo()}" alt=""><div><small>${esc(roster.team)}</small><h1>Strafe melden</h1>${sub||''}</div></header>`;
function render(soft){
  if(!me||meEdit)return whoView();
  const fines=roster.fines,players=roster.players;
  if(cat&&!fines.some(f=>f.i===cat))cat=null;for(const id of [...picked.keys()])if(!player(id))picked.delete(id);
  const y=soft?scrollY:0,q=soft&&$('#rlSearch')?$('#rlSearch').value:'';
  $('#content').innerHTML=head(`<p class="rl-me">Du bist <b>${esc(meName())}</b> · <button type="button" class="textbtn" id="rlMe">Ändern</button></p>`)+
  `<form id="rlForm" class="charge"><section class="panel"><div class="panel-head"><h2><span class="stepno">1</span>Was ist passiert?</h2></div>
   <div class="segmented rl-ctx" role="radiogroup" aria-label="Training oder Spiel">${['Training','Spiel'].map(k=>`<label><input type="radio" name="rlctx" value="${k}" ${ctx===k?'checked':''}><span>${k}</span></label>`).join('')}</div>
   ${fines.length>8?`<div class="searchbox catsearch">${icon('search')}<input id="rlSearch" type="search" placeholder="Strafe suchen" aria-label="Strafe suchen" autocomplete="off" enterkeyhint="done" value="${esc(q)}"></div>`:''}
   <div class="tiles">${fines.map(f=>`<button type="button" class="tile${f.i===cat?' on':''}" data-x="${esc(f.x||'Beides')}" data-cat="${f.i}" data-name="${esc(f.n.toLowerCase())}" aria-pressed="${f.i===cat}"><span class="${badge(f)}">${fi(f.ic)}</span><span class="tile-main"><b>${esc(f.n)}</b><small>${eur(f.c)}</small></span></button>`).join('')}</div>
   <p class="muted small" id="rlNone" hidden>Nichts gefunden.</p>
   <div class="metarow"><button type="button" class="metapill" id="rlAddNote" ${note?'hidden':''}>${icon('plus')}Notiz</button></div>
   <div id="rlNoteWrap" ${note?'':'hidden'}><div class="field"><label for="rlNote">Notiz (optional)</label><input id="rlNote" maxlength="200" placeholder="z. B. Gegner oder was passiert ist" value="${esc(note)}"></div></div></section>
  <section class="panel"><div class="panel-head"><h2><span class="stepno">2</span>Wer?</h2><span class="pill" id="rlCount">${picked.size} ausgewählt</span></div><p class="muted small taphint">Mehrmals tippen zählt hoch, z. B. 3× Beini. Das − zählt runter.</p>
   <div class="chips">${players.map(p=>`<label class="chip${picked.has(p.i)?' on':''}" data-id="${p.i}"><input type="checkbox" value="${p.i}" ${picked.has(p.i)?'checked':''}><span>${esc(p.n)}</span><em class="qtybadge"></em><b class="chipminus" role="button" aria-label="Weniger für ${esc(p.n)}">−</b><em class="rl-dup" hidden>gemeldet</em></label>`).join('')}</div>
</section>
  <div class="savebar away"><div><small id="rlInfo"></small><b id="rlWhat"></b></div><button class="btn primary" id="rlSend">${icon('send')}Melden</button></div></form>
  ${listPanel()}`;
  if(soft)scrollTo(0,y);
  bind();update();filter();
}
function listPanel(){
  const mine=store.get(kMine())||{},rows=[...reports].reverse();
  const st=r=>r.status==='b'?'<span class="pill ok">Gebucht</span>':r.status==='x'?'<span class="pill">Gestrichen</span>':mine[r.rid]?`<button type="button" class="textbtn small" data-undo="${r.rid}">Zurückziehen</button>`:'<span class="pill">Offen</span>';
  const time=r=>new Date(r.at).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
  return `<section class="panel"><div class="panel-head"><h2>Schon gemeldet</h2><span class="muted small">letzte 20 Stunden</span></div>
  <div class="list">${rows.map(r=>{const f=roster.fines.find(x=>x.i===r.f)||{n:r.fn,ic:'whistle',b:'fine'};return `<div class="row rl-row${r.status==='x'?' struck':''}"><span class="${badge(f)}">${fi(f.ic)}</span><span class="row-main"><b>${esc(r.fn)}</b><small>${r.ctx?esc(r.ctx)+' · ':''}${esc((r.pn||[]).join(', '))} · von ${esc(r.byn||'?')} · ${time(r)}${r.note?' · '+esc(r.note):''}</small></span>${st(r)}</div>`}).join('')||'<div class="empty">Heute wurde noch nichts gemeldet.</div>'}</div></section>
  <p class="muted small rl-foot">Hier siehst du nur Vornamen und Strafen. Beträge und Kontostände sieht nur die Kasse. Gemeldete Strafen bucht der Kassenwart erst nach Prüfung.</p>`;
}
// Bereits heute gemeldet (nicht gestrichen): gleiche Strafe, gleicher Spieler
function dupBy(pid){if(!cat)return null;const r=reports.find(r=>r.status!=='x'&&r.f===cat&&r.d===today()&&(r.p||[]).includes(pid));return r?r.byn||'jemandem':null}
function update(){
  const f=roster.fines.find(x=>x.i===cat),ids=[...picked.keys()],names=ids.map(id=>(picked.get(id)>1?picked.get(id)+'× ':'')+(player(id)?.n||'')).filter(Boolean);
  $$('.tile').forEach(t=>{const on=+t.dataset.cat===cat;t.classList.toggle('on',on);t.setAttribute('aria-pressed',on)});
  $$('.chip').forEach(c=>{const id=+c.dataset.id,d=dupBy(id),e=c.querySelector('.rl-dup');e.hidden=!d;c.classList.toggle('on',picked.has(id));c.querySelector('input').checked=picked.has(id);c.querySelector('.qtybadge').textContent=picked.get(id)>1?picked.get(id)+'×':''});
  $('#rlCount').textContent=ids.length+' ausgewählt';
  const dups=ids.map(id=>[player(id)?.n,dupBy(id)]).filter(x=>x[1]);
  $('#rlWhat').textContent=f?f.n:'Strafe wählen';
  $('#rlInfo').textContent=dups.length?`${dups.map(([n,b])=>`${n} schon von ${b}`).join(', ')} gemeldet`:names.length?names.join(', '):'Spieler wählen';$('#rlInfo').classList.toggle('rl-warntext',!!dups.length);
  $('#rlSend').disabled=!f||!ids.length||busy;
  $('.savebar').classList.toggle('away',!ids.length);
}
const fits=f=>!f.x||f.x==='Beides'||f.x===ctx;
function filter(){const q=($('#rlSearch')?.value||'').trim().toLowerCase();let n=0;$$('.tile').forEach(t=>{const x=t.dataset.x;t.hidden=(x!=='Beides'&&x!==ctx)||(!!q&&!t.dataset.name.includes(q)&&+t.dataset.cat!==cat);if(!t.hidden)n++});$('#rlNone').hidden=n>0;$('#rlNone').textContent=q?'Nichts gefunden.':'Keine Strafen für '+ctx+' im Katalog.'}
function bind(){
  $('#rlMe').onclick=()=>{meEdit=true;whoView()};
  $$('.tile').forEach(t=>t.onclick=()=>{cat=+t.dataset.cat===cat?null:+t.dataset.cat;navigator.vibrate?.(8);update()});
  if($('#rlSearch'))$('#rlSearch').oninput=filter;
  $$('input[name=rlctx]').forEach(i=>i.onchange=()=>{ctx=i.value;const f=roster.fines.find(x=>x.i===cat);if(f&&!fits(f))cat=null;navigator.vibrate?.(8);const tl=$('.tiles');if(tl)tl.scrollTop=0;filter();update()});
  $('#rlAddNote').onclick=()=>{$('#rlAddNote').hidden=true;$('#rlNoteWrap').hidden=false;$('#rlNote').focus()};
  $('#rlNote').oninput=e=>{note=e.target.value};
  $('.chips').addEventListener('click',e=>{const c=e.target.closest('.chip');if(!c)return;e.preventDefault();const id=+c.dataset.id,n=picked.get(id)||0;if(e.target.closest('.chipminus')){if(n<=1)picked.delete(id);else picked.set(id,n-1)}else picked.set(id,Math.min(20,n+1));navigator.vibrate?.(8);update()});
  $('#rlForm').onsubmit=send;
  $$('[data-undo]').forEach(b=>b.onclick=()=>undo(+b.dataset.undo));
}
async function send(e){
  e.preventDefault();const f=roster.fines.find(x=>x.i===cat),ids=[...picked.keys()].filter(player),q=Object.fromEntries(ids.filter(id=>picked.get(id)>1).map(id=>[id,picked.get(id)]));if(!f||!ids.length||busy)return;
  busy=true;update();
  const r={v:1,d:today(),ctx,f:f.i,fn:f.n,p:ids,q,pn:ids.map(id=>(q[id]?q[id]+'× ':'')+player(id).n),by:me.i||null,byn:meName(),note:note.trim().slice(0,200)};
  try{const {id,undo}=await RL.send(link,r);const mine=store.get(kMine())||{};mine[id]=undo;for(const k of Object.keys(mine).slice(0,-50))delete mine[k];store.set(kMine(),mine);
    reports.push({...r,rid:id,status:null,at:new Date().toISOString()});cat=null;picked.clear();note='';busy=false;render();scrollTo({top:0,behavior:'smooth'});navigator.vibrate?.([10,40,10]);toast(`${f.n} gemeldet. Danke!`)}
  catch(err){busy=false;update();toast(err.message==='offline'?'Keine Verbindung. Bitte gleich nochmal tippen.':err.message,true)}
}
async function undo(rid){try{if(await RL.undo(link,rid,(store.get(kMine())||{})[rid])){reports=reports.filter(r=>r.rid!==rid);render(true);toast('Meldung zurückgezogen')}else{toast('Die Kasse hat die Meldung schon bearbeitet.',true);refresh()}}catch(e){toast(e.message==='offline'?'Keine Verbindung.':e.message,true)}}
function whoView(){
  $('#content').innerHTML=head('<p class="rl-me">Damit die Kasse weiß, wer gemeldet hat.</p>')+`<section class="panel"><div class="panel-head"><h2>Wer bist du?</h2></div>
  <div class="charge"><div class="chips">${roster.players.map(p=>`<button type="button" class="chip${me?.i===p.i?' on':''}" data-me="${p.i}"><span>${esc(p.n)}</span></button>`).join('')}</div></div>
  <details class="rl-other" ${me&&!me.i?'open':''}><summary>Ich stehe nicht in der Liste</summary><div class="rl-otherrow"><input id="rlOther" maxlength="40" placeholder="Dein Name" value="${esc(me&&!me.i?me.n:'')}"><button type="button" class="btn primary" id="rlOtherOk">Weiter</button></div></details>
  ${meEdit&&me?'<button type="button" class="btn ghost wide" id="rlBack">Zurück</button>':''}</section><p class="muted small rl-foot">Wird nur auf diesem Handy gespeichert. Du musst es nur einmal auswählen.</p>`;
  const set=v=>{me=v;store.set(kMe(),v);meEdit=false;render();scrollTo(0,0)};
  $$('[data-me]').forEach(b=>b.onclick=()=>{navigator.vibrate?.(8);set({i:+b.dataset.me,n:player(+b.dataset.me).n})});
  $('#rlOtherOk').onclick=()=>{const n=$('#rlOther').value.trim();if(!n)return $('#rlOther').focus();set({i:null,n:n.slice(0,40)})};
  $('#rlOther').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#rlOtherOk').click()}};
  if($('#rlBack'))$('#rlBack').onclick=()=>{meEdit=false;render()};
}
boot();
})();
