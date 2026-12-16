// Spielergebnis als Instagram-Grafik (Beitrag 1:1 oder Story 9:16).
// Zeichnet auf ein Canvas, damit das Bild auf jedem Gerät gleich aussieht und als PNG geteilt werden kann.
// Farben kommen immer aus dem Vereinslogo (Hauptfarbe, ein sehr dunkler Ton davon, Creme).
const MatchCard=(()=>{
  const CREAM='#F4F0E7',FONT='Inter',SKEW=-0.21;
  const hsl=(h,s,l)=>`hsl(${h} ${s}% ${l}%)`;
  const hsla=(h,s,l,a)=>`hsl(${h} ${s}% ${l}% / ${a})`;
  function palette(c){const h=c?.h??210,s=c?.s??60,l=c?.l??30;
    const S=Math.min(s,75),D=Math.min(s,55);
    return {h,p:hsl(h,S,Math.min(45,Math.max(30,l))),dark:hsl(h,D,10),darkA:a=>hsla(h,D,10,a),tint:hsl(h,30,90),cream:CREAM}}

  // ---------- Zeichenhilfen ----------
  const font=(size,weight)=>`${weight} ${size}px ${FONT}, system-ui, sans-serif`;
  function measure(x,s,size,weight,spacing){x.font=font(size,weight);let w=0;if(!spacing)return x.measureText(s).width;for(const ch of s)w+=x.measureText(ch).width+spacing*size;return w-spacing*size}
  // Text mit eigener Kursiv-Neigung und Laufweite (funktioniert in allen Browsern gleich)
  function text(x,s,px,py,o={}){
    const size=o.size||24,weight=o.weight||800,sp=o.spacing||0;s=String(s);
    if(o.caps)s=s.toUpperCase();
    let w=measure(x,s,size,weight,sp);
    if(o.max&&w>o.max){const k=o.max/w;return text(x,s,px,py,{...o,size:size*k,max:0})}
    const left=o.align==='center'?px-w/2:o.align==='right'?px-w:px;
    const draw=(dx,dy,color)=>{x.save();x.translate(left+dx,py+dy);if(o.italic)x.transform(1,0,SKEW,1,0,0);x.font=font(size,weight);x.fillStyle=color;x.globalAlpha=(o.alpha??1);x.textBaseline='alphabetic';
      if(!sp)x.fillText(s,0,0);else{let cx=0;for(const ch of s){x.fillText(ch,cx,0);cx+=x.measureText(ch).width+sp*size}}x.restore()};
    if(o.shadow)draw(o.shadow[0],o.shadow[1],o.shadow[2]);
    draw(0,0,o.color||'#000');
    return {w,size};
  }
  function rr(x,X,Y,W,H,r){r=Math.min(r,W/2,H/2);x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+W,Y,X+W,Y+H,r);x.arcTo(X+W,Y+H,X,Y+H,r);x.arcTo(X,Y+H,X,Y,r);x.arcTo(X,Y,X+W,Y,r);x.closePath()}
  function pill(x,s,px,py,o){// py = Oberkante
    const size=o.size,padX=o.padX??size*.8,padY=o.padY??size*.42,w=measure(x,o.caps?String(s).toUpperCase():s,size,o.weight||800,o.spacing||0)+padX*2+(o.italic?size*.1:0),h=size*1.05+padY*2;
    const left=o.align==='center'?px-w/2:px;
    rr(x,left,py,w,h,h/2);if(o.bg){x.fillStyle=o.bg;x.fill()}if(o.border){x.lineWidth=o.border[0];x.strokeStyle=o.border[1];x.stroke()}
    text(x,s,left+padX+(o.italic?size*.08:0),py+padY+size*.86,{...o,align:'left'});
    return {w,h};
  }
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
  // Bild so zuschneiden, dass es die Fläche füllt; fy = vertikaler Ausschnitt 0 (oben) bis 1 (unten)
  function cover(x,img,X,Y,W,H,fy=.5){const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height,k=Math.max(W/iw,H/ih),sw=W/k,sh=H/k;
    x.drawImage(img,(iw-sw)/2,(ih-sh)*fy,sw,sh,X,Y,W,H)}
  // Weichzeichnen durch Verkleinern und wieder Vergrößern (kein ctx.filter, das Safari nicht kann)
  function blurred(src,r){const w=src.width,h=src.height,k=Math.max(1,r/2.2);let cur=src;
    for(const f of [k,k*1.6]){const s=canvas(w/f,h/f),sx=s.getContext('2d');sx.imageSmoothingQuality='high';sx.drawImage(src,0,0,s.width,s.height);
      const b=canvas(w,h),bx=b.getContext('2d');bx.imageSmoothingQuality='high';bx.drawImage(s,0,0,w,h);cur=b}
    // zweiter Durchgang über das Ergebnis glättet Kanten
    const s=canvas(w/k,h/k),sx=s.getContext('2d');sx.imageSmoothingQuality='high';sx.drawImage(cur,0,0,s.width,s.height);
    const o=canvas(w,h),ox=o.getContext('2d');ox.imageSmoothingQuality='high';ox.drawImage(s,0,0,w,h);return o}
  // Logo ohne Kreis, mit dünnem cremefarbenem Rand entlang der Form (bleibt auf jeder Farbe sichtbar)
  function logo(x,img,cx,cy,size,o={}){
    if(!img)return;const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height,k=Math.min(size/iw,size/ih),w=iw*k,h=ih*k,ow=o.outline??Math.max(2.5,size/48);
    const pad=Math.ceil(ow+2),c=canvas(w+pad*2,h+pad*2),cx2=c.getContext('2d');cx2.drawImage(img,pad,pad,w,h);
    const sil=canvas(c.width,c.height),sx=sil.getContext('2d');sx.drawImage(c,0,0);sx.globalCompositeOperation='source-in';sx.fillStyle=o.color||CREAM;sx.fillRect(0,0,sil.width,sil.height);
    const st=canvas(c.width+ow*2,c.height+ow*2),stx=st.getContext('2d'),n=16;
    for(let i=0;i<n;i++){const a=i/n*Math.PI*2;stx.drawImage(sil,ow+Math.cos(a)*ow,ow+Math.sin(a)*ow)}stx.drawImage(c,ow,ow);
    const X=cx-st.width/2,Y=cy-st.height/2;
    x.save();if(o.shadow!==false){x.shadowColor='rgba(0,0,0,.22)';x.shadowBlur=size*.14;x.shadowOffsetY=size*.05}x.drawImage(st,X,Y);x.restore();
  }
  // Kein Gegnerlogo: Kreis mit Kürzel
  function initials(name){const w=String(name||'').replace(/[0-9]/g,' ').split(/\s+/).filter(Boolean);
    if(w.length<2)return (w[0]||'?').slice(0,3).toUpperCase();
    return w.map(s=>/^[A-ZÄÖÜ]{2,4}$/.test(s)?s:s[0]).join('').slice(0,3).toUpperCase()}
  const shortTeam=n=>{n=String(n||'');if(n.length<=14)return n;const w=n.split(/\s+/),last=w.at(-1);return w[0]+(w.length>1&&/^(I{1,3}|IV|V|VI|\d+|U\d+)$/.test(last)?' '+last:'')};
  function oppBadge(x,d,cx,cy,size,P){x.save();x.beginPath();x.arc(cx,cy,size*.46,0,Math.PI*2);x.fillStyle=P.dark;x.fill();x.lineWidth=Math.max(3,size/36);x.strokeStyle=CREAM;x.stroke();x.restore();
    text(x,initials(d.opp),cx,cy+size*.1,{size:size*.26,weight:900,color:CREAM,align:'center',italic:true,max:size*.7})}
  const teamLogo=(x,d,side,cx,cy,size,P,o)=>{const own=side==='own';if(own)return logo(x,d.logo,cx,cy,size,o);if(d.oppLogo)return logo(x,d.oppLogo,cx,cy,size,o);oppBadge(x,d,cx,cy,size,P)};

  // ---------- Daten aufbereiten ----------
  const WD=['SO','MO','DI','MI','DO','FR','SA'],WDL=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
  function prep(d){
    const dt=new Date((d.date||new Date().toISOString().slice(0,10))+'T12:00:00'),dd=String(dt.getDate()).padStart(2,'0'),mm=String(dt.getMonth()+1).padStart(2,'0'),yy=String(dt.getFullYear()).slice(2);
    const us=+d.us||0,them=+d.them||0,home=!d.away;
    const word=us>them?'Sieg':us<them?'Niederlage':'Remis';
    const ownGoals=(d.scorers||[]).map(s=>({n:s.n,m:s.m||''}));const oppGoals=(d.oppScorers||[]).map(s=>({n:s.n,m:s.m||''}));
    const L=home?{side:'own',name:d.team,goals:ownGoals,score:us}:{side:'opp',name:d.opp,goals:oppGoals,score:them};
    const R=home?{side:'opp',name:d.opp,goals:oppGoals,score:them}:{side:'own',name:d.team,goals:ownGoals,score:us};
    const comp=[d.comp,d.md?`${d.md}. Spieltag`:''].filter(Boolean).join(' · ');
    return {...d,us,them,word,L,R,score:`${L.score}:${R.score}`,dateShort:`${WD[dt.getDay()]} ${dd}.${mm}.${yy}`,dateLong:`${WDL[dt.getDay()]}, ${dd}.${mm}.${yy}`,comp,ownGoals,oppGoals,opp:d.opp||'Gegner',team:d.team||'Wir'};
  }
  const goalLine=gs=>gs.map(g=>g.n+(g.m?' '+g.m:'')).join(' · ');

  // ---------- Design „Trikot“: Creme, schräges Brustband, Ziffern mit versetztem Schatten ----------
  function trikot(x,W,H,d,P,story){
    x.fillStyle=P.cream;x.fillRect(0,0,W,H);
    const pt=story?200:58,M=56,lose=d.word==='Niederlage',band=lose?P.dark:P.p;
    text(x,d.team,M,pt+32,{size:25,weight:800,caps:true,spacing:.14,color:P.dark,max:W*.55});
    text(x,d.dateShort,W-M,pt+35,{size:38,weight:900,italic:true,color:P.dark,align:'right'});
    x.fillStyle=P.dark;x.fillRect(M,pt+46,W-2*M,4);x.fillRect(M,pt+58,W-2*M,2);
    const top=pt+(story?230:140),sc=story?330:290;
    text(x,['Endstand',d.comp?d.comp.split(' · ')[0]:''].filter(Boolean).join(' · '),W/2,top-18,{size:25,weight:800,caps:true,spacing:.14,color:P.p,align:'center',max:W-2*M});
    text(x,d.score,W/2,top+sc*.86,{size:sc,weight:900,italic:true,spacing:.02,color:P.dark,align:'center',shadow:[12,12,band],max:W-2*M});
    // Brustband: dick, dünn, Linie, um -7° gedreht
    const by=top+(story?430:330),thick=story?150:136,gh=thick+14+26+12+10,ang=-7*Math.PI/180;
    x.save();x.translate(W/2,by+gh/2);x.rotate(ang);x.fillStyle=band;
    x.fillRect(-W*.7,-gh/2,W*1.4,thick);x.fillRect(-W*.7,-gh/2+thick+14,W*1.4,26);x.fillStyle=P.dark;x.fillRect(-W*.7,-gh/2+thick+52,W*1.4,10);x.restore();
    // Wort im Band (schräg), Logos gerade
    const off=story?8:4,ls=story?170:150,gap=44,word=d.word.toUpperCase();let fs=story?107:95;
    const room=W-2*ls-2*gap-140;let tw=measure(x,word,fs,900,.04);if(tw>room){fs*=room/tw;tw=room}const tot=ls+gap+tw+gap+ls;
    // Mittelpunkt des Bands liegt bei by+gh/2; Wortzeile sitzt im dicken Streifen
    const bandC=[W/2,by+gh/2],rowOff=(off+thick/2)-gh/2;
    const pt2=u=>[bandC[0]+u*Math.cos(ang)-rowOff*Math.sin(ang),bandC[1]+u*Math.sin(ang)+rowOff*Math.cos(ang)];
    x.save();const c=pt2(0);x.translate(c[0],c[1]);x.rotate(ang);text(x,word,0,fs*.36,{size:fs,weight:900,italic:true,spacing:.04,color:CREAM,align:'center'});x.restore();
    const l1=pt2(-tot/2+ls/2),l2=pt2(tot/2-ls/2);
    teamLogo(x,d,d.L.side,l1[0],l1[1],ls,P);teamLogo(x,d,d.R.side,l2[0],l2[1],ls,P);
    // Torschützen unten
    const bottom=H-(story?190:52),rowS=story?37:35,lh=rowS*1.35;
    text(x,d.comp.includes('Spieltag')?d.comp.split(' · ').pop():'',M,bottom-4,{size:21,weight:700,color:P.dark,alpha:.45});
    text(x,'teamtaler',W-M,bottom-4,{size:21,weight:700,color:P.dark,alpha:.45,align:'right'});
    const rows=Math.max(d.L.goals.length,d.R.goals.length,1),base=bottom-4-21-26-(rows-1)*lh-6;
    const col=(side,X,align)=>{const own=side.side==='own';
      text(x,own?'Tore '+shortTeam(d.team):side.name,X,base-lh-2+rowS*.1,{size:21,weight:800,caps:true,spacing:.14,color:own?P.p:P.dark,alpha:own?1:.5,align,max:(W-2*M)/2-20});
      side.goals.forEach((g,i)=>{const y=base+i*lh;if(align==='left'){const r=text(x,g.n,X,y,{size:rowS,weight:800,italic:true,color:P.dark,alpha:own?1:.5});if(g.m)text(x,' '+g.m,X+r.w,y,{size:r.size,weight:800,italic:true,color:own?P.p:P.dark,alpha:own?1:.5})}
        else{let mw=g.m?measure(x,' '+g.m,rowS,800,0):0;if(g.m)text(x,' '+g.m,X,y,{size:rowS,weight:800,italic:true,color:own?P.p:P.dark,alpha:own?1:.5,align:'right'});text(x,g.n,X-mw,y,{size:rowS,weight:800,italic:true,color:P.dark,alpha:own?1:.5,align:'right'})}});
      if(!side.goals.length)text(x,'–',X,base,{size:rowS,weight:800,italic:true,color:P.dark,alpha:.35,align})};
    col(d.L,M,'left');col(d.R,W-M,'right');
  }

  // Fotofläche (oder Vereinsfarben-Verlauf ohne Foto)
  const cache=new WeakMap();
  function photoLayer(W,H,d,P,blur){
    const key=[W,H,d.focus,blur,P.h].join('|'),own=d.photo&&(cache.get(d.photo)||cache.set(d.photo,new Map()).get(d.photo));
    if(own&&own.has(key))return own.get(key);
    const r=photoLayer2(W,H,d,P,blur);if(own){if(own.size>8)own.clear();own.set(key,r)}return r}
  function photoLayer2(W,H,d,P,blur){
    const c=canvas(W,H),x=c.getContext('2d');
    if(d.photo)cover(x,d.photo,0,0,W,H,d.focus??.5);
    else{const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,P.p);g.addColorStop(1,P.dark);x.fillStyle=g;x.fillRect(0,0,W,H);
      const r=x.createRadialGradient(W*.75,H*.2,10,W*.75,H*.2,W*.8);r.addColorStop(0,'rgba(255,255,255,.22)');r.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=r;x.fillRect(0,0,W,H)}
    return blur?blurred(c,blur):c;
  }

  // ---------- Design „Sammelbild“: Foto als Sammelkarte mit Rand und hartem Schatten ----------
  function sammel(x,W,H,d,P,story){
    x.fillStyle=P.cream;x.fillRect(0,0,W,H);
    x.save();x.translate(W/2,H/2);x.rotate(-7*Math.PI/180);x.fillStyle=P.tint;for(let y=-H;y<H;y+=52)x.fillRect(-W*1.5,y+46,W*3,6);x.restore();
    const cw=W-(story?110:300),ch=story?cw*1.2:740,L=(W-cw)/2,T=story?200:60,lose=d.word==='Niederlage',acc=lose?P.dark:P.p;
    rr(x,L+14,T+14,cw,ch,34);x.fillStyle=P.dark;x.fill();rr(x,L,T,cw,ch,34);x.fillStyle='#fff';x.fill();
    const iX=L+16,iY=T+16,iW=cw-32,iH=ch-32;
    x.save();rr(x,iX,iY,iW,iH,22);x.clip();
    x.drawImage(photoLayer(iW,iH,d,P,d.photo?6:0),iX,iY);
    const g=x.createLinearGradient(0,iY,0,iY+iH);g.addColorStop(.3,P.darkA(0));g.addColorStop(.92,P.dark);x.fillStyle=g;x.fillRect(iX,iY,iW,iH);
    x.globalCompositeOperation='color';x.globalAlpha=.35;x.fillStyle=P.p;x.fillRect(iX,iY,iW,iH);x.globalCompositeOperation='source-over';x.globalAlpha=1;
    const ls=110;teamLogo(x,d,d.L.side,iX+24+ls/2,iY+24+ls/2,ls,P);teamLogo(x,d,d.R.side,iX+iW-24-ls/2,iY+24+ls/2,ls,P);
    pill(x,d.word,iX+24+ls+14,iY+24+ls/2-22,{size:25,weight:800,caps:true,spacing:.14,italic:true,color:'#fff',bg:acc,padX:16,padY:8});
    const strip=story?70:60,ss=story?250:200;
    text(x,d.score,iX+iW/2,iY+iH-strip-(story?86:74)+ss*.0,{size:ss,weight:900,italic:true,spacing:.02,color:'#fff',align:'center',shadow:[10,10,acc],max:iW-60});
    x.fillStyle=acc;x.fillRect(iX,iY+iH-strip,iW,strip);
    text(x,d.dateShort,iX+26,iY+iH-strip/2+9,{size:24,weight:800,caps:true,spacing:.14,italic:true,color:'#fff'});
    text(x,'vs '+(d.L.side==='own'?d.opp:d.team),iX+iW-26,iY+iH-strip/2+8,{size:23,weight:800,color:'#fff',align:'right',max:iW*.55});
    x.restore();
    // Torschützen als Aufkleber
    const fs=story?34:31,gap=story?10:14,items=[...d.ownGoals.map(g=>({...g,own:1})),...d.oppGoals.map(g=>({...g,own:0}))];
    const widths=items.map(g=>measure(x,g.n+(g.m?' '+g.m:''),fs,800,0)+40+fs*.1),ph=fs*1.05+16+6,maxW=cw;
    const lines=[];let cur=[],cw2=0;widths.forEach((w,i)=>{if(cur.length&&cw2+gap+w>maxW){lines.push(cur);cur=[];cw2=0}cur.push(i);cw2+=(cur.length>1?gap:0)+w});if(cur.length)lines.push(cur);
    let y=T+ch+(story?50:44);
    lines.forEach(ln=>{const tw=ln.reduce((s,i)=>s+widths[i],0)+gap*(ln.length-1);let px=W/2-tw/2;
      ln.forEach(i=>{const g=items[i],w=widths[i];rr(x,px,y,w,ph,ph/2);if(g.own){x.fillStyle='#fff';x.fill();x.lineWidth=3;x.strokeStyle=P.dark;x.stroke()}else{x.lineWidth=3;x.strokeStyle=P.darkA(.18);x.stroke()}
        const r=text(x,g.n,px+20,y+8+3+fs*.86,{size:fs,weight:800,italic:true,color:P.dark,alpha:g.own?1:.6});if(g.m)text(x,' '+g.m,px+20+r.w,y+8+3+fs*.86,{size:fs,weight:800,italic:true,color:g.own?P.p:P.dark,alpha:g.own?1:.6});px+=w+gap});
      y+=ph+10});
    text(x,`${d.team} · teamtaler`,W/2,H-(story?185:22)-6,{size:21,weight:700,color:P.dark,alpha:.4,align:'center',max:W-112});
  }

  // ---------- Design „Tiefe“: Foto füllt alles, unscharf dort, wo Text steht ----------
  function tiefe(x,W,H,d,P,story){
    x.fillStyle=P.dark;x.fillRect(0,0,W,H);
    const sharp=photoLayer(W,H,d,P,0);x.drawImage(sharp,0,0);
    const [a,b]=story?[.24,.50]:[.22,.44];
    const zone=(src,stops)=>{const c=canvas(W,H),cx=c.getContext('2d');cx.drawImage(src,0,0);cx.globalCompositeOperation='destination-in';const g=cx.createLinearGradient(0,0,0,H);stops.forEach(([o,al])=>g.addColorStop(Math.min(1,Math.max(0,o)),`rgba(0,0,0,${al})`));cx.fillStyle=g;cx.fillRect(0,0,W,H);x.drawImage(c,0,0)};
    if(d.photo){zone(photoLayer(W,H,d,P,8),[[0,1],[a,1],[a+.06,0],[b-.06,0],[b,1],[1,1]]);zone(photoLayer(W,H,d,P,28),[[0,1],[a-.08,1],[a+.02,0],[b+.02,0],[b+.14,1],[1,1]])}
    const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,P.darkA(.85));g.addColorStop(a+.04,P.darkA(.25));g.addColorStop(a,P.darkA(0));g.addColorStop(b,P.darkA(0));g.addColorStop(Math.min(1,b+.16),P.darkA(.7));g.addColorStop(1,P.dark);x.fillStyle=g;x.fillRect(0,0,W,H);
    x.globalCompositeOperation='color';x.globalAlpha=.5;x.fillStyle=P.p;x.fillRect(0,0,W,H);x.globalCompositeOperation='source-over';x.globalAlpha=1;
    const M=56,pt=story?200:56,lose=d.word==='Niederlage';
    text(x,d.dateShort,M,pt+(story?47:43),{size:story?55:50,weight:900,italic:true,color:'#fff'});
    if(d.comp)text(x,d.comp,M,pt+(story?47:43)+34,{size:21,weight:800,caps:true,spacing:.14,color:'#fff',alpha:.7,max:W*.55});
    const ls=story?120:110;teamLogo(x,d,d.R.side,W-M-ls/2,pt+ls/2,ls,P);teamLogo(x,d,d.L.side,W-M-ls-14-ls/2,pt+ls/2,ls,P);
    // unterer Block von unten nach oben
    const bottom=H-(story?190:50),gs=story?34:31,gl=gs*1.45;
    let y=bottom-6;
    text(x,'teamtaler',W-M,y,{size:20,weight:700,color:'#fff',alpha:.45,align:'right'});
    const oppLine=goalLine(d.oppGoals),ownLine=goalLine(d.ownGoals);
    if(oppLine){text(x,(d.L.side==='own'?d.opp:d.opp)+': '+oppLine,M,y,{size:gs*.92,weight:700,italic:true,color:'#fff',alpha:.55,max:W-2*M-150});y-=gl}
    if(ownLine){let px=M;d.ownGoals.forEach((g2,i)=>{const r=text(x,(i?'  ·  ':'')+g2.n,px,y,{size:gs,weight:800,italic:true,color:'#fff'});px+=r.w;if(g2.m){const r2=text(x,' '+g2.m,px,y,{size:gs,weight:800,italic:true,color:'#fff',alpha:.65});px+=r2.w}});y-=gl}
    y-=gs+6;x.fillStyle='rgba(244,240,231,.85)';x.fillRect(M,y,W-2*M,3);y-=22;
    const ts=story?37:34,vs=d.L.name+'  ';let r1=text(x,d.L.name,M,y,{size:ts,weight:800,italic:true,color:'#fff',max:(W-2*M)*.55});
    let px=M+r1.w+ts*.3;const r2=text(x,'vs',px,y,{size:r1.size,weight:800,italic:true,color:'#fff',alpha:.5});px+=r2.w+ts*.3;text(x,d.R.name,px,y,{size:r1.size,weight:800,italic:true,color:'#fff',max:W-M-px});
    y-=ts+(story?18:12);
    const ss=story?300:250;text(x,d.score,M-4,y,{size:ss,weight:900,italic:true,spacing:.02,color:CREAM,shadow:[12,12,lose?P.dark:P.p]});
    pill(x,d.word,M,y-ss*.73-(story?30:24)-(27*1.05+20),{size:27,weight:800,caps:true,spacing:.14,italic:true,color:P.dark,bg:CREAM,padX:22,padY:10});
  }

  const DESIGNS={trikot,sammel,tiefe};
  async function ready(){try{await Promise.all([document.fonts.load(font(100,900)),document.fonts.load(font(100,800)),document.fonts.load(font(100,700))])}catch{}}
  // c = Ziel-Canvas, d = Eingaben; Story wird auf 864×1536 gestaltet und auf 1080×1920 hochgerechnet
  function render(c,d){
    const story=d.fmt==='story',W=story?864:1080,H=story?1536:1080,k=1080/W;
    c.width=1080;c.height=story?1920:1080;const x=c.getContext('2d');x.setTransform(k,0,0,k,0,0);x.imageSmoothingQuality='high';
    const P=palette(d.color),D=prep(d);(DESIGNS[d.design]||trikot)(x,W,H,D,P,story);x.setTransform(1,0,0,1,0,0);
  }
  return {render,ready,palette,initials};
})();
