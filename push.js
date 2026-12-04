'use strict';
// Optionale Push-Benachrichtigungen (Erinnerungen für den Kassenwart, nur auf seinen eigenen Geräten).
// Die App berechnet die nächsten Erinnerungen selbst und legt sie auf dem Server ab.
// Der Server (Supabase) verschickt sie zur eingestellten Zeit. Kassendaten werden dabei nicht übertragen,
// nur Titel und Text der jeweiligen Erinnerung.
const Push=(()=>{
  const VAPID='BF_SEcRrkb9xRR3oxh5MWUt9-LJmknQI-2oiLSt547VBeeviJ7J9LxT3KQk6QVYdzNcF7lOfqZz3BvbaStQ4GlQ';
  const DEFAULTS={close:{on:true,day:1,time:'18:00'},open:{on:false,every:'week',weekday:1,time:'18:00'},backup:{on:true,days:30,time:'18:00'},bday:{on:true,when:'day',time:'09:00'},funds:{on:true,before:7,time:'18:00'},custom:[]};
  let conf=null;
  const server=()=>typeof Sync!=='undefined'?Sync.defaultServer():{url:'',key:''};
  const supported=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
  const isIOS=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const rand=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(b=>b.toString(16).padStart(2,'0')).join('');
  const key=s=>{const p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))};
  const merge=s=>{const o=JSON.parse(JSON.stringify(DEFAULTS));for(const k of Object.keys(o))if(s&&s[k]!=null)o[k]=Array.isArray(o[k])?s[k]:{...o[k],...s[k]};return o};
  async function load(){if(!conf){const c=await Store.getPush();conf=c?{...c,s:merge(c.s)}:{on:false,token:'',s:merge(null)}}return conf}
  async function save(){await Store.setPush(conf)}
  async function rpc(fn,args){const sv=server(),url=String(sv.url||'').replace(/\/+$/,'');if(!url)throw Error('Kein Server eingerichtet.');
    const h={'Content-Type':'application/json',apikey:sv.key};if(/^eyJ/.test(sv.key))h.Authorization='Bearer '+sv.key;
    let r;try{r=await fetch(url+'/rest/v1/rpc/'+fn,{method:'POST',headers:h,body:JSON.stringify(args),cache:'no-store'})}catch{throw Error('Keine Verbindung zum Server.')}
    const t=await r.text();if(!r.ok){if(/Could not find the function/i.test(t))throw Error('Auf dem Server fehlt noch die Einrichtung für Benachrichtigungen.');throw Error('Der Server meldet einen Fehler.')}
    try{return JSON.parse(t)}catch{return t}}
  async function subscription(create){const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();
    if(!sub&&create)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key(VAPID)});return sub}
  async function upload(items){const sub=await subscription(Notification.permission==='granted');if(!sub)throw Error('Benachrichtigungen sind auf diesem Gerät nicht erlaubt.');
    const j=sub.toJSON();return rpc('mk_push_sync',{p_token:conf.token,p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_items:items})}
  async function enable(items){
    if(!supported())throw Error('Dieser Browser unterstützt keine Benachrichtigungen.');
    if(isIOS()&&!standalone())throw Error('Auf dem iPhone gehen Benachrichtigungen nur in der App vom Home-Bildschirm.');
    const p=await Notification.requestPermission();if(p!=='granted')throw Error('Benachrichtigungen wurden nicht erlaubt. Du kannst sie in den Einstellungen des Geräts freigeben.');
    await load();if(!conf.token)conf.token=rand(24);await subscription(true);await upload(items);conf.on=true;conf.last=new Date().toISOString();conf.error='';await save()}
  async function disable(){await load();try{await rpc('mk_push_off',{p_token:conf.token})}catch{}try{const s=await subscription(false);if(s)await s.unsubscribe()}catch{}conf.on=false;await save()}
  async function refresh(items){await load();if(!conf.on)return;try{await upload(items);conf.last=new Date().toISOString();conf.error=''}catch(e){conf.error=e.message}await save()}
  // Sofort versenden, was fällig ist (für die Testnachricht)
  async function kick(){const sv=server(),url=String(sv.url||'').replace(/\/+$/,'');try{await fetch(url+'/functions/v1/mk-push-send',{method:'POST',headers:{apikey:sv.key},cache:'no-store'})}catch{}}
  async function settings(){return (await load()).s}
  async function setSettings(s){await load();conf.s=merge(s);await save()}
  return {supported,isIOS,standalone,load,enable,disable,refresh,kick,settings,setSettings,DEFAULTS};
})();
