/* Academia Vizelgolfe — site público: idiomas, contagem, grupos, cartão, pré-inscrição, partilha. */
(function () {
  'use strict';
  var CFG = window.SITE_CONFIG, I18N = window.I18N;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var lang = 'pt';
  var LANGS = ['pt', 'en', 'es', 'de'];

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function t(k, vars) {
    var s = (I18N[lang] && I18N[lang][k] !== undefined) ? I18N[lang][k] : (I18N.pt[k] || '');
    if (vars) Object.keys(vars).forEach(function (n) { s = s.split('{' + n + '}').join(vars[n]); });
    return s;
  }
  window.VG = { t: t, lang: function () { return lang; }, onLang: [] };

  /* ── Grupos ── */
  var GRUPOS = [
    { id: 'I', min: 7, max: 9, k: 'g1' }, { id: 'II', min: 10, max: 12, k: 'g2' },
    { id: 'III', min: 13, max: 14, k: 'g3' }, { id: 'IV', min: 15, max: 16, k: 'g4' }
  ];
  function grupoDe(idade) { return GRUPOS.filter(function (g) { return idade >= g.min && idade <= g.max; })[0] || null; }
  window.VG.grupoDe = grupoDe;

  /* ── Idiomas ── */
  function setLang(l) {
    if (LANGS.indexOf(l) < 0) l = 'pt';
    lang = l; store('vg_lang', l);
    document.documentElement.lang = l;
    $$('.lang-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-lang') === l); });
    $$('[data-i18n]').forEach(function (el) { var v = I18N[l][el.getAttribute('data-i18n')]; if (v !== undefined) el.textContent = v; });
    $$('[data-i18n-html]').forEach(function (el) { var v = I18N[l][el.getAttribute('data-i18n-html')]; if (v !== undefined) el.innerHTML = v; });
    $$('[data-i18n-ph]').forEach(function (el) { var v = I18N[l][el.getAttribute('data-i18n-ph')]; if (v !== undefined) el.placeholder = v; });
    $$('[data-i18n-alt]').forEach(function (el) { var v = I18N[l][el.getAttribute('data-i18n-alt')]; if (v !== undefined) el.setAttribute('alt', v); });
    renderFinder(); renderSugg(); renderShare(); tick();
    window.VG.onLang.forEach(function (f) { try { f(l); } catch (e) {} });
  }
  window.VG.setLang = setLang;

  /* ── Contagem decrescente ── */
  var alvo = new Date(CFG.inicio).getTime();
  function tick() {
    var box = $('#cd-boxes'), done = $('#cd-started'), title = $('.cd-title');
    var d = alvo - Date.now();
    if (d <= 0) { box.classList.add('hidden'); title.classList.add('hidden'); done.classList.remove('hidden'); return; }
    box.classList.remove('hidden'); title.classList.remove('hidden'); done.classList.add('hidden');
    var s = Math.floor(d / 1000);
    var dd = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
    var p = function (n) { return n < 10 ? '0' + n : String(n); };
    $('#cd-d').textContent = String(dd); $('#cd-h').textContent = p(hh); $('#cd-m').textContent = p(mm); $('#cd-s').textContent = p(ss);
  }
  setInterval(tick, 1000);

  /* ── "Qual é o teu grupo?" ── */
  function renderFinder() {
    var r = $('#fd-range'), out = $('#fd-out'), n = parseInt(r.value, 10);
    $('#fd-age').textContent = String(n);
    var g = grupoDe(n);
    $$('.prog-card').forEach(function (c) { c.classList.toggle('on', !!g && c.getAttribute('data-g') === g.id); });
    if (!g) { out.innerHTML = '<p></p>'; out.firstChild.textContent = t('fd_range'); return; }
    out.innerHTML = '<div class="fo-g"></div><h4></h4><p></p><p class="fo-s" style="margin-top:10px;color:var(--gold-pale);font-weight:600"></p>';
    out.querySelector('.fo-g').textContent = t('fd_out') + ' ' + g.id + ' · ' + t(g.k + '_a');
    out.querySelector('h4').textContent = t(g.k + '_n');
    out.querySelectorAll('p')[0].textContent = t(g.k + '_f');
    out.querySelector('.fo-s').textContent = t(g.k + '_s');
  }
  $('#fd-range').addEventListener('input', renderFinder);

  /* ── Cartão de atleta ── */
  var ctAge = $('#ct-age');
  for (var a = 7; a <= 16; a++) { var o = document.createElement('option'); o.value = a; o.textContent = a; if (a === 11) o.selected = true; ctAge.appendChild(o); }
  var logoImg = new Image(); logoImg.src = 'imgs/logo.png';
  function drawCard() {
    var c = $('#ct-canvas'), x = c.getContext('2d'), W = c.width, H = c.height;
    var name = ($('#ct-name').value || '').trim() || '— — —';
    var age = parseInt(ctAge.value, 10), g = grupoDe(age);
    var gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#16296b'); gr.addColorStop(.55, '#0d1b4b'); gr.addColorStop(1, '#050b20');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var rg = x.createRadialGradient(W * .8, 160, 10, W * .8, 160, 620); rg.addColorStop(0, 'rgba(232,184,75,.30)'); rg.addColorStop(1, 'rgba(232,184,75,0)');
    x.fillStyle = rg; x.fillRect(0, 0, W, H);
    var metal = x.createLinearGradient(0, 0, W, 0); metal.addColorStop(0, '#f6e3a1'); metal.addColorStop(.35, '#e8b84b'); metal.addColorStop(.6, '#c8972a'); metal.addColorStop(1, '#f3d57e');
    x.strokeStyle = metal; x.lineWidth = 8; x.strokeRect(36, 36, W - 72, H - 72);
    x.lineWidth = 2; x.strokeRect(58, 58, W - 116, H - 116);
    if (logoImg.complete && logoImg.naturalWidth) {
      x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 40; x.drawImage(logoImg, W / 2 - 190, 130, 380, 380); x.restore();
    }
    x.textAlign = 'center'; x.fillStyle = metal;
    x.font = '700 38px "Source Sans 3",sans-serif'; x.fillText(t('ct_role').toUpperCase().split('').join(' '), W / 2, 600);
    var fs = 96; x.font = '900 ' + fs + 'px "Playfair Display",serif';
    while (x.measureText(name).width > W - 200 && fs > 40) { fs -= 4; x.font = '900 ' + fs + 'px "Playfair Display",serif'; }
    x.fillStyle = '#fff'; x.fillText(name, W / 2, 730);
    x.fillStyle = metal; x.fillRect(W / 2 - 90, 775, 180, 5);
    x.fillStyle = '#e8b84b'; x.font = '700 54px "Playfair Display",serif';
    x.fillText(g ? (t(g.k + '_n')) : '', W / 2, 870);
    x.fillStyle = 'rgba(255,255,255,.8)'; x.font = '400 40px "Source Sans 3",sans-serif';
    x.fillText(g ? (t('fd_out') + ' ' + g.id + ' · ' + t(g.k + '_a')) : '', W / 2, 935);
    x.fillStyle = '#f6e3a1'; x.font = '700 44px "Source Sans 3",sans-serif'; x.fillText(t('ct_season'), W / 2, 1100);
    x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '400 32px "Source Sans 3",sans-serif'; x.fillText('academiavizelgolfe.org', W / 2, 1200);
  }
  window.VG.drawCard = drawCard;
  $('#ct-name').addEventListener('input', drawCard); ctAge.addEventListener('change', drawCard);
  logoImg.onload = drawCard;
  window.VG.onLang.push(drawCard);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawCard);
  $('#ct-dl').addEventListener('click', function () {
    var err = $('#ct-err'); err.classList.add('hidden');
    try {
      drawCard();
      $('#ct-canvas').toBlob(function (b) {
        if (!b) { err.textContent = t('ct_fail'); err.classList.remove('hidden'); return; }
        var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'cartao-atleta-vizelgolfe.png';
        document.body.appendChild(a); a.click(); a.remove();
      }, 'image/png');
    } catch (e) { err.textContent = t('ct_fail'); err.classList.remove('hidden'); }
  });

  /* ── Pré-inscrição ── */
  var form = $('#insc-form');
  function renderSugg() {
    var n = parseInt($('#f-idade').value, 10), g = grupoDe(n), s = $('#f-sug');
    s.textContent = g ? t('f_sug', { g: g.id + ' — ' + t(g.k + '_n') + ' (' + t(g.k + '_a') + ')' }) : '';
  }
  $('#f-idade').addEventListener('input', renderSugg);
  function showErr(msg) { var e = $('#f-err'); e.textContent = msg; e.classList.remove('hidden'); }
  var emailOk = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); };

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    $('#f-err').classList.add('hidden');
    if ($('#f-hp').value) return;                       // armadilha anti-robôs
    var nome = $('#f-nome').value.trim().replace(/\s+/g, ' ');
    var email = $('#f-email').value.trim();
    var tel = $('#f-tel').value.trim();
    var idade = Number($('#f-idade').value);
    if (nome.length < 3) return showErr(t('f_e_nome'));
    if (!emailOk(email) || email.length > 120) return showErr(t('f_e_email'));
    if (!/^[+0-9 ()-]{6,30}$/.test(tel) || tel.replace(/\D/g, '').length < 6) return showErr(t('f_e_tel'));
    if (!Number.isInteger(idade) || idade < 7 || idade > 16) return showErr(t('f_e_idade'));
    if (!$('#f-cons').checked) return showErr(t('f_e_cons'));
    var g = grupoDe(idade);
    var dados = { nome: nome, email: email, telefone: tel, idade: idade, grupo: g.id };
    var btn = $('#f-submit'); btn.disabled = true; btn.textContent = t('f_sending');
    enviar(dados).then(function (r) {
      if (r.modo === 'mailto') { showErr(t('f_mailto')); btn.disabled = false; btn.textContent = t('f_submit'); return; }
      var ref = refDe(r.id); $('#f-ref').textContent = ref; ultimo = { d: dados, ref: ref };
      var avisa = emailAuto(dados, ref);
      var mn = $('#f-mailnote'); mn.classList.toggle('hidden', !avisa); if (avisa) mn.textContent = t('f_mailnote', { mail: dados.email });
      form.classList.add('hidden'); $('#f-ok').classList.remove('hidden');
    }).catch(function () {
      showErr(t('f_fail', { mail: CFG.email })); btn.disabled = false; btn.textContent = t('f_submit');
    });
  });

  // Tenta o Firebase; se ainda não estiver configurado, abre o email já preenchido.
  function enviar(d) {
    return import('./get-backend.js').then(function (m) { return m.getBackend(); }).catch(function () { return null; }).then(function (B) {
      if (B && B.createPreinscricao) return B.createPreinscricao(d).then(function (id) { return { modo: 'ok', id: id }; });
      var assunto = 'Pré-inscrição Academia Vizelgolfe';
      var corpo = 'Encarregado de educação: ' + d.nome + '\nEmail: ' + d.email + '\nTelemóvel: ' + d.telefone + '\nIdade do jovem: ' + d.idade + ' (Grupo ' + d.grupo + ')\n\nAceito que a Academia use estes dados apenas para me contactar sobre a pré-inscrição.';
      window.location.href = 'mailto:' + CFG.email + '?subject=' + encodeURIComponent(assunto) + '&body=' + encodeURIComponent(corpo);
      return { modo: 'mailto' };
    });
  }
  // Referência curta para a família (VG-XXXXXX), derivada do identificador do pedido.
  function refDe(id) { return 'VG-' + (String(id || '') + 'XXXXXX').replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase(); }
  // Email automático via Google Apps Script. Não bloqueia nada: se falhar, o pedido já está gravado.
  function emailAuto(d, ref) {
    if (!CFG.emailAviso || typeof fetch !== 'function') return false;
    try {
      fetch(CFG.emailAviso, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ ref: ref, nome: d.nome, email: d.email, telefone: d.telefone, idade: d.idade, grupo: d.grupo, lang: lang }) }).catch(function () {});
      return true;
    } catch (e) { return false; }
  }
  // Comprovativo para guardar/imprimir: monta uma folha própria (1 página) e imprime só essa.
  var ultimo = null;
  function esc(x) { return String(x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  $('#f-print').addEventListener('click', function () {
    if (!ultimo) return;
    var d = ultimo.d, quando = new Date().toLocaleString(lang === 'pt' ? 'pt-PT' : lang === 'es' ? 'es-ES' : lang === 'de' ? 'de-DE' : 'en-GB');
    var g = grupoDe(d.idade);
    var sh = document.getElementById('print-sheet'); if (sh) sh.remove();
    sh = document.createElement('div'); sh.id = 'print-sheet';
    sh.innerHTML = '<div class="ps-head"><img src="imgs/logo.png" alt=""><div><b>Academia Vizelgolfe</b><span>academiavizelgolfe.org</span></div></div>' +
      '<h1>' + esc(t('p_title')) + '</h1>' +
      '<div class="ps-ref"><span>' + esc(t('p_ref')) + '</span><strong>' + esc(ultimo.ref) + '</strong></div>' +
      '<table>' +
      '<tr><th>' + esc(t('p_when')) + '</th><td>' + esc(quando) + '</td></tr>' +
      '<tr><th>' + esc(t('p_guardian')) + '</th><td>' + esc(d.nome) + '</td></tr>' +
      '<tr><th>' + esc(t('p_contact')) + '</th><td>' + esc(d.email) + ' · ' + esc(d.telefone) + '</td></tr>' +
      '<tr><th>' + esc(t('p_youth')) + '</th><td>' + esc(t('p_age', { n: d.idade })) + (g ? ' · ' + esc(g.id + ' — ' + t(g.k + '_n')) : '') + '</td></tr>' +
      '</table><p class="ps-note">' + esc(t('p_note')) + '</p><p class="ps-start">' + esc(t('p_start')) + '</p>' +
      '<p class="ps-foot">' + esc(CFG.email) + ' · ' + esc(CFG.telefone) + '</p>';
    document.body.appendChild(sh);
    document.body.classList.add('print-receipt');
    var fim = function () { document.body.classList.remove('print-receipt'); var x = document.getElementById('print-sheet'); if (x) x.remove(); window.removeEventListener('afterprint', fim); };
    window.addEventListener('afterprint', fim); window.print();
  });
  if (!CFG.preinscricoesAbertas) { $('#insc-card').classList.add('hidden'); }

  /* ── Partilha e contactos ── */
  function renderShare() {
    var u = encodeURIComponent(CFG.url), txt = encodeURIComponent(t('share_text') + ' ' + CFG.url);
    $('#sh-wa').href = 'https://wa.me/?text=' + txt;
    $('#sh-fb').href = 'https://www.facebook.com/sharer/sharer.php?u=' + u;
  }
  $('#sh-copy').addEventListener('click', function () {
    var b = this, ok = function () { var o = b.textContent; b.textContent = t('share_copied'); setTimeout(function () { b.textContent = t('share_copy'); }, 2000); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(CFG.url).then(ok, function () { window.prompt('', CFG.url); });
    else window.prompt('', CFG.url);
  });
  var cm = $('#c-mail'); cm.textContent = CFG.email; cm.href = 'mailto:' + CFG.email;
  var ct = $('#c-tel'); ct.textContent = CFG.telefone.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3'); ct.href = 'tel:+351' + CFG.telefone;

  /* ── Navegação ── */
  var nav = $('#main-nav'), burger = $('#burger'), links = $('#nav-links');
  function onScroll() { nav.classList.toggle('scrolled', window.scrollY > 40); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  burger.addEventListener('click', function () { var o = links.classList.toggle('open'); burger.setAttribute('aria-expanded', String(o)); });
  $$('#nav-links a').forEach(function (a) { a.addEventListener('click', function () { links.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); }); });
  $$('.lang-btn').forEach(function (b) { b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); }); });

  /* ── Brilho do hero que segue o rato ── */
  var hero = $('.hero');
  hero.addEventListener('pointermove', function (e) {
    var r = hero.getBoundingClientRect();
    hero.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
    hero.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
  });

  /* ── Revelar ao fazer scroll ── */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } }); }, { threshold: .1 });
    $$('.reveal').forEach(function (el) { io.observe(el); });
  } else { $$('.reveal').forEach(function (el) { el.classList.add('visible'); }); }

  /* ── Arranque ── */
  var qs = /[?&]lang=(pt|en|es|de)/.exec(location.search);
  setLang(qs ? qs[1] : (store('vg_lang') || 'pt'));
})();
