'use strict';
// „Strafe melden“-Link: Mitspieler melden Strafen ohne App und ohne Sync-Code.
// Liste (Vornamen, Strafen) und Meldungen werden auf dem Gerät mit AES-GCM verschlüsselt.
// Der Schlüssel steckt nur im Link hinter dem #, der nie an den Server geschickt wird.
// Mit dem Link kann man nur melden und die Meldungen der letzten Stunden sehen. Bestätigen kann nur die Kasse.
const RL=(()=>{
  const SERVER={url:'https://hhnlnnmwqntmaflanyle.supabase.co',key:'sb_publishable_QbZiSpAhzWVPfNu2Go3JBA_5ywehEXu'};
  const te=new TextEncoder(),td=new TextDecoder();
  const hex=u=>[...u].map(b=>b.toString(16).padStart(2,'0')).join('');
  const unhex=h=>Uint8Array.from(h.match(/../g).map(x=>parseInt(x,16)));
  const rand=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
  const b64=u=>{let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
  const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const b64url=u=>b64(u).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const unb64url=s=>unb64(s.replace(/-/g,'+').replace(/_/g,'/'));
  const keyCache=new Map();
  async function keyOf(s){
    if(!keyCache.has(s))keyCache.set(s,crypto.subtle.digest('SHA-256',te.encode('rl:'+s)).then(h=>crypto.subtle.importKey('raw',h,'AES-GCM',false,['encrypt','decrypt'])));
    return keyCache.get(s);
  }
  async function enc(s,obj){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyOf(s),te.encode(JSON.stringify(obj)));return 'r1.'+b64(iv)+'.'+b64(new Uint8Array(ct))}
  async function dec(s,str){const [v,iv,ct]=String(str||'').split('.');if(v!=='r1')throw Error('bad');return JSON.parse(td.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv)},await keyOf(s),unb64(ct))))}
  async function rpc(fn,args){
    let r;try{r=await fetch(SERVER.url+'/rest/v1/rpc/'+fn,{method:'POST',headers:{'Content-Type':'application/json',apikey:SERVER.key},body:JSON.stringify(args),cache:'no-store'})}catch{throw Error('offline')}
    const t=await r.text();
    if(!r.ok){let m=t;try{const j=JSON.parse(t);m=j.message||t}catch{}
      if(/Could not find the function/i.test(m))throw Error('Der Server ist dafür noch nicht eingerichtet.');
      if(/too_many/.test(m))throw Error('Gerade wurden sehr viele Meldungen abgegeben. Bitte später noch einmal versuchen.');
      if(/not_found/.test(m))throw Error('Dieser Link ist nicht mehr gültig. Bitte beim Kassenwart nach dem neuen Link fragen.');
      throw Error(m||'Serverfehler '+r.status)}
    return t?JSON.parse(t):null;
  }
  // ---------- Kasse ----------
  // Kurzer Link (seit mk-v99): nur ein Geheimnis t (16 Zufallsbytes = 22 Zeichen) hinter dem #.
  // Daraus werden Server-Kennung und Schlüssel abgeleitet. Der Server bekommt nur die Kennung (Hash), nie t.
  const idOf=async t=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',te.encode('rlid:'+t)))).slice(0,32);
  async function newLink(){const t=b64url(crypto.getRandomValues(new Uint8Array(16)));return {id:await idOf(t),s:t,o:rand(32),t}}
  const base=()=>location.origin+location.pathname.replace(/[^/]*$/,'');
  const url=l=>l.t?base()+'m/#'+l.t:base()+'melden.html#'+l.id+'-'+b64url(unhex(l.s));
  async function publish(l,roster){await rpc('mk_rl_set',{p_id:l.id,p_owner:l.o,p_roster:await enc(l.s,roster)})}
  async function inbox(l){
    const rows=(await rpc('mk_rl_inbox',{p_id:l.id,p_owner:l.o}))||[],out=[];
    for(const r of rows){try{out.push({...await dec(l.s,r.data),rid:r.id,at:r.created_at})}catch{out.push({rid:r.id,at:r.created_at,bad:true})}}
    return out;
  }
  async function done(l,ids,status){return ((await rpc('mk_rl_done',{p_id:l.id,p_owner:l.o,p_ids:ids,p_status:status}))||[]).map(Number)}
  async function drop(l){await rpc('mk_rl_drop',{p_id:l.id,p_owner:l.o})}
  // ---------- Meldeseite ----------
  // Alter langer Link (Kennung-Schlüssel) oder kurzer Link (nur t). resolve() ergänzt beim kurzen Link die Kennung.
  function parse(hash){const h=String(hash||'').trim();let m=/^#?([0-9a-f]{32})-([A-Za-z0-9_-]{43})$/.exec(h);if(m){try{return {id:m[1],s:hex(unb64url(m[2]))}}catch{return null}}
    m=/^#?([A-Za-z0-9_-]{22})$/.exec(h);return m?{id:null,s:m[1],t:m[1]}:null}
  async function resolve(l){if(l&&l.t&&!l.id)l.id=await idOf(l.t);return l}
  async function open(l){
    const r=await rpc('mk_rl_open',{p_id:l.id});if(!r)throw Error('Dieser Link ist nicht mehr gültig. Bitte beim Kassenwart nach dem neuen Link fragen.');
    let roster;try{roster=await dec(l.s,r.roster)}catch{throw Error('Der Link ist unvollständig. Bitte den ganzen Link aus der Gruppe öffnen.')}
    const reports=[];for(const x of r.reports||[]){try{reports.push({...await dec(l.s,x.data),rid:x.id,status:x.status,at:x.at})}catch{}}
    return {roster,reports};
  }
  async function send(l,report){const undo=rand(16);const id=await rpc('mk_rl_send',{p_id:l.id,p_data:await enc(l.s,report),p_undo:undo});return {id:Number(id),undo}}
  async function undo(l,rid,tok){return !!(await rpc('mk_rl_undo',{p_id:l.id,p_rid:rid,p_undo:tok}))}
  return {newLink,url,publish,inbox,done,drop,parse,resolve,open,send,undo};
})();
