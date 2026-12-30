'use strict';
// Farbpaletten (Pastell 2027) und eigenes Logo. Einstellungen liegen nur auf diesem Gerät.
const Theme=(()=>{
  // h = Grundton, h2 = zweiter Ton für den Verlauf, s = Sättigung der Akzentfarbe, l = Helligkeit der Akzentfarbe
  // Farbe aus der Farbtafel: Grundton übernehmen, Knopffarbe so dunkel halten, dass weiße Schrift lesbar bleibt.
  // f dämpft die Tönung von Hintergrund und Flächen bei Grau, Weiß und Schwarz.
  const hsl=(h,s,l)=>`hsl(${h} ${s}% ${l}%)`;
  const SHADES=[50,100,200,300,400,500,600,700,800,900];
  function hslOf(x){
    const n=parseInt(x,16),r=(n>>16)/255,g=(n>>8&255)/255,b=(n&255)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),c=mx-mn,L=(mx+mn)/2;
    let H=!c?0:mx===r?((g-b)/c)%6:mx===g?(b-r)/c+2:(r-g)/c+4;H=Math.round((H*60+360)%360);
    const lin=u=>u<=.04045?u/12.92:((u+.055)/1.055)**2.4,Y=.2126*lin(r)+.7152*lin(g)+.0722*lin(b);
    return {H,S:c?Math.round(c/(1-Math.abs(2*L-1))*100):0,L:L*100,C:c*100,Y};
  }
  // Jede Abstufung bekommt ihre eigene Kassenstand-Fläche aus genau dieser Farbe.
  // Weiße Schrift, wo sie gut lesbar ist (kräftige und dunkle Töne), sonst dunkle Schrift.
  // Knöpfe und Akzente nehmen die Farbe selbst (700–900) oder die 800er-Abstufung desselben Farbtons, damit weiße Schrift lesbar bleibt.
  function fromHex(key,name,x,hue,shade,ref){
    const o=hslOf(x),{H,S,L,C}=o,bold=1.05/(o.Y+.05)>=3,k=shade>=700?o:hslOf(ref),yellow=k.H>=40&&k.H<=175;
    const hero=bold?[hsl(H,S,Math.max(6,Math.round(L*0.72))),'#'+x]:[hsl(H,S,Math.min(98,Math.round(L+7))),'#'+x];
    // Dunkelmodus: dieselbe Farbe, aber gedämpft und dunkel (blasse Abstufungen fast neutral), immer weiße Schrift
    const Sd=Math.round(Math.min(S,C*1.6)),Ld=Math.min(L,38),heroDark=[hsl(H,Sd,Math.max(8,Math.round(Ld*0.55))),hsl(H,Sd,Math.round(Math.max(18,Ld)))];
    return {key,name,hue,hex:'#'+x,hero,heroDark,heroInk:bold?'#f5f5f5':hsl(H,Math.round(Math.min(60,S)),14),h:H,h2:H,s:Math.round(Math.min(80,k.S)),l:Math.round(Math.max(12,Math.min(k.L,yellow?34:42))),f:Math.min(1,C/18),bold};
  }
  const PALETTES=[
    {key:'teamtaler',name:'teamtaler',h:208,h2:198,s:61,l:18,bold:true},
    {key:'verein',name:'Vereinsfarbe',h:252,h2:240,s:67,l:26,bold:true},
    // Material-Farbtafel: 19 Farbtöne mit je 10 Abstufungen (50 hell bis 900 dunkel)
    ...[
    ['red','Rot','ffebee ffcdd2 ef9a9a e57373 ef5350 f44336 e53935 d32f2f c62828 b71c1c'],
    ['pink','Pink','fce4ec f8bbd0 f48fb1 f06292 ec407a e91e63 d81b60 c2185b ad1457 880e4f'],
    ['purple','Lila','f3e5f5 e1bee7 ce93d8 ba68c8 ab47bc 9c27b0 8e24aa 7b1fa2 6a1b9a 4a148c'],
    ['deep-purple','Dunkellila','ede7f6 d1c4e9 b39ddb 9575cd 7e57c2 673ab7 5e35b1 512da8 4527a0 311b92'],
    ['indigo','Indigo','e8eaf6 c5cae9 9fa8da 7986cb 5c6bc0 3f51b5 3949ab 303f9f 283593 1a237e'],
    ['blue','Blau','e3f2fd bbdefb 90caf9 64b5f6 42a5f5 2196f3 1e88e5 1976d2 1565c0 0d47a1'],
    ['light-blue','Hellblau','e1f5fe b3e5fc 81d4fa 4fc3f7 29b6f6 03a9f4 039be5 0288d1 0277bd 01579b'],
    ['cyan','Cyan','e0f7fa b2ebf2 80deea 4dd0e1 26c6da 00bcd4 00acc1 0097a7 00838f 006064'],
    ['teal','Petrol','e0f2f1 b2dfdb 80cbc4 4db6ac 26a69a 009688 00897b 00796b 00695c 004d40'],
    ['green','Grün','e8f5e9 c8e6c9 a5d6a7 81c784 66bb6a 4caf50 43a047 388e3c 2e7d32 1b5e20'],
    ['light-green','Hellgrün','f1f8e9 dcedc8 c5e1a5 aed581 9ccc65 8bc34a 7cb342 689f38 558b2f 33691e'],
    ['lime','Limette','f9fbe7 f0f4c3 e6ee9c dce775 d4e157 cddc39 c0ca33 afb42b 9e9d24 827717'],
    ['yellow','Gelb','fffde7 fff9c4 fff59d fff176 ffee58 ffeb3b fdd835 fbc02d f9a825 f57f17'],
    ['amber','Bernstein','fff8e1 ffecb3 ffe082 ffd54f ffca28 ffc107 ffb300 ffa000 ff8f00 ff6f00'],
    ['orange','Orange','fff3e0 ffe0b2 ffcc80 ffb74d ffa726 ff9800 fb8c00 f57c00 ef6c00 e65100'],
    ['deep-orange','Dunkelorange','fbe9e7 ffccbc ffab91 ff8a65 ff7043 ff5722 f4511e e64a19 d84315 bf360c'],
    ['brown','Braun','efebe9 d7ccc8 bcaaa4 a1887f 8d6e63 795548 6d4c41 5d4037 4e342e 3e2723'],
    ['grey','Grau','fafafa f5f5f5 eeeeee e0e0e0 bdbdbd 9e9e9e 757575 616161 424242 212121'],
    ['blue-grey','Blaugrau','eceff1 cfd8dc b0bec5 90a4ae 78909c 607d8b 546e7a 455a64 37474f 263238']
    ].flatMap(([k,n,x])=>x.split(' ').map((c,i)=>fromHex(k+'-'+SHADES[i],n+' '+SHADES[i],c,n,SHADES[i],x.split(' ')[8])))
  ];
  // Frühere Farben (Pastell und erste Farbtafel) zeigen auf die ähnlichste Material-Farbe, damit niemand plötzlich anders aussieht
  const OLD={'snow':'grey-50','floral-white':'grey-50','seashell':'grey-100','old-lace':'orange-50','beige':'brown-50','blanc':'brown-100','bon-jour':'grey-300','whisper':'grey-400','manatee':'grey-500','rain-cloud':'grey-700','dark':'grey-800','night':'grey-900','latte':'orange-50','desert-sand':'brown-100','champagne':'brown-200','gravel':'brown-200','coffee':'brown-900','truffle':'grey-900','venice':'green-50','mint':'green-100','mermaid':'teal-400','jade':'teal-500','paradiso':'cyan-800','teal':'cyan-900','oyster-bay':'teal-50','powder-blue':'cyan-100','baby-blue':'cyan-300','pacific':'cyan-600','vivid':'blue-grey-700','navy':'blue-grey-900','pattens-blue':'blue-grey-100','hawkes':'indigo-100','cornflower':'blue-200','bermuda-grey':'blue-grey-500','wedgewood':'blue-grey-600','catalina':'light-blue-900','provincial':'deep-orange-50','vanilla-ice':'brown-100','shady-lady':'grey-500','mamba':'grey-600','cosmic':'brown-600','grape':'pink-900','lilac':'deep-purple-100','london-hue':'grey-500','wistful':'indigo-200','studio':'deep-purple-300','flower':'blue-grey-700','scarlet-gum':'blue-grey-900','peppermint':'green-100','tasman':'grey-400','chartreuse':'lime-100','pine-glade':'light-green-200','bitter':'brown-300','highland':'green-200','milan':'yellow-200','brimstone':'yellow-300','lime':'lime-300','poison':'lime-300','pine':'green-300','emerald':'teal-900','vanilla':'amber-100','lemon':'amber-300','curry':'orange-200','apricot':'deep-orange-300','capri':'deep-orange-400','grenadier':'red-400','peach':'deep-orange-100','shilo':'deep-orange-100','poppy':'deep-orange-300','melon':'red-400','raspberry':'red-600','rose':'red-700','cupcake':'pink-100','bubblegum':'pink-200','strawberry':'pink-400','love-letter':'pink-500','jazzberry':'pink-800','wine':'pink-900','lavendel':'deep-purple-400','salbei':'teal-700','pfirsich':'deep-orange-300','himmel':'light-blue-800','minze':'teal-600','sand':'brown-400'};
  const DEFAULT='teamtaler',DEFAULT_LOGO='icons/logo.png',DEFAULT_LOGO_DARK='icons/logo-weiss.png';
  let current={palette:DEFAULT,mode:'system',logo:null};
  const mq=window.matchMedia?.('(prefers-color-scheme: dark)');
  function hex(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return '#'+[f(0),f(8),f(4)].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('')}
  function tokens(p,dark){
    const {h,h2,s,l}=p;
    const acc=p.acc?(dark?{'--acc':hsl(p.acc.h,Math.min(80,p.acc.s+5),Math.max(58,p.acc.l+12)),'--acc-ink':hsl(p.acc.h,40,12)}:{'--acc':hsl(p.acc.h,p.acc.s,p.acc.l),'--acc-ink':accInk(p.acc)}):{'--acc':'','--acc-ink':''};
    const t={...tokens0(p,dark),...acc};
    if(p.hero){const g=dark?p.heroDark:p.hero;t['--hero-a']=g[0];t['--hero-b']=g[1];t['--hero-ink']=dark?'#f5f5f5':p.heroInk;t['--hero-glow']=dark||p.bold?`hsla(${p.h},${Math.round(85*(p.f??1))}%,72%,.35)`:'rgba(255,255,255,.7)'}
    t['--hero-btn']=t['--hero-ink']==='#f5f5f5'?hsl(h,Math.round(Math.min(60,s)*(p.f??1)),18):'#f5f5f5';
    return t;
  }
  // Helle Akzente (Gelb, Hellgrün) bekommen dunkle Schrift, alle anderen weiße
  const accInk=a=>(a.l>=55||(a.h>=40&&a.h<=170&&a.l>=45))?'#222222':'#f5f5f5';
  // Weiß- und Schwarztöne: nie reines Weiß oder Schwarz, bei jeder Vereinsfarbe gleich
  const LIGHT={'--bg':'#ededed','--surface':'#faf9f6','--surface-2':'#ededed','--ink':'#222222','--muted':'#62666b','--line':'#e2e2e0'};
  const DARK={'--bg':'#121212','--surface':'#222222','--surface-2':'#2c2c2c','--ink':'#f5f5f5','--muted':'#a3a5a8','--line':'#383838'};
  function tokens0(p,dark){
    const {h,h2,s,l}=p,F=p.f??1,T=(hh,ss,ll)=>hsl(hh,Math.round(ss*F),ll);
    if(dark)return {'--warn':'#f0a548','--warn-soft':'#2c2214','--ok':'#5fd39b','--danger':'#f07b6d','--danger-soft':'#2e1a18','--fine':'#2d2117','--fine-ink':'#f3a46b','--drink':'#17233a','--drink-ink':'#8db4f5','--in':'#16291f','--in-ink':'#6fdba5','--out':'#2e1a18','--out-ink':'#f07b6d','--shadow':'0 1px 2px rgba(0,0,0,.3)',...DARK,
      '--brand':T(h,p.bold?70:72,p.bold?78:76),'--brand-ink':T(h,40,12),'--brand-soft':T(h,28,20),'--accent':T(h,72,80),'--accent-ink':T(h,40,12),
      '--hero-a':T(h,34,17),'--hero-b':T(h2,36,26),'--hero-ink':'#f5f5f5','--hero-glow':`hsla(${h2},${Math.round(80*F)}%,75%,.28)`,'--savebar':'#2c2c2c','--savebar-ink':'#f5f5f5'};
    if(p.bold)return {'--warn':'#b45309','--warn-soft':'#fdf3e2','--ok':'#1f7a4d','--danger':'#c0392b','--danger-soft':'#fbeceb','--fine':'#fff1e6','--fine-ink':'#c2560c','--drink':'#e8f1ff','--drink-ink':'#2b62c4','--in':'#e5f5ec','--in-ink':'#1f7a4d','--out':'#fdecea','--out-ink':'#c0392b','--shadow':'0 1px 2px rgba(16,24,20,.04),0 8px 24px rgba(16,24,20,.06)',...LIGHT,
      '--brand':hsl(h,s,l),'--brand-ink':'#f5f5f5','--brand-soft':T(h,55,94),'--accent':'#faf9f6','--accent-ink':hsl(h,s,l),
      '--hero-a':T(h,70,20),'--hero-b':T(h2,60,41),'--hero-ink':'#f5f5f5','--hero-glow':'rgba(140,170,255,.4)','--savebar':'#222222','--savebar-ink':'#f5f5f5'};
    return {'--warn':'#b45309','--warn-soft':'#fdf3e2','--ok':'#1f7a4d','--danger':'#c0392b','--danger-soft':'#fbeceb','--fine':'#fff1e6','--fine-ink':'#c2560c','--drink':'#e8f1ff','--drink-ink':'#2b62c4','--in':'#e5f5ec','--in-ink':'#1f7a4d','--out':'#fdecea','--out-ink':'#c0392b','--shadow':'0 1px 2px rgba(16,24,20,.04),0 8px 24px rgba(16,24,20,.06)',...LIGHT,
      '--brand':hsl(h,s,l),'--brand-ink':'#f5f5f5','--brand-soft':T(h,62,94),'--accent':'#faf9f6','--accent-ink':hsl(h,s,l-6),
      '--hero-a':T(h,78,88),'--hero-b':T(h2,74,90),'--hero-ink':T(h,45,16),'--hero-glow':'rgba(255,255,255,.7)','--savebar':'#222222','--savebar-ink':'#f5f5f5'};
  }
  const find=k=>PALETTES.find(p=>p.key===(OLD[k]||k))||PALETTES.find(p=>p.key===DEFAULT);
  const isDark=()=>current.mode==='dark'||(current.mode==='system'&&mq?.matches);
  function apply(){
    const p=find(current.palette),dark=isDark(),root=document.documentElement,t=tokens(p,dark);
    for(const [k,v] of Object.entries(t))root.style.setProperty(k,v);
    root.toggleAttribute('data-dark',dark);root.toggleAttribute('data-default-logo',!current.logo);root.dataset.palette=p.key;root.style.colorScheme=dark?'dark':'light';
    root.style.setProperty('--logo-url',`url("${logoUrl()}")`);
    watermark(logoUrl());
    root.toggleAttribute('data-hero-light',!dark&&!p.bold);
    document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.setAttribute('content',t['--bg']));
    
    document.querySelectorAll('img.clublogo').forEach(i=>{i.src=logoUrl()});
    touchIcon();
  }
  let manifestUrl=null;
  // startHash: z. B. '#sync=…', damit iOS beim Hinzufügen zum Home-Bildschirm den Sync-Code mitnimmt
  let lastIcons=null,startHash='';
  function setStart(h){startHash=h||'';return setManifest(lastIcons)}
  async function setManifest(icons){
    lastIcons=icons;
    const link=document.querySelector('link[rel="manifest"]');if(!link)return;
    if(manifestUrl){URL.revokeObjectURL(manifestUrl);manifestUrl=null}
    if(!icons&&!startHash){link.href='manifest.webmanifest';return}
    try{const base=await (await fetch('manifest.webmanifest')).json(),root=new URL('./',location.href).href;
      const m={...base,id:root,start_url:root+startHash,scope:root,icons:icons||base.icons.map(i=>({...i,src:new URL(i.src,root).href}))};
      manifestUrl=URL.createObjectURL(new Blob([JSON.stringify(m)],{type:'application/manifest+json'}));link.href=manifestUrl}catch{}
  }
  // App-Symbol (Home-Bildschirm, installierte Desktop-App, Browser-Tab) ist immer das teamtaler-Logo, auch mit eigenem Vereinslogo
  function touchIcon(){
    const link=document.querySelector('link[rel="apple-touch-icon"]');if(link&&!/apple-touch-icon\.png$/.test(link.href))link.href='icons/apple-touch-icon.png';
    if(lastIcons)setManifest(null);
  }
  // Standardlogo: im Dunkelmodus weiß ohne Hintergrund. PDF und Farbermittlung nutzen immer die helle Fassung.
  const baseLogo=()=>current.logo||DEFAULT_LOGO;
  const logoUrl=()=>current.logo||(isDark()?DEFAULT_LOGO_DARK:DEFAULT_LOGO);
  // Wasserzeichen für die Hero-Flächen: Hintergrund (weiß oder transparent) wird ausgeschnitten,
  // damit die Silhouette die Form des Logos zeigt und kein Rechteck.
  const markCache=new Map();let markFor='';
  async function watermark(src){
    if(markFor===src)return;markFor=src;const root=document.documentElement;
    try{let url=markCache.get(src);if(!url){url=await makeMark(src);markCache.set(src,url)}
      if(markFor===src)root.style.setProperty('--logo-mark',`url("${url}")`)}
    catch{if(markFor===src)root.style.removeProperty('--logo-mark')}
  }
  async function makeMark(src){
    const img=await new Promise((ok,bad)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=bad;i.src=src});
    const M=300,k=Math.min(1,M/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(img.naturalWidth*k));c.height=Math.max(1,Math.round(img.naturalHeight*k));
    const x=c.getContext('2d');x.drawImage(img,0,0,c.width,c.height);
    // Weiße Flächen werden durchsichtig, auch innen (Schrift, Ball). So sieht ein Logo mit weißem Hintergrund aus wie eines mit transparentem.
    // gilt für weißen und für transparenten Hintergrund (dann oft mit weißen Innenflächen)
    cutout(c);const im=x.getImageData(0,0,c.width,c.height),d=im.data,orig=new Uint8ClampedArray(d);let left=0,total=0;
    for(let q=0;q<d.length;q+=4){if(d[q+3]>40)total++;const m=Math.min(d[q],d[q+1],d[q+2]);if(m>=225)d[q+3]=0;else if(m>195)d[q+3]=Math.round(d[q+3]*(225-m)/30);if(d[q+3]>40)left++}
    // ein komplett weißes Logo nicht verschwinden lassen
    if(left>total*0.08)x.putImageData(im,0,0);else{x.putImageData(new ImageData(orig,c.width,c.height),0,0)}
    return c.toDataURL('image/png');
  }
  // Vereinsfarbe = Hauptfarbe des Logos
  function setClubColor(c){const v=PALETTES.find(p=>p.key==='verein');if(!c)return;v.h=c.h;v.h2=(c.h+348)%360;v.s=c.s;v.l=c.l;v.acc=c.acc||null}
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
    const main={h:Math.round(b.h/b.w),s:Math.round(Math.min(78,Math.max(40,b.s/b.w*100))),l:Math.round(Math.min(42,Math.max(22,b.l/b.w*100)))};
    // Zweite Farbe nur, wenn sie deutlich vorkommt und sich klar vom Hauptton unterscheidet (Weiß, Schwarz, Grau zählen nicht)
    const dist=(a,c)=>{const x=Math.abs(a-c)%360;return Math.min(x,360-x)};let sec=null;
    for(let i=0;i<36;i++){const w=bins[i].w+bins[(i+1)%36].w*0.5+bins[(i+35)%36].w*0.5;if(!bins[i].w)continue;const hh=bins[i].h/bins[i].w;
      if(dist(hh,main.h)<50||w<best.w*0.22)continue;if(!sec||w>sec.w)sec={w,i}}
    if(sec){const c=bins[sec.i];main.acc={h:Math.round(c.h/c.w),s:Math.round(Math.min(90,Math.max(55,c.s/c.w*100))),l:Math.round(Math.min(58,Math.max(40,c.l/c.w*100)))}}
    return main;
  }
  async function refreshClubColor(){try{const c=await logoColor(baseLogo());setClubColor(c);try{localStorage.setItem('mk-club',JSON.stringify(c))}catch{}apply()}catch{}}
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
  function pdfColors(){const p=find(current.palette),F=p.f??1;return {brand:hex(p.h,p.s,p.bold?p.l:Math.min(p.l,48)),soft:hex(p.h,Math.round(55*F),90),zebra:hex(p.h,Math.round(45*F),97)}}
  async function pdfLogo(){
    const src=baseLogo();if(src.startsWith('data:'))return src;
    try{const b=await (await fetch(src)).blob();return await new Promise(res=>{const f=new FileReader();f.onload=()=>res(f.result);f.readAsDataURL(b)})}catch{return null}
  }
  const swatch=(p,dark=false)=>{if(p.hex)return p.hex;const t=tokens(p,dark);return `linear-gradient(135deg,${t['--hero-a']},${t['--hero-b']})`};
  return {PALETTES,find,cutout,init,set,get:()=>({...current}),apply,readLogo,logoUrl,pdfColors,pdfLogo,swatch,tokens,isDark,setStart};
})();
