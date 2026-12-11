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
          onOk();
          if (j && j.ref) offerBooking();
        })
        .catch(function (e) {
          if (btn) btn.disabled = false;
          var txt = (e && e.message && e.message !== 'error' && e.message !== 'Failed to fetch' ? e.message + ' ' : '') + MSG[lang()];
          var box = document.getElementById('consentErr');
          if (box) box.textContent = txt; else alert(txt);
        });
    }
  };
})();
