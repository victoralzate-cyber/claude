/* Generado por site/tools/importar.py desde la página "privacidad". */
(function(){
  var root=document.getElementById('tvll'), L=['es','en','pt'];
  function setLang(l){
    if(L.indexOf(l)<0) l='es';
    root.setAttribute('data-lang',l); root.setAttribute('lang',l);
    root.querySelectorAll('.lang-switch button').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-lang')===l?'true':'false')});
    try{localStorage.setItem('tvl-lang',l)}catch(e){}
  }
  root.querySelectorAll('.lang-switch button').forEach(function(b){b.addEventListener('click',function(){setLang(b.getAttribute('data-lang'))})});
  var start='es';
  try{var q=new URLSearchParams(location.search).get('lang');var s=localStorage.getItem('tvl-lang');start=(q&&L.indexOf(q)>=0)?q:((s&&L.indexOf(s)>=0)?s:'es')}catch(e){}
  setLang(start);
})();
;
document.querySelectorAll('#tvll .lg-year').forEach(function(e){e.textContent=new Date().getFullYear()})
