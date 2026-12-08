// Feinschliff: flüssige Seitenwechsel (View Transitions), sanfte Zähler, leichte Haptik.
// Alles respektiert „Bewegung reduzieren“ und fällt ohne Unterstützung still auf sofortiges Umschalten zurück.
const Motion=(()=>{
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const calm=()=>reduce.matches;
  let running=null;
  document.documentElement.classList.add('boot');setTimeout(()=>document.documentElement.classList.remove('boot'),900);

  // Seitenwechsel: dir = forward (tiefer), back (zurück) oder fade (Tab-Wechsel)
  function go(fn,dir='fade'){
    if(api.skip||calm()||!document.startViewTransition||document.hidden){fn();return}
    if(running){try{running.skipTransition()}catch{}}
    const root=document.documentElement;root.dataset.nav=dir;
    try{
      running=document.startViewTransition(()=>{fn()});
      running.ready.catch(()=>{});running.finished.catch(()=>{}).finally(()=>{running=null;delete root.dataset.nav});
    }catch{delete root.dataset.nav;fn()}
  }

  // Beträge in den Kopfkarten sanft von ihrem letzten Wert aus hochzählen
  const last=new Map();
  const parse=t=>{const m=String(t).replace(/\./g,'').match(/(-?)(\d+),(\d{2})/);return m?(m[1]?-1:1)*(+m[2]*100+ +m[3]):null};
  // Wallet-Stil: Cent und Euro-Zeichen kleiner ("62" groß, ",00 €" klein)
  const fmtC=c=>typeof eur==='function'?eur(c):(c/100).toFixed(2);
  function paint(el,c){const s=fmtC(c),m=s.match(/^(.*?)(,\d{2}\s*€)$/);if(!m){el.textContent=s;return}el.textContent=m[1];const sp=document.createElement('span');sp.className='cents';sp.textContent=m[2];el.append(sp)}
  function counters(key){
    document.querySelectorAll('#content .hero-value').forEach((el,i)=>{
      const k=key+':'+i,to=parse(el.textContent);if(to==null)return;paint(el,to);
      const from=last.has(k)?last.get(k):(calm()?to:Math.round(to*.6));last.set(k,to);
      if(from===to||calm())return;
      const t0=performance.now(),dur=420,fmt=c=>typeof eur==='function'?eur(c):(c/100).toFixed(2);
      const step=now=>{if(!el.isConnected)return;const p=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-p,3);paint(el,Math.round(from+(to-from)*e));if(p<1)requestAnimationFrame(step)};
      paint(el,from);requestAnimationFrame(step);
    });
  }

  // Leichte Haptik: Android über vibrate, iPhone (Safari 18+) über einen versteckten Schalter
  let sw=null;
  function tap(strong=false){
    try{
      if(navigator.vibrate){navigator.vibrate(strong?[12,40,12]:10);return}
      if(!sw){const l=document.createElement('label');l.setAttribute('aria-hidden','true');l.style.cssText='position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden';l.innerHTML='<input type="checkbox" switch tabindex="-1">';document.body.append(l);sw=l}
      sw.click();
    }catch{}
  }
  const api={go,counters,tap,calm,skip:false};return api;
})();
