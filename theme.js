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
    {key:'verein',name:'Vereinsfarbe',h:252,h2:240,s:67,l:26,bold:true}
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
    relief(logoUrl(),dark||!!p.bold);
    root.toggleAttribute('data-hero-light',!dark&&!p.bold);
    document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.setAttribute('content',t['--bg']));
    const fav=document.querySelector('link[rel="icon"]');if(fav)fav.href=current.logo||'icons/favicon.png';
    document.querySelectorAll('img.clublogo').forEach(i=>{i.src=logoUrl()});
    touchIcon();
  }
  // App-Symbol für „Zum Home-Bildschirm“ (iOS liest apple-touch-icon beim Hinzufügen aus)
  let iconFor=null;
  async function touchIcon(){
    const link=document.querySelector('link[rel="apple-touch-icon"]');if(!link)return;
    if(!current.logo){if(iconFor!==null){link.href='icons/apple-touch-icon.png';iconFor=null}return}
    if(iconFor===current.logo)return;const src=current.logo;iconFor=src;
    try{const img=await new Promise((ok,bad)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=bad;i.src=src});
      const S=180,pad=18,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d');
      x.fillStyle='#ffffff';x.fillRect(0,0,S,S);
      const k=Math.min((S-2*pad)/img.naturalWidth,(S-2*pad)/img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k;
      x.drawImage(img,(S-w)/2,(S-h)/2,w,h);if(iconFor===src)link.href=c.toDataURL('image/png')}
    catch{if(iconFor===src)iconFor=null}
  }
  const logoUrl=()=>current.logo||DEFAULT_LOGO;
  // Logo als Relief für die Hero-Flächen: Hintergrund (weiß oder transparent) wird entfernt,
  // die Form bleibt als Ton-in-Ton-Prägung mit Licht- und Schattenkante.
  const reliefCache=new Map();let reliefFor='';
  async function relief(src,dark){
    const key=(dark?'d':'l')+src;if(reliefFor===key)return;reliefFor=key;const root=document.documentElement;
    try{let url=reliefCache.get(key);
      if(!url){url=await makeRelief(src,dark);reliefCache.set(key,url)}
      if(reliefFor===key){root.style.setProperty('--logo-relief',`url("${url}")`);root.setAttribute('data-relief','')}}
    catch{if(reliefFor===key){root.removeAttribute('data-relief')}}
  }
  async function makeRelief(src,dark){
    const img=await new Promise((ok,bad)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=bad;i.src=src});
    const M=300,pad=10,k=Math.min((M-2*pad)/img.naturalWidth,(M-2*pad)/img.naturalHeight),w=Math.round(img.naturalWidth*k)+2*pad,h=Math.round(img.naturalHeight*k)+2*pad;
    const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
    x.drawImage(img,pad,pad,w-2*pad,h-2*pad);
    // weißen Rand entfernen: Rand-Füllung vom Bildrand aus (wie cutout, aber auch ohne weiße Ecken im Originalbild)
    const tmp=document.createElement('canvas');tmp.width=w-2*pad;tmp.height=h-2*pad;tmp.getContext('2d').drawImage(img,0,0,tmp.width,tmp.height);cutout(tmp);
    x.clearRect(0,0,w,h);x.drawImage(tmp,pad,pad);
    const d=x.getImageData(0,0,w,h).data,A=new Float32Array(w*h);
    for(let n=0;n<w*h;n++){const q=n*4,lum=(0.299*d[q]+0.587*d[q+1]+0.114*d[q+2])/255;A[n]=d[q+3]/255*(0.4+0.6*(1-lum))}
    // leicht weichzeichnen, damit die Kanten sauber wirken
    const B=new Float32Array(w*h);for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){let s=0;for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++)s+=A[(j+dj)*w+i+di];B[j*w+i]=s/9}
    const out=x.createImageData(w,h),o=out.data,D=2;
    const fill=dark?[255,255,255,.10]:[20,18,43,.07],hi=dark?.38:.75,sh=dark?.45:.22,shc=dark?[0,0,0]:[20,18,43];
    for(let j=D;j<h-D;j++)for(let i=D;i<w-D;i++){const n=j*w+i,e=B[n-D*w-D]-B[n+D*w+D];
      let r=fill[0],g=fill[1],b=fill[2],a=B[n]*fill[3];
      const lay=(cr,cg,cb,ca)=>{if(ca<=0)return;const na=ca+a*(1-ca);r=(cr*ca+r*a*(1-ca))/na;g=(cg*ca+g*a*(1-ca))/na;b=(cb*ca+b*a*(1-ca))/na;a=na};
      if(e>0)lay(255,255,255,Math.min(1,e*1.6)*hi);else if(e<0)lay(shc[0],shc[1],shc[2],Math.min(1,-e*1.6)*sh);
      const q=n*4;o[q]=r;o[q+1]=g;o[q+2]=b;o[q+3]=Math.round(a*255)}
    x.putImageData(out,0,0);return c.toDataURL('image/png');
  }
  // Vereinsfarbe = Hauptfarbe des Logos
  function setClubColor(c){const v=PALETTES.find(p=>p.key==='verein');if(!c)return;v.h=c.h;v.h2=(c.h+348)%360;v.s=c.s;v.l=c.l}
  async function logoColor(src){
    const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src});
    const N=64,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d');x.drawImage(img,0,0,N,N);
    const d=x.getImageData(0,0,N,N).data,bins=new Array(36).fill(0).map(()=>({w:0,h:0,s:0,l:0}));
    for(let k=0;k<d.length;k+=4){if(d[k+3]<128)continue;const r=d[k]/255,g=d[k+1]/255,b=d[k+2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,dl=mx-mn;
      if(dl<0.08||l>0.94||l<0.05)continue;const sat=dl/(1-Math.abs(2*l-1));if(sat<0.2)continue;
      let h=mx===r?((g-b)/dl)%6:mx===g?(b-r)/dl+2:(r-g)/dl+4;h=(h*60+360)%360;const w=sat,bin=bins[Math.floor(h/10)%36];
      bin.w+=w;bin.h+=h*w;bin.s+=sat*w;bin.l+=l*w}
    let best=null;for(let i=0;i<36;i++){const w=bins[i].w+bins[(i+1)%36].w*0.5+bins[(i+35)%36].w*0.5;if(!best||w>best.w)best={w,i}}
    const b=bins[best.i];if(!b.w)return {h:220,s:18,l:26};
    return {h:Math.round(b.h/b.w),s:Math.round(Math.min(78,Math.max(40,b.s/b.w*100))),l:Math.round(Math.min(42,Math.max(22,b.l/b.w*100)))};
  }
  async function refreshClubColor(){try{const c=await logoColor(logoUrl());setClubColor(c);try{localStorage.setItem('mk-club',JSON.stringify(c))}catch{}apply()}catch{}}
  try{setClubColor(JSON.parse(localStorage.getItem('mk-club')||'null'))}catch{}
  function cache(){try{localStorage.setItem('mk-theme',JSON.stringify({palette:current.palette,mode:current.mode}))}catch{}}
  // Sofort mit der zuletzt bekannten Palette starten (verhindert Aufblitzen), dann echte Einstellungen laden.
  try{const c=JSON.parse(localStorage.getItem('mk-theme')||'null');if(c)Object.assign(current,c)}catch{}
  apply();mq?.addEventListener?.('change',()=>current.mode==='system'&&apply());
  async function init(){try{const p=await Store.getPrefs();current={palette:p.palette||DEFAULT,mode:p.mode||'system',logo:p.logo||null};cache();apply();
    if(current.logo&&!p.logoFixed){try{const f=await fixLogo(current.logo);if(f)current.logo=f;await Store.setPrefs({logo:current.logo,logoFixed:1});apply()}catch{}}
    await refreshClubColor()}catch{}}
  async function set(p){const logoChanged='logo' in p&&p.logo!==current.logo;current={...current,...p};await Store.setPrefs({palette:current.palette,mode:current.mode,logo:current.logo});if(typeof Sync!=='undefined')Sync.queue({action:'__prefs',data:{palette:current.palette,mode:current.mode,logo:current.logo}});cache();apply();if(logoChanged)await refreshClubColor()}
  // Entfernt einen einfarbigen hellen Hintergrund (z. B. weißes JPG), damit das Logo überall sauber aussieht.
  function cutout(c){
    const w=c.width,h=c.height,x=c.getContext('2d'),im=x.getImageData(0,0,w,h),d=im.data,at=(i,j)=>(j*w+i)*4;
    const corners=[at(0,0),at(w-1,0),at(0,h-1),at(w-1,h-1)];
    if(!corners.every(k=>d[k+3]>200&&d[k]>190&&d[k+1]>190&&d[k+2]>190))return false;
    const br=corners.reduce((s,k)=>s+d[k],0)/4,bg=corners.reduce((s,k)=>s+d[k+1],0)/4,bb=corners.reduce((s,k)=>s+d[k+2],0)/4;
    const dist=k=>Math.max(Math.abs(d[k]-br),Math.abs(d[k+1]-bg),Math.abs(d[k+2]-bb));
    const seen=new Uint8Array(w*h),st=[];
    for(let i=0;i<w;i++){st.push(i,0,i,h-1)}for(let j=0;j<h;j++){st.push(0,j,w-1,j)}
    while(st.length){const j=st.pop(),i=st.pop();if(i<0||j<0||i>=w||j>=h)continue;const n=j*w+i;if(seen[n])continue;seen[n]=1;const k=n*4,dd=dist(k);
      if(dd<=60){d[k+3]=dd<=25?0:Math.round(d[k+3]*(dd-25)/35);if(dd<=25)st.push(i+1,j,i-1,j,i,j+1,i,j-1)}}
    x.putImageData(im,0,0);return true;
  }
  async function fixLogo(src){
    const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src});
    const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext('2d').drawImage(img,0,0);
    return cutout(c)?c.toDataURL('image/png'):null;
  }
  async function readLogo(file){
    if(!file)throw Error('Bitte eine Bilddatei auswählen.');
    if(!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(file.type))throw Error('Bitte ein Bild im Format PNG, JPG, WEBP, GIF oder SVG wählen.');
    if(file.size>5e6)throw Error('Das Bild ist zu groß (höchstens 5 MB).');
    const url=URL.createObjectURL(file);
    try{
      const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(Error('Das Bild konnte nicht gelesen werden.'));i.src=url});
      const max=384,sc=Math.min(1,max/Math.max(img.naturalWidth||max,img.naturalHeight||max)),w=Math.max(1,Math.round((img.naturalWidth||max)*sc)),h=Math.max(1,Math.round((img.naturalHeight||max)*sc));
      const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);cutout(c);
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
  return {PALETTES,cutout,init,set,get:()=>({...current}),apply,readLogo,logoUrl,pdfColors,pdfLogo,swatch,tokens,isDark};
})();
