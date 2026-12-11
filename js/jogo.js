/* Desafio Vizelgolfe — mini-jogo de minigolfe (3 pistas). Arrasta para trás a partir da bola e solta. */
(function () {
  'use strict';
  var cv = document.getElementById('jogo-canvas');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var W = 800, H = 450, R = 9, HR = 15, B = 18;       // tamanho lógico, raio da bola, raio do buraco, bordo
  var $ = function (id) { return document.getElementById(id); };
  var t = function (k, v) { return window.VG ? window.VG.t(k, v) : k; };

  // Pistas: paredes [x, y, largura, altura]
  var PISTAS = [
    { par: 2, tee: [110, 225], hole: [690, 225], walls: [[385, 170, 26, 110]] },
    { par: 3, tee: [100, 110], hole: [700, 110], walls: [[375, B, 26, 270]] },
    { par: 4, tee: [95, 95], hole: [705, 355], walls: [[250, B, 26, 290], [524, 142, 26, H - B - 142]] }
  ];
  var OUTER = [[0, 0, W, B], [0, H - B, W, B], [0, 0, B, H], [W - B, 0, B, H]];

  var S = { lvl: 0, strokes: 0, total: 0, scores: [], moving: false, sunk: false, over: false,
            ball: { x: 0, y: 0, vx: 0, vy: 0 }, drag: null, raf: 0, sinkT: 0 };
  window.__vizelgolfeJogo = S;                         // usado nos testes automáticos

  function best() { try { return parseInt(localStorage.getItem('vg_best'), 10) || 0; } catch (e) { return 0; } }
  function setBest(n) { try { localStorage.setItem('vg_best', String(n)); } catch (e) {} }

  function load(i) {
    var p = PISTAS[i]; S.lvl = i; S.strokes = 0; S.moving = false; S.sunk = false; S.drag = null;
    S.ball.x = p.tee[0]; S.ball.y = p.tee[1]; S.ball.vx = S.ball.vy = 0;
    ui(); msg(''); show('jg-next', false); show('jg-again', false); draw();
  }
  function show(id, on) { $(id).classList.toggle('hidden', !on); }
  function msg(s) { $('jg-msg').textContent = s; }
  function ui() {
    $('jg-hole').textContent = (S.lvl + 1) + '/' + PISTAS.length;
    $('jg-par').textContent = PISTAS[S.lvl].par;
    $('jg-strokes').textContent = S.strokes;
    $('jg-total').textContent = S.total + S.strokes;
    var b = best(); $('jg-best').textContent = b ? String(b) : '—';
  }

  /* ── Física ── */
  function walls() { return OUTER.concat(PISTAS[S.lvl].walls); }
  function step(dt) {
    var b = S.ball, p = PISTAS[S.lvl];
    var sp = Math.hypot(b.vx, b.vy), n = Math.max(1, Math.ceil(sp * dt / 3));
    for (var i = 0; i < n; i++) {
      b.x += b.vx * dt / n; b.y += b.vy * dt / n;
      walls().forEach(function (w) { collide(b, w); });
      var d = Math.hypot(b.x - p.hole[0], b.y - p.hole[1]);
      if (d < HR - 3 && Math.hypot(b.vx, b.vy) < 9.5) { sink(); return; }
      if (d < HR + 6 && d > 0) { var pull = 0.045 * dt; b.vx += (p.hole[0] - b.x) / d * pull * 4; b.vy += (p.hole[1] - b.y) / d * pull * 4; }
    }
    var f = Math.pow(0.985, dt); b.vx *= f; b.vy *= f;
    if (Math.hypot(b.vx, b.vy) < 0.09) { b.vx = b.vy = 0; S.moving = false; }
  }
  function collide(b, w) {
    var cx = Math.max(w[0], Math.min(b.x, w[0] + w[2])), cy = Math.max(w[1], Math.min(b.y, w[1] + w[3]));
    var dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
    if (d2 >= R * R) return;
    if (d2 === 0) {                                   // centro dentro da parede: empurra para a saída mais próxima
      var l = b.x - w[0], r = w[0] + w[2] - b.x, tp = b.y - w[1], bt = w[1] + w[3] - b.y, m = Math.min(l, r, tp, bt);
      if (m === l) { b.x = w[0] - R; b.vx = -Math.abs(b.vx); } else if (m === r) { b.x = w[0] + w[2] + R; b.vx = Math.abs(b.vx); }
      else if (m === tp) { b.y = w[1] - R; b.vy = -Math.abs(b.vy); } else { b.y = w[1] + w[3] + R; b.vy = Math.abs(b.vy); }
      return;
    }
    var d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
    b.x = cx + nx * R; b.y = cy + ny * R;
    var vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= 1.8 * vn * nx; b.vy -= 1.8 * vn * ny; b.vx *= .92; b.vy *= .92; }
  }
  function sink() {
    var p = PISTAS[S.lvl];
    S.ball.x = p.hole[0]; S.ball.y = p.hole[1]; S.ball.vx = S.ball.vy = 0; S.moving = false; S.sunk = true; S.sinkT = 0;
    S.scores[S.lvl] = S.strokes;
    ui(); msg(t('jg_in'));
    if (S.lvl < PISTAS.length - 1) show('jg-next', true); else fim();
  }
  function fim() {
    S.over = true;
    var par = PISTAS.reduce(function (a, p) { return a + p.par; }, 0), n = S.total + S.strokes;
    var r = n < par ? t('jg_r1') : n === par ? t('jg_r2') : t('jg_r3');
    var b = best(), novo = !b || n < b; if (novo) setBest(n);
    msg(t('jg_end', { n: n, p: par }) + ' ' + r + (novo ? ' ' + t('jg_new') : ''));
    show('jg-again', true); ui();
  }

  /* ── Desenho ── */
  function draw() {
    var p = PISTAS[S.lvl], b = S.ball;
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1f6a53'); g.addColorStop(1, '#154a3a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = .06; ctx.fillStyle = '#fff';
    for (var x = 0; x < W; x += 40) ctx.fillRect(x, 0, 20, H);
    ctx.globalAlpha = 1;
    walls().forEach(function (w) {
      ctx.fillStyle = '#0d1b4b'; ctx.fillRect(w[0], w[1], w[2], w[3]);
      ctx.strokeStyle = '#e8b84b'; ctx.lineWidth = 2; ctx.strokeRect(w[0] + 1, w[1] + 1, w[2] - 2, w[3] - 2);
    });
    // tee
    ctx.fillStyle = 'rgba(232,184,75,.25)'; ctx.beginPath(); ctx.arc(p.tee[0], p.tee[1], R + 8, 0, 7); ctx.fill();
    // buraco + bandeira
    ctx.fillStyle = '#050b20'; ctx.beginPath(); ctx.arc(p.hole[0], p.hole[1], HR, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e8b84b'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#f6e3a1'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.hole[0], p.hole[1]); ctx.lineTo(p.hole[0], p.hole[1] - 46); ctx.stroke();
    ctx.fillStyle = '#e8b84b'; ctx.beginPath(); ctx.moveTo(p.hole[0], p.hole[1] - 46); ctx.lineTo(p.hole[0] + 26, p.hole[1] - 38); ctx.lineTo(p.hole[0], p.hole[1] - 30); ctx.fill();
    // linha de mira
    if (S.drag && !S.moving && !S.sunk) {
      var dx = S.drag.x - b.x, dy = S.drag.y - b.y, d = Math.min(Math.hypot(dx, dy), 150), a = Math.atan2(dy, dx);
      var pw = d / 150;
      ctx.strokeStyle = 'rgba(246,227,161,' + (0.5 + pw * .5) + ')'; ctx.lineWidth = 4; ctx.setLineDash([2, 10]); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - Math.cos(a) * (40 + d * 1.6), b.y - Math.sin(a) * (40 + d * 1.6)); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#e8b84b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + Math.cos(a) * d * .6, b.y + Math.sin(a) * d * .6); ctx.stroke();
    }
    if (!S.sunk) {
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(b.x + 2, b.y + 4, R, R * .7, 0, 0, 7); ctx.fill();
      var bg = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, R); bg.addColorStop(0, '#fff'); bg.addColorStop(1, '#cfd3e0');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, 7); ctx.fill();
    }
  }
  function loop(ts) {
    S.raf = 0;
    var last = S._last || ts; var dt = Math.min(2.5, (ts - last) / 16.67); S._last = ts;
    if (S.moving) step(dt);
    draw();
    if (S.moving) S.raf = requestAnimationFrame(loop); else S._last = 0;
  }
  function kick() { if (!S.raf) S.raf = requestAnimationFrame(loop); }

  /* ── Entrada (rato e toque) ── */
  function pos(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  cv.addEventListener('pointerdown', function (e) {
    if (S.moving || S.sunk) return;
    var p = pos(e); if (Math.hypot(p.x - S.ball.x, p.y - S.ball.y) > 60) return;
    S.drag = p; try { cv.setPointerCapture(e.pointerId); } catch (x) {} draw(); e.preventDefault();
  });
  cv.addEventListener('pointermove', function (e) { if (!S.drag) return; S.drag = pos(e); draw(); });
  function release(e) {
    if (!S.drag) return;
    var p = pos(e), b = S.ball, dx = p.x - b.x, dy = p.y - b.y, d = Math.min(Math.hypot(dx, dy), 150);
    S.drag = null;
    if (d < 12) { draw(); return; }
    var a = Math.atan2(dy, dx), v = d * 0.15;
    shoot(-Math.cos(a) * v, -Math.sin(a) * v);
  }
  cv.addEventListener('pointerup', release);
  cv.addEventListener('pointercancel', function () { S.drag = null; draw(); });

  function shoot(vx, vy) {
    if (S.moving || S.sunk) return;
    S.ball.vx = vx; S.ball.vy = vy; S.moving = true; S.strokes++; ui(); kick();
  }
  S.shoot = shoot;

  /* ── Botões ── */
  $('jg-next').addEventListener('click', function () { S.total += S.strokes; load(S.lvl + 1); });
  $('jg-again').addEventListener('click', function () { S.total = 0; S.scores = []; S.over = false; load(0); });
  $('jg-reset').addEventListener('click', function () {
    if (S.sunk) return;
    var p = PISTAS[S.lvl]; S.ball.x = p.tee[0]; S.ball.y = p.tee[1]; S.ball.vx = S.ball.vy = 0; S.moving = false; S.drag = null;
    if (S.strokes) { S.strokes++; ui(); }               // repor custa uma tacada (penalização)
    draw();
  });
  if (window.VG) window.VG.onLang.push(function () { if (S.over) fim(); else if (S.sunk) msg(t('jg_in')); });

  // Só desenha/anima quando está visível
  load(0);
})();
