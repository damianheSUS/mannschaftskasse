'use strict';
// Optionale Cloud-Synchronisation. Ohne Einschalten bleibt alles nur auf dem Gerät.
// Die Daten werden auf dem Gerät mit AES-GCM verschlüsselt, bevor sie hochgeladen werden.
// Der Server (Supabase) speichert nur unlesbaren Text. Schlüssel und Zugang stecken im Sync-Code.
const Sync=(()=>{
  // Standard-Server für alle Mannschaften (Supabase "Project URL" und "anon/publishable key").
  // Leer = jede Mannschaft trägt ihren eigenen Server in der Verwaltung ein.
  // Der Schlüssel ist ein öffentlicher "publishable key": Er erlaubt nur den Aufruf von mk_pull/mk_push.
  const DEFAULT_SERVER={url:'https://hhnlnnmwqntmaflanyle.supabase.co',key:'sb_publishable_QbZiSpAhzWVPfNu2Go3JBA_5ywehEXu'};
  const te=new TextEncoder(),td=new TextDecoder();
  let conf=null,keys=null,running=null,timer=null;

  // ---------- Hilfen ----------
  const b64=buf=>{const u=buf instanceof Uint8Array?buf:new Uint8Array(buf);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
  const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const b64url=s=>btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const unb64url=s=>decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/'))));
  const rand=n=>{const u=new Uint8Array(n);crypto.getRandomValues(u);return [...u].map(b=>b.toString(16).padStart(2,'0')).join('')};
  const sha=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',te.encode(s)));
  async function derive(secret){
    const token=[...await sha('auth:'+secret)].map(b=>b.toString(16).padStart(2,'0')).join('');
    const key=await crypto.subtle.importKey('raw',await sha('enc:'+secret),'AES-GCM',false,['encrypt','decrypt']);
    return {token,key};
  }
  async function gzip(bytes,mode){
    if(typeof CompressionStream==='undefined')return null;
    const s=new Blob([bytes]).stream().pipeThrough(mode==='d'?new DecompressionStream('gzip'):new CompressionStream('gzip'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  async function encrypt(obj){
    let bytes=te.encode(JSON.stringify(obj)),v='v1';
    const z=await gzip(bytes).catch(()=>null);if(z){bytes=z;v='v2'}
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},keys.key,bytes);
    return v+'.'+b64(iv)+'.'+b64(ct);
  }
  async function decrypt(str){
    const [v,iv,ct]=String(str).split('.');
    let bytes;try{bytes=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv)},keys.key,unb64(ct)))}catch{throw Error('Die Daten in der Cloud lassen sich mit diesem Sync-Code nicht entschlüsseln.')}
    if(v==='v2'){bytes=await gzip(bytes,'d');if(!bytes)throw Error('Dieser Browser kann die Cloud-Daten nicht entpacken. Bitte den Browser aktualisieren.')}
    return JSON.parse(td.decode(bytes));
  }
  async function rpc(fn,args,server=conf){
    const url=String(server.url||'').replace(/\/+$/,'');if(!/^https:\/\//.test(url))throw Error('Bitte eine gültige Server-Adresse (https://…supabase.co) eintragen.');
    const h={'Content-Type':'application/json',apikey:server.key};if(/^eyJ/.test(server.key))h.Authorization='Bearer '+server.key;
    let r;try{r=await fetch(url+'/rest/v1/rpc/'+fn,{method:'POST',headers:h,body:JSON.stringify(args),cache:'no-store'})}catch{throw Error('offline')}
    const t=await r.text();
    if(!r.ok){let m=t;try{const j=JSON.parse(t);m=j.message||j.msg||j.error||t}catch{}
      if(r.status===401||r.status===403&&!/forbidden/.test(m))throw Error('Der Server lehnt den Zugang ab. Bitte Adresse und Schlüssel prüfen.');
      if(/function .*mk_(pull|push)|Could not find the function/i.test(m))throw Error('Auf dem Server fehlt die Einrichtung (SQL-Skript ausführen).');
      throw Error(m||('Serverfehler '+r.status))}
    return t?JSON.parse(t):null;
  }
  const save=()=>Store.setSync(conf);

  // ---------- Öffentliche Funktionen ----------
  async function init(){conf=await Store.getSync();keys=conf?await derive(conf.secret):null;return !!conf}
  const enabled=()=>!!conf;
  const status=()=>conf?{last:conf.last||null,pending:(conf.pending||[]).length,error:conf.error||null,server:conf.url}:null;
  const defaultServer=()=>({...DEFAULT_SERVER});
  function code(){return 'MK1-'+b64url(JSON.stringify({u:conf.url,k:conf.key,i:conf.id,s:conf.secret}))}
  function parseCode(c){
    c=String(c||'').trim().replace(/\s+/g,'');const m=/MK1-([A-Za-z0-9_-]+)/.exec(c);if(!m)throw Error('Das ist kein gültiger Sync-Code.');
    let o;try{o=JSON.parse(unb64url(m[1]))}catch{throw Error('Der Sync-Code ist unvollständig. Bitte komplett kopieren.')}
    if(!o.u||!o.k||!/^[0-9a-f]{32}$/.test(o.i)||!/^[0-9a-f]{64}$/.test(o.s))throw Error('Der Sync-Code ist ungültig.');
    return {url:o.u,key:o.k,id:o.i,secret:o.s};
  }
  // Neue Cloud-Kasse mit den Daten dieses Geräts anlegen
  async function create(server){
    const c={url:String(server.url||'').trim(),key:String(server.key||'').trim(),id:rand(16),secret:rand(32),version:0,pending:[]};
    if(!c.key)throw Error('Bitte den Schlüssel (anon / publishable key) eintragen.');
    const k=await derive(c.secret),prev={conf,keys};conf=c;keys=k;
    try{conf.version=await rpc('mk_push',{p_id:c.id,p_token:k.token,p_data:await encrypt(await Store.snapshot()),p_expected:0});conf.last=new Date().toISOString();await save()}
    catch(e){conf=prev.conf;keys=prev.keys;throw e.message==='offline'?Error('Keine Verbindung zum Server.'):e}
  }
  // Mit bestehender Cloud-Kasse verbinden (ersetzt die Daten auf diesem Gerät)
  async function join(codeStr){
    const c=parseCode(codeStr),k=await derive(c.secret);
    let rows;try{rows=await rpc('mk_pull',{p_id:c.id,p_token:k.token},c)}catch(e){throw e.message==='offline'?Error('Keine Verbindung zum Server.'):e}
    const row=Array.isArray(rows)?rows[0]:rows;if(!row)throw Error('Zu diesem Sync-Code gibt es keine Daten (mehr).');
    const prev={conf,keys};keys=k;conf={...c,version:0,pending:[]};
    try{const snap=await decrypt(row.data);await Store.applyRemote(snap);conf.version=row.version;conf.last=new Date().toISOString();await save()}
    catch(e){conf=prev.conf;keys=prev.keys;throw e}
  }
  async function disable(){conf=null;keys=null;await Store.setSync(null)}
  // Änderung merken und bald hochladen
  function queue(op){if(!conf)return;conf.pending=[...(conf.pending||[]),op];save();try{document.dispatchEvent(new Event('mk-sync'))}catch{}clearTimeout(timer);timer=setTimeout(()=>flush().then(ch=>ch&&onChange&&onChange()).catch(()=>{}),400)}
  let onChange=null;const setOnChange=f=>{onChange=f};
  // Abgleich: neuere Cloud-Daten holen, eigene ausstehende Änderungen darauf anwenden, hochladen.
  async function flush(){
    if(!conf)return false;if(running)return running;
    running=(async()=>{let changed=false;
      try{
        for(let tries=0;tries<4;tries++){
          const rows=await rpc('mk_pull',{p_id:conf.id,p_token:keys.token});const row=Array.isArray(rows)?rows[0]:rows;
          if(!row)throw Error('Die Cloud-Kasse wurde nicht gefunden. Bitte die Synchronisation neu einrichten.');
          const ops=conf.pending||[];
          if(row.version>conf.version){
            if(!ops.some(o=>o.action==='__full')){
              await Store.applyRemote(await decrypt(row.data));
              for(const o of ops){try{if(o.action==='__prefs')await Store.setPrefs(o.data);else await Store.mutate(o.action,o.data)}catch{}}
              changed=true;
            }
            conf.version=row.version;
          }
          if(!ops.length){conf.error=null;conf.last=new Date().toISOString();await save();return changed}
          try{conf.version=await rpc('mk_push',{p_id:conf.id,p_token:keys.token,p_data:await encrypt(await Store.snapshot()),p_expected:conf.version});
            conf.pending=(conf.pending||[]).slice(ops.length);conf.error=null;conf.last=new Date().toISOString();await save();if(!conf.pending.length)return changed}
          catch(e){if(/conflict/.test(e.message))continue;throw e}
        }
        return changed;
      }catch(e){if(conf){conf.error=e.message==='offline'?'Keine Verbindung, wird später übertragen.':e.message;await save()}throw e}
      finally{running=null;try{document.dispatchEvent(new Event('mk-sync'))}catch{}}
    })();
    return running;
  }
  return {init,enabled,status,defaultServer,code,parseCode,create,join,disable,queue,flush,setOnChange};
})();
