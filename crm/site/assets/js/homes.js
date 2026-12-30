/* Homes: catálogo de propiedades y embudo de cada propiedad (landing → precalificación → plan → cita). */
(function () {
  var body = document.body;
  var slug = body.getAttribute('data-home') || '';
  var step = body.getAttribute('data-step') || 'catalog';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ---- language (same switch as the rest of the website) ----
  function setLang(l) {
    l = l === 'en' ? 'en' : 'es';
    document.documentElement.setAttribute('lang', l);
    try { localStorage.setItem('tvl-lang', l); } catch (e) {}
    $$('[data-lang]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-lang') === l); });
    $$('[data-ph-en]').forEach(function (i) {
      if (!i.hasAttribute('data-ph-es')) i.setAttribute('data-ph-es', i.getAttribute('placeholder') || '');
      i.setAttribute('placeholder', i.getAttribute(l === 'en' ? 'data-ph-en' : 'data-ph-es'));
    });
    $$('option[data-en]').forEach(function (o) {
      if (!o.hasAttribute('data-es')) o.setAttribute('data-es', o.textContent);
      o.textContent = o.getAttribute(l === 'en' ? 'data-en' : 'data-es');
    });
  }
  var saved = 'es';
  try { saved = new URLSearchParams(location.search).get('lang') || localStorage.getItem('tvl-lang') || 'es'; } catch (e) {}
  setLang(saved);
  $$('[data-lang]').forEach(function (b) { b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); }); });
  var lang = function () { return document.documentElement.getAttribute('lang') === 'en' ? 'en' : 'es'; };

  // ---- mobile menu ----
  var burger = $('.hx-burger');
  if (burger) burger.addEventListener('click', function () {
    var open = document.body.classList.toggle('hx-menu');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  // ---- one visit per step and session ----
  if (slug && slug !== 'avisame') {
    try {
      var k = 'hx-v-' + slug + '-' + step;
      if (!sessionStorage.getItem(k)) {
        sessionStorage.setItem(k, '1');
        fetch('/api/public/homes/' + slug + '/visit', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-tvl': '1' }, body: JSON.stringify({ step: step }) }).catch(function () {});
      }
    } catch (e) {}
  }

  // ---- catalog: search, filters and order ----
  var grid = $('#hxGrid');
  if (grid) {
    var cards = $$('.hx-card', grid);
    var q = $('#hxQ'), strat = $('#hxStrat'), type = $('#hxType'), max = $('#hxMax'), beds = $('#hxBeds'), sort = $('#hxSort');
    var apply = function () {
      var text = (q.value || '').trim().toLowerCase(), n = 0;
      cards.forEach(function (c) {
        var ok = (!text || c.getAttribute('data-text').indexOf(text) >= 0)
          && (!strat.value || c.getAttribute('data-strat').split(' ').indexOf(strat.value) >= 0)
          && (!type.value || c.getAttribute('data-type') === type.value)
          && (!max.value || (Number(c.getAttribute('data-price')) || 0) <= Number(max.value))
          && (!beds.value || (Number(c.getAttribute('data-beds')) || 0) >= Number(beds.value));
        c.hidden = !ok; if (ok) n++;
      });
      var by = sort.value;
      cards.slice().sort(function (a, b) {
        var sa = a.getAttribute('data-status') === 'available' ? 0 : 1, sb = b.getAttribute('data-status') === 'available' ? 0 : 1;
        if (sa !== sb) return sa - sb;
        if (by === 'new') return 0;
        var pa = Number(a.getAttribute('data-price')) || 0, pb = Number(b.getAttribute('data-price')) || 0;
        return by === 'asc' ? pa - pb : pb - pa;
      }).forEach(function (c) { grid.appendChild(c); });
      $('#hxN').textContent = n + (lang() === 'en' ? (n === 1 ? ' property' : ' properties') : (n === 1 ? ' propiedad' : ' propiedades'));
      $('#hxEmpty').hidden = n > 0;
    };
    [strat, type, max, beds, sort].forEach(function (s) { s.addEventListener('change', apply); });
    q.addEventListener('input', apply);
    $('#hxGo').addEventListener('click', function () { apply(); grid.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('#hxGo').click(); } });
    apply();
  }

  // ---- property photos: full screen viewer ----
  var lb = $('#hxLb');
  if (lb) {
    var photos = []; try { photos = JSON.parse($('#hxPhotos').textContent); } catch (e) {}
    var at = 0, im = $('img', lb);
    var show = function (i) { at = (i + photos.length) % photos.length; im.src = photos[at]; };
    var close = function () { lb.hidden = true; document.body.style.overflow = ''; };
    $$('.hx-ph').forEach(function (b) { b.addEventListener('click', function () { if (!photos.length) return; show(Number(b.getAttribute('data-i'))); lb.hidden = false; document.body.style.overflow = 'hidden'; }); });
    $('.hx-lb-x', lb).addEventListener('click', close);
    $('.hx-lb-p', lb).addEventListener('click', function () { show(at - 1); });
    $('.hx-lb-n', lb).addEventListener('click', function () { show(at + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') show(at - 1); else if (e.key === 'ArrowRight') show(at + 1);
    });
  }

  // ---- pre-qualification form ----
  var form = $('#hxForm');
  if (form) {
    var first = $('.hx-first', form);
    var syncFirst = function () { var v = (form.querySelector('[name=objetivo]:checked') || {}).value; if (first) first.hidden = v && v !== 'vivir'; };
    $$('[name=objetivo]', form).forEach(function (r) { r.addEventListener('change', syncFirst); });
    syncFirst();
    var err = $('#hxErr');
    var MSG = {
      es: { need: 'Escribe tu nombre y tu teléfono, y marca la casilla de autorización.', fail: 'No pudimos enviar tu información. Inténtalo de nuevo o escríbenos por WhatsApp.', wait: 'Enviando…' },
      en: { need: 'Enter your name and phone, and check the authorization box.', fail: 'We could not send your information. Please try again or message us on WhatsApp.', wait: 'Sending…' }
    };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var m = MSG[lang()], f = new FormData(form), btn = $('button[type=submit]', form);
      var val = function (k) { return String(f.get(k) || '').trim(); };
      if (!val('nombre') || val('telefono').replace(/\D/g, '').length < 10 || !f.get('consent')) { err.textContent = m.need; err.hidden = false; return; }
      err.hidden = true; btn.disabled = true; var label = btn.innerHTML; btn.textContent = m.wait;
      var utm = {}; try { utm = JSON.parse(sessionStorage.getItem('tvl-utm') || '{}'); } catch (x) {}
      var data = {
        nombre: val('nombre'), telefono: val('telefono'), email: val('email'), website: val('website'), objetivo: val('objetivo'), plazo: val('plazo'),
        ingreso: val('ingreso'), preaprobado: val('preaprobado'), primera: !!f.get('primera') && val('objetivo') === 'vivir', consent: true,
        consent_text: ($('.hx-consent', form) || {}).textContent || '', idioma: lang()
      };
      for (var u in utm) data[u] = utm[u];
      fetch('/api/public/homes/' + slug + '/lead', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-tvl': '1' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || m.fail); return j; }); })
        .then(function (j) {
          try {
            sessionStorage.setItem('hx-goal', j.objetivo || data.objetivo);
            if (j.ref) sessionStorage.setItem('tvl-ref', JSON.stringify({ ref: j.ref, name: data.nombre, email: data.email, phone: data.telefono }));
          } catch (x) {}
          location.href = '/web/homes/' + slug + '/plan?o=' + encodeURIComponent(j.objetivo || data.objetivo);
        })
        .catch(function (x) { err.textContent = x.message || m.fail; err.hidden = false; btn.disabled = false; btn.innerHTML = label; });
    });
  }

  // ---- plan: the programs that fit what the visitor answered ----
  var plans = $$('.hx-plan');
  if (plans.length) {
    var goal = 'vivir';
    try { goal = new URLSearchParams(location.search).get('o') || sessionStorage.getItem('hx-goal') || 'vivir'; } catch (e) {}
    var hit = plans.filter(function (p) { return p.getAttribute('data-for') === goal; })[0] || plans[0];
    hit.hidden = false;
  }
})();
