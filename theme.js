'use strict';
// Farbpaletten (Pastell 2027) und eigenes Logo. Einstellungen liegen nur auf diesem Gerät.
const Theme=(()=>{
  // h = Grundton, h2 = zweiter Ton für den Verlauf, s = Sättigung der Akzentfarbe, l = Helligkeit der Akzentfarbe
  const PALETTES=[
    {key:'lavendel',name:'Lavendel',h:258,h2:318,s:52,l:56},
    {key:'salbei',name:'Salbei',h:140,h2:75,s:24,l:42},
    {key:'pfirsich',name:'Pfirsich',h:20,h2:42,s:58,l:52},
    {key:'himmel',name:'Himmel',h:212,h2:178,s:55,l:50},
    {key:'rose',name:'Rosé',h:340,h2:285,s:50,l:54},
    {key:'minze',name:'Minze',h:165,h2:100,s:45,l:38},
    {key:'sand',name:'Sand',h:36,h2:15,s:30,l:44},
    {key:'verein',name:'Vereinsblau',h:252,h2:240,s:67,l:26,bold:true}
  ];
  const DEFAULT='lavendel',DEFAULT_LOGO='icons/logo.png';
  let current={palette:DEFAULT,mode:'system',logo:null};
  const mq=window.matchMedia?.('(prefers-color-scheme: dark)');
  const hsl=(h,s,l)=>`hsl(${h} ${s}% ${l}%)`;
  function hex(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return '#'+[f(0),f(8),f(4)].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('')}
  function tokens(p,dark){
    const {h,h2,s,l}=p;
    if(dark)return {'--warn':'#f0a548','--warn-soft':'#2c2214','--ok':'#5fd39b','--danger':'#f07b6d','--danger-soft':'#2e1a18','--fine':'#2d2117','--fine-ink':'#f3a46b','--drink':'#17233a','--drink-ink':'#8db4f5','--in':'#16291f','--in-ink':'#6fdba5','--out':'#2e1a18','--out-ink':'#f07b6d','--shadow':'0 1px 2px rgba(0,0,0,.3)','--bg':hsl(h,18,7),'--surface':hsl(h,16,11),'--surface-2':hsl(h,15,14),'--ink':hsl(h,25,94),'--muted':hsl(h,10,66),'--line':hsl(h,14,20),
      '--brand':hsl(h,p.bold?70:72,p.bold?78:76),'--brand-ink':hsl(h,40,12),'--brand-soft':hsl(h,28,20),'--accent':hsl(h,72,80),'--accent-ink':hsl(h,40,12),
      '--hero-a':hsl(h,34,17),'--hero-b':hsl(h2,36,26),'--hero-ink':'#ffffff','--hero-glow':`hsla(${h2},80%,75%,.28)`,'--savebar':hsl(h,30,22),'--savebar-ink':'#ffffff'};
    if(p.bold)return {'--warn':'#b45309','--warn-soft':'#fdf3e2','--ok':'#1f7a4d','--danger':'#c0392b','--danger-soft':'#fbeceb','--fine':'#fff1e6','--fine-ink':'#c2560c','--drink':'#e8f1ff','--drink-ink':'#2b62c4','--in':'#e5f5ec','--in-ink':'#1f7a4d','--out':'#fdecea','--out-ink':'#c0392b','--shadow':'0 1px 2px rgba(16,24,20,.04),0 8px 24px rgba(16,24,20,.06)','--bg':hsl(h,30,97),'--surface':'#ffffff','--surface-2':hsl(h,30,98),'--ink':hsl(h,40,12),'--muted':hsl(h,10,46),'--line':hsl(h,25,91),
      '--brand':hsl(h,s,l),'--brand-ink':'#ffffff','--brand-soft':hsl(h,55,94),'--accent':'#ffffff','--accent-ink':hsl(h,s,l),
      '--hero-a':hsl(h,70,20),'--hero-b':hsl(h2,60,41),'--hero-ink':'#ffffff','--hero-glow':'rgba(140,170,255,.4)','--savebar':hsl(h,40,12),'--savebar-ink':'#ffffff'};
    return {'--warn':'#b45309','--warn-soft':'#fdf3e2','--ok':'#1f7a4d','--danger':'#c0392b','--danger-soft':'#fbeceb','--fine':'#fff1e6','--fine-ink':'#c2560c','--drink':'#e8f1ff','--drink-ink':'#2b62c4','--in':'#e5f5ec','--in-ink':'#1f7a4d','--out':'#fdecea','--out-ink':'#c0392b','--shadow':'0 1px 2px rgba(16,24,20,.04),0 8px 24px rgba(16,24,20,.06)','--bg':hsl(h,40,97),'--surface':'#ffffff','--surface-2':hsl(h,40,98),'--ink':hsl(h,35,13),'--muted':hsl(h,10,45),'--line':hsl(h,28,91),
      '--brand':hsl(h,s,l),'--brand-ink':'#ffffff','--brand-soft':hsl(h,62,94),'--accent':'#ffffff','--accent-ink':hsl(h,s,l-6),
      '--hero-a':hsl(h,78,88),'--hero-b':hsl(h2,74,90),'--hero-ink':hsl(h,45,16),'--hero-glow':'rgba(255,255,255,.7)','--savebar':hsl(h,35,14),'--savebar-ink':'#ffffff'};
  }
  const find=k=>PALETTES.find(p=>p.key===k)||PALETTES.find(p=>p.key===DEFAULT);
  const isDark=()=>current.mode==='dark'||(current.mode==='system'&&mq?.matches);
  function apply(){
    const p=find(current.palette),dark=isDark(),root=document.documentElement,t=tokens(p,dark);
    for(const [k,v] of Object.entries(t))root.style.setProperty(k,v);
    root.toggleAttribute('data-dark',dark);root.dataset.palette=p.key;root.style.colorScheme=dark?'dark':'light';
    root.style.setProperty('--logo-url',`url("${logoUrl()}")`);
    root.toggleAttribute('data-hero-light',!dark&&!p.bold);
    document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.setAttribute('content',t['--bg']));
    const fav=document.querySelector('link[rel="icon"]');if(fav)fav.href=current.logo||'icons/favicon.png';
    document.querySelectorAll('img.clublogo').forEach(i=>{i.src=logoUrl()});
  }
  const logoUrl=()=>current.logo||DEFAULT_LOGO;
  function cache(){try{localStorage.setItem('mk-theme',JSON.stringify({palette:current.palette,mode:current.mode}))}catch{}}
  // Sofort mit der zuletzt bekannten Palette starten (verhindert Aufblitzen), dann echte Einstellungen laden.
  try{const c=JSON.parse(localStorage.getItem('mk-theme')||'null');if(c)Object.assign(current,c)}catch{}
  apply();mq?.addEventListener?.('change',()=>current.mode==='system'&&apply());
  async function init(){try{const p=await Store.getPrefs();current={palette:p.palette||DEFAULT,mode:p.mode||'system',logo:p.logo||null};cache();apply()}catch{}}
  async function set(p){current={...current,...p};await Store.setPrefs({palette:current.palette,mode:current.mode,logo:current.logo});cache();apply()}
  async function readLogo(file){
    if(!file)throw Error('Bitte eine Bilddatei auswählen.');
    if(!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(file.type))throw Error('Bitte ein Bild im Format PNG, JPG, WEBP, GIF oder SVG wählen.');
    if(file.size>5e6)throw Error('Das Bild ist zu groß (höchstens 5 MB).');
    const url=URL.createObjectURL(file);
    try{
      const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(Error('Das Bild konnte nicht gelesen werden.'));i.src=url});
      const max=384,sc=Math.min(1,max/Math.max(img.naturalWidth||max,img.naturalHeight||max)),w=Math.max(1,Math.round((img.naturalWidth||max)*sc)),h=Math.max(1,Math.round((img.naturalHeight||max)*sc));
      const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);
      return c.toDataURL('image/png');
    }finally{URL.revokeObjectURL(url)}
  }
  // Farben für den PDF-Bericht (immer hell, damit er gut druckt)
  function pdfColors(){const p=find(current.palette);return {brand:hex(p.h,p.s,p.bold?p.l:Math.min(p.l,48)),soft:hex(p.h,55,90),zebra:hex(p.h,45,97)}}
  async function pdfLogo(){
    const src=logoUrl();if(src.startsWith('data:'))return src;
    try{const b=await (await fetch(src)).blob();return await new Promise(res=>{const f=new FileReader();f.onload=()=>res(f.result);f.readAsDataURL(b)})}catch{return null}
  }
  const swatch=(p,dark=false)=>{const t=tokens(p,dark);return `linear-gradient(135deg,${t['--hero-a']},${t['--hero-b']})`};
  return {PALETTES,init,set,get:()=>({...current}),apply,readLogo,logoUrl,pdfColors,pdfLogo,swatch,tokens,isDark};
})();
