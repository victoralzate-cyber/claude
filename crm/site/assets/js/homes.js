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
    try { var e0 = new URLSearchParams(location.search).get('e'); if (e0) strat.value = e0; } catch (e) {}
    // "Elige tu camino" cards filter the catalog in place
    $$('.hx-path').forEach(function (a) {
      a.addEventListener('click', function (ev) { ev.preventDefault(); strat.value = a.getAttribute('data-strat') || ''; apply(); grid.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    });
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

  // ---------- "Los números": flip / rental estimate (illustrative, visitor can change every assumption) ----------
  var nb = document.getElementById('hxNums');
  if (nb) (function () {
    var D = {}; try { D = JSON.parse(document.getElementById('hxNumsData').textContent); } catch (e) { return; }
    var A = { down: 20, rate: 12, points: 2, buyc: 2, sellc: 6, rdown: 25, rrate: 7.5, years: 30, vac: 5, maint: 5, mgmt: 8 };
    var V = { price: D.price, arv: D.arv || 0, rehab: D.rehab_max ? Math.round((D.rehab + D.rehab_max) / 2) : D.rehab, rent: D.rent, tax: D.tax, ins: D.insurance, hoa: D.hoa, days: D.days };
    var tab = D.first;
    function all(sel) { return Array.prototype.slice.call(nb.querySelectorAll(sel)); }
    function T(es, en) { return '<span class="l-es">' + es + '</span><span class="l-en">' + en + '</span>'; }
    function m(n) { return (n < 0 ? '−' : '') + '$' + Math.round(Math.abs(n)).toLocaleString('en-US'); }
    function row(k, sub, v, cls) { return '<div class="hx-nrow' + (cls ? ' ' + cls : '') + '"><div><b>' + k + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><span>' + v + '</span></div>'; }
    function badge(ok) { return '<em class="hx-ok' + (ok ? '' : ' no') + '">' + (ok ? T('✓ Funciona', '✓ Works') : T('Ajustado', 'Tight')) + '</em>'; }
    function flipCalc(price) {
      var loan = price * (1 - A.down / 100) + V.rehab, yrs = V.days / 365;
      var hold = V.tax * yrs + V.ins * yrs + V.hoa * 12 * yrs;
      var fin = loan * A.rate / 100 * yrs + loan * A.points / 100 + price * A.buyc / 100 + V.arv * A.sellc / 100;
      return { hold: hold, fin: fin, profit: V.arv - price - V.rehab - hold - fin };
    }
    function flip() {
      var r = flipCalc(V.price), pct = V.arv ? r.profit / V.arv * 100 : 0, ok = pct >= 10;
      var p0 = flipCalc(0).profit, p1 = flipCalc(1).profit, max = p0 - p1 ? (p0 - 0.1 * V.arv) / (p0 - p1) : 0;
      var rehabSub = D.rehab_max ? T('Entre ' + m(D.rehab) + ' y ' + m(D.rehab_max) + ': usamos el punto medio', 'Between ' + m(D.rehab) + ' and ' + m(D.rehab_max) + ': we use the midpoint') : T('Estimado', 'Estimate');
      return row(T('Vende en (ARV)', 'Sells for (ARV)'), T('Valor después de remodelar', 'After-repair value'), m(V.arv)) +
        row(T('Precio de compra', 'Purchase price'), '', m(-V.price)) +
        row(T('Remodelación', 'Repairs'), rehabSub, m(-V.rehab)) +
        row(T('Impuestos, seguro y HOA', 'Tax, insurance and HOA'), T(m(V.tax) + ' de impuesto' + (D.tax_est ? ' (estimado 1.2%)' : '') + ' y ' + m(V.ins) + ' de seguro' + (D.ins_est ? ' (supuesto)' : '') + ' al año, por ' + V.days + ' días', m(V.tax) + ' tax' + (D.tax_est ? ' (1.2% est.)' : '') + ' and ' + m(V.ins) + ' insurance' + (D.ins_est ? ' (assumed)' : '') + ' a year, for ' + V.days + ' days'), m(-r.hold)) +
        row(T('Préstamo, tenencia y cierre', 'Loan, holding, closing'), T(A.down + '% de inicial, ' + A.rate + '% de interés, ' + A.points + ' puntos, ' + V.days + ' días, ' + A.buyc + '% de cierre y ' + A.sellc + '% de costo de venta', A.down + '% down, ' + A.rate + '% interest, ' + A.points + ' points, ' + V.days + ' days, ' + A.buyc + '% closing and ' + A.sellc + '% selling costs'), m(-r.fin)) +
        row(T('Ganancia', 'Profit'), T(pct.toFixed(1) + '% del ARV · los flippers buscan 10% o más', pct.toFixed(1) + '% of ARV · flippers want 10%+'), m(r.profit) + badge(ok), 'hx-ntotal') +
        (max > 0 ? '<p class="hx-nmax">' + T('Funciona para un flipper hasta ' + m(max) + ' de precio de compra.', 'Works for a flipper up to a ' + m(max) + ' purchase price.') + '</p>' : '');
    }
    function rental() {
      var base = V.price + V.rehab, loan = V.price * (1 - A.rdown / 100), i = A.rrate / 1200, n = A.years * 12;
      var pi = i ? loan * i / (1 - Math.pow(1 + i, -n)) : loan / n;
      var taxes = (V.tax + V.ins) / 12 + V.hoa, ops = V.rent * (A.vac + A.maint + A.mgmt) / 100;
      var noi = V.rent - taxes - ops, cf = noi - pi, dscr = (pi + taxes) ? V.rent / (pi + taxes) : 0;
      var cash = V.price * A.rdown / 100 + V.price * A.buyc / 100 + V.rehab, coc = cash ? cf * 12 / cash * 100 : 0, cap = base ? noi * 12 / base * 100 : 0, ok = cf > 0 && dscr >= 1;
      return row(T('Renta mensual', 'Monthly rent'), T('Estimada', 'Estimate'), m(V.rent)) +
        row(T('Impuestos, seguro y HOA', 'Tax, insurance and HOA'), T('Al mes', 'Per month'), m(-taxes)) +
        row(T('Vacancia, mantenimiento y administración', 'Vacancy, maintenance, management'), T(A.vac + '% + ' + A.maint + '% + ' + A.mgmt + '% de la renta', A.vac + '% + ' + A.maint + '% + ' + A.mgmt + '% of rent'), m(-ops)) +
        row(T('Pago del préstamo (capital e interés)', 'Loan payment (principal & interest)'), T(A.rdown + '% de inicial, ' + A.rrate + '% a ' + A.years + ' años (ilustrativo)', A.rdown + '% down, ' + A.rrate + '% over ' + A.years + ' years (illustrative)'), m(-pi)) +
        row(T('Flujo de caja', 'Cash flow'), T('Al mes · DSCR ' + dscr.toFixed(2) + ' · cap rate ' + cap.toFixed(1) + '% · retorno sobre efectivo ' + coc.toFixed(1) + '%', 'Per month · DSCR ' + dscr.toFixed(2) + ' · cap rate ' + cap.toFixed(1) + '% · cash-on-cash ' + coc.toFixed(1) + '%'), m(cf) + badge(ok), 'hx-ntotal') +
        '<p class="hx-nmax">' + T('Necesitas unos ' + m(cash) + ' para entrar (inicial, cierre y remodelación). Muchos préstamos DSCR buscan un DSCR de 1.0 o más.', 'You need about ' + m(cash) + ' to get in (down payment, closing and repairs). Many DSCR loans look for a DSCR of 1.0 or more.') + '</p>';
    }
    var rows = nb.querySelector('.hx-nums-rows'), form = nb.querySelector('.hx-nums-form');
    function paint() { rows.innerHTML = tab === 'flip' ? flip() : rental(); }
    function fields() {
      var f = tab === 'flip'
        ? [['price', V, 'Precio de compra', 'Purchase price'], ['arv', V, 'ARV', 'ARV'], ['rehab', V, 'Remodelación', 'Repairs'], ['days', V, 'Días', 'Days'], ['down', A, '% inicial', '% down'], ['rate', A, '% interés', '% interest'], ['points', A, 'Puntos', 'Points'], ['sellc', A, '% costo de venta', '% selling costs']]
        : [['price', V, 'Precio de compra', 'Purchase price'], ['rent', V, 'Renta mensual', 'Monthly rent'], ['rehab', V, 'Remodelación', 'Repairs'], ['tax', V, 'Impuesto anual', 'Annual tax'], ['ins', V, 'Seguro anual', 'Annual insurance'], ['rdown', A, '% inicial', '% down'], ['rrate', A, '% interés', '% interest'], ['mgmt', A, '% administración', '% management']];
      form.innerHTML = f.map(function (x) { return '<label><span>' + T(x[2], x[3]) + '</span><input type="number" min="0" step="any" data-k="' + x[0] + '" value="' + x[1][x[0]] + '"></label>'; }).join('');
      Array.prototype.forEach.call(form.querySelectorAll('input'), function (inp) {
        var k = inp.getAttribute('data-k'), obj = k in V ? V : A;
        inp.addEventListener('input', function () { var v = Number(inp.value); if (!isNaN(v) && v >= 0) { obj[k] = v; paint(); } });
      });
    }
    function draw() {
      paint(); fields();
      all('.hx-tabs button').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === tab ? 'true' : 'false'); });
    }
    all('.hx-tabs button').forEach(function (b) { b.addEventListener('click', function () { tab = b.getAttribute('data-tab'); draw(); }); });
    nb.querySelector('.hx-nums-edit').addEventListener('click', function () { form.hidden = !form.hidden; });
    draw();
  })();
})();
