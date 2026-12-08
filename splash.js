// Startbild in der zuletzt gewählten Farbe mit dem eigenen Logo (läuft vor allem anderen, ohne Wartezeit)
(function(){
  var el=document.getElementById('splash');if(!el)return;
  try{
    var s=JSON.parse(localStorage.getItem('mk-splash')||'null');
    if(s&&s.a&&s.b){el.style.setProperty('--splash-a',s.a);el.style.setProperty('--splash-b',s.b)}
    if(s&&s.logo){var i=el.querySelector('img');if(i)i.src=s.logo}
  }catch(e){}
  // Sicherheitsnetz: nie länger als 4 Sekunden stehen bleiben
  setTimeout(function(){el.classList.add('gone');setTimeout(function(){el.remove()},500)},4000);
})();
