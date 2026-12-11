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
  window.TVLCRM = {
    send: function (payload, onOk, form) {
      var btn = form && form.querySelector('button[type=submit]');
      if (btn) btn.disabled = true;
      var body = Object.assign({}, payload, utm);
      if (!body.consentimiento_tcpa && form && form.consent) body.consentimiento_tcpa = form.consent.checked ? 'si' : 'no';
      fetch('/api/public/web-lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'error'); return j; }); })
        .then(function () { onOk(); })
        .catch(function (e) {
          if (btn) btn.disabled = false;
          var lang = (document.documentElement.getAttribute('lang') || (document.getElementById('tvl') || {}).lang || 'es').slice(0, 2);
          var txt = (e && e.message && e.message !== 'error' && e.message !== 'Failed to fetch' ? e.message + ' ' : '') + (MSG[lang] || MSG.es);
          var box = document.getElementById('consentErr');
          if (box) box.textContent = txt; else alert(txt);
        });
    }
  };
})();
