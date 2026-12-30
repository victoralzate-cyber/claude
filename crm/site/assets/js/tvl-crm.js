/* Tony Valdes Loans · conexión de la página web con el CRM.
   - Guarda los parámetros UTM de la visita para saber qué campaña trajo al lead.
   - Cuenta una visita por página y sesión.
   - Envía los formularios al CRM y muestra un error claro si algo falla. */
(function () {
  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  var page = document.body.getAttribute('data-page') || 'web-inicio';
  var utm = {};
  try {
    var q = new URLSearchParams(location.search);
    utm = JSON.parse(sessionStorage.getItem('tvl-utm') || '{}');
    KEYS.forEach(function (k) { if (q.get(k)) utm[k] = q.get(k).slice(0, 80); });
    if (!utm.utm_source && document.referrer && document.referrer.indexOf(location.host) < 0) {
      var ref = document.referrer.match(/^https?:\/\/(?:www\.)?([^/]+)/);
      if (ref) utm.utm_source = ref[1];
    }
    sessionStorage.setItem('tvl-utm', JSON.stringify(utm));
    if (!sessionStorage.getItem('tvl-v-' + page)) {
      sessionStorage.setItem('tvl-v-' + page, '1');
      fetch('/api/public/funnel/' + page + '/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(function () {});
    }
  } catch (e) {}

  var MSG = {
    es: 'No pudimos enviar tu información. Inténtalo de nuevo o escríbenos por WhatsApp.',
    en: 'We could not send your information. Please try again or message us on WhatsApp.',
    pt: 'Não conseguimos enviar suas informações. Tente novamente ou fale conosco pelo WhatsApp.'
  };
  function lang() {
    var l = (document.documentElement.getAttribute('lang') || (document.getElementById('tvl') || {}).lang || 'es').slice(0, 2);
    return MSG[l] ? l : 'es';
  }
  // Language of the CRM tools section follows the page's language switch.
  function syncLang() { document.documentElement.setAttribute('data-tl', lang()); }
  syncLang();
  try { new MutationObserver(syncLang).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'], subtree: true }); } catch (e) {}

  // Each contact route has its own flow: calls, WhatsApp, email, booking and CRM tools are counted per page.
  function track(type) {
    var body = JSON.stringify({ page: page, type: type });
    try { if (navigator.sendBeacon && navigator.sendBeacon('/api/public/web-event', new Blob([body], { type: 'application/json' }))) return; } catch (e) {}
    fetch('/api/public/web-event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: true }).catch(function () {});
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var h = a.getAttribute('href') || '';
    var t = a.getAttribute('data-ev') || (h.indexOf('tel:') === 0 ? 'call' : h.indexOf('wa.me/') >= 0 ? 'whatsapp' : h.indexOf('mailto:') === 0 ? 'email' : h.indexOf('/agendar') === 0 ? 'booking' : h.indexOf('/apply') === 0 ? 'apply' : h.indexOf('/calculadora') === 0 ? 'calculator' : h.indexOf('/f/') === 0 ? 'program' : '');
    if (t) track(t);
  }, true);

  var BOOK = { es: '📅 Agenda tu cita ahora', en: '📅 Book your appointment now', pt: '📅 Agende sua consulta agora' };
  function offerBooking() {
    var box = document.getElementById('formSuccess');
    if (!box || box.querySelector('.tvlx-book')) return;
    var a = document.createElement('a');
    a.className = 'tvlx-book'; a.href = '/agendar?from=' + page; a.setAttribute('data-ev', 'booking'); a.textContent = BOOK[lang()];
    box.appendChild(a);
  }

  // ---------- configuration from the CRM: AI chat and analytics (only after cookie consent) ----------
  var CFG = {};
  fetch('/api/public/site-config').then(function (r) { return r.json(); }).then(function (c) {
    CFG = c || {};
    if (CFG.chat) chatWidget();
    if (CFG.pixel || CFG.ga4) consentBanner();
    var preview = /[?&]popup=preview\b/.test(location.search);
    if (preview) fetch('/api/site/popup', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && j.popup && j.popup.title.es) popup(Object.assign({}, j.popup, { pages: [], start: '', end: '', trigger: 'delay', delay: 0, frequency: 'always', preview: true, company: (CFG.popup || {}).company || j.company || '', goal_text: j.goals[j.popup.goal] })); }).catch(function () {});
    else if (CFG.popup) popup(CFG.popup);
  }).catch(function () {});

  var CK = {
    es: ['Usamos cookies para medir nuestras campañas y mejorar tu experiencia. Tú decides.', 'Aceptar', 'Solo necesarias', 'Privacidad'],
    en: ['We use cookies to measure our campaigns and improve your experience. Your choice.', 'Accept', 'Only necessary', 'Privacy'],
    pt: ['Usamos cookies para medir nossas campanhas e melhorar sua experiência. Você decide.', 'Aceitar', 'Só necessários', 'Privacidade']
  };
  function consentBanner() {
    var v = null; try { v = localStorage.getItem('tvl-cookies'); } catch (e) {}
    if (v === 'yes') return loadAnalytics();
    if (v === 'no') return;
    var t = CK[lang()];
    var b = document.createElement('div');
    b.className = 'tvlx-ck'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Cookies');
    b.innerHTML = '<p></p><div><a href="/web/privacidad"></a><button type="button" class="tvlx-ck-no"></button><button type="button" class="tvlx-ck-yes"></button></div>';
    b.querySelector('p').textContent = t[0]; b.querySelector('a').textContent = t[3];
    b.querySelector('.tvlx-ck-no').textContent = t[2]; b.querySelector('.tvlx-ck-yes').textContent = t[1];
    b.querySelector('.tvlx-ck-yes').onclick = function () { try { localStorage.setItem('tvl-cookies', 'yes'); } catch (e) {} b.remove(); loadAnalytics(); };
    b.querySelector('.tvlx-ck-no').onclick = function () { try { localStorage.setItem('tvl-cookies', 'no'); } catch (e) {} b.remove(); };
    document.body.appendChild(b);
  }
  var analytics = false;
  function addScript(src) { var s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); }
  function loadAnalytics() {
    if (analytics) return; analytics = true;
    if (CFG.pixel && !window.fbq) {
      var f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
      if (!window._fbq) window._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
      addScript('https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', CFG.pixel); window.fbq('track', 'PageView');
    }
    if (CFG.ga4 && !window.gtag) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      addScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(CFG.ga4));
      window.gtag('js', new Date()); window.gtag('config', CFG.ga4);
    }
  }
  function conversion(kind) {
    try { if (window.fbq) window.fbq('track', kind === 'chat' ? 'Contact' : 'Lead', { content_name: page }); } catch (e) {}
    try { if (window.gtag) window.gtag('event', 'generate_lead', { page_name: page, method: kind || 'form' }); } catch (e) {}
  }

  // ---------- pop-up (panel de la web → Pop-up) ----------
  var PT = {
    es: { close: 'Cerrar', name: 'Nombre completo', phone: 'Teléfono', email: 'Email (opcional)', send: 'Enviar', ok: '¡Listo! Te contactamos muy pronto.', need: 'Escribe tu nombre y teléfono, y acepta ser contactado.',
      consent: function (c) { return 'Acepto que ' + c + ' y sus representantes me contacten por llamada, mensaje de texto (SMS), WhatsApp y email, incluso con sistemas automáticos, al teléfono y correo que proporcioné. Mi consentimiento no es condición de compra. Pueden aplicar tarifas de mensajes y datos. Puedo responder STOP para dejar de recibir mensajes.'; } },
    en: { close: 'Close', name: 'Full name', phone: 'Phone', email: 'Email (optional)', send: 'Send', ok: 'Done! We will contact you very soon.', need: 'Enter your name and phone, and agree to be contacted.',
      consent: function (c) { return 'I agree that ' + c + ' and its representatives may contact me by call, text message (SMS), WhatsApp and email, including with automated systems, at the phone and email I provided. Consent is not a condition of purchase. Message and data rates may apply. I can reply STOP to opt out.'; } }
  };
  PT.pt = PT.es;
  function popup(P) {
    var key = 'tvl-pop-' + P.version;
    var pg = page.replace(/^web-/, '');
    if (P.pages && P.pages.length && P.pages.indexOf(pg) < 0) return;
    var d = new Date(), today = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    if ((P.start && today < P.start) || (P.end && today > P.end)) return;
    if (!P.preview) try {
      if (localStorage.getItem(key + '-done')) return;
      if (P.frequency === 'session' && sessionStorage.getItem(key)) return;
      if (P.frequency === 'days') { var last = Number(localStorage.getItem(key) || 0); if (last && Date.now() - last < P.days * 864e5) return; }
    } catch (e) {}
    var shown = false;
    function tx(o) { var l = lang(); return (o && (o[l] || o.es)) || ''; }
    function seen() { try { sessionStorage.setItem(key, '1'); localStorage.setItem(key, String(Date.now())); } catch (e) {} }
    function show() {
      if (shown || document.querySelector('.tvlx-pop')) return; shown = true;
      var t = PT[lang()] || PT.es;
      var wrap = document.createElement('div');
      wrap.className = 'tvlx-pop tvlx-pop-' + (P.style || 'light');
      wrap.innerHTML = '<div class="tvlx-pop-box" role="dialog" aria-modal="true" tabindex="-1"><button type="button" class="tvlx-pop-x">×</button>' +
        (P.image ? '<img class="tvlx-pop-img" alt="">' : '') + '<div class="tvlx-pop-body"><p class="tvlx-pop-badge"></p><h2 class="tvlx-pop-t"></h2><p class="tvlx-pop-p"></p><div class="tvlx-pop-act"></div></div></div>';
      var box = wrap.querySelector('.tvlx-pop-box');
      var h = wrap.querySelector('h2'); h.id = 'tvlx-pop-t'; h.textContent = tx(P.title); box.setAttribute('aria-labelledby', 'tvlx-pop-t');
      var bd = wrap.querySelector('.tvlx-pop-badge'); if (tx(P.badge)) bd.textContent = tx(P.badge); else bd.remove();
      var pp = wrap.querySelector('.tvlx-pop-p'); if (tx(P.text)) pp.textContent = tx(P.text); else pp.remove();
      if (P.image) wrap.querySelector('img').src = P.image;
      var x = wrap.querySelector('.tvlx-pop-x'); x.setAttribute('aria-label', t.close);
      var act = wrap.querySelector('.tvlx-pop-act');
      function close(ev) { wrap.remove(); document.removeEventListener('keydown', esc); if (ev !== 'done') track('popup_close'); }
      function esc(e) { if (e.key === 'Escape') close(); }
      x.onclick = function () { close(); };
      wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
      document.addEventListener('keydown', esc);
      if (P.kind === 'lead') {
        var f = document.createElement('form'); f.className = 'tvlx-pop-f'; f.noValidate = true;
        f.innerHTML = '<input name="nombre" autocomplete="name" required><input name="telefono" type="tel" autocomplete="tel" required><input name="email" type="email" autocomplete="email">' +
          '<label class="tvlx-pop-c"><input type="checkbox" name="consent"> <span></span></label><p class="tvlx-pop-e" role="alert"></p><button type="submit"></button>';
        var ins = f.querySelectorAll('input');
        ins[0].placeholder = t.name; ins[0].setAttribute('aria-label', t.name); ins[1].placeholder = t.phone; ins[1].setAttribute('aria-label', t.phone); ins[2].placeholder = t.email; ins[2].setAttribute('aria-label', t.email);
        var ctext = t.consent(P.company || '');
        f.querySelector('.tvlx-pop-c span').textContent = ctext;
        var sb = f.querySelector('button'); sb.textContent = tx(P.button) || t.send;
        f.onsubmit = function (e) {
          e.preventDefault();
          var err = f.querySelector('.tvlx-pop-e');
          if (!ins[0].value.trim() || ins[1].value.replace(/\D/g, '').length < 10 || !f.consent.checked) { err.textContent = t.need; return; }
          sb.disabled = true; err.textContent = '';
          var body = Object.assign({ origen: page, objetivo: P.goal_text || 'Pop-up', nombre: ins[0].value.trim(), telefono: ins[1].value, email: ins[2].value.trim(), idioma: lang() === 'en' ? 'en' : 'es',
            consentimiento_tcpa: 'si', consent_text: ctext, pagina: location.pathname }, utm);
          fetch('/api/public/web-lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
            .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'error'); return j; }); })
            .then(function (j) {
              track('popup_lead'); conversion('form');
              try { localStorage.setItem(key + '-done', '1'); if (j && j.ref) sessionStorage.setItem('tvl-ref', JSON.stringify({ ref: j.ref, name: body.nombre, email: body.email, phone: body.telefono })); } catch (e2) {}
              f.innerHTML = '<p class="tvlx-pop-ok"></p>'; f.querySelector('p').textContent = t.ok;
              var a = document.createElement('a'); a.className = 'tvlx-pop-btn'; a.href = '/agendar?from=' + page; a.setAttribute('data-ev', 'booking'); a.textContent = BOOK[lang()]; f.appendChild(a);
            })
            .catch(function (e2) { sb.disabled = false; err.textContent = (e2 && e2.message && e2.message !== 'error' && e2.message !== 'Failed to fetch' ? e2.message + ' ' : '') + MSG[lang()]; });
        };
        act.appendChild(f);
      } else {
        var a = document.createElement('a'); a.className = 'tvlx-pop-btn'; a.href = P.link || '#'; a.textContent = tx(P.button) || '→';
        a.onclick = function () { track('popup_click'); try { localStorage.setItem(key + '-done', '1'); } catch (e) {} close('done'); };
        if (/^https?:\/\//.test(P.link || '') && P.link.indexOf(location.host) < 0) { a.target = '_blank'; a.rel = 'noopener'; }
        act.appendChild(a);
      }
      document.body.appendChild(wrap);
      if (!P.preview) { seen(); track('popup_view'); }
      setTimeout(function () { wrap.classList.add('tvlx-pop-in'); try { box.focus(); } catch (e) {} }, 20);
    }
    if (P.trigger === 'scroll') {
      var onScroll = function () {
        var h = document.documentElement.scrollHeight - innerHeight;
        if (h <= 0 || (scrollY / h) * 100 >= P.scroll) { removeEventListener('scroll', onScroll); show(); }
      };
      addEventListener('scroll', onScroll, { passive: true });
    } else if (P.trigger === 'exit') {
      // desktop: when the mouse leaves toward the browser bar; phones have no mouse, so it shows after 20 s
      if (window.matchMedia && matchMedia('(hover: hover)').matches) document.addEventListener('mouseout', function (e) { if (!e.relatedTarget && e.clientY <= 0) show(); });
      else setTimeout(show, 20000);
    } else setTimeout(show, Math.max(0, P.delay) * 1000);
  }

  // ---------- AI chat assistant ----------
  var CH = {
    es: { open: 'Chatea con nosotros', title: 'Asistente de Tony Valdes Loans', ai: 'Asistente virtual con IA · Tony revisa tu caso', hello: '¡Hola! 👋 Soy el asistente virtual (IA) de Tony Valdes Loans. ¿Quieres comprar casa, refinanciar o invertir? Cuéntame y te oriento.', ph: 'Escribe tu pregunta…', send: 'Enviar', err: 'No pude responder. Intenta otra vez o escríbenos por WhatsApp.', consent: 'Acepto que Tony Valdes Loans me contacte por llamada, SMS (pueden ser automatizados), WhatsApp o correo sobre mi consulta. No es condición de compra. Pueden aplicar tarifas de mensajes y datos. Responde STOP para cancelar.', ok: 'Sí, que me contacten', thanks: '¡Listo! Tony o su equipo te contactarán muy pronto. ✅', apply: 'Pre-calificarme', calculator: 'Calcular mi pago', booking: 'Agendar cita', guide: 'Guía gratis', rate_alert: 'Alerta de tasa', close: 'Cerrar chat', privacy: 'No compartas datos sensibles (Seguro Social, cuentas) por el chat.' },
    en: { open: 'Chat with us', title: 'Tony Valdes Loans assistant', ai: 'AI virtual assistant · Tony reviews your case', hello: 'Hi! 👋 I am the AI virtual assistant of Tony Valdes Loans. Buying, refinancing or investing? Tell me and I will guide you.', ph: 'Type your question…', send: 'Send', err: 'I could not reply. Try again or message us on WhatsApp.', consent: 'I agree that Tony Valdes Loans may contact me by call, SMS (may be automated), WhatsApp or email about my inquiry. Not a condition of purchase. Message and data rates may apply. Reply STOP to opt out.', ok: 'Yes, contact me', thanks: 'Done! Tony or his team will reach out very soon. ✅', apply: 'Pre-qualify', calculator: 'Calculate my payment', booking: 'Book a call', guide: 'Free guide', rate_alert: 'Rate alert', close: 'Close chat', privacy: 'Do not share sensitive data (SSN, accounts) in the chat.' }
  };
  CH.pt = CH.es;
  function chatWidget() {
    var t = function () { return CH[lang()] || CH.es; };
    var sid = null; try { sid = sessionStorage.getItem('tvl-chat'); } catch (e) {}
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'tvlx-cb'; btn.setAttribute('aria-label', t().open);
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/></svg>';
    var box = document.createElement('section');
    box.className = 'tvlx-chat'; box.hidden = true; box.setAttribute('aria-label', t().title);
    box.innerHTML = '<header><div><strong></strong><span></span></div><button type="button" class="tvlx-x">×</button></header><div class="tvlx-log" aria-live="polite"></div><p class="tvlx-pv"></p><form><input maxlength="800" autocomplete="off"><button type="submit"></button></form>';
    document.body.appendChild(btn); document.body.appendChild(box);
    var log = box.querySelector('.tvlx-log'), form = box.querySelector('form'), input = form.querySelector('input');
    function labels() {
      box.querySelector('strong').textContent = t().title; box.querySelector('header span').textContent = t().ai;
      box.querySelector('.tvlx-x').setAttribute('aria-label', t().close); box.querySelector('.tvlx-pv').textContent = t().privacy;
      input.placeholder = t().ph; input.setAttribute('aria-label', t().ph); form.querySelector('button').textContent = t().send;
    }
    function bubble(text, who) { var d = document.createElement('div'); d.className = 'tvlx-m tvlx-' + who; d.textContent = text; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
    function action(kind) {
      var href = { apply: '/apply?from=' + page, calculator: '/calculadora?from=' + page, booking: '/agendar?from=' + page, guide: '/guia?from=' + page, rate_alert: '/alerta-tasa?from=' + page }[kind];
      if (!href) return;
      var a = document.createElement('a'); a.className = 'tvlx-act'; a.href = href; a.textContent = t()[kind] + ' →'; a.setAttribute('data-ev', kind === 'calculator' ? 'calculator' : kind === 'rate_alert' ? 'alert' : kind);
      log.appendChild(a); log.scrollTop = log.scrollHeight;
    }
    function consent() {
      if (log.querySelector('.tvlx-cs')) return;
      var c = document.createElement('div'); c.className = 'tvlx-cs';
      c.innerHTML = '<label><input type="checkbox"> <span></span></label><button type="button" disabled></button>';
      c.querySelector('span').textContent = t().consent; var b = c.querySelector('button'); b.textContent = t().ok;
      var chk = c.querySelector('input'); chk.onchange = function () { b.disabled = !chk.checked; };
      b.onclick = function () {
        b.disabled = true;
        fetch('/api/public/chat/consent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sid: sid, consent: true }) })
          .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error); return j; }); })
          .then(function (j) { c.remove(); bubble(t().thanks, 'bot'); conversion('chat'); try { if (j.ref) sessionStorage.setItem('tvl-ref', JSON.stringify({ ref: j.ref, name: '', email: '', phone: '' })); } catch (e) {} })
          .catch(function (e) { b.disabled = false; bubble((e && e.message) || t().err, 'bot'); });
      };
      log.appendChild(c); log.scrollTop = log.scrollHeight;
    }
    btn.onclick = function () {
      box.hidden = !box.hidden; btn.setAttribute('aria-expanded', String(!box.hidden));
      if (!box.hidden) { labels(); if (!log.childNodes.length) bubble(t().hello, 'bot'); input.focus(); track('chat'); }
    };
    box.querySelector('.tvlx-x').onclick = function () { box.hidden = true; btn.focus(); };
    form.onsubmit = function (e) {
      e.preventDefault();
      var text = input.value.trim(); if (!text) return;
      input.value = ''; bubble(text, 'me');
      var wait = bubble('…', 'bot'); wait.classList.add('tvlx-wait');
      fetch('/api/public/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sid: sid, message: text, page: page, lang: lang() }) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error); return j; }); })
        .then(function (j) {
          wait.remove(); sid = j.sid; try { sessionStorage.setItem('tvl-chat', sid); } catch (e) {}
          bubble(j.reply, 'bot'); if (j.suggest && j.suggest !== 'none') action(j.suggest); if (j.needs_consent) consent();
        })
        .catch(function (e) { wait.remove(); bubble((e && e.message) || t().err, 'bot'); });
    };
  }

  window.TVLCRM = {
    send: function (payload, onOk, form) {
      var btn = form && form.querySelector('button[type=submit]');
      if (btn) btn.disabled = true;
      var body = Object.assign({}, payload, utm);
      if (!body.consentimiento_tcpa && form && form.consent) body.consentimiento_tcpa = form.consent.checked ? 'si' : 'no';
      fetch('/api/public/web-lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'error'); return j; }); })
        .then(function (j) {
          try { if (j && j.ref) sessionStorage.setItem('tvl-ref', JSON.stringify({ ref: j.ref, name: body.nombre || '', email: body.email || '', phone: body.telefono || '' })); } catch (e) {}
          onOk(j);
          conversion('form');
          if (j && j.ref) offerBooking();
        })
        .catch(function (e) {
          if (btn) btn.disabled = false;
          var txt = (e && e.message && e.message !== 'error' && e.message !== 'Failed to fetch' ? e.message + ' ' : '') + MSG[lang()];
          var box = document.getElementById('consentErr');
          if (box) box.textContent = txt; else alert(txt);
        });
    },
    // Webinars: the registrant's personal link (?t=) is kept on this device for the "sala".
    webinarToken: function (key) {
      var t = null;
      try { t = new URLSearchParams(location.search).get('t'); if (t && /^[\w-]{10,60}$/.test(t)) localStorage.setItem('tvl-wt-' + key, t); else t = localStorage.getItem('tvl-wt-' + key); } catch (e) {}
      return t && /^[\w-]{10,60}$/.test(t) ? t : null;
    },
    // The Zoom link is never in the page: the CRM gives it to registrants while the event is live.
    webinarJoin: function (key, onLink) {
      var t = this.webinarToken(key);
      if (!t) return;
      fetch('/api/public/webinar/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ webinar: key, t: t }) })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j && j.zoom && /^https:\/\//.test(j.zoom)) onLink(j.zoom); })
        .catch(function () {});
    }
  };
})();
