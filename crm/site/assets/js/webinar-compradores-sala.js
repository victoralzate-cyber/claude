/* Generado por site/tools/importar_landings.py desde la página "primeros-compradores-webinar-sala" de GHL. */
(function(){
  // ===== Núcleo de embudos: idiomas (ES / EN / PT), animaciones y utilidades =====
  var I18N={"es": {"_err_name": "Escribe tu nombre", "_err_phone": "Escribe un teléfono válido de 10 dígitos", "_err_email": "Escribe un correo válido", "_err_goal": "Selecciona una opción", "_err_consent": "Debes aceptar los términos para continuar", "_tz": "(hora del Este)", "_ev_title": "Masterclass: Tu primera casa en USA · Tony Valdes", "_ev_details": "Clase gratis en vivo con Tony Valdes. Entra aquí:", "_k_title": "¡Tu lugar está reservado!", "_k_title_n": "¡{n}, tu lugar está reservado!", "_wa_avisos": "Hola Tony, me inscribí a la masterclass de primeros compradores ({d}). Quiero recibir los avisos por aquí.", "_share_w": "Me inscribí a una clase gratis con Tony Valdes sobre cómo comprar tu primera casa en USA ({d}). ¡Inscríbete conmigo!", "_live_nozoom": "El enlace de Zoom te llegó por correo y WhatsApp. Si no lo encuentras, pídelo aquí y te lo enviamos al instante.", "_wa_link": "Hola Tony, estoy listo para la masterclass. ¿Me envías el enlace de Zoom?", "_wa_ask": "Hola Tony, vi la masterclass de primeros compradores y tengo una pregunta:", "_title": "Sala de la masterclass | Tony Valdes Loans", "_desc": "Entra a la masterclass en vivo o mira la repetición."}, "en": {"t004": "<i></i>Free masterclass · Coming soon", "t005": "Your first home in the USA: <span class=\"gold-text\">how to buy even if you think you don't qualify</span>", "t006": "The room opens 10 minutes before we start. Save this page: the button to join will appear right here.", "t007": "days", "t008": "hours", "t009": "min", "t010": "sec", "t011": "Add to Google Calendar", "t012": "Apple / Outlook", "t013": "<i></i>We're live!", "t014": "The masterclass is starting", "t015": "Join the Zoom room now. Have paper and your questions ready: Tony answers them live.", "t016": "Join Zoom now", "t017": "Don't have the link? Ask here", "t018": "<i></i>Replay available", "t019": "Watch the full masterclass", "t020": "Missed it or want to watch it again? Here's the recording. At the end, take your next step.", "t021": "The replay will be available very soon", "t022": "We'll let you know by WhatsApp and email as soon as it's ready.", "t023": "After the class", "t024": "Your next step toward your keys", "t025": "Take the 60-second quiz", "t026": "Find out how close you are to your first home and get your personalized plan.", "t027": "Take my quiz", "t028": "Book your free review", "t029": "15 minutes with Tony to review your case and find out which programs you could qualify for.", "t030": "Book now", "t031": "Message Tony", "t032": "Still have a question from the class? Message him on WhatsApp and he'll answer personally.", "t033": "Message on WhatsApp", "t034": "The masterclass is educational. It is not a loan offer or a commitment to lend.", "t035": "Smart Loans. Yes, It's Possible!", "t038": "<strong>Tony Valdes, Mortgage Loan Officer, NMLS #1593970.</strong> Tony Valdes Loans operates with <strong>Loan Factory, Inc., NMLS #320841</strong>. <a href=\"https://www.nmlsconsumeraccess.org/\" rel=\"noopener\" target=\"_blank\">NMLS Consumer Access</a>.", "t039": "This is not an offer to lend or a commitment to lend. All loans are subject to credit approval, income verification, appraisal and underwriting. Programs, rates, terms and conditions are subject to change without notice and are not available in all states. Other restrictions may apply.", "t040": "The cases shown are real client examples. Individual results may vary. The information on this site is educational and does not constitute legal or tax advice; consult your accountant or attorney.", "t041": "© <span id=\"year\">2026</span> Tony Valdes Loans. All rights reserved. · <a href=\"/web/privacidad\">Privacy</a> · <a href=\"/web/terminos\">Terms</a>", "t042": "Tony Valdes Loans", "t043": "Tony Valdes Loans", "t044": "Idioma / Language / Idioma", "t045": "Instagram @tonyvaldesloans", "t046": "Facebook", "t047": "YouTube", "t049": "Message Tony on WhatsApp", "_err_name": "Please enter your name", "_err_phone": "Please enter a valid 10-digit phone number", "_err_email": "Please enter a valid email", "_err_goal": "Please select an option", "_err_consent": "You must accept the terms to continue", "_tz": "(Eastern Time)", "_ev_title": "Masterclass: Your first home in the USA · Tony Valdes", "_ev_details": "Free live class with Tony Valdes. Join here:", "_k_title": "Your spot is reserved!", "_k_title_n": "{n}, your spot is reserved!", "_wa_avisos": "Hi Tony, I signed up for the first-time buyer masterclass ({d}). I would like to get the reminders here.", "_share_w": "I signed up for a free class with Tony Valdes on how to buy your first home in the USA ({d}). Sign up with me!", "_live_nozoom": "The Zoom link was sent to your email and WhatsApp. If you cannot find it, ask here and we will send it right away.", "_wa_link": "Hi Tony, I am ready for the masterclass. Can you send me the Zoom link?", "_wa_ask": "Hi Tony, I watched the first-time buyer masterclass and I have a question:", "_title": "Masterclass room | Tony Valdes Loans", "_desc": "Join the live masterclass or watch the replay."}, "pt": {"t004": "<i></i>Masterclass grátis · Em breve", "t005": "Sua primeira casa nos EUA: <span class=\"gold-text\">como comprar mesmo achando que não se qualifica</span>", "t006": "A sala abre 10 minutos antes de começar. Salve esta página: o botão para entrar vai aparecer aqui mesmo.", "t007": "dias", "t008": "horas", "t009": "min", "t010": "seg", "t011": "Adicionar ao Google Calendar", "t012": "Apple / Outlook", "t013": "<i></i>Estamos ao vivo!", "t014": "A masterclass está começando", "t015": "Entre agora na sala do Zoom. Tenha papel e suas perguntas à mão: Tony responde ao vivo.", "t016": "Entrar no Zoom agora", "t017": "Não tem o link? Peça aqui", "t018": "<i></i>Reprise disponível", "t019": "Assista à masterclass completa", "t020": "Perdeu ou quer assistir de novo? Aqui está a gravação. No final, dê o seu próximo passo.", "t021": "A reprise estará disponível muito em breve", "t022": "Avisamos pelo WhatsApp e e-mail assim que estiver pronta.", "t023": "Depois da aula", "t024": "Seu próximo passo rumo às suas chaves", "t025": "Faça o teste de 60 segundos", "t026": "Descubra quão perto você está da sua primeira casa e receba seu plano personalizado.", "t027": "Fazer meu teste", "t028": "Agende sua revisão grátis", "t029": "15 minutos com o Tony para revisar seu caso e saber para quais programas você pode se qualificar.", "t030": "Agendar agora", "t031": "Escreva para o Tony", "t032": "Ficou alguma dúvida da aula? Escreva pelo WhatsApp e ele responde pessoalmente.", "t033": "Escrever pelo WhatsApp", "t034": "A masterclass é educativa. Não é uma oferta de empréstimo nem um compromisso de emprestar.", "t035": "Empréstimos Inteligentes. Sim, É Possível!", "t038": "<strong>Tony Valdes, Mortgage Loan Officer, NMLS #1593970.</strong> A Tony Valdes Loans opera com a <strong>Loan Factory, Inc., NMLS #320841</strong>. <a href=\"https://www.nmlsconsumeraccess.org/\" rel=\"noopener\" target=\"_blank\">NMLS Consumer Access</a>.", "t039": "Isto não é uma oferta de empréstimo nem um compromisso de emprestar. Todos os empréstimos estão sujeitos à aprovação de crédito, comprovação de renda, avaliação e análise (underwriting). Programas, taxas, termos e condições podem mudar sem aviso prévio e não estão disponíveis em todos os estados. Outras restrições podem se aplicar.", "t040": "Os casos apresentados são exemplos reais de clientes. Os resultados individuais podem variar. As informações deste site são educativas e não constituem assessoria jurídica ou fiscal; consulte seu contador ou advogado.", "t041": "© <span id=\"year\">2026</span> Tony Valdes Loans. Todos os direitos reservados. · <a href=\"/web/privacidad\">Privacidade</a> · <a href=\"/web/terminos\">Termos</a>", "t042": "Tony Valdes Loans", "t043": "Tony Valdes Loans", "t044": "Idioma / Language / Idioma", "t045": "Instagram @tonyvaldesloans", "t046": "Facebook", "t047": "YouTube", "t049": "Fale com o Tony no WhatsApp", "_err_name": "Digite seu nome", "_err_phone": "Digite um telefone válido de 10 dígitos", "_err_email": "Digite um e-mail válido", "_err_goal": "Selecione uma opção", "_err_consent": "Você precisa aceitar os termos para continuar", "_tz": "(horário do Leste dos EUA)", "_ev_title": "Masterclass: Sua primeira casa nos EUA · Tony Valdes", "_ev_details": "Aula grátis ao vivo com Tony Valdes. Entre aqui:", "_k_title": "Sua vaga está reservada!", "_k_title_n": "{n}, sua vaga está reservada!", "_wa_avisos": "Olá Tony, me inscrevi na masterclass de primeiros compradores ({d}). Quero receber os avisos por aqui.", "_share_w": "Me inscrevi em uma aula grátis com Tony Valdes sobre como comprar sua primeira casa nos EUA ({d}). Inscreva-se comigo!", "_live_nozoom": "O link do Zoom foi enviado para seu e-mail e WhatsApp. Se não encontrar, peça aqui e enviamos na hora.", "_wa_link": "Olá Tony, estou pronto para a masterclass. Pode me enviar o link do Zoom?", "_wa_ask": "Olá Tony, assisti à masterclass de primeiros compradores e tenho uma pergunta:", "_title": "Sala da masterclass | Tony Valdes Loans", "_desc": "Entre na masterclass ao vivo ou assista à reprise."}};
  var ORIG={};
  document.querySelectorAll('[data-i18n]').forEach(function(el){ORIG[el.getAttribute('data-i18n')]=el.innerHTML});
  document.querySelectorAll('[data-i18n-alt]').forEach(function(el){ORIG['alt:'+el.getAttribute('data-i18n-alt')]=el.getAttribute('alt')});
  document.querySelectorAll('[data-i18n-aria]').forEach(function(el){ORIG['aria:'+el.getAttribute('data-i18n-aria')]=el.getAttribute('aria-label')});
  var LANG='es';
  function T(k){return (I18N[LANG]&&I18N[LANG][k])||I18N.es[k]||''}
  function pick(k,orig){return LANG==='es'?orig:((I18N[LANG]&&I18N[LANG][k])||orig)}
  function setLang(l){
    if(!I18N[l]) l='es'; LANG=l;
    document.querySelectorAll('[data-i18n]').forEach(function(el){var k=el.getAttribute('data-i18n');el.innerHTML=pick(k,ORIG[k])});
    document.querySelectorAll('[data-i18n-alt]').forEach(function(el){var k=el.getAttribute('data-i18n-alt');el.setAttribute('alt',pick(k,ORIG['alt:'+k]))});
    document.querySelectorAll('[data-i18n-aria]').forEach(function(el){var k=el.getAttribute('data-i18n-aria');el.setAttribute('aria-label',pick(k,ORIG['aria:'+k]))});
    var root=document.getElementById('tvl')||document.documentElement; root.setAttribute('lang',l);
    if(!document.getElementById('tvl')){document.title=T('_title');var md=document.querySelector('meta[name="description"]');if(md)md.setAttribute('content',T('_desc'))}
    var y=document.getElementById('year'); if(y) y.textContent=new Date().getFullYear();
    document.querySelectorAll('.lang-switch button').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-lang')===l?'true':'false')});
    document.querySelectorAll('.err').forEach(function(e){e.textContent=''});
    document.querySelectorAll('.field.invalid').forEach(function(f){f.classList.remove('invalid')});
    if(window.tvlRecalc) window.tvlRecalc();
    try{localStorage.setItem('tvl-lang',l)}catch(e){}
  }
  document.querySelectorAll('.lang-switch button').forEach(function(b){b.addEventListener('click',function(){setLang(b.getAttribute('data-lang'))})});
  var QS=new URLSearchParams(location.search);
  function startLang(){
    var s='es';
    try{var q=QS.get('lang');var saved=localStorage.getItem('tvl-lang');s=(q&&I18N[q])?q:(saved&&I18N[saved]?saved:'es')}catch(e){}
    setLang(s);
  }
  function money(v){return '$'+Math.round(v).toLocaleString('en-US')}
  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  var y=document.getElementById('year'); if(y) y.textContent=new Date().getFullYear();
  var els=document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(entries){entries.forEach(function(en){if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target)}})},{threshold:.12});
    els.forEach(function(el,i){el.style.transitionDelay=(i%4)*80+'ms';io.observe(el)});
  } else { els.forEach(function(el){el.classList.add('in')}) }

  // ===== Evento: una sola fecha para las 3 páginas (se cambia en i18n.py → EVENT) =====
  var EV={"start": "", "tz": "America/New_York", "minutes": 60, "zoom": "", "replay": "", "whatsapp_group": ""};
  var START=new Date(EV.start), END=new Date(START.getTime()+(EV.minutes||60)*60000);
  var LOC={es:'es-US',en:'en-US',pt:'pt-BR'};
  var URLS={registro:'/web/webinar-compradores',confirmado:'/web/webinar-compradores-confirmado',sala:'/web/webinar-compradores-sala',test:'/web/test-compradores'};
  if(location.protocol==='file:'){URLS={registro:'1-registro.html',confirmado:'2-confirmado.html',sala:'3-sala.html',test:'../../primeros-compradores/revisar/1-test.html'}}
  var WT=TVLCRM.webinarToken('compradores'); if(WT) URLS.sala+='?t='+encodeURIComponent(WT);
  function abs(u){return location.protocol==='file:'?u:location.origin+u}
  function cap(s){return s.charAt(0).toUpperCase()+s.slice(1)}
  function evDate(){try{return cap(new Intl.DateTimeFormat(LOC[LANG],{weekday:'long',day:'numeric',month:'long',timeZone:EV.tz}).format(START))}catch(e){return START.toDateString()}}
  function evTime(){try{return new Intl.DateTimeFormat(LOC[LANG],{hour:'numeric',minute:'2-digit',timeZone:EV.tz}).format(START)+' '+T('_tz')}catch(e){return ''}}
  function fillEvent(){
    document.querySelectorAll('[data-ev="date"]').forEach(function(e){e.textContent=evDate()});
    document.querySelectorAll('[data-ev="time"]').forEach(function(e){e.textContent=evTime()});
  }
  // Estado del evento: antes / en vivo (abre 10 min antes, cierra 30 min después) / repetición
  function evMode(){
    var f=QS.get('modo'); if(f==='antes'||f==='vivo'||f==='repeticion') return f;
    var now=Date.now();
    if(now<START.getTime()-10*60000) return 'antes';
    if(now<END.getTime()+30*60000) return 'vivo';
    return 'repeticion';
  }
  function pad(n){return (n<10?'0':'')+n}
  function startCountdowns(){
    var cds=document.querySelectorAll('.cd');
    if(!cds.length) return;
    function tick(){
      var ms=Math.max(0,START.getTime()-Date.now()), s=Math.floor(ms/1000);
      var v={d:Math.floor(s/86400),h:Math.floor(s%86400/3600),m:Math.floor(s%3600/60),s:s%60};
      cds.forEach(function(cd){
        for(var k in v){var el=cd.querySelector('[data-cd="'+k+'"]'); if(el) el.textContent=pad(v[k])}
        cd.classList.toggle('done',ms===0);
      });
    }
    tick(); setInterval(tick,1000);
  }
  // Agregar al calendario
  function gfmt(d){return d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}
  function calDetails(){return T('_ev_details')+' '+abs(URLS.sala)}
  function gcalUrl(){
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(T('_ev_title'))+
      '&dates='+gfmt(START)+'/'+gfmt(END)+'&details='+encodeURIComponent(calDetails())+'&location='+encodeURIComponent(abs(URLS.sala));
  }
  function downloadIcs(){
    var ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tony Valdes Loans//Webinar//ES','BEGIN:VEVENT',
      'UID:webinar-'+gfmt(START)+'@tonyvaldesloans.com','DTSTAMP:'+gfmt(new Date()),'DTSTART:'+gfmt(START),'DTEND:'+gfmt(END),
      'SUMMARY:'+T('_ev_title'),'DESCRIPTION:'+calDetails(),'URL:'+abs(URLS.sala),
      'BEGIN:VALARM','TRIGGER:-PT30M','ACTION:DISPLAY','DESCRIPTION:'+T('_ev_title'),'END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
    var a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));
    a.download='webinar-tony-valdes.ics'; document.body.appendChild(a); a.click(); a.remove();
  }
  function bindCalendar(){
    document.querySelectorAll('[data-cal="google"]').forEach(function(a){a.href=gcalUrl()});
    document.querySelectorAll('[data-cal="ics"]').forEach(function(b){b.onclick=function(e){e.preventDefault();downloadIcs()}});
  }


  function videoEmbed(u){
    if(!u) return '';
    var m=u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|live\/|embed\/|shorts\/))([\w-]{11})/);
    if(m) return '<iframe src="https://www.youtube.com/embed/'+m[1]+'?rel=0" title="Masterclass" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>';
    var v=u.match(/vimeo\.com\/(\d+)/);
    if(v) return '<iframe src="https://player.vimeo.com/video/'+v[1]+'" title="Masterclass" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>';
    return '<video src="'+esc(u)+'" controls playsinline preload="metadata"></video>';
  }
  var mode=evMode();
  document.querySelectorAll('.mode').forEach(function(m){m.classList.toggle('on',m.getAttribute('data-mode')===mode)});
  if(mode==='repeticion'&&EV.replay) document.getElementById('screen').innerHTML=videoEmbed(EV.replay);
  var zb=document.getElementById('zoomBtn');
  if(EV.zoom){zb.href=EV.zoom}else{zb.style.display='none'}
  TVLCRM.webinarJoin('compradores',function(z){EV.zoom=z;zb.href=z;zb.style.display='';setLang(LANG)});

  function render(){
    fillEvent(); bindCalendar();
    if(!EV.zoom) document.getElementById('liveSub').textContent=T('_live_nozoom');
    document.getElementById('liveWa').href='https://wa.me/17708653002?text='+encodeURIComponent(T('_wa_link'));
    document.getElementById('waAsk').href='https://wa.me/17708653002?text='+encodeURIComponent(T('_wa_ask'));
    document.getElementById('testBtn').href=URLS.test+'?lang='+LANG;
  }
  window.tvlRecalc=render;
  startLang(); startCountdowns();
  // Si la página queda abierta, cambia sola de "antes" a "en vivo"
  setInterval(function(){if(evMode()!==mode&&!QS.get('modo'))location.reload()},30000);
})();
