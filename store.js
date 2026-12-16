'use strict';
// Datenhaltung nur auf diesem Gerät (IndexedDB im Browser). Kein Server, kein Konto.
const Store=(()=>{
  const DB_NAME='mannschaftskasse',KV='kv',KEEP_BACKUPS=30,FORMAT='mannschaftskasse',VERSION=1;
  const MONTHS=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
  let data=null,dbp=null;

  // ---------- IndexedDB ----------
  function db(){
    if(!dbp)dbp=new Promise((res,rej)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore(KV);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error||Error('Der Gerätespeicher ist nicht verfügbar.'))});
    return dbp;
  }
  // Mehrere Mannschaften: jede hat eigene Daten, Sicherungen, Sync und Darstellung. Die erste nutzt die bisherigen Schlüssel.
  const TEAM_KEYS=['data','backups','sync','prefs'];
  let team='';try{team=localStorage.getItem('mk-team')||''}catch{}
  const K=k=>team&&TEAM_KEYS.includes(k)?team+':'+k:k;
  async function getRaw(key){const d=await db();return new Promise((res,rej)=>{const r=d.transaction(KV).objectStore(KV).get(key);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
  async function get(key){key=K(key);const d=await db();return new Promise((res,rej)=>{const r=d.transaction(KV).objectStore(KV).get(key);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
  async function putMany(pairs,raw=false){const d=await db();return new Promise((res,rej)=>{const t=d.transaction(KV,'readwrite');const s=t.objectStore(KV);for(const [k,v] of pairs)if(v===undefined)s.delete(raw?k:K(k));else s.put(v,raw?k:K(k));t.oncomplete=()=>res();t.onerror=()=>rej(t.error||Error('Speichern fehlgeschlagen.'));t.onabort=()=>rej(t.error||Error('Speichern fehlgeschlagen. Ist der Gerätespeicher voll?'))})}

  // ---------- Hilfen ----------
  const stamp=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`};
  const clone=o=>JSON.parse(JSON.stringify(o));
  function empty(){const d=new Date();const y=d.getMonth()+1>=7?d.getFullYear():d.getFullYear()-1;
    return {format:FORMAT,version:VERSION,meta:{version:'1',team:'teamtaler',season:y+'-07'},players:[],catalog:[],entries:[],allocations:[],audit:[],seq:{players:0,catalog:0,entries:0,audit:0}}}
  function money(v){
    const s=String(v??'').trim().replace(/\s|€/g,'').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.');
    if(!/^\d+(\.\d{1,2})?$/.test(s))throw Error('Bitte einen gültigen Eurobetrag mit höchstens zwei Nachkommastellen eingeben.');
    const [a,b='']=s.split('.');const c=parseInt(a,10)*100+parseInt((b+'00').slice(0,2),10);
    if(c>100000000)throw Error('Bitte einen gültigen Eurobetrag mit höchstens zwei Nachkommastellen eingeben.');
    return c;
  }
  function validDate(v){v=String(v??'');const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v);const d=m&&new Date(+m[1],+m[2]-1,+m[3]);
    if(!m||d.getMonth()!==+m[2]-1||d.getDate()!==+m[3]||+m[1]<2000||+m[1]>2100)throw Error('Bitte ein gültiges Datum zwischen 2000 und 2100 eingeben.');return v}
  function validMonth(v){v=String(v??'');if(v.length!==7)throw Error('Bitte einen Monat auswählen.');validDate(v+'-01');return v}
  function clean(v,limit=300){const s=String(v??'').trim();if(s.length>limit)throw Error(`Der Text darf höchstens ${limit} Zeichen lang sein.`);return s}
  function wholeQty(v,msg){const s=String(v??'').trim();const n=parseInt(s,10);if(String(n)!==s||n<1||n>10000)throw Error(msg);return n}
  const nextId=(d,t)=>{d.seq[t]=(d.seq[t]||0)+1;return d.seq[t]};
  const allocatedTo=(d,chargeId)=>d.allocations.filter(a=>a.charge===chargeId&&!d.entries.find(e=>e.id===a.payment)?.cancelled).reduce((s,a)=>s+a.cents,0);
  const validReceipt=r=>typeof r==='string'&&r.startsWith('data:image/jpeg;base64,')&&r.length<300000;
  function addEntry(d,kind,date,player,category,label,cents,quantity=1,note='',source=''){const e={id:nextId(d,'entries'),kind,date,player,category,label,cents,quantity,note,cancelled:0,created:stamp(),source};d.entries.push(e);return e}
  function audit(d,action,details){d.audit.push({id:nextId(d,'audit'),time:stamp(),action,details:JSON.stringify(details)});if(d.audit.length>2000)d.audit.splice(0,d.audit.length-2000)}
  const METHODS=['paypal','bar','konto'];
  const nextMonth=m=>{let [y,mo]=m.split('-').map(Number);mo++;if(mo>12){mo=1;y++}return `${y}-${String(mo).padStart(2,'0')}`};
  const prevMonth=m=>{let [y,mo]=m.split('-').map(Number);mo--;if(mo<1){mo=12;y--}return `${y}-${String(mo).padStart(2,'0')}`};
  const prevDay=v=>{const d=new Date(v+'T12:00:00');d.setDate(d.getDate()-1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
  const seasonLabel=s=>s.slice(0,4)+'/'+String(+s.slice(0,4)+1).slice(2);
  function payMethod(d,v){const on=Array.isArray(d.meta.payMethods)?d.meta.payMethods:[];if(!on.length)return '';v=String(v||'');if(!v&&on.length===1)return on[0];if(!on.includes(v))throw Error('Bitte eine Zahlungsart auswählen.');return v}
  const byName=(a,b)=>a.name.localeCompare(b.name,'de',{sensitivity:'base'});

  function check(d){
    if(!d||d.format!==FORMAT||d.version!==VERSION)throw Error('Die Datei ist keine gültige Mannschaftskasse-Sicherung.');
    for(const k of ['players','catalog','entries','allocations','audit'])if(!Array.isArray(d[k]))throw Error('Die Sicherung ist unvollständig.');
    validMonth(d.meta?.season);if(!clean(d.meta?.team,100))throw Error('Mannschaftsname fehlt in der Sicherung.');
    const kinds=['charge','payment','income','expense','opening'];
    for(const e of d.entries)if(!kinds.includes(e.kind)||!Number.isInteger(e.cents)||e.cents<0||!Number.isInteger(e.id))throw Error('Ungültige Buchungen in der Sicherung.');
    const ids=new Set(d.entries.map(e=>e.id));
    for(const a of d.allocations)if(!ids.has(a.payment)||!ids.has(a.charge)||!(a.cents>0))throw Error('Die Sicherung enthält fehlerhafte Verknüpfungen.');
    if(d.funds==null)d.funds=[];if(!Array.isArray(d.funds))throw Error('Die Sicherung ist unvollständig.');
    for(const f of d.funds){if(!Number.isInteger(f.id)||!Number.isInteger(f.cents)||f.cents<0||!Array.isArray(f.players))throw Error('Ungültige Sonderkasse in der Sicherung.');f.paid=f.paid&&typeof f.paid==='object'?f.paid:{};f.expenses=Array.isArray(f.expenses)?f.expenses:[]}
    d.seq=d.seq||{};for(const t of ['players','catalog','entries','audit','funds'])d.seq[t]=Math.max(d.seq[t]||0,...d[t].map(x=>x.id||0),0);
    d.seq.fundExpenses=Math.max(d.seq.fundExpenses||0,...d.funds.flatMap(f=>f.expenses.map(x=>x.id||0)),0);
    return d;
  }

  // ---------- Darstellung (Theme, eigenes Logo) ----------
  async function getPrefs(){return (await get('prefs'))||{}}
  async function setPrefs(p){const cur=await getPrefs();const next={...cur,...p};for(const k in next)if(next[k]==null)delete next[k];await putMany([['prefs',next]]);return next}

  // ---------- Laden / Speichern ----------
  async function load(){
    if(data)return view();
    data=await get('data');
    if(!data){data=empty();await putMany([['data',data]])}
    // Früherer Platzhaltername vor der Einrichtung → Marke „teamtaler“
    else if(data.meta.team==='Meine Mannschaft'&&isEmpty()){data.meta.team='teamtaler';await putMany([['data',data]])}
    try{navigator.storage?.persist?.()}catch{}
    return view();
  }
  // Beispiel-Katalog für neue Mannschaften (frei änderbar)
  const STARTER=[['Zu spät zum Training',2,'fix','alarm-clock'],['Zu spät zum Spiel',5,'fix','clock'],['Training unentschuldigt verpasst',5,'fix','calendar-xmark'],['Strafe vom Schiri wegen Meckern',5,'fix','rectangle-vertical'],['Platzverweis',15,'fix','ban'],['Handy in der Kabine',2,'fix','smartphone'],['Trikot vergessen',3,'fix','shirt-running'],['Getränk',1,'Getränke','beer']];
  const isEmpty=()=>!data.meta.setup&&!data.players.length&&!data.entries.length&&!data.catalog.length;
  async function commit(next,before){
    const backups=(await get('backups'))||[];
    if(before)backups.unshift({time:stamp(),data:before});
    backups.splice(KEEP_BACKUPS);
    await putMany([['data',next],['backups',backups]]);
    data=next;
  }
  function view(){
    const d=data,active=new Set(d.entries.filter(e=>e.kind==='payment'&&!e.cancelled).map(e=>e.id));
    return clone({meta:d.meta,players:[...d.players].sort(byName),catalog:[...d.catalog].sort(byName),
      entries:[...d.entries].sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:b.id-a.id),
      allocations:d.allocations.filter(a=>active.has(a.payment)),audit:[...d.audit].reverse().slice(0,200),
      funds:d.funds||[],empty:isEmpty(),lastExport:d.lastExport||null});
  }

  // ---------- Änderungen (entspricht der bisherigen PC-App) ----------
  async function mutate(action,b){
    const before=clone(data),d=clone(data);if(!Array.isArray(d.funds))d.funds=[];
    // Kürzel der Person, die eingetragen hat (nur mit Sync gesetzt)
    const by=typeof b?.by==='string'?b.by.replace(/[^A-Za-zÄÖÜäöüß]/g,'').slice(0,3).toUpperCase():'',maxId=d.entries.reduce((m,e)=>Math.max(m,e.id),0);
    if(action==='charge'){
      const dt=validDate(b.date),ids=[...new Set((b.players||[]).map(Number))];
      if(!ids.length)throw Error('Bitte mindestens einen Spieler auswählen.');
      const context=clean(b.context,30);if(!['Training','Spiel','Sonstiges'].includes(context))throw Error('Ungültiger Kontext.');
      // Erster Eintrag = Hauptbuchung (mit Anzahl je Spieler), weitere Einträge optional über b.extra
      const items=[{catalog:b.catalog,quantity:b.quantity,main:true},...(Array.isArray(b.extra)?b.extra:[])].slice(0,10);
      for(const it of items){
        const cat=d.catalog.find(c=>c.id===+it.catalog&&c.active);if(!cat)throw Error('Bitte einen gültigen Eintrag im Katalog auswählen.');
        const qty=wholeQty(it.quantity,'Die Anzahl muss zwischen 1 und 10.000 liegen.');
        let note=clean(b.note);if(cat.note)note=[note,cat.note].filter(Boolean).join(' · ');
        for(const pid of ids){
          if(!d.players.find(p=>p.id===pid&&p.active))throw Error('Ein ausgewählter Spieler ist nicht aktiv.');
          const q=it.main&&b.quantities?.[pid]!=null&&b.quantities[pid]!==''?wholeQty(b.quantities[pid],'Jede Anzahl muss eine ganze Zahl zwischen 1 und 10.000 sein.'):qty;
          addEntry(d,'charge',dt,pid,cat.unit==='Getränke'?'Getränke':'Strafen',cat.name,cat.cents*q,q,context+(note?' · '+note:''));
        }
      }
    }else if(action==='edit_entry'){
      const e=d.entries.find(x=>x.id===+b.id&&!x.cancelled);if(!e)throw Error('Die Buchung ist nicht mehr aktiv. Bitte die Übersicht neu öffnen.');
      const prev=clone(e),dt=validDate(b.date),note=clean(b.note,600);
      let {label,player:pid,category,cents:amount,quantity}=e;
      if(e.kind==='charge'){
        pid=+b.player;quantity=wholeQty(b.quantity,'Bitte eine ganze Anzahl zwischen 1 und 10.000 eingeben.');
        if(!d.players.find(p=>p.id===pid))throw Error('Spieler nicht gefunden.');
        if(b.catalog){const cat=d.catalog.find(c=>c.id===+b.catalog&&c.active);if(!cat)throw Error('Katalogeintrag nicht gefunden.');label=cat.name;category=cat.unit==='Getränke'?'Getränke':'Strafen';amount=cat.cents*quantity}
        else{if((e.cents*quantity)%e.quantity)throw Error('Der historische Preis lässt sich nicht centgenau aufteilen. Bitte einen Katalogeintrag wählen.');amount=e.cents*quantity/e.quantity}
        const alloc=allocatedTo(d,e.id);
        if(alloc&&(pid!==e.player||dt.slice(0,7)!==e.date.slice(0,7)||amount<alloc))throw Error('Bereits zugeordnete Zahlungen: Für einen anderen Spieler oder Monat bzw. einen Betrag unter der Zahlung zuerst die zugehörige Zahlung stornieren.');
      }else if(e.kind!=='payment'){
        amount=money(b.amount);label=clean(b.label);
        if(!label||(amount<=0&&e.kind!=='opening'))throw Error('Bitte Buchungstext und einen positiven Betrag eingeben.');
      }
      Object.assign(e,{date:dt,player:pid,category,label,cents:amount,quantity,note});
      b={id:e.id,vorher:prev,nachher:clone(e)};
    }else if(action==='payment'){
      const dt=validDate(b.date),month=validMonth(b.month),pid=+b.player,amount=money(b.amount);
      if(amount<=0)throw Error('Der Zahlungsbetrag muss größer als null sein.');
      const rows=d.entries.filter(e=>e.kind==='charge'&&!e.cancelled&&e.player===pid&&e.date.slice(0,7)===month).sort((a,c)=>a.date<c.date?-1:a.date>c.date?1:a.id-c.id).map(e=>({id:e.id,open:e.cents-allocatedTo(d,e.id)}));
      if(amount>rows.reduce((s,r)=>s+r.open,0))throw Error('Die Zahlung überschreitet den offenen Betrag dieses Monats. Bitte den Monat oder Betrag prüfen.');
      const method=payMethod(d,b.method);const p=addEntry(d,'payment',dt,pid,'Zahlung','Zahlung für '+month,amount,1,clean(b.note));if(method)p.method=method;
      let rest=amount;for(const r of rows){const take=Math.min(rest,r.open);if(take>0){d.allocations.push({payment:p.id,charge:r.id,cents:take});rest-=take}}
    }else if(action==='cash'){
      const kind=b.kind,dt=validDate(b.date),amount=money(b.amount),label=clean(b.label);
      if(!['income','expense','opening'].includes(kind))throw Error('Ungültige Buchungsart.');
      if(!label)throw Error('Bitte einen Buchungstext eingeben.');
      if(kind!=='opening'&&amount<=0)throw Error('Bitte einen Betrag größer als null eingeben.');
      if(kind==='opening'&&d.entries.some(e=>e.kind==='opening'&&!e.cancelled))throw Error('Ein Anfangsbestand ist bereits vorhanden. Für eine Korrektur zuerst den alten Eintrag stornieren.');
      const ent=addEntry(d,kind,dt,null,'Kasse',label,amount,1,clean(b.note));
      if(kind==='expense'&&b.receipt){if(!validReceipt(b.receipt))throw Error('Das Beleg-Foto ist ungültig oder zu groß.');ent.receipt=b.receipt}b={...b,receipt:b.receipt?'(Foto)':''};
    }else if(action==='cancel'){
      const reason=clean(b.reason);if(!reason)throw Error('Bitte einen Grund für die Stornierung eingeben.');
      const e=d.entries.find(x=>x.id===+b.id&&!x.cancelled);if(!e)throw Error('Diese Buchung ist nicht mehr aktiv.');
      if(e.kind==='charge'&&allocatedTo(d,e.id))throw Error('Diese Buchung wurde bereits ganz oder teilweise bezahlt. Bitte zuerst die zugehörige Zahlung stornieren.');
      e.cancelled=1;if(by)e.cancelledBy=by;b={id:e.id,reason};
    }else if(action==='delete'){
      const e=d.entries.find(x=>x.id===+b.id);if(!e)throw Error('Buchung nicht gefunden.');
      if(e.kind==='charge'&&!e.cancelled&&allocatedTo(d,e.id))throw Error('Diese Buchung wurde bereits ganz oder teilweise bezahlt. Bitte zuerst die zugehörige Zahlung löschen oder stornieren.');
      d.entries=d.entries.filter(x=>x.id!==e.id);
      d.allocations=d.allocations.filter(a=>a.payment!==e.id&&a.charge!==e.id);
      b={id:e.id,kind:e.kind,date:e.date,label:e.label||e.category,cents:e.cents,player:e.player||null};
    }else if(action==='setup'){
      const team=clean(b.team,100),season=validMonth(b.season);if(!team)throw Error('Bitte den Mannschaftsnamen eingeben.');
      d.meta.team=team;d.meta.season=season;d.meta.setup=1;
      if(b.starter&&!d.catalog.length){for(const [name,eur,unit,icon] of STARTER)d.catalog.push({id:nextId(d,'catalog'),name,cents:Math.round(eur*100),unit,context:'',note:'',active:1,icon})}
      b={team,season,starter:!!b.starter};
    }else if(action==='player'){
      const name=clean(b.name,100);if(!name)throw Error('Bitte einen Spielernamen eingeben.');
      const dup=d.players.find(p=>p.name.toLowerCase()===name.toLowerCase()&&p.id!==+b.id);if(dup)throw Error('Dieser Name existiert bereits.');
      const prof={};
      if('birthday' in b){const v=String(b.birthday||'').trim();if(v){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v),dt=m&&new Date(v+'T12:00:00');if(!m||isNaN(dt)||dt.toISOString().slice(0,10)!==v||+m[1]<1900||dt>new Date())throw Error('Bitte einen gültigen Geburtstag eingeben.')}prof.birthday=v}
      if('number' in b){const v=String(b.number??'').trim();if(v&&!/^\d{1,3}$/.test(v))throw Error('Die Trikotnummer muss eine Zahl von 0 bis 999 sein.');prof.number=v}
      for(const k of ['shirt','jacket','shorts'])if(k in b)prof[k]=clean(b[k],12);
      if('role' in b)prof.role=['staff','both'].includes(b.role)?b.role:'player';
      if('phone' in b){const v=String(b.phone||'').replace(/[\s\/()-]/g,'');if(v&&!/^\+?\d{6,16}$/.test(v))throw Error('Bitte eine gültige Handynummer eingeben, z. B. 0171 1234567.');prof.phone=v}
      if('photo' in b){const v=String(b.photo||'');if(v&&(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)||v.length>120000))throw Error('Das Profilbild ist ungültig oder zu groß.');prof.photo=v}
      if(b.id){const p=d.players.find(p=>p.id===+b.id);if(!p)throw Error('Spieler nicht gefunden.');p.name=name;p.active=b.active===false?0:1;Object.assign(p,prof)}
      else d.players.push({id:nextId(d,'players'),name,active:1,role:'player',...prof});
    }else if(action==='player_delete'){
      const p=d.players.find(p=>p.id===+b.id);if(!p)throw Error('Spieler nicht gefunden.');
      if(d.entries.some(e=>e.player===p.id))throw Error('Dieser Spieler hat Buchungen und kann deshalb nicht gelöscht werden. Setze ihn stattdessen auf inaktiv.');
      if(d.funds.some(f=>f.paid[p.id]))throw Error('Dieser Spieler hat in einer Sonderkasse bezahlt und kann deshalb nicht gelöscht werden. Setze ihn stattdessen auf inaktiv.');
      for(const f of d.funds)f.players=f.players.filter(x=>x!==p.id);
      d.players=d.players.filter(x=>x.id!==p.id);b={id:p.id,name:p.name};
    }else if(action==='catalog'){
      const name=clean(b.name,180),amount=money(b.amount),unit=b.unit,context=clean(b.context,30);
      if(!name||!['fix','Anzahl','Getränke'].includes(unit))throw Error('Bitte Name und gültige Berechnungsart angeben.');
      if(d.catalog.find(c=>c.name.toLowerCase()===name.toLowerCase()&&c.id!==+b.id))throw Error('Dieser Name existiert bereits.');
      const icon=clean(b.icon,40);if(icon&&!/^[a-z0-9-]+$/.test(icon))throw Error('Ungültiges Symbol.');
      const color=clean(b.color,12);if(color&&!['rot','blau','gruen','gelb','orange','lila','pink','tuerkis','grau'].includes(color))throw Error('Ungültige Farbe.');
      const v={name,cents:amount,unit,context,note:clean(b.note),active:b.active===false?0:1,icon,color};
      if(b.id){const c=d.catalog.find(c=>c.id===+b.id);if(!c)throw Error('Katalogeintrag nicht gefunden.');
        if(b.recategorize){const cat=unit==='Getränke'?'Getränke':'Strafen';let n=0;for(const e of d.entries)if(e.kind==='charge'&&(e.label===c.name||e.label===name)&&['Strafen','Getränke'].includes(e.category)&&e.category!==cat){e.category=cat;n++}v.recategorized=n}
        const {recategorized,...keep}=v;Object.assign(c,keep);b={...b,recategorized:recategorized||0}}
      else d.catalog.push({id:nextId(d,'catalog'),...v});
    }else if(action==='catalog_link'){
      // Schnell-Zuordnung: Kontext (Training/Spiel/Beides) und ob die Strafe im Strafe-melden-Link erscheint
      const c=d.catalog.find(c=>c.id===+b.id);if(!c)throw Error('Katalogeintrag nicht gefunden.');
      if('context' in b){if(!['Beides','Training','Spiel'].includes(b.context))throw Error('Ungültiger Kontext.');c.context=b.context}
      if('link' in b){if(b.link)delete c.noLink;else c.noLink=1}
      b={id:c.id,name:c.name,context:c.context,link:!c.noLink};
    }else if(action==='settings'){
      const team=clean(b.team,100),season=validMonth(b.season);if(!team)throw Error('Bitte den Mannschaftsnamen eingeben.');
      d.meta.team=team;d.meta.season=season;
      if('paypal' in b){let v=clean(b.paypal,200);if(v&&!/^https?:\/\//i.test(v))v='https://'+v;if(v&&!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(v))throw Error('Bitte einen gültigen PayPal-Link eingeben, z. B. paypal.me/deinname.');d.meta.paypal=v}
    }else if(action==='recurring'){
      // Wiederkehrender Beitrag, z. B. 5 € Mannschaftskasse jeden Monat für alle aktiven Spieler
      const list=Array.isArray(d.meta.recurring)?d.meta.recurring:(d.meta.recurring=[]);
      if(b.remove){d.meta.recurring=list.filter(r=>r.id!==+b.remove);b={removed:+b.remove}}
      else{const label=clean(b.label,100),amount=money(b.amount),start=validMonth(b.start);if(!label||amount<=0)throw Error('Bitte Bezeichnung und einen positiven Betrag eingeben.');
        const every=+b.every===12?12:1;
        if(b.id){const r=list.find(r=>r.id===+b.id);if(!r)throw Error('Beitrag nicht gefunden.');Object.assign(r,{label,cents:amount,start,every,active:b.active===false?0:1});if(r.last&&r.last<start)r.last=prevMonth(start)}
        else list.push({id:(list.reduce((m,r)=>Math.max(m,r.id),0)+1),label,cents:amount,start,every,active:1,last:prevMonth(start)});
        b={label,cents:amount,start,every,active:b.active!==false}}
    }else if(action==='recurring_run'){
      // Fehlende Monate bis einschließlich b.month buchen. Mehrfaches Ausführen bucht nichts doppelt.
      const until=validMonth(b.month),made=[];
      for(const r of (d.meta.recurring||[]).filter(r=>r.active)){
        // every: 1 = monatlich, 12 = einmal pro Saison (immer im Startmonat)
        const ev=r.every===12?12:1,step=m=>{for(let i=0;i<ev;i++)m=nextMonth(m);return m};
        let m=r.last&&r.last>=r.start?step(r.last):r.start,guard=0;
        while(m<=until&&guard++<24){
          const ps=d.players.filter(p=>p.active);
          for(const p of ps)addEntry(d,'charge',m+'-01',p.id,'Beitrag',r.label,r.cents,1,'Automatisch (wiederkehrend)');
          made.push({label:r.label,month:m,players:ps.length});r.last=m;m=step(m);
        }
      }
      if(!made.length)return {ok:true,made};
      b={made};audit(d,action,b);await commit(d,before);lastChange={before,after:data,action};return {ok:true,made};
    }else if(action==='season_close'){
      const old=d.meta.season,next=validMonth(b.season);if(next<=old)throw Error('Die neue Saison muss nach der aktuellen beginnen.');
      const dt=next+'-01',oldLabel=seasonLabel(old);let carried=0,players=0,payout=0;
      if(b.carry){
        for(const p of d.players){
          const rows=d.entries.filter(e=>e.kind==='charge'&&!e.cancelled&&e.player===p.id&&e.date.slice(0,7)>=old&&e.date.slice(0,7)<next).map(e=>({e,open:e.cents-allocatedTo(d,e.id)})).filter(r=>r.open>0);
          const sum=rows.reduce((s,r)=>s+r.open,0);if(!sum)continue;
          const t=addEntry(d,'payment',prevDay(dt),p.id,'Übertrag','Übertrag in die neue Saison',sum,1,'Offener Betrag in die Saison '+seasonLabel(next)+' übernommen');t.transfer=1;
          for(const r of rows)d.allocations.push({payment:t.id,charge:r.e.id,cents:r.open});
          addEntry(d,'charge',dt,p.id,'Übertrag','Übertrag aus Saison '+oldLabel,sum,1,'Offener Betrag aus der Vorsaison');
          carried+=sum;players++;
        }
      }
      if(b.payout){
        const bal=d.entries.filter(e=>!e.cancelled&&!e.transfer&&['opening','income','expense','payment'].includes(e.kind)).reduce((s,e)=>s+(e.kind==='expense'?-e.cents:e.cents),0);
        if(bal>0){addEntry(d,'expense',prevDay(dt),null,'Kasse',clean(b.payoutLabel)||'Kassenstand zum Saisonende abgegeben',bal,1,'Saisonabschluss '+oldLabel);payout=bal}
      }
      d.meta.season=next;b={from:old,to:next,carried,players,payout};
    }else if(action==='paymethods'){
      const v=[...new Set(b.methods||[])].filter(m=>METHODS.includes(m));d.meta.payMethods=v;b={methods:v};
    }else if(action==='reminder'){
      d.meta.reminderTpl=clean(b.template,3000);b={length:d.meta.reminderTpl.length};
    }else if(action==='receipt'){
      const e=d.entries.find(x=>x.id===+b.id&&x.kind==='expense'&&!x.cancelled);if(!e)throw Error('Die Ausgabe wurde nicht gefunden.');
      if(!validReceipt(b.receipt))throw Error('Das Beleg-Foto ist ungültig oder zu groß.');e.receipt=b.receipt;b={id:e.id};
    }else if(action==='menu'){
      if(!['funds','stats','tally','kit'].includes(b.page))throw Error('Unbekannte Seite.');
      d.meta.menu={...(d.meta.menu||{}),[b.page]:!!b.on};delete d.meta.fbWidget;b={page:b.page,on:!!b.on};
    }else if(action==='report_link'){
      // Strafe-melden-Link: Schlüssel liegen in den Kassendaten, damit beide Kassenwarte die Meldungen sehen
      const l=b&&b.link;
      if(l==null)delete d.meta.reportLink;
      else if(l.t){if(!/^[0-9a-f]{32}$/.test(l.id)||!/^[A-Za-z0-9_-]{22}$/.test(l.t)||l.s!==l.t||!/^[0-9a-f]{64}$/.test(l.o))throw Error('Ungültiger Link.');d.meta.reportLink={id:l.id,s:l.s,o:l.o,t:l.t}}
      else{if(!/^[0-9a-f]{32}$/.test(l.id)||!/^[0-9a-f]{64}$/.test(l.s)||!/^[0-9a-f]{64}$/.test(l.o))throw Error('Ungültiger Link.');d.meta.reportLink={id:l.id,s:l.s,o:l.o}}
      b={on:l!=null};
    }else if(action==='import_table'){
      // Übernahme aus einer fremden Tabelle (Excel/CSV): Spieler, Belastungen, Zahlungen, optional Katalog
      const rows=(Array.isArray(b.charges)?b.charges:[]).slice(0,20000),pays=(Array.isArray(b.payments)?b.payments:[]).slice(0,20000);
      const profs=(Array.isArray(b.profiles)?b.profiles:[]).slice(0,2000);
      const names=[...new Set([...(b.players||[]),...rows.map(r=>r.player),...pays.map(r=>r.player),...profs.map(r=>r.player)].map(n=>clean(n,100)).filter(Boolean))];
      const pidOf={};let np=0,nc=0,sum=0,npay=0,ncat=0,npro=0;
      for(const n of names){let p=d.players.find(p=>p.name.toLowerCase()===n.toLowerCase());if(!p){if(b.noNew)continue;p={id:nextId(d,'players'),name:n,active:1};d.players.push(p);np++}pidOf[n.toLowerCase()]=p.id}
      // Spielerdaten (Geburtstag, Nummer, Größen): nur gültige, nicht leere Werte überschreiben
      for(const r of profs){const p=d.players.find(p=>p.id===pidOf[clean(r.player,100).toLowerCase()]);if(!p)continue;let changed=false;
        const bd=String(r.birthday||'').trim(),m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(bd),dt=m&&new Date(bd+'T12:00:00');
        if(m&&!isNaN(dt)&&dt.toISOString().slice(0,10)===bd&&+m[1]>=1900&&dt<=new Date()&&p.birthday!==bd){p.birthday=bd;changed=true}
        const nr=String(r.number??'').trim();if(/^\d{1,3}$/.test(nr)&&p.number!==nr){p.number=nr;changed=true}
        for(const k of ['shirt','jacket','shorts']){const v=clean(r[k],12);if(v&&p[k]!==v){p[k]=v;changed=true}}
        const ph=String(r.phone||'').replace(/[\s\/()-]/g,'');if(/^\+?\d{6,16}$/.test(ph)&&p.phone!==ph){p.phone=ph;changed=true}
        if(changed)npro++}
      for(const c of (Array.isArray(b.catalog)?b.catalog:[]).slice(0,300)){const name=clean(c.name,180);if(!name||d.catalog.some(x=>x.name.toLowerCase()===name.toLowerCase()))continue;const cents=money(c.amount);if(cents<=0)continue;d.catalog.push({id:nextId(d,'catalog'),name,cents,unit:c.drink?'Getränke':'fix',context:'',note:'',active:1});ncat++}
      for(const r of rows){const pid=pidOf[clean(r.player,100).toLowerCase()];if(!pid)continue;const dt=validDate(r.date),cents=money(r.amount);if(cents<=0)continue;
        const q=r.quantity?wholeQty(String(r.quantity),'Ungültige Anzahl in der Tabelle.'):1;
        addEntry(d,'charge',dt,pid,r.drink?'Getränke':'Strafen',clean(r.label,180)||'Übernahme',cents,q,clean(r.note,300),'import');nc++;sum+=cents}
      for(const r of pays){const pid=pidOf[clean(r.player,100).toLowerCase()];if(!pid)continue;const dt=validDate(r.date);let budget=money(r.amount);if(budget<=0)continue;
        const ms=[...new Set(d.entries.filter(e=>e.kind==='charge'&&!e.cancelled&&e.player===pid&&e.cents>allocatedTo(d,e.id)).map(e=>e.date.slice(0,7)))].sort();
        for(const month of ms){if(budget<=0)break;
          const alloc=[];for(const e of d.entries.filter(e=>e.kind==='charge'&&!e.cancelled&&e.player===pid&&e.date.slice(0,7)===month).sort((a,c)=>a.date<c.date?-1:a.date>c.date?1:a.id-c.id)){const open=e.cents-allocatedTo(d,e.id),take=Math.min(open,budget);if(take<=0)continue;alloc.push({id:e.id,cents:take});budget-=take}
          const amount=alloc.reduce((s,x)=>s+x.cents,0);if(!amount)continue;
          const p=addEntry(d,'payment',dt<month+'-01'?month+'-01':dt,pid,'Zahlung','Zahlung für '+month,amount,1,'Übernahme','import');for(const x of alloc)d.allocations.push({payment:p.id,charge:x.id,cents:x.cents});npay++}}
      if(!np&&!nc&&!npay&&!ncat&&!npro)throw Error(profs.length?'Die Spielerdaten sind schon auf dem neuesten Stand.':'In der Tabelle wurde nichts gefunden, das sich übernehmen lässt.');
      b={players:np,charges:nc,cents:sum,payments:npay,catalog:ncat,profiles:npro,file:clean(b.file,120)};
    }else if(action==='pay_open'){
      // Alles Offene eines Spielers auf einmal als bezahlt buchen (eine Zahlung je Monat)
      const dt=validDate(b.date),pid=+b.player,ms=[...new Set((b.months||[]).map(validMonth))].sort(),note=clean(b.note);
      if(!d.players.find(p=>p.id===pid))throw Error('Spieler nicht gefunden.');
      const method=payMethod(d,b.method);let total=0;const made=[];
      let budget=b.amount!=null&&b.amount!==''?money(b.amount):Infinity;if(budget<=0)throw Error('Der Betrag muss größer als null sein.');
      const tx=clean(b.tx,80);if(tx&&(d.meta.paypalTx||[]).includes(tx))throw Error('Diese PayPal-Zahlung wurde schon gebucht.');
      for(const month of ms){
        if(budget<=0)break;
        const rows=d.entries.filter(e=>e.kind==='charge'&&!e.cancelled&&e.player===pid&&e.date.slice(0,7)===month).sort((a,c)=>a.date<c.date?-1:a.date>c.date?1:a.id-c.id).map(e=>({id:e.id,open:e.cents-allocatedTo(d,e.id)})).filter(r=>r.open>0);
        const alloc=[];for(const r of rows){const take=Math.min(r.open,budget);if(take<=0)break;alloc.push({id:r.id,cents:take});budget-=take}
        const amount=alloc.reduce((s,r)=>s+r.cents,0);if(!amount)continue;
        const p=addEntry(d,'payment',dt,pid,'Zahlung','Zahlung für '+month,amount,1,note);if(method)p.method=method;if(tx)p.tx=tx;
        for(const r of alloc)d.allocations.push({payment:p.id,charge:r.id,cents:r.cents});
        total+=amount;made.push(month);
      }
      if(tx&&total){d.meta.paypalTx=[...(d.meta.paypalTx||[]),tx].slice(-1000)}
      if(!total)throw Error('Bei diesem Spieler ist nichts mehr offen.');
      b={player:pid,months:made,cents:total,date:dt,note,method};
    }else if(action==='fund'){
      const name=clean(b.name,100),amount=money(b.amount),due=b.due?validDate(b.due):'',note=clean(b.note);
      if(!name)throw Error('Bitte einen Namen für die Sonderkasse eingeben, z. B. Mannschaftsfahrt.');
      const ids=[...new Set((b.players||[]).map(Number))];
      for(const pid of ids)if(!d.players.find(p=>p.id===pid))throw Error('Ein ausgewählter Spieler wurde nicht gefunden.');
      if(b.id){const f=d.funds.find(f=>f.id===+b.id);if(!f)throw Error('Sonderkasse nicht gefunden.');
        const lost=f.players.filter(pid=>!ids.includes(pid)&&f.paid[pid]);if(lost.length)throw Error(`${lost.map(pid=>d.players.find(p=>p.id===pid)?.name||'?').join(', ')} hat schon bezahlt. Bitte die Zahlung zuerst zurücknehmen.`);
        Object.assign(f,{name,cents:amount,due,note,players:ids,closed:b.closed?1:0})}
      else d.funds.push({id:nextId(d,'funds'),name,cents:amount,due,note,players:ids,paid:{},expenses:[],closed:0,created:stamp()});
      b={id:b.id||d.seq.funds,name,cents:amount,players:ids.length,closed:!!b.closed};
    }else if(action==='fund_pay'){
      const f=d.funds.find(f=>f.id===+b.fund);if(!f)throw Error('Sonderkasse nicht gefunden.');
      const pid=+b.player;if(!f.players.includes(pid))throw Error('Dieser Spieler nimmt an der Sonderkasse nicht teil.');
      if(b.paid){const method=payMethod(d,b.method);f.paid[pid]={date:validDate(b.date),cents:f.cents,note:clean(b.note),...(method?{method}:{})}}else delete f.paid[pid];
      b={fund:f.id,name:f.name,player:pid,paid:!!b.paid};
    }else if(action==='fund_expense'){
      const f=d.funds.find(f=>f.id===+b.fund);if(!f)throw Error('Sonderkasse nicht gefunden.');
      if(b.remove){f.expenses=f.expenses.filter(x=>x.id!==+b.remove);b={fund:f.id,removed:+b.remove}}
      else{const label=clean(b.label),amount=money(b.amount),dt=validDate(b.date);if(!label||amount<=0)throw Error('Bitte Text und einen positiven Betrag eingeben.');
        f.expenses.push({id:nextId(d,'fundExpenses'),date:dt,label,cents:amount});b={fund:f.id,label,cents:amount,date:dt}}
    }else if(action==='pp_map'){
      // Gemerkte Zuordnung PayPal-Name → Spieler, damit sie per Sync auf allen Geräten gilt
      const m=d.meta.ppMap&&typeof d.meta.ppMap==='object'?d.meta.ppMap:(d.meta.ppMap={});
      for(const [k,v] of Object.entries(b.map||{})){const key=clean(k,100).toLowerCase(),pid=+v;if(key&&d.players.some(p=>p.id===pid))m[key]=pid}
      const ks=Object.keys(m);if(ks.length>500)for(const k of ks.slice(0,ks.length-500))delete m[k];
      b={count:Object.keys(b.map||{}).length};
    }else if(action==='mark'){
      // Kleine Merker (erinnert, übersprungen, Monatsabschluss), damit sie über den Sync auf allen Geräten gleich sind
      const key=String(b.key||'');if(!/^(sent|skip|paid)-\d{4}-\d{2}$|^close-\d{4}-\d{2}$|^fsent-\d+$|^start$/.test(key))throw Error('Ungültiger Merker.');
      const m=d.meta.marks&&typeof d.meta.marks==='object'?d.meta.marks:(d.meta.marks={});
      if(b.reset)delete m[key];else{const v=String(b.add??'').slice(0,40);if(!v)throw Error('Ungültiger Merker.');m[key]=[...new Set([...(m[key]||[]),v])]}
      // alte Monate aufräumen (älter als 13 Monate)
      const keys=Object.keys(m).filter(k=>/\d{4}-\d{2}$/.test(k)).sort((a,c)=>a.slice(-7)<c.slice(-7)?-1:1);const months=[...new Set(keys.map(k=>k.slice(-7)))];
      if(months.length>13)for(const k of keys)if(k.slice(-7)<months[months.length-13])delete m[k];
      await commit(d,null);return {ok:true};
    }else if(action==='players_bulk'){
      const names=[...new Set((b.names||[]).map(n=>clean(n,100)).filter(Boolean))];if(!names.length)throw Error('Bitte mindestens einen Namen eingeben.');
      let added=0,skipped=0;
      for(const name of names){if(d.players.find(p=>p.name.toLowerCase()===name.toLowerCase())){skipped++;continue}d.players.push({id:nextId(d,'players'),name,active:1});added++}
      b={added,skipped};if(!added){await commit(d,null);return {ok:true,added,skipped}}
      audit(d,action,b);await commit(d,before);lastChange={before,after:data,action};return {ok:true,added,skipped};
    }else if(action==='fund_delete'){
      const f=d.funds.find(f=>f.id===+b.id);if(!f)throw Error('Sonderkasse nicht gefunden.');
      d.funds=d.funds.filter(x=>x.id!==f.id);b={id:f.id,name:f.name};
    }else throw Error('Unbekannte Aktion.');
    if(by&&['charge','payment','cash','pay_open'].includes(action))for(const e of d.entries)if(e.id>maxId&&!e.by)e.by=by;
    if(b&&b.photo)b={...b,photo:'(Bild)'};
    if(by&&b&&typeof b==='object')b={...b,by};
    audit(d,action,b);
    await commit(d,before);
    lastChange={before,after:data,action};
    return action==='import_table'?{ok:true,players:b.players,profiles:b.profiles}:{ok:true};
  }

  // ---------- Sicherung, Übernahme, Export ----------
  // Dateinamen: ä/ö/ü/ß ausschreiben, andere Akzente entfernen, Rest zu _
  function safeName(s){return String(s||'').replace(/[äöüÄÖÜß]/g,c=>({ä:'ae',ö:'oe',ü:'ue',Ä:'Ae',Ö:'Oe',Ü:'Ue',ß:'ss'})[c]).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\W+/g,'_').replace(/^_+|_+$/g,'')}
  function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
  async function exportBackup(){
    const d=clone(data);d.exported=stamp();d.prefs=await getPrefs();
    download(`Mannschaftskasse_Sicherung_${d.exported.slice(0,10)}.json`,new Blob([JSON.stringify(d,null,1)],{type:'application/json'}));
    data.lastExport=d.exported;await putMany([['data',data]]);
  }
  async function fromSqlite(buf){
    if(!window.initSqlJs)await new Promise((res,rej)=>{const s=document.createElement('script');s.src='vendor/sql-wasm.js';s.onload=res;s.onerror=()=>rej(Error('Das Lesemodul konnte nicht geladen werden.'));document.head.append(s)});
    const SQL=await initSqlJs({locateFile:f=>'vendor/'+f});
    let db;try{db=new SQL.Database(new Uint8Array(buf))}catch{throw Error('Die Datei ist keine gültige Mannschaftskasse-Datenbank.')}
    try{
      const rows=q=>{const r=db.exec(q)[0];return r?r.values.map(v=>Object.fromEntries(r.columns.map((c,i)=>[c,v[i]]))):[]};
      let meta;try{meta=Object.fromEntries(rows('SELECT key,value FROM meta').map(r=>[r.key,r.value]))}catch{throw Error('Die Datei ist keine Datenbank der Mannschaftskasse.')}
      if(meta.version!=='1')throw Error('Diese Datenbankversion wird nicht unterstützt.');
      const d={format:FORMAT,version:VERSION,meta:{version:'1',team:meta.team,season:meta.season},
        players:rows('SELECT id,name,active FROM players'),catalog:rows('SELECT id,name,cents,unit,context,note,active FROM catalog'),
        entries:rows('SELECT * FROM entries').map(e=>({...e,player:e.player??null})),allocations:rows('SELECT payment,charge,cents FROM allocations'),
        audit:rows('SELECT id,time,action,details FROM audit ORDER BY id'),seq:{}};
      return d;
    }finally{db.close()}
  }
  async function readBackupFile(file){
    if(file.size>30000000)throw Error('Die Datei ist zu groß.');
    const buf=await file.arrayBuffer(),head=new TextDecoder().decode(new Uint8Array(buf.slice(0,16)));
    let d;
    if(head.startsWith('SQLite format 3'))d=await fromSqlite(buf);
    else{try{d=JSON.parse(new TextDecoder().decode(buf))}catch{throw Error('Die Datei ist keine gültige Mannschaftskasse-Sicherung.')}}
    check(d);delete d.exported;delete d.lastExport;
    return d;
  }
  function summarize(d){const live=d.entries.filter(e=>!e.cancelled);return {team:d.meta.team,players:d.players.length,catalog:d.catalog.length,entries:d.entries.length,charges:live.filter(e=>e.kind==='charge').reduce((s,e)=>s+e.cents,0)}}
  async function restore(d){if(d.prefs&&typeof d.prefs==='object'){const p={};if(typeof d.prefs.palette==='string')p.palette=d.prefs.palette;if(typeof d.prefs.mode==='string')p.mode=d.prefs.mode;if(typeof d.prefs.logo==='string'&&d.prefs.logo.startsWith('data:image/'))p.logo=d.prefs.logo;await setPrefs(p)}delete d.prefs;const before=isEmpty()?null:clone(data);audit(d,'restore',{note:'Sicherung wiederhergestellt'});await commit(d,before)}
  // ---------- Mehrere Mannschaften auf einem Gerät ----------
  async function teamIds(){const ids=(await getRaw('teams'))||[''];return ids.includes('')?ids:['',...ids]}
  async function teams(){
    const out=[];for(const id of await teamIds()){const d=await getRaw(id?id+':data':'data'),pr=await getRaw(id?id+':prefs':'prefs');
      out.push({id,active:id===team,team:d?.meta?.team||'Neue Mannschaft',setup:!!(d&&(d.meta?.setup||d.players?.length||d.entries?.length)),players:(d?.players||[]).filter(p=>p.active).length,logo:pr?.logo||null})}
    return out.filter(t=>t.setup||t.active)}
  const currentTeam=()=>team;
  function switchTeam(id){try{if(id)localStorage.setItem('mk-team',id);else localStorage.removeItem('mk-team')}catch{}}
  async function addTeam(){const id='t'+Date.now().toString(36),ids=await teamIds();ids.push(id);await putMany([['teams',ids]],true);switchTeam(id);return id}
  async function removeTeam(id){
    const ids=await teamIds();if(!id||!ids.includes(id))throw Error('Diese Mannschaft kann nicht entfernt werden.');
    await putMany([['teams',ids.filter(x=>x!==id)],...TEAM_KEYS.map(k=>[id+':'+k,undefined])],true);if(team===id)switchTeam('')}
  // ---------- Demo mit Beispieldaten (rein lokal, rückstandslos entfernbar) ----------
  const demoBegin=()=>stamp();
  async function demoFinish(t0){data.meta.demo=1;lastChange=null;const b=((await get('backups'))||[]).filter(x=>x.time<t0);await putMany([['data',data],['backups',b]]);return view()}
  async function demoEnd(){const b=((await get('backups'))||[]).filter(x=>!x.data?.meta?.demo);data=empty();lastChange=null;await putMany([['data',data],['backups',b]]);return view()}
  // ---------- Für die optionale Cloud-Synchronisation ----------
  async function getSync(){return (await get('sync'))||null}
  async function setSync(v){await putMany([['sync',v]])}
  async function snapshot(){const p=await getPrefs();return {data:clone(data),prefs:{palette:p.palette||null,mode:p.mode||null,logo:p.logo||null}}}
  async function applyRemote(snap){
    const d=check(clone(snap.data));d.lastExport=data?.lastExport||d.lastExport||null;
    await commit(d,data?clone(data):null);
    if(snap.prefs){const p={palette:snap.prefs.palette||null,mode:snap.prefs.mode||null,logo:typeof snap.prefs.logo==='string'&&snap.prefs.logo.startsWith('data:image/')?snap.prefs.logo:null,logoFixed:1};await setPrefs(p)}
  }
  // Letzte Änderung zurücknehmen, solange danach nichts anderes geändert wurde
  let lastChange=null;
  const canUndo=()=>!!lastChange&&lastChange.after===data;
  async function undo(){
    if(!canUndo())throw Error('Das lässt sich nicht mehr rückgängig machen.');
    const d=clone(lastChange.before),act=lastChange.action;lastChange=null;
    audit(d,'undo',{action:act});await commit(d,clone(data));
  }
  async function backups(){return ((await get('backups'))||[]).map((b,i)=>({index:i,time:b.time,...summarize(b.data)}))}
  async function restoreLocal(i){const list=(await get('backups'))||[];if(!list[i])throw Error('Diese Sicherung gibt es nicht mehr.');await restore(check(clone(list[i].data)))}

  function csv(){
    const names=Object.fromEntries(data.players.map(p=>[p.id,p.name]));
    const esc=v=>{if(typeof v==='string'&&/^[=+\-@\t\r]/.test(v))v="'"+v;v=String(v??'');return /[;"\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
    const lines=[['ID','Art','Datum','Spieler','Kategorie','Text','Betrag EUR','Anzahl','Notiz','Storniert','Quelle']];
    for(const e of view().entries)lines.push([e.id,e.kind,e.date,names[e.player]||'',e.category,e.label,(e.cents/100).toFixed(2).replace('.',','),e.quantity,e.note,e.cancelled,e.source]);
    download('Mannschaftskasse.csv',new Blob(['﻿'+lines.map(l=>l.map(esc).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  }

  function reportRows(s,month){
    const paid={};for(const a of s.allocations)paid[a.charge]=(paid[a.charge]||0)+a.cents;
    return s.players.map(p=>{const es=s.entries.filter(e=>e.player===p.id&&e.kind==='charge'&&!e.cancelled&&e.date.slice(0,7)===month);
      if(!p.active&&!es.length)return null;
      const fine=es.filter(e=>e.category==='Strafen').reduce((x,e)=>x+e.cents,0),drinks=es.filter(e=>e.category==='Getränke').reduce((x,e)=>x+e.cents,0),all=es.reduce((x,e)=>x+e.cents,0),pd=es.reduce((x,e)=>x+(paid[e.id]||0),0);
      return [p.name,fine,drinks,all-fine-drinks,all,pd,all-pd]}).filter(Boolean);
  }
  const euro=c=>(c/100).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' €';
  function seasonPdf(season,mode='download',opt={}){
    const brand=opt.brand||'#2a166f',soft=opt.soft||'#e6e2f6',zebra=opt.zebra||'#f4f3fb',logo=opt.logo||null;
    const s=view(),end=String(+season.slice(0,4)+1)+season.slice(4),title='Saison '+seasonLabel(season);
    const inS=e=>e.date.slice(0,7)>=season&&e.date.slice(0,7)<end,paid={};for(const a of s.allocations)paid[a.charge]=(paid[a.charge]||0)+a.cents;
    const transfers=new Set(s.entries.filter(e=>e.transfer).map(e=>e.id));const realPaid={};for(const a of s.allocations)if(!transfers.has(a.payment))realPaid[a.charge]=(realPaid[a.charge]||0)+a.cents;
    const rows=s.players.map(p=>{const es=s.entries.filter(e=>e.player===p.id&&e.kind==='charge'&&!e.cancelled&&inS(e));if(!es.length)return null;
      const c=k=>es.filter(e=>e.category===k).reduce((x,e)=>x+e.cents,0),tot=es.reduce((x,e)=>x+e.cents,0),pd=es.reduce((x,e)=>x+(realPaid[e.id]||0),0),open=es.reduce((x,e)=>x+e.cents-(paid[e.id]||0),0);
      return [p.name,c('Strafen'),c('Getränke'),tot-c('Strafen')-c('Getränke'),tot,pd,tot-pd-open,open]}).filter(Boolean);
    const cash=s.entries.filter(e=>!e.cancelled&&!e.transfer&&inS(e)&&['income','expense','payment'].includes(e.kind)),inn=cash.filter(e=>e.kind!=='expense').reduce((x,e)=>x+e.cents,0),out=cash.filter(e=>e.kind==='expense').reduce((x,e)=>x+e.cents,0);
    const bal=s.entries.filter(e=>!e.cancelled&&!e.transfer&&e.date.slice(0,7)<end&&['opening','income','expense','payment'].includes(e.kind)).reduce((x,e)=>x+(e.kind==='expense'?-e.cents:e.cents),0);
    const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4'});doc.setProperties({title:'Mannschaftskasse – '+title,author:s.meta.team});
    if(logo){try{const pr=doc.getImageProperties(logo),h=54,w=Math.min(80,pr.width*h/pr.height);doc.addImage(logo,pr.fileType||'PNG',565-w,26,w,h)}catch{}}
    doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(brand);doc.text(s.meta.team,30,40);
    doc.setFontSize(22);doc.setTextColor('#14122b');doc.text('Jahresübersicht · '+title,30,70);
    doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text(`Einnahmen ${euro(inn)}  ·  Ausgaben ${euro(out)}  ·  Kassenstand zum Saisonende ${euro(bal)}`,30,90);
    const totals=[1,2,3,4,5,6,7].map(i=>rows.reduce((x,r)=>x+r[i],0));
    doc.autoTable({startY:104,margin:{left:30,right:30,bottom:40},head:[['Spieler','Strafen','Getränke','Beiträge','Gesamt','Bezahlt','Übertragen','Offen']],
      body:rows.map(r=>[r[0],...r.slice(1).map(euro)]),foot:[['SUMME',...totals.map(euro)]],showFoot:'lastPage',
      styles:{font:'helvetica',fontSize:7.8,cellPadding:{top:2.4,bottom:2.4,left:3,right:3},textColor:'#14122b',lineWidth:0},
      headStyles:{fillColor:brand,textColor:'#ffffff',fontStyle:'bold'},footStyles:{fillColor:soft,textColor:'#14122b',fontStyle:'bold'},alternateRowStyles:{fillColor:zebra},
      columnStyles:{0:{cellWidth:135}},didParseCell:c=>{if(c.column.index>0)c.cell.styles.halign='right'}});
    const pages=doc.getNumberOfPages();for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFontSize(7);doc.setTextColor('#6a6884');doc.text('Mannschaftskasse · '+title,30,822);doc.text('Seite '+i,565,822,{align:'right'})}
    const name=`Jahresuebersicht_${season.slice(0,4)}.pdf`;
    if(mode==='file')return new File([doc.output('blob')],name,{type:'application/pdf'});doc.save(name);
  }
  function reportPdf(month,mode='download',opt={}){
    const brand=opt.brand||'#2a166f',soft=opt.soft||'#e6e2f6',zebra=opt.zebra||'#f4f3fb',logo=opt.logo||null;
    const s=view(),rows=reportRows(s,month),title=MONTHS[+month.slice(5)-1]+' '+month.slice(0,4);
    const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4'});
    doc.setProperties({title:'Mannschaftskasse – '+title,author:s.meta.team});
    const now=new Date(),when=now.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'})+', '+now.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr';
    if(logo){try{const pr=doc.getImageProperties(logo),h=54,w=Math.min(80,pr.width*h/pr.height);doc.addImage(logo,pr.fileType||'PNG',565-w,26,w,h)}catch{}}
    doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(brand);doc.text(s.meta.team,30,40);
    doc.setFontSize(22);doc.setTextColor('#14122b');doc.text('Monatsbericht · '+title,30,70);
    doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text('Buchungen des Monats · Zahlungsstand: '+when,30,88);
    doc.text('„Offen“ bezieht sich nur auf diesen Monat. Frühere Rückstände sind nicht enthalten.',30,99);
    const totals=[1,2,3,4,5,6].map(i=>rows.reduce((x,r)=>x+r[i],0)),withOther=totals[2]>0,pick=r=>withOther?r:[r[0],r[1],r[3],r[4],r[5]];
    doc.autoTable({startY:112,margin:{left:30,right:30,bottom:40},head:[withOther?['Spieler','Strafen','Getränke','Beiträge','Gesamt','Bezahlt','Offen']:['Spieler','Strafen','Getränke','Gesamt','Bezahlt','Offen']],
      body:rows.map(r=>[r[0],...pick(r.slice(1)).map(euro)]),foot:[['SUMME',...pick(totals).map(euro)]],showFoot:'lastPage',
      styles:{font:'helvetica',fontSize:8.2,cellPadding:{top:2.4,bottom:2.4,left:4,right:4},textColor:'#14122b',lineWidth:0},
      headStyles:{fillColor:brand,textColor:'#ffffff',fontStyle:'bold'},footStyles:{fillColor:soft,textColor:'#14122b',fontStyle:'bold'},
      alternateRowStyles:{fillColor:zebra},columnStyles:{0:{cellWidth:withOther?150:185},1:{halign:'right'},2:{halign:'right'},3:{halign:'right'},4:{halign:'right'},5:{halign:'right'},6:{halign:'right'}},
      didParseCell:c=>{if(c.section!=='body'&&c.column.index>0)c.cell.styles.halign='right'}});
    doc.setFontSize(8);doc.text('Bitte offene Beträge bei der Mannschaftskasse begleichen. Bei Fragen zu einer Buchung bitte direkt melden.',30,doc.lastAutoTable.finalY+18);
    const pages=doc.getNumberOfPages();
    for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFontSize(7);doc.setTextColor('#6a6884');doc.text('Mannschaftskasse · '+title,30,822);doc.text('Seite '+i,565,822,{align:'right'})}
    const name=`Monatsbericht_${month}.pdf`;
    if(mode==='file')return new File([doc.output('blob')],name,{type:'application/pdf'});
    if(mode==='open'){const w=window.open(doc.output('bloburl'),'_blank');if(!w)doc.save(name)}else doc.save(name);
  }

  // ---------- Kader & Größen (für Bestellungen) ----------
  const SIZE_ORDER=['XS','S','M','L','XL','XXL','3XL','4XL'];
  function kitRows(all){
    return data.players.filter(p=>all||p.active).map(p=>({name:p.name,number:p.number||'',shirt:p.shirt||'',jacket:p.jacket||'',shorts:p.shorts||'',birthday:p.birthday||'',active:p.active}))
      .sort((a,b)=>(a.number===''?1e4:+a.number)-(b.number===''?1e4:+b.number)||a.name.localeCompare(b.name,'de'));
  }
  function sizeCounts(rows,k){const c={};for(const r of rows)if(r[k])c[r[k]]=(c[r[k]]||0)+1;
    const keys=Object.keys(c).sort((a,b)=>{const ia=SIZE_ORDER.indexOf(a),ib=SIZE_ORDER.indexOf(b);if(ia>=0&&ib>=0)return ia-ib;if(ia>=0||ib>=0)return ia>=0?-1:1;return (parseFloat(a)||0)-(parseFloat(b)||0)||a.localeCompare(b)});
    return keys.map(x=>[x,c[x]])}
  const bdLabel=b=>b?b.slice(8,10)+'.'+b.slice(5,7)+'.'+b.slice(0,4):'';
  // Kassenbuch der Saison: alle echten Geldbewegungen mit laufendem Bestand
  function cashbookPdf(season,mode='download',opt={}){
    const brand=opt.brand||'#2a166f',soft=opt.soft||'#e6e2f6',zebra=opt.zebra||'#f4f3fb',logo=opt.logo||null;
    const s=view(),end=String(+season.slice(0,4)+1)+season.slice(4),title='Kassenbuch Saison '+seasonLabel(season);
    const names=Object.fromEntries(s.players.map(p=>[p.id,p.name]));
    const cash=s.entries.filter(e=>!e.cancelled&&!e.transfer&&['opening','income','expense','payment'].includes(e.kind)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.id-b.id);
    const sign=e=>e.kind==='expense'?-e.cents:e.cents;
    const inS=e=>e.date.slice(0,7)>=season&&e.date.slice(0,7)<end;
    const start=cash.filter(e=>e.date.slice(0,7)<season||(e.kind==='opening'&&inS(e))).reduce((x,e)=>x+sign(e),0);
    let bal=start;const rows=cash.filter(e=>inS(e)&&e.kind!=='opening').map(e=>{bal+=sign(e);
      const m=/^Zahlung für (\d{4})-(\d{2})$/.exec(e.label),text=e.kind==='payment'?`Zahlung ${names[e.player]||''}${m?' ('+MONTHS[+m[2]-1]+' '+m[1]+')':''}`:e.label;
      return [e.date.split('-').reverse().join('.'),text+(e.note&&e.kind!=='payment'?' · '+e.note:''),e.kind==='expense'?'':euro(e.cents),e.kind==='expense'?euro(e.cents):'',euro(bal)]});
    const inn=cash.filter(e=>inS(e)&&!['expense','opening'].includes(e.kind)).reduce((x,e)=>x+e.cents,0),out=cash.filter(e=>inS(e)&&e.kind==='expense').reduce((x,e)=>x+e.cents,0);
    const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4'});doc.setProperties({title:'Mannschaftskasse – '+title,author:s.meta.team});
    if(logo){try{const pr=doc.getImageProperties(logo),h=54,w=Math.min(80,pr.width*h/pr.height);doc.addImage(logo,pr.fileType||'PNG',565-w,26,w,h)}catch{}}
    doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(brand);doc.text(s.meta.team,30,40);
    doc.setFontSize(22);doc.setTextColor('#14122b');doc.text(title,30,70);
    doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text(`Anfangsbestand ${euro(start)}  ·  Einnahmen ${euro(inn)}  ·  Ausgaben ${euro(out)}  ·  Endbestand ${euro(bal)}`,30,90);
    doc.autoTable({startY:104,margin:{left:30,right:30,bottom:40},head:[['Datum','Buchung','Einnahme','Ausgabe','Bestand']],
      body:[['','Anfangsbestand','','',euro(start)],...rows],foot:[['','Summe Saison',euro(inn),euro(out),euro(bal)]],showFoot:'lastPage',
      styles:{font:'helvetica',fontSize:8,cellPadding:{top:2.4,bottom:2.4,left:4,right:4},textColor:'#14122b',lineWidth:0},
      headStyles:{fillColor:brand,textColor:'#ffffff',fontStyle:'bold'},footStyles:{fillColor:soft,textColor:'#14122b',fontStyle:'bold'},alternateRowStyles:{fillColor:zebra},
      columnStyles:{0:{cellWidth:58},2:{halign:'right',cellWidth:68},3:{halign:'right',cellWidth:68},4:{halign:'right',cellWidth:72}},didParseCell:c=>{if(c.column.index>1)c.cell.styles.halign='right'}});
    const y=Math.min(doc.lastAutoTable.finalY+40,780);doc.setFontSize(8);doc.setTextColor('#6a6884');doc.text('Geprüft: ______________________        Datum: ____________',30,y);
    const pages=doc.getNumberOfPages();for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFontSize(7);doc.setTextColor('#6a6884');doc.text('Mannschaftskasse · '+title,30,822);doc.text('Seite '+i,565,822,{align:'right'})}
    doc.save(`Kassenbuch_${season.slice(0,4)}.pdf`);
  }
  function kitPdf(mode='download',opt={},all=false){
    const brand=opt.brand||'#2a166f',soft=opt.soft||'#e6e2f6',zebra=opt.zebra||'#f4f3fb',logo=opt.logo||null;
    const rows=kitRows(all),{jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4'});
    doc.setProperties({title:'Kader & Größen',author:data.meta.team});
    if(logo){try{const pr=doc.getImageProperties(logo),h=54,w=Math.min(80,pr.width*h/pr.height);doc.addImage(logo,pr.fileType||'PNG',565-w,26,w,h)}catch{}}
    doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(brand);doc.text(data.meta.team,30,40);
    doc.setFontSize(22);doc.setTextColor('#14122b');doc.text('Kader & Größen',30,70);
    doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text((all?'Alle Spieler':'Aktive Spieler')+' · '+rows.length+' Spieler · Stand '+new Date().toLocaleDateString('de-DE'),30,88);
    const st={font:'helvetica',fontSize:9,cellPadding:{top:3,bottom:3,left:5,right:5},textColor:'#14122b',lineWidth:0};
    const block=(title,k)=>{const c=sizeCounts(rows,k),missing=rows.filter(r=>!r[k]).length;return [title,c.map(([x,n])=>x+': '+n).join('   ')||'–',missing?missing+' ohne Angabe':'']};
    doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text('Anzahl pro Größe',30,114);
    doc.autoTable({startY:122,margin:{left:30,right:30,bottom:40},body:[block('Trikot','shirt'),block('Jacke/Pullover','jacket'),block('Hose','shorts')],styles:st,
      alternateRowStyles:{fillColor:zebra},columnStyles:{0:{cellWidth:80,fontStyle:'bold'},2:{cellWidth:90,textColor:'#6a6884'}}});
    const y=doc.lastAutoTable.finalY+28;doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text('Spieler',30,y);
    doc.autoTable({startY:y+8,margin:{left:30,right:30,bottom:40},head:[['Nr.','Spieler','Trikot','Jacke/Pullover','Hose','Geburtstag']],
      body:rows.map(r=>[r.number,r.name+(r.active?'':' (inaktiv)'),r.shirt,r.jacket,r.shorts,bdLabel(r.birthday)]),styles:st,
      headStyles:{fillColor:brand,textColor:'#ffffff',fontStyle:'bold'},alternateRowStyles:{fillColor:zebra},
      columnStyles:{0:{cellWidth:36,halign:'right'},1:{cellWidth:200},5:{halign:'right'}}});
    const pages=doc.getNumberOfPages();
    for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFontSize(7);doc.setTextColor('#6a6884');doc.text('Mannschaftskasse · Kader & Größen',30,822);doc.text('Seite '+i,565,822,{align:'right'})}
    const name='Kader_Groessen.pdf';
    if(mode==='file')return new File([doc.output('blob')],name,{type:'application/pdf'});
    if(mode==='open'){const w=window.open(doc.output('bloburl'),'_blank');if(!w)doc.save(name)}else doc.save(name);
  }

  // Kontoauszug / Saisonbilanz als PDF (A4, mit Logo), gleicher Aufbau wie die anderen PDFs
  function cardPdf(card,mode='download',opt={}){
    const brand=opt.brand||'#2a166f',zebra=opt.zebra||'#f4f3fb',logo=opt.logo||null,{jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4'});
    doc.setProperties({title:card.title,author:data.meta.team});
    if(logo){try{const pr=doc.getImageProperties(logo),h=54,w=Math.min(80,pr.width*h/pr.height);doc.addImage(logo,pr.fileType||'PNG',565-w,26,w,h)}catch{}}
    doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(brand);doc.text(data.meta.team,30,40);
    doc.setFontSize(22);doc.setTextColor('#14122b');doc.text(card.title,30,70);
    doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text(card.sub||'',30,88);
    let y=108;
    if(card.hero){doc.setFontSize(9);doc.setTextColor('#6a6884');doc.text(card.heroLabel||'',30,y+6);doc.setFont('helvetica','bold');doc.setFontSize(26);doc.setTextColor('#14122b');doc.text(card.hero,30,y+34);doc.setFont('helvetica','normal');y+=54}
    const st={font:'helvetica',fontSize:11,cellPadding:{top:6,bottom:6,left:8,right:8},textColor:'#14122b',lineWidth:0};
    // Zeilen in Abschnitte teilen: ein Text allein ist eine Zwischenüberschrift
    const parts=[];let cur={head:card.head||null,rows:[]};for(const r of card.rows||[]){if(typeof r==='string'){if(cur.rows.length||cur.head)parts.push(cur);cur={head:r,rows:[]}}else cur.rows.push(r)}parts.push(cur);
    const wide=(card.rows||[]).some(r=>Array.isArray(r)&&r[2]);
    parts.forEach((p,i)=>{if(!p.rows.length&&!p.head)return;const last=i===parts.length-1;
      doc.autoTable({startY:y,margin:{left:30,right:30,bottom:40},head:p.head?[Array.isArray(p.head)?p.head:[p.head,...(wide?['']:[]),'']]:undefined,body:p.rows.map(r=>wide?[r[0],r[2]||'',r[1]]:[r[0],r[1]]),
        foot:last&&card.total?[[card.total[0],...(wide?['']:[]),card.total[1]]]:undefined,showHead:'firstPage',showFoot:'lastPage',styles:st,
        headStyles:{fillColor:brand,textColor:'#ffffff',fontStyle:'bold'},footStyles:{fillColor:zebra,textColor:'#14122b',fontStyle:'bold'},alternateRowStyles:{fillColor:zebra},
        columnStyles:wide?{1:{cellWidth:70,textColor:'#6a6884',fontSize:9,halign:'right'},2:{cellWidth:90,halign:'right',fontStyle:'bold'}}:{1:{cellWidth:110,halign:'right',fontStyle:'bold'}},
        didParseCell:d=>{if(d.column.index>0&&d.section!=='body')d.cell.styles.halign='right'}});
      y=doc.lastAutoTable.finalY+(last?24:16)});
    if(card.foot){doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor('#6a6884');doc.text(doc.splitTextToSize(card.foot,535),30,Math.min(y,800))}
    const pages=doc.getNumberOfPages();
    for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFontSize(7);doc.setTextColor('#6a6884');doc.text('teamtaler · '+(card.docName||card.title),30,822);doc.text('Seite '+i,565,822,{align:'right'})}
    const name=String(card.file||'teamtaler').replace(/\.png$/i,'')+'.pdf';
    if(mode==='file')return new File([doc.output('blob')],name,{type:'application/pdf'});
    doc.save(name);
  }

  // Offene Beträge als PDF (A4, mit Logo) zum Aushängen oder Teilen
  function debtorsPdf(list,mode='download',opt={}){
    const brand=opt.brand||'#2a166f',zebra=opt.zebra||'#f4f3fb',logo=opt.logo||null,{jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4'});
    doc.setProperties({title:'Offene Beträge',author:data.meta.team});
    if(logo){try{const pr=doc.getImageProperties(logo),h=54,w=Math.min(80,pr.width*h/pr.height);doc.addImage(logo,pr.fileType||'PNG',565-w,26,w,h)}catch{}}
    doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(brand);doc.text(data.meta.team,30,40);
    doc.setFontSize(22);doc.setTextColor('#14122b');doc.text('Offene Beträge',30,70);
    doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text((opt.season?'Saison '+opt.season+' · ':'')+'Stand '+new Date().toLocaleDateString('de-DE'),30,88);
    const total=list.reduce((t,p)=>t+p.open,0);
    doc.autoTable({startY:108,margin:{left:30,right:30,bottom:40},head:[['Spieler','Offen']],body:list.map(p=>[p.name,euro(p.open)]),foot:[['Gesamt',euro(total)]],showFoot:'lastPage',
      styles:{font:'helvetica',fontSize:11,cellPadding:{top:6,bottom:6,left:8,right:8},textColor:'#14122b',lineWidth:0},
      headStyles:{fillColor:brand,textColor:'#ffffff',fontStyle:'bold'},footStyles:{fillColor:zebra,textColor:'#14122b',fontStyle:'bold'},alternateRowStyles:{fillColor:zebra},
      columnStyles:{1:{cellWidth:110,halign:'right',fontStyle:'bold',textColor:'#b4441b'}},didParseCell:d=>{if(d.column.index===1&&d.section!=='body')d.cell.styles.halign='right'}});
    const y=doc.lastAutoTable.finalY+24;doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor('#6a6884');
    doc.text(data.meta.paypal?'Bitte zahlen per PayPal: '+data.meta.paypal.replace(/^https?:\/\/(www\.)?/,''):'Bitte bei der Mannschaftskasse begleichen.',30,Math.min(y,800));
    const pages=doc.getNumberOfPages();
    for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFontSize(7);doc.setTextColor('#6a6884');doc.text('teamtaler · Offene Beträge',30,822);doc.text('Seite '+i,565,822,{align:'right'})}
    const name='Offene_Betraege_'+new Date().toISOString().slice(0,10)+'.pdf';
    if(mode==='file')return new File([doc.output('blob')],name,{type:'application/pdf'});
    if(mode==='open'){const w=window.open(doc.output('bloburl'),'_blank');if(!w)doc.save(name)}else doc.save(name);
  }

  // Saison-Statistik als grafisches A4-PDF (eine Seite, mit Logo): Gesamtsumme, Aufteilung, Podeste, Top-Strafen, Verlauf
  function statsPdf(st,mode='download',opt={}){
    const brand=opt.brand||'#2a166f',soft=opt.soft||'#e6e2f6',zebra=opt.zebra||'#f4f3fb',logo=opt.logo||null,{jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4'});
    const PEN='#e0493e',DRK='#2c7fdd',INK='#14122b',MUTED='#6a6884',L=30,W=535,title='Saison-Statistik '+st.season;
    const alpha=(a,fn)=>{try{doc.setGState(new doc.GState({opacity:a}))}catch{}fn();try{doc.setGState(new doc.GState({opacity:1}))}catch{}};
    const fit=(t,w)=>{t=String(t);if(doc.getTextWidth(t)<=w)return t;while(t.length>1&&doc.getTextWidth(t+'…')>w)t=t.slice(0,-1);return t+'…'};
    const font=(sz,b=false,c=INK)=>{doc.setFont('helvetica',b?'bold':'normal');doc.setFontSize(sz);doc.setTextColor(c)};
    const card=(x,y,w,h)=>{doc.setFillColor(zebra);doc.roundedRect(x,y,w,h,12,12,'F')};
    doc.setProperties({title,author:data.meta.team});
    // Kopf wie bei den anderen PDFs
    if(logo){try{const pr=doc.getImageProperties(logo),h=54,w=Math.min(80,pr.width*h/pr.height);doc.addImage(logo,pr.fileType||'PNG',565-w,26,w,h)}catch{}}
    font(11,true,brand);doc.text(data.meta.team,L,40);
    font(22,true);doc.text('Saison-Statistik',L,70);
    font(8);doc.text('Saison '+st.season+'  ·  '+st.count+' Buchungen  ·  Stand '+new Date().toLocaleDateString('de-DE'),L,88);
    // Hero: Gesamtsumme
    let y=106;const hh=160;doc.setFillColor(brand);doc.roundedRect(L,y,W,hh,16,16,'F');
    try{doc.saveGraphicsState();doc.roundedRect(L,y,W,hh,16,16,null);doc.clip();doc.discardPath();alpha(.07,()=>{doc.setFillColor('#ffffff');doc.circle(L+W-40,y+20,120,'F')});doc.restoreGraphicsState()}catch{}
    if(logo){try{const pr=doc.getImageProperties(logo),h=104,w=Math.min(150,pr.width*h/pr.height);alpha(.13,()=>doc.addImage(logo,pr.fileType||'PNG',L+W-24-w,y+12,w,h))}catch{}}
    font(10,false,'#ffffff');alpha(.78,()=>doc.text('Gebucht in der Saison',L+22,y+30));
    const [eu,ct]=euro(st.total).replace(' €','').split(',');font(40,true,'#ffffff');doc.text(eu,L+21,y+72);const ew=doc.getTextWidth(eu);font(20,true,'#ffffff');doc.text(','+ct+' €',L+22+ew,y+72);
    if(st.avg){font(10,false,'#ffffff');alpha(.78,()=>doc.text('Ø '+euro(st.avg)+' pro Spieler',L+22,y+90))}
    const tw=(W-44-12)/2;[['Strafen',st.pen],['Getränke',st.drk]].forEach(([k,v],i)=>{const x=L+22+i*(tw+12);alpha(.12,()=>{doc.setFillColor('#ffffff');doc.roundedRect(x,y+104,tw,40,9,9,'F')});
      font(8.5,false,'#ffffff');alpha(.8,()=>doc.text(k,x+12,y+120));font(13,true,'#ffffff');doc.text(euro(v),x+12,y+136)});
    // Strafen oder Getränke?
    y+=hh+14;card(L,y,W,64);font(12,true);doc.text('Strafen oder Getränke?',L+18,y+22);
    const share=st.total?Math.round(st.pen/st.total*100):0,bw=W-36,bx=L+18,by=y+32;
    doc.setFillColor(DRK);doc.roundedRect(bx,by,bw,9,4.5,4.5,'F');if(share>0){doc.setFillColor(PEN);doc.roundedRect(bx,by,Math.max(9,bw*share/100),9,4.5,4.5,'F');if(share<100)doc.rect(bx+Math.max(9,bw*share/100)-5,by,5,9,'F')}
    const leg=(x,c,t)=>{doc.setFillColor(c);doc.roundedRect(x,by+16,7,7,2,2,'F');font(9,false,MUTED);doc.text(t,x+11,by+22.5);return x+11+doc.getTextWidth(t)+16};
    leg(leg(bx,PEN,'Strafen '+share+' %'),DRK,'Getränke '+(100-share)+' %');
    // Podeste
    y+=64+14;const pw=(W-14)/2,ph=176;
    const podium=(x,head,xs,empty,tint)=>{card(x,y,pw,ph);font(12,true);doc.text(head,x+18,y+22);
      if(!xs.length){font(9,false,MUTED);doc.text(empty,x+18,y+44);return}
      const cw=(pw-36-16)/3,base=y+ph-14,hs=[96,118,84],order=[1,0,2];
      order.forEach((idx,col)=>{const p=xs[idx];if(!p)return;const cx=x+18+col*(cw+8),h=hs[col],top=base-h;
        doc.setFillColor(idx===0?soft:'#ffffff');doc.roundedRect(cx,top,cw,h,9,9,'F');
        font(9,true,brand);doc.text(String(idx+1),cx+8,top+14);
        const ax=cx+cw/2,ay=top+(idx===0?32:28),r=idx===0?15:13;let pic=false;
        if(p.photo){try{doc.saveGraphicsState();doc.circle(ax,ay,r,null);doc.clip();doc.discardPath();doc.addImage(p.photo,ax-r,ay-r,r*2,r*2);doc.restoreGraphicsState();pic=true}catch{try{doc.restoreGraphicsState()}catch{}}}
        if(!pic){doc.setFillColor(p.bg||tint);doc.circle(ax,ay,r,'F');font(idx===0?10:9,true,p.fg||brand);doc.text(p.ini,ax,ay+3.4,{align:'center'})}
        font(idx===0?11:10,true);doc.text(fit(p.name,cw-8),ax,ay+r+16,{align:'center'});font(9,false,MUTED);doc.text(euro(p.cents),ax,ay+r+30,{align:'center'})})};
    podium(L,'Strafenkönig',st.kings,'Noch keine Strafen in dieser Saison.','#e8e4f8');podium(L+pw+14,'Durstigster Spieler',st.drinkers,'Noch keine Getränke in dieser Saison.','#e1ecfb');
    // Top-Strafen und Verlauf pro Monat
    y+=ph+14;const bh=812-18-y;
    card(L,y,pw,bh);font(12,true);doc.text('Top-Strafen',L+18,y+22);
    if(!st.top.length){font(9,false,MUTED);doc.text('Noch keine Strafen in dieser Saison.',L+18,y+44)}
    else{const rowH=Math.min(30,(bh-38)/st.top.length),max=st.top[0].cents;st.top.forEach((t,i)=>{const ry=y+40+i*rowH,iw=pw-36;
      font(9,true);const q=t.qty+'×';doc.text(fit(t.k,iw-110),L+18,ry+4);const nw=doc.getTextWidth(fit(t.k,iw-110));font(8,false,MUTED);doc.text(q,L+18+nw+5,ry+4);
      font(9,true);doc.text(euro(t.cents),L+18+iw,ry+4,{align:'right'});
      doc.setFillColor('#ffffff');doc.roundedRect(L+18,ry+9,iw,5,2.5,2.5,'F');doc.setFillColor(PEN);doc.roundedRect(L+18,ry+9,Math.max(5,iw*t.cents/max),5,2.5,2.5,'F')})}
    const mx=L+pw+14;card(mx,y,pw,bh);font(12,true);doc.text('Verlauf pro Monat',mx+18,y+22);
    {let lx=mx+18;for(const [c,t] of [[PEN,'Strafen'],[DRK,'Getränke']]){doc.setFillColor(c);doc.roundedRect(lx,y+32,7,7,2,2,'F');font(8.5,false,MUTED);doc.text(t,lx+11,y+38.5);lx+=11+doc.getTextWidth(t)+14}}
    const ms=st.months,cTop=y+62,cBot=y+bh-26,cH=cBot-cTop,mmax=Math.max(1,...ms.map(m=>m.p+m.d)),slot=(pw-36)/Math.max(ms.length,1),barW=Math.min(22,slot*.62);
    doc.setDrawColor('#dcd9ea');doc.setLineWidth(.6);doc.line(mx+18,cBot,mx+pw-18,cBot);
    ms.forEach((m,i)=>{const cx=mx+18+slot*i+slot/2,x=cx-barW/2,hp=cH*m.p/mmax,hd=cH*m.d/mmax;
      if(hd>0){doc.setFillColor(DRK);doc.roundedRect(x,cBot-hd,barW,hd,2,2,'F');if(hp>0)doc.rect(x,cBot-hd,barW,Math.min(2,hd),'F')}
      if(hp>0){doc.setFillColor(PEN);doc.roundedRect(x,cBot-hd-hp,barW,hp,2,2,'F');if(hd>0)doc.rect(x,cBot-hd-Math.min(2,hp),barW,Math.min(2,hp),'F');else doc.rect(x,cBot-Math.min(2,hp),barW,Math.min(2,hp),'F')}
      else if(hd>0)doc.rect(x,cBot-Math.min(2,hd),barW,Math.min(2,hd),'F');
      if(m.p+m.d){font(6.5,true,MUTED);doc.text(Math.round((m.p+m.d)/100)+' €',cx,cBot-hd-hp-4,{align:'center'})}
      font(7.5,false,MUTED);doc.text(m.label,cx,cBot+11,{align:'center'})});
    font(7,false,MUTED);doc.text('teamtaler · '+title,L,822);doc.text('Seite 1',565,822,{align:'right'});
    const name='Saisonstatistik_'+st.season.replace('/','_')+'_'+safeName(data.meta.team)+'.pdf';
    if(mode==='file')return new File([doc.output('blob')],name,{type:'application/pdf'});
    if(mode==='open'){const w=window.open(doc.output('bloburl'),'_blank');if(!w)doc.save(name)}else doc.save(name);
  }

  // Strafenkatalog als PDF (A4, mit Logo)
  function catalogPdf(mode='download',opt={}){
    const brand=opt.brand||'#2a166f',zebra=opt.zebra||'#f4f3fb',logo=opt.logo||null;
    const act=data.catalog.filter(c=>c.active),{jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4'});
    const unit=c=>({'fix':'je Vorkommnis','Anzahl':'je Einheit','Getränke':'je Getränk'})[c.unit]||c.unit;
    doc.setProperties({title:'Strafenkatalog',author:data.meta.team});
    if(logo){try{const pr=doc.getImageProperties(logo),h=54,w=Math.min(80,pr.width*h/pr.height);doc.addImage(logo,pr.fileType||'PNG',565-w,26,w,h)}catch{}}
    doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(brand);doc.text(data.meta.team,30,40);
    doc.setFontSize(22);doc.setTextColor('#14122b');doc.text('Strafenkatalog',30,70);
    const s=data.meta.season||'';doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text((s?'Saison '+s.slice(0,4)+'/'+String(+s.slice(0,4)+1).slice(2)+' · ':'')+'Stand '+new Date().toLocaleDateString('de-DE'),30,88);
    const st={font:'helvetica',fontSize:10,cellPadding:{top:4,bottom:4,left:6,right:6},textColor:'#14122b',lineWidth:0};
    let y=108;
    for(const k of ['Strafen','Getränke']){
      const xs=act.filter(c=>(c.unit==='Getränke'?'Getränke':'Strafen')===k).sort((a,b)=>a.name.localeCompare(b.name,'de'));if(!xs.length)continue;
      doc.autoTable({startY:y,margin:{left:30,right:30,bottom:40},head:[[k,'Berechnung','Betrag']],body:xs.map(c=>[c.name+(c.note?'\n'+c.note:''),unit(c),euro(c.cents)]),styles:st,
        headStyles:{fillColor:brand,textColor:'#ffffff',fontStyle:'bold'},alternateRowStyles:{fillColor:zebra},
        columnStyles:{1:{cellWidth:110,textColor:'#6a6884'},2:{cellWidth:80,halign:'right',fontStyle:'bold'}},didParseCell:d=>{if(d.section==='head'&&d.column.index===2)d.cell.styles.halign='right'}});
      y=doc.lastAutoTable.finalY+22;
    }
    if(data.meta.paypal){doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor('#6a6884');doc.text('Zahlen per PayPal: '+data.meta.paypal.replace(/^https?:\/\/(www\.)?/,''),30,Math.min(y+4,800))}
    const pages=doc.getNumberOfPages();
    for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFontSize(7);doc.setTextColor('#6a6884');doc.text('teamtaler · Strafenkatalog',30,822);doc.text('Seite '+i,565,822,{align:'right'})}
    const name='Strafenkatalog_'+safeName(data.meta.team)+'.pdf';
    if(mode==='file')return new File([doc.output('blob')],name,{type:'application/pdf'});
    if(mode==='open'){const w=window.open(doc.output('bloburl'),'_blank');if(!w)doc.save(name)}else doc.save(name);
  }

  // Getränke-Strichliste zum Ausdrucken (A4, mit Logo)
  // jsPDF erst laden, wenn ein PDF gebraucht wird (spart beim Start ~400 KB)
  let pdfP=null;
  const addScript=src=>new Promise((ok,bad)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>bad(Error('Die PDF-Funktion konnte nicht geladen werden. Bist du offline und die App wurde noch nie online geöffnet?'));document.head.append(s)});
  function pdfLib(){if(window.jspdf&&window.jspdf.jsPDF&&window.jspdf.jsPDF.API.autoTable)return Promise.resolve();return pdfP||(pdfP=addScript('vendor/jspdf.umd.min.js').then(()=>addScript('vendor/jspdf.plugin.autotable.min.js')).catch(e=>{pdfP=null;throw e}))}
  function tallyPdf(mode='download',opt={}){
    const brand=opt.brand||'#12304A',soft=opt.soft||'#e1e8f2',zebra=opt.zebra||'#f4f5fa',logo=opt.logo||null,drinks=(opt.drinks||[]).slice(0,3);
    const INK='#14122b',MUTED='#6a6884',L=30,W=535,{jsPDF}=window.jspdf;
    // Reihenfolge: die Durstigsten der Saison zuerst (kommt aus der App), sonst alphabetisch
    const rows=(opt.rows||data.players.filter(p=>p.active).sort((a,b)=>a.name.localeCompare(b.name,'de')).map(p=>({name:p.name,qty:0}))).map(r=>({...r,ini:r.ini||r.name.split(/\s+/).filter(Boolean).map(x=>x[0]).slice(0,2).join('').toUpperCase()}));
    const n=rows.length,anyQty=rows.some(r=>r.qty>0),cols=drinks.length?drinks:[{name:'Striche'}];
    const doc=new jsPDF({unit:'pt',format:'a4',orientation:'portrait'});doc.setProperties({title:'Getränke-Strichliste',author:data.meta.team});
    const alpha=(a,fn)=>{try{doc.setGState(new doc.GState({opacity:a}))}catch{}fn();try{doc.setGState(new doc.GState({opacity:1}))}catch{}};
    const font=(sz,b=false,c=INK)=>{doc.setFont('helvetica',b?'bold':'normal');doc.setFontSize(sz);doc.setTextColor(c)};
    const fit=(t,w)=>{t=String(t);if(doc.getTextWidth(t)<=w)return t;while(t.length>1&&doc.getTextWidth(t+'…')>w)t=t.slice(0,-1);return t+'…'};
    // Kopf wie bei der Saison-Statistik
    if(logo){try{const pr=doc.getImageProperties(logo),h=54,w=Math.min(80,pr.width*h/pr.height);doc.addImage(logo,pr.fileType||'PNG',565-w,26,w,h)}catch{}}
    font(11,true,brand);doc.text(data.meta.team,L,40);
    font(22,true);doc.text('Getränke-Strichliste',L,70);
    font(8,false,MUTED);doc.text((opt.season?'Saison '+opt.season+'  ·  ':'')+(anyQty?'Die Durstigsten der Saison stehen oben':'Alphabetisch sortiert')+'  ·  Stand '+new Date().toLocaleDateString('de-DE'),L,88);
    // Band: durstigster Spieler, Preise, Monat zum Eintragen
    let y=102;const hh=58;doc.setFillColor(brand);doc.roundedRect(L,y,W,hh,14,14,'F');
    try{doc.saveGraphicsState();doc.roundedRect(L,y,W,hh,14,14,null);doc.clip();doc.discardPath();alpha(.07,()=>{doc.setFillColor('#ffffff');doc.circle(L+W-60,y-10,90,'F')});doc.restoreGraphicsState()}catch{}
    // Preis-Chips rechts zuerst, damit der Name links nie hineinläuft
    let cx=L+W-16;for(const d of drinks.slice().reverse()){const t1=d.name,t2=euro(d.cents);font(9,true);const w1=doc.getTextWidth(t1);font(9,false);const w2=doc.getTextWidth(t2),cw=w1+w2+28;cx-=cw;
      alpha(.14,()=>{doc.setFillColor('#ffffff');doc.roundedRect(cx,y+17,cw,24,8,8,'F')});font(9,true,'#ffffff');doc.text(t1,cx+11,y+32.5);font(9,false,'#ffffff');alpha(.8,()=>doc.text(t2,cx+17+w1,y+32.5));cx-=8}
    const top=rows[0],room=cx-(L+20)-12;font(8.5,false,'#ffffff');alpha(.78,()=>doc.text(anyQty?'Durstigster der Saison':'Prost!',L+20,y+22));
    if(anyQty){font(9,false);const qt=top.qty+' Getränke',qw=doc.getTextWidth(qt);font(15,true,'#ffffff');const nm=fit(top.name,room-qw-6);doc.text(nm,L+20,y+42);const nw=doc.getTextWidth(nm);font(9,false,'#ffffff');alpha(.78,()=>doc.text(qt,L+26+nw,y+42))}
    else{font(15,true,'#ffffff');doc.text(fit('Noch keine Getränke gebucht',room),L+20,y+42)}
    // Monat
    y+=hh+20;font(10,true);doc.text('Monat',L+2,y);doc.setDrawColor('#b9bdcc');doc.setLineWidth(.6);doc.line(L+40,y+2,L+220,y+2);
    font(8,false,MUTED);doc.text('Pro Getränk einen Strich. Am Monatsende in der App eintragen.',L+W,y,{align:'right'});
    // Liste: immer genau eine Seite, Zeilen wachsen/schrumpfen mit der Spielerzahl
    y+=12;const cardTop=y,cardBot=806,headH=24,pad=10,avail=cardBot-cardTop-headH-pad;
    const fitRows=Math.floor(avail/26),blanks=n+3<=fitRows?fitRows-n:n<=30?3:n<=45?2:0,R=n+blanks;
    const rowH=Math.min(30,avail/Math.max(1,R)),fs=Math.max(5,Math.min(10.5,rowH*.46)),gap=Math.max(1,Math.min(3,rowH*.12)),boxH=rowH-gap;
    const rad=Math.max(2.5,Math.min(9.5,boxH*.42)),rankW=Math.max(14,fs*2.1),avW=rad>=4.5?rad*2+8:0,qtyW=anyQty?Math.max(30,fs*4):0;
    font(fs,true);const maxName=Math.max(60,...rows.map(r=>doc.getTextWidth(r.name)));
    const x0=L+pad,inner=W-pad*2,nameW=Math.min(190,maxName+12),colsX=x0+rankW+avW+nameW+qtyW,colW=(x0+inner-colsX)/cols.length;
    doc.setFillColor(zebra);doc.roundedRect(L,cardTop,W,cardBot-cardTop,14,14,'F');
    font(8.5,true,MUTED);const hy=cardTop+headH/2+6;doc.text('Spieler',x0+rankW+avW,hy);if(anyQty)doc.text('Saison',colsX-6,hy,{align:'right'});
    cols.forEach((c,i)=>{font(8.5,true,brand);doc.text(fit(c.name,colW-8),colsX+colW*i+colW/2,hy,{align:'center'})});
    let ry=cardTop+headH+2;
    for(let i=0;i<R;i++,ry+=rowH){const r=rows[i],mid=ry+boxH/2;
      // Schreibfelder
      doc.setFillColor('#ffffff');cols.forEach((_,j)=>doc.roundedRect(colsX+colW*j+2,ry,colW-4,boxH,Math.min(6,boxH/2.5),Math.min(6,boxH/2.5),'F'));
      if(!r){doc.roundedRect(x0+rankW+avW,ry,nameW+qtyW-6,boxH,Math.min(6,boxH/2.5),Math.min(6,boxH/2.5),'F');continue}
      if(r.qty>0){if(i<3&&rad>=5){doc.setFillColor(brand);doc.circle(x0+rankW/2,mid,Math.min(rankW/2-1,rad*.85),'F');font(Math.max(5,fs*.8),true,'#ffffff')}else font(Math.max(5,fs*.8),true,i<3?brand:MUTED);doc.text(String(i+1),x0+rankW/2,mid+fs*.28,{align:'center'})}
      const ax=x0+rankW+rad+2;let pic=false;if(rad>=4.5){
      if(r.photo){try{doc.saveGraphicsState();doc.circle(ax,mid,rad,null);doc.clip();doc.discardPath();doc.addImage(r.photo,ax-rad,mid-rad,rad*2,rad*2);doc.restoreGraphicsState();pic=true}catch{try{doc.restoreGraphicsState()}catch{}}}
      if(!pic){doc.setFillColor(r.bg||soft);doc.circle(ax,mid,rad,'F');if(rad>=4.5){font(Math.max(4,rad*.85),true,r.fg||brand);doc.text(r.ini,ax,mid+rad*.3,{align:'center'})}}}
      font(fs,true);doc.text(fit(r.name,nameW-6),x0+rankW+avW,mid+fs*.35);
      if(anyQty){font(fs*.9,false,MUTED);doc.text(r.qty?String(r.qty):'–',colsX-6,mid+fs*.33,{align:'right'})}}
    font(7,false,MUTED);doc.text('teamtaler · Getränke-Strichliste',L,822);
    const name='Getraenke_Strichliste.pdf';
    if(mode==='open'){const w=window.open(doc.output('bloburl'),'_blank');if(!w)doc.save(name)}else doc.save(name);
  }

  // ---------- PIN-Sperre (nur Bildschirmsperre, keine Verschlüsselung) ----------
  const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
  async function hashPin(pin,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:150000,hash:'SHA-256'},k,256))}
  async function hasLock(){return !!(await get('lock'))}
  async function setLock(pin){
    if(pin==null){await putMany([['lock',null]]);return}
    if(!/^\d{4,8}$/.test(pin))throw Error('Die PIN muss aus 4 bis 8 Ziffern bestehen.');
    const salt=hex(crypto.getRandomValues(new Uint8Array(16)));await putMany([['lock',{salt,hash:await hashPin(pin,salt)}]]);
  }
  async function checkPin(pin){const l=await get('lock');if(!l)return true;return (await hashPin(String(pin),l.salt))===l.hash}

  return {safeName,pdfLib,statsPdf,tallyPdf,catalogPdf,debtorsPdf,cardPdf,teams,currentTeam,switchTeam,addTeam,removeTeam,demoBegin,demoFinish,demoEnd,cashbookPdf,seasonPdf,undo,canUndo,getSync,setSync,snapshot,applyRemote,getPrefs,setPrefs,hasLock,setLock,checkPin,load,mutate,view,exportBackup,readBackupFile,summarize,restore,backups,restoreLocal,csv,reportPdf,kitRows,sizeCounts,kitPdf,MONTHS};
})();
