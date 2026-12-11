/* Modo Natal da Academia Vizelgolfe — neve, barrete no logo e cartão de boas festas.
   Liga-se sozinho e DESLIGA-SE sozinho depois de SITE_CONFIG.natalAte (Dia de Reis).
   Para testar:  ?natal=1 (forçar ligado)  ou  ?natal=0 (forçar desligado). */
(function () {
  'use strict';
  var CFG = window.SITE_CONFIG;
  var m = /[?&]natal=(0|1)/.exec(location.search);
  var ativo = m ? m[1] === '1' : Date.now() <= new Date(CFG.natalAte).getTime();
  if (!ativo) return;

  var t = function (k) { return window.VG.t(k); };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function store(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  document.documentElement.classList.add('natal');

  /* ── Barrete vermelho nos logos ── */
  var HAT = '<svg class="hat" viewBox="0 0 220 190" aria-hidden="true" focusable="false">' +
    '<defs>' +
    '<linearGradient id="hatR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ef3a4d"/><stop offset=".55" stop-color="#c8182e"/><stop offset="1" stop-color="#8d0e1f"/></linearGradient>' +
    '<linearGradient id="hatW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e6e0d2"/></linearGradient>' +
    '<radialGradient id="hatP" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dcd6c6"/></radialGradient>' +
    '</defs>' +
    '<path d="M30 132 C36 70 78 24 128 22 C166 21 190 44 196 84 C198 100 192 118 186 134 Z" fill="url(#hatR)"/>' +
    '<path d="M52 118 C60 76 92 42 128 36 C100 56 82 86 76 126 Z" fill="#fff" opacity=".16"/>' +
    '<path d="M196 84 C198 100 192 118 186 134 L168 134 C176 112 180 96 178 70 C188 70 194 76 196 84 Z" fill="#7d0b1b" opacity=".35"/>' +
    '<g fill="url(#hatW)" stroke="#d9d2c0" stroke-width="1.5">' +
    '<rect x="14" y="124" width="190" height="42" rx="21"/>' +
    '<circle cx="30" cy="164" r="12"/><circle cx="56" cy="168" r="12"/><circle cx="84" cy="170" r="12"/><circle cx="112" cy="171" r="12"/><circle cx="140" cy="170" r="12"/><circle cx="168" cy="168" r="12"/><circle cx="192" cy="162" r="11"/>' +
    '</g>' +
    '<rect x="16" y="126" width="186" height="38" rx="19" fill="url(#hatW)"/>' +
    '<ellipse cx="108" cy="134" rx="84" ry="5" fill="#fff" opacity=".7"/>' +
    '<circle cx="196" cy="94" r="24" fill="url(#hatP)" stroke="#d9d2c0" stroke-width="1.5"/>' +
    '<circle cx="186" cy="84" r="8" fill="#fff" opacity=".85"/>' +
    '</svg>';
  function chapeus() {
    Array.prototype.forEach.call(document.querySelectorAll('.logo-wrap'), function (w) {
      if (!w.querySelector('.hat')) w.insertAdjacentHTML('beforeend', HAT);
    });
  }
  chapeus();
  window.__natalHat = chapeus;

  /* ── Neve ── */
  var cv = document.createElement('canvas'); cv.id = 'snow'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
  var x = cv.getContext('2d'), flakes = [], raf = 0, on = false, w = 0, h = 0;
  var reduz = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function size() { w = cv.width = window.innerWidth; h = cv.height = window.innerHeight; }
  function mk(i, ini) {
    return { x: Math.random() * w, y: ini ? Math.random() * h : -10, r: 1 + Math.random() * 2.6, v: .5 + Math.random() * 1.1, d: Math.random() * 6.28, s: .004 + Math.random() * .012 };
  }
  function popular() { var n = Math.round(Math.min(110, Math.max(40, w / 14))); flakes = []; for (var i = 0; i < n; i++) flakes.push(mk(i, true)); }
  function frame() {
    x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.88)';
    flakes.forEach(function (f, i) {
      f.y += f.v; f.d += f.s; f.x += Math.sin(f.d) * .5;
      if (f.y > h + 8) flakes[i] = mk(i, false);
      x.globalAlpha = .45 + f.r / 5; x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.3); x.fill();
    });
    x.globalAlpha = 1;
    raf = on ? requestAnimationFrame(frame) : 0;
  }
  function setSnowLabel() { var l = on ? t('nat_snow_off') : t('nat_snow_on'); btnSnow.textContent = '❄'; btnSnow.title = l; btnSnow.setAttribute('aria-label', l); }
  function neve(v) {
    on = v; setSnowLabel(); btnSnow.setAttribute('aria-pressed', String(on));
    cv.style.display = on ? 'block' : 'none';
    if (on && !raf) { size(); if (!flakes.length) popular(); raf = requestAnimationFrame(frame); }
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; } else if (on && !raf) raf = requestAnimationFrame(frame); });
  window.addEventListener('resize', function () { if (on) { size(); popular(); } });

  /* ── Botões flutuantes ── */
  var fab = document.createElement('div'); fab.className = 'natal-fab';
  var btnCard = document.createElement('button'); btnCard.type = 'button';
  var btnSnow = document.createElement('button'); btnSnow.type = 'button';
  fab.appendChild(btnCard); fab.appendChild(btnSnow); document.body.appendChild(fab);
  btnSnow.addEventListener('click', function () { neve(!on); });
  btnCard.addEventListener('click', abrir);

  /* ── Cartão de boas festas ── */
  var modal = null, ultimoFoco = null;
  function abrir() {
    if (modal) return;
    ultimoFoco = document.activeElement;
    modal = document.createElement('div'); modal.id = 'natal-card'; modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'nc-t');
    modal.innerHTML = '<div class="nc"><button class="nc-x" type="button" aria-label="×">×</button>' +
      '<span class="logo-wrap"><img src="imgs/logo.png" alt="Academia Vizelgolfe"></span>' +
      '<h2 id="nc-t"></h2><p class="p1"></p><p class="p2"></p><p class="sign"></p>' +
      '<div class="acts"><a class="btn-gold" id="nc-wa" target="_blank" rel="noopener"></a><button class="btn-outline" type="button" id="nc-ok"></button></div></div>';
    document.body.appendChild(modal);
    chapeus();
    preencher();
    var fechar = function () { if (!modal) return; modal.remove(); modal = null; document.removeEventListener('keydown', tecla); if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus(); };
    var tecla = function (e) {
      if (e.key === 'Escape') fechar();
      if (e.key === 'Tab' && modal) {                       // mantém o foco dentro do cartão
        var f = modal.querySelectorAll('button,a[href]'); if (!f.length) return;
        var a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); }
      }
    };
    document.addEventListener('keydown', tecla);
    modal.addEventListener('click', function (e) { if (e.target === modal) fechar(); });
    $('.nc-x', modal).addEventListener('click', fechar);
    $('#nc-ok', modal).addEventListener('click', fechar);
    $('#nc-ok', modal).focus();
    store('natal_visto', '1');
  }
  function preencher() {
    btnCard.textContent = '🎄'; btnCard.title = t('nat_btn'); btnCard.setAttribute('aria-label', t('nat_btn'));
    setSnowLabel();
    if (!modal) return;
    $('#nc-t', modal).textContent = t('nat_title');
    $('.p1', modal).textContent = t('nat_p1'); $('.p2', modal).textContent = t('nat_p2'); $('.sign', modal).textContent = t('nat_sign');
    $('#nc-ok', modal).textContent = t('nat_close'); $('#nc-wa', modal).textContent = t('nat_share');
    $('#nc-wa', modal).href = 'https://wa.me/?text=' + encodeURIComponent(t('nat_wa') + ' ' + CFG.url);
  }
  window.VG.onLang.push(preencher);

  // Arranque: neve ligada (a menos que o visitante prefira menos movimento) e cartão à primeira visita da sessão
  neve(!reduz);
  preencher();
  if (!store('natal_visto')) setTimeout(abrir, 700);
})();
