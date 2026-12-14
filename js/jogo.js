/* Desafio Vizelgolfe — minigolfe com 18 pistas dinâmicas (moinhos, barreiras, portais, areia, gelo, água, ressaltos).
   Arrasta para trás a partir da bola e solta. */
(function () {
  'use strict';
  var cv = document.getElementById('jogo-canvas');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var W = 800, H = 450, R = 9, HR = 15, B = 18, FR = 1000 / 60;   // tamanho lógico, raio da bola, raio do buraco, bordo, ms por frame
  var $ = function (id) { return document.getElementById(id); };
  var t = function (k, v) { return window.VG ? window.VG.t(k, v) : k; };

  /* ── Pistas ──
     walls [x,y,w,h]; sand/ice/water [x,y,w,h]; boost [x,y,w,h,dx,dy]; bump [x,y,r]; portals [ax,ay,bx,by];
     movers {x,y,w,h,ax,ay,per,ph} (oscila); mills {x,y,len,th,per,bars,ph} (gira; per<0 = sentido contrário);
     gates {x,y,w,h,per,duty,ph} (abre e fecha) */
  var PISTAS = [
    /* 1 */ { par: 2, tee: [100, 225], hole: [700, 225], walls: [[300, B, 26, 130], [300, 302, 26, 130]] },
    /* 2 */ { par: 3, tee: [100, 110], hole: [700, 110], walls: [[375, B, 26, 290]], movers: [{ x: 570, y: 100, w: 20, h: 90, ax: 0, ay: 95, per: 3600, ph: 0 }] },
    /* 3 */ { par: 3, tee: [100, 225], hole: [700, 225], walls: [], movers: [{ x: 340, y: 160, w: 120, h: 130, ax: 0, ay: 85, per: 4400, ph: 0 }] },
    /* 4 */ { par: 3, tee: [100, 225], hole: [700, 225], walls: [[380, B, 26, 120], [380, 312, 26, 120]], mills: [{ x: 393, y: 225, len: 150, th: 12, per: 5200, bars: 1 }] },
    /* 5 */ { par: 3, tee: [100, 225], hole: [700, 225], walls: [], sand: [[250, 110, 220, 230]], mills: [{ x: 600, y: 225, len: 120, th: 10, per: 5000, bars: 1 }] },
    /* 6 */ { par: 3, tee: [100, 225], hole: [700, 225], walls: [], water: [[330, B, 140, 170], [330, 262, 140, 170]] },
    /* 7 */ { par: 3, tee: [100, 110], hole: [700, 340], walls: [[300, B, 26, 300], [520, 132, 26, 300]], ice: [[B, B, W - 2 * B, H - 2 * B]] },
    /* 8 */ { par: 3, tee: [100, 225], hole: [700, 225], walls: [], movers: [{ x: 330, y: 100, w: 26, h: 140, ax: 0, ay: 80, per: 3200, ph: 0 }, { x: 470, y: 220, w: 26, h: 130, ax: 0, ay: 80, per: 3200, ph: Math.PI }] },
    /* 9 */ { par: 3, tee: [100, 225], hole: [700, 225], walls: [], bump: [[300, 150, 26], [300, 300, 26], [420, 225, 30], [540, 150, 26], [540, 300, 26]] },
    /* 10 */ { par: 3, tee: [100, 225], hole: [700, 225], walls: [[380, B, 26, 414]], portals: [[300, 120, 500, 330], [300, 330, 500, 120]] },
    /* 11 */ { par: 3, tee: [100, 350], hole: [700, 100], walls: [[380, 180, 26, 252]], boost: [[170, 290, 150, 110, 0.7, -0.7], [520, 60, 150, 90, 1, 0]] },
    /* 12 */ { par: 4, tee: [100, 225], hole: [700, 225], walls: [[270, B, 26, 120], [270, 312, 26, 120], [520, B, 26, 120], [520, 312, 26, 120]],
              mills: [{ x: 283, y: 225, len: 150, th: 12, per: 4800, bars: 1 }, { x: 533, y: 225, len: 150, th: 12, per: -4200, bars: 1 }] },
    /* 13 */ { par: 4, tee: [100, 80], hole: [700, 370], walls: [[220, B, 26, 290], [540, B, 26, 290]], movers: [{ x: 380, y: 92, w: 26, h: 340, ax: 0, ay: 50, per: 3800, ph: 0 }] },
    /* 14 */ { par: 4, tee: [100, 225], hole: [700, 225], walls: [], sand: [[340, 160, 120, 130]],
              water: [[220, B, 100, 150], [220, 282, 100, 150], [480, B, 100, 200], [480, 310, 100, 122]] },
    /* 15 */ { par: 3, tee: [100, 225], hole: [700, 225], walls: [[380, B, 26, 160], [380, 272, 26, 160]], gates: [{ x: 380, y: 178, w: 26, h: 94, per: 3000, duty: 0.5, ph: 0 }] },
    /* 16 */ { par: 4, tee: [100, 225], hole: [745, 225], walls: [[560, B, 26, 115], [560, 317, 26, 115]], mills: [{ x: 665, y: 225, len: 150, th: 12, per: 5000, bars: 1 }] },
    /* 17 */ { par: 4, tee: [90, 90], hole: [710, 375], walls: [[B, 150, 500, 26], [282, 290, 500, 26]], bump: [[560, 233, 18], [420, 374, 18]] },
    /* 18 */ { par: 5, tee: [90, 225], hole: [730, 225], walls: [[260, B, 26, 414]], portals: [[200, 225, 330, 110]],
              bump: [[430, 150, 24], [430, 300, 24]], water: [[520, B, 60, 165], [520, 267, 60, 165]],
              mills: [{ x: 655, y: 225, len: 100, th: 10, per: 4400, bars: 1 }] }
  ];
  var OUTER = [[0, 0, W, B], [0, H - B, W, B], [0, 0, B, H], [W - B, 0, B, H]];

  var S = { lvl: 0, strokes: 0, total: 0, scores: [], moving: false, sunk: false, over: false, time: 0,
            ball: { x: 0, y: 0, vx: 0, vy: 0, pcd: 0 }, last: [0, 0], drag: null, raf: 0, visible: true, splash: 0, flash: 0 };
  window.__vizelgolfeJogo = S;                         // usado nos testes automáticos
  S.PISTAS = PISTAS;

  function best() { try { return parseInt(localStorage.getItem('vg_best18'), 10) || 0; } catch (e) { return 0; } }
  function setBest(n) { try { localStorage.setItem('vg_best18', String(n)); } catch (e) {} }
  function parTotal() { return PISTAS.reduce(function (a, p) { return a + p.par; }, 0); }

  /* ── Elementos dinâmicos (função do tempo) ── */
  function bodies(h, tm) {                              // retorna corpos retangulares (possivelmente rodados) com velocidade de superfície
    var out = [], i, k;
    (h.movers || []).forEach(function (m) {
      var s = Math.sin(tm / m.per * 6.2832 + m.ph), s0 = Math.sin((tm - FR) / m.per * 6.2832 + m.ph);
      out.push({ cx: m.x + (m.ax || 0) * s + m.w / 2, cy: m.y + (m.ay || 0) * s + m.h / 2, hw: m.w / 2, hh: m.h / 2, ang: 0,
                 vx: (m.ax || 0) * (s - s0), vy: (m.ay || 0) * (s - s0), om: 0 });
    });
    (h.mills || []).forEach(function (m) {
      var om = 6.2832 / m.per, n = m.bars || 1;          // rad/ms (com sinal)
      for (k = 0; k < n; k++) out.push({ cx: m.x, cy: m.y, hw: m.len / 2, hh: m.th / 2, ang: om * tm + (m.ph || 0) + k * Math.PI / n, vx: 0, vy: 0, om: om * FR });
    });
    (h.gates || []).forEach(function (g) {
      if (gateOpen(g, tm)) return;
      out.push({ cx: g.x + g.w / 2, cy: g.y + g.h / 2, hw: g.w / 2, hh: g.h / 2, ang: 0, vx: 0, vy: 0, om: 0 });
    });
    return out;
  }
  function gateOpen(g, tm) { return ((tm / g.per + (g.ph || 0)) % 1 + 1) % 1 < g.duty; }

  /* ── Física (pura: usada no jogo e na simulação) ── */
  function inRect(b, r) { return b.x > r[0] && b.x < r[0] + r[2] && b.y > r[1] && b.y < r[1] + r[3]; }
  function collideAABB(b, w) {
    var cx = Math.max(w[0], Math.min(b.x, w[0] + w[2])), cy = Math.max(w[1], Math.min(b.y, w[1] + w[3]));
    var dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy;
    if (d2 >= R * R) return;
    if (d2 === 0) {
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
  function collideBody(b, o) {                          // retângulo rodado com velocidade de superfície
    var c = Math.cos(o.ang), s = Math.sin(o.ang), dx = b.x - o.cx, dy = b.y - o.cy;
    var lx = dx * c + dy * s, ly = -dx * s + dy * c;
    var qx = Math.max(-o.hw, Math.min(lx, o.hw)), qy = Math.max(-o.hh, Math.min(ly, o.hh));
    var ex = lx - qx, ey = ly - qy, d2 = ex * ex + ey * ey, nlx, nly;
    if (d2 >= R * R) return;
    if (d2 < 1e-9) {                                    // centro dentro: sai pelo lado mais próximo
      var a = o.hw - Math.abs(lx), bb = o.hh - Math.abs(ly);
      if (a < bb) { nlx = lx >= 0 ? 1 : -1; nly = 0; qx = nlx * o.hw; qy = ly; } else { nlx = 0; nly = ly >= 0 ? 1 : -1; qx = lx; qy = nly * o.hh; }
    } else { var d = Math.sqrt(d2); nlx = ex / d; nly = ey / d; }
    var nx = nlx * c - nly * s, ny = nlx * s + nly * c;  // normal em coordenadas do mundo
    var px = o.cx + qx * c - qy * s, py = o.cy + qx * s + qy * c;   // ponto de contacto
    b.x = px + nx * R; b.y = py + ny * R;
    var svx = o.vx - o.om * (py - o.cy), svy = o.vy + o.om * (px - o.cx);   // velocidade da superfície nesse ponto
    var rvx = b.vx - svx, rvy = b.vy - svy, vn = rvx * nx + rvy * ny;
    if (vn < 0) { rvx -= 1.8 * vn * nx; rvy -= 1.8 * vn * ny; rvx *= .94; rvy *= .94; }
    b.vx = rvx + svx; b.vy = rvy + svy;
    var sp = Math.hypot(b.vx, b.vy); if (sp > 16) { b.vx *= 16 / sp; b.vy *= 16 / sp; }
  }
  function clampInside(b) {
    if (b.x < B + R) b.x = B + R; if (b.x > W - B - R) b.x = W - B - R;
    if (b.y < B + R) b.y = B + R; if (b.y > H - B - R) b.y = H - B - R;
  }
  /* Avança a bola dt frames. ev recebe: sunk, water. Devolve nada. */
  function stepBall(b, h, tm, dt, ev) {
    var sp = Math.hypot(b.vx, b.vy), n = Math.max(1, Math.ceil(sp * dt / 3)), i, j;
    var statics = OUTER.concat(h.walls);
    for (i = 0; i < n; i++) {
      var tt = tm + FR * dt * (i + 1) / n;
      b.x += b.vx * dt / n; b.y += b.vy * dt / n;
      for (j = 0; j < statics.length; j++) collideAABB(b, statics[j]);
      var bs = bodies(h, tt); for (j = 0; j < bs.length; j++) collideBody(b, bs[j]);
      (h.bump || []).forEach(function (u) {
        var dx = b.x - u[0], dy = b.y - u[1], d = Math.hypot(dx, dy), m = R + u[2];
        if (d < m && d > 0) {
          var nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
          b.x = u[0] + nx * m; b.y = u[1] + ny * m;
          if (vn < 0) { b.vx -= 2.1 * vn * nx; b.vy -= 2.1 * vn * ny; ev.bump = (ev.bump || 0) + 1; }
          var s2 = Math.hypot(b.vx, b.vy); if (s2 > 14) { b.vx *= 14 / s2; b.vy *= 14 / s2; }
        }
      });
      if (b.pcd > 0) b.pcd -= dt / n;
      else (h.portals || []).forEach(function (p) {
        [[p[0], p[1], p[2], p[3]], [p[2], p[3], p[0], p[1]]].forEach(function (q) {
          if (b.pcd <= 0 && Math.hypot(b.x - q[0], b.y - q[1]) < 16) {
            var s2 = Math.hypot(b.vx, b.vy) || 1; b.x = q[2] + b.vx / s2 * 26; b.y = q[3] + b.vy / s2 * 26; b.pcd = 25; ev.portal = (ev.portal || 0) + 1;
          }
        });
      });
      clampInside(b);
      var k;
      for (k = 0; k < (h.water || []).length; k++) if (inRect(b, h.water[k])) { ev.water = true; return; }
      var d = Math.hypot(b.x - h.hole[0], b.y - h.hole[1]);
      if (d < HR - 3 && Math.hypot(b.vx, b.vy) < 9.5) { ev.sunk = true; return; }
      if (d < HR + 6 && d > 0) { var pull = 0.045 * dt; b.vx += (h.hole[0] - b.x) / d * pull * 4; b.vy += (h.hole[1] - b.y) / d * pull * 4; }
    }
    var fr = 0.985;
    if ((h.sand || []).some(function (r) { return inRect(b, r); })) fr = 0.945;
    else if ((h.ice || []).some(function (r) { return inRect(b, r); })) fr = 0.9965;
    var f = Math.pow(fr, dt); b.vx *= f; b.vy *= f;
    (h.boost || []).forEach(function (r) {
      if (inRect(b, r)) { b.vx += r[4] * 0.3 * dt; b.vy += r[5] * 0.3 * dt; var s2 = Math.hypot(b.vx, b.vy); if (s2 > 13) { b.vx *= 13 / s2; b.vy *= 13 / s2; } }
    });
    if (Math.hypot(b.vx, b.vy) < 0.09) { b.vx = b.vy = 0; ev.stopped = true; }
  }
  /* Simulação sem desenho: devolve {x,y,res,frames}. Usada nos testes para provar que cada pista tem solução. */
  S.sim = function (hi, x, y, vx, vy, tm, maxF) {
    var h = PISTAS[hi], b = { x: x, y: y, vx: vx, vy: vy, pcd: 0 }, ev = {}, f = 0;
    maxF = maxF || 2200;
    while (f < maxF) { stepBall(b, h, tm + f * FR, 1, ev); f++; if (ev.sunk) return { x: b.x, y: b.y, res: 'sunk', frames: f }; if (ev.water) return { x: b.x, y: b.y, res: 'water', frames: f }; if (ev.stopped) return { x: b.x, y: b.y, res: 'stop', frames: f }; }
    return { x: b.x, y: b.y, res: 'stop', frames: f };
  };

  /* ── Estado do jogo ── */
  function load(i) {
    var p = PISTAS[i]; S.lvl = i; S.strokes = 0; S.moving = false; S.sunk = false; S.drag = null;
    S.ball.x = p.tee[0]; S.ball.y = p.tee[1]; S.ball.vx = S.ball.vy = 0; S.ball.pcd = 0; S.last = [p.tee[0], p.tee[1]];
    ui(); msg(''); show('jg-next', false); show('jg-again', false); show('jg-skip', false); draw();
  }
  S.load = load;
  function show(id, on) { var e = $(id); if (e) e.classList.toggle('hidden', !on); }
  function msg(s) { $('jg-msg').textContent = s; }
  function ui() {
    $('jg-hole').textContent = (S.lvl + 1) + '/' + PISTAS.length;
    $('jg-par').textContent = PISTAS[S.lvl].par;
    $('jg-strokes').textContent = S.strokes;
    $('jg-total').textContent = S.total + S.strokes;
    var b = best(); $('jg-best').textContent = b ? String(b) : '—';
    var nm = $('jg-name'); if (nm) nm.textContent = t('jg_n' + (S.lvl + 1));
    var c = $('jg-card');
    if (c) {
      if (!c.children.length) PISTAS.forEach(function (p, i) { var e = document.createElement('span'); e.className = 'jg-cell'; e.setAttribute('data-i', i); c.appendChild(e); });
      PISTAS.forEach(function (p, i) {
        var e = c.children[i], sc = S.scores[i];
        e.textContent = sc != null ? sc : (i + 1);
        e.className = 'jg-cell' + (i === S.lvl && !S.over ? ' now' : '') + (sc != null ? (sc === 1 ? ' hio' : sc < p.par ? ' under' : sc === p.par ? ' par' : ' over') : '');
        e.title = t('jg_n' + (i + 1)) + ' · par ' + p.par;
      });
    }
    if (S.strokes >= PISTAS[S.lvl].par + 4 && !S.sunk) show('jg-skip', true);
  }
  function sink() {
    var p = PISTAS[S.lvl];
    S.ball.x = p.hole[0]; S.ball.y = p.hole[1]; S.ball.vx = S.ball.vy = 0; S.moving = false; S.sunk = true;
    S.scores[S.lvl] = S.strokes; S.flash = 40;
    show('jg-skip', false); ui();
    msg(S.strokes === 1 ? t('jg_hio') : t('jg_in'));
    if (S.lvl < PISTAS.length - 1) show('jg-next', true); else fim();
  }
  function fim() {
    S.over = true;
    var par = parTotal(), n = S.total + S.strokes;
    var r = n < par ? t('jg_r1') : n === par ? t('jg_r2') : t('jg_r3');
    var b = best(), novo = !b || n < b; if (novo) setBest(n);
    msg(t('jg_end', { n: n, p: par }) + ' ' + r + (novo ? ' ' + t('jg_new') : ''));
    show('jg-again', true); ui();
  }
  function drown() {
    S.ball.x = S.last[0]; S.ball.y = S.last[1]; S.ball.vx = S.ball.vy = 0; S.moving = false; S.splash = 50;
    S.strokes++; ui(); msg(t('jg_splash'));
  }

  /* ── Desenho ── */
  function rr(x, y, w, h) { ctx.fillRect(x, y, w, h); }
  function draw() {
    var p = PISTAS[S.lvl], b = S.ball, tm = S.time;
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1f6a53'); g.addColorStop(1, '#154a3a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = .06; ctx.fillStyle = '#fff';
    for (var x = 0; x < W; x += 40) ctx.fillRect(x, 0, 20, H);
    ctx.globalAlpha = 1;
    (p.sand || []).forEach(function (r) { ctx.fillStyle = '#d4bd84'; rr(r[0], r[1], r[2], r[3]); ctx.fillStyle = 'rgba(120,90,30,.25)'; for (var i = 0; i < r[2] * r[3] / 500; i++) rr(r[0] + (i * 53 % r[2]), r[1] + (i * 97 % r[3]), 2, 2); });
    (p.ice || []).forEach(function (r) { ctx.fillStyle = 'rgba(190,228,245,.55)'; rr(r[0], r[1], r[2], r[3]); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; for (var i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(r[0] + 60 + i * 90, r[1]); ctx.lineTo(r[0] + i * 90, r[1] + r[3]); ctx.stroke(); } });
    (p.water || []).forEach(function (r) {
      ctx.fillStyle = '#245f9e'; rr(r[0], r[1], r[2], r[3]);
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
      for (var yy = r[1] + 14; yy < r[1] + r[3]; yy += 22) { ctx.beginPath(); for (var xx = r[0]; xx <= r[0] + r[2]; xx += 8) { var wy = yy + Math.sin(xx / 14 + tm / 380 + yy) * 3; if (xx === r[0]) ctx.moveTo(xx, wy); else ctx.lineTo(xx, wy); } ctx.stroke(); }
    });
    (p.boost || []).forEach(function (r) {
      ctx.fillStyle = 'rgba(232,184,75,.22)'; rr(r[0], r[1], r[2], r[3]);
      var ang = Math.atan2(r[5], r[4]), off = (tm / 40) % 40;
      ctx.save(); ctx.beginPath(); ctx.rect(r[0], r[1], r[2], r[3]); ctx.clip(); ctx.translate(r[0] + r[2] / 2, r[1] + r[3] / 2); ctx.rotate(ang);
      ctx.strokeStyle = '#f6e3a1'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (var k = -4; k < 5; k++) { var cx = k * 40 + off - 20; ctx.beginPath(); ctx.moveTo(cx - 8, -12); ctx.lineTo(cx + 6, 0); ctx.lineTo(cx - 8, 12); ctx.stroke(); }
      ctx.restore();
    });
    (p.portals || []).forEach(function (q, i) {
      [[q[0], q[1]], [q[2], q[3]]].forEach(function (c, j) {
        var ph = tm / 500 + i + j;
        ctx.fillStyle = '#0d1b4b'; ctx.beginPath(); ctx.arc(c[0], c[1], 19, 0, 7); ctx.fill();
        ctx.strokeStyle = j ? '#f6e3a1' : '#8fd3ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(c[0], c[1], 17, ph, ph + 4.2); ctx.stroke();
        ctx.beginPath(); ctx.arc(c[0], c[1], 9, -ph, -ph + 3.5); ctx.stroke();
      });
    });
    OUTER.concat(p.walls).forEach(function (w) {
      ctx.fillStyle = '#0d1b4b'; ctx.fillRect(w[0], w[1], w[2], w[3]);
      ctx.strokeStyle = '#e8b84b'; ctx.lineWidth = 2; ctx.strokeRect(w[0] + 1, w[1] + 1, w[2] - 2, w[3] - 2);
    });
    (p.gates || []).forEach(function (gt) {
      var open = gateOpen(gt, tm);
      ctx.globalAlpha = open ? .25 : 1; ctx.fillStyle = '#16337a'; ctx.fillRect(gt.x, gt.y, gt.w, gt.h);
      ctx.strokeStyle = '#f6e3a1'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.strokeRect(gt.x + 1, gt.y + 1, gt.w - 2, gt.h - 2); ctx.setLineDash([]); ctx.globalAlpha = 1;
    });
    bodies(p, tm).forEach(function (o) {
      if ((p.gates || []).length && !o.om && !o.vx && !o.vy) return;     // portas já desenhadas
      ctx.save(); ctx.translate(o.cx, o.cy); ctx.rotate(o.ang);
      ctx.fillStyle = o.om ? '#16337a' : '#0d1b4b'; ctx.fillRect(-o.hw, -o.hh, o.hw * 2, o.hh * 2);
      ctx.strokeStyle = o.om ? '#f6e3a1' : '#e8b84b'; ctx.lineWidth = 2; ctx.strokeRect(-o.hw + 1, -o.hh + 1, o.hw * 2 - 2, o.hh * 2 - 2);
      ctx.restore();
    });
    (p.mills || []).forEach(function (m) { ctx.fillStyle = '#e8b84b'; ctx.beginPath(); ctx.arc(m.x, m.y, 8, 0, 7); ctx.fill(); ctx.fillStyle = '#0d1b4b'; ctx.beginPath(); ctx.arc(m.x, m.y, 3, 0, 7); ctx.fill(); });
    (p.bump || []).forEach(function (u) {
      var pulse = 1 + Math.max(0, S.flash) * 0;
      var gr = ctx.createRadialGradient(u[0] - u[2] * .3, u[1] - u[2] * .3, 2, u[0], u[1], u[2]); gr.addColorStop(0, '#2b4fa8'); gr.addColorStop(1, '#0d1b4b');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(u[0], u[1], u[2] * pulse, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e8b84b'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#f6e3a1'; ctx.beginPath(); ctx.arc(u[0], u[1], u[2] * .3, 0, 7); ctx.fill();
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
    if (S.sunk && S.flash > 0) {                       // brilho dourado ao entrar
      ctx.strokeStyle = 'rgba(246,227,161,' + (S.flash / 40) + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(p.hole[0], p.hole[1], HR + (40 - S.flash) * 1.2, 0, 7); ctx.stroke();
    }
    if (S.splash > 0) {                                // respingo quando cai à água
      ctx.fillStyle = 'rgba(143,211,255,' + (S.splash / 80) + ')'; ctx.beginPath(); ctx.arc(S.last[0], S.last[1], 18 + (50 - S.splash) * .5, 0, 7); ctx.fill();
    }
  }

  /* ── Ciclo de animação: os obstáculos movem-se sempre que o jogo está visível ── */
  var lastTs = 0;
  function loop(ts) {
    S.raf = 0;
    if (!S.visible || document.hidden) { lastTs = 0; return; }
    var dt = lastTs ? Math.min(2.5, (ts - lastTs) / FR) : 1; lastTs = ts;
    S.time += dt * FR;
    if (S.flash > 0) S.flash -= dt; if (S.splash > 0) S.splash -= dt;
    if (S.moving) {
      var ev = {};
      stepBall(S.ball, PISTAS[S.lvl], S.time, dt, ev);
      if (ev.water) drown(); else if (ev.sunk) sink(); else if (ev.stopped) S.moving = false;
    }
    draw();
    S.raf = requestAnimationFrame(loop);
  }
  function kick() { if (!S.raf) { lastTs = 0; S.raf = requestAnimationFrame(loop); } }
  S.tick = function (frames) {                          // avança frames sem esperar pelo relógio (testes)
    var ev;
    for (var i = 0; i < frames; i++) {
      S.time += FR;
      if (S.moving) { ev = {}; stepBall(S.ball, PISTAS[S.lvl], S.time, 1, ev); if (ev.water) drown(); else if (ev.sunk) sink(); else if (ev.stopped) S.moving = false; }
    }
    draw();
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { S.visible = es[0].isIntersecting; if (S.visible) kick(); }, { threshold: 0.05 }).observe(cv);
  } else kick();
  document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });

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
    S.last = [S.ball.x, S.ball.y]; S.ball.vx = vx; S.ball.vy = vy; S.moving = true; S.strokes++; ui(); kick();
  }
  S.shoot = shoot;

  /* ── Botões ── */
  $('jg-next').addEventListener('click', function () { S.total += S.strokes; load(S.lvl + 1); });
  $('jg-again').addEventListener('click', function () { S.total = 0; S.scores = []; S.over = false; load(0); });
  $('jg-reset').addEventListener('click', function () {
    if (S.sunk) return;
    var p = PISTAS[S.lvl]; S.ball.x = p.tee[0]; S.ball.y = p.tee[1]; S.ball.vx = S.ball.vy = 0; S.moving = false; S.drag = null; S.last = [p.tee[0], p.tee[1]];
    if (S.strokes) { S.strokes++; ui(); }               // repor custa uma tacada (penalização)
    draw();
  });
  var sk = $('jg-skip');
  if (sk) sk.addEventListener('click', function () {   // desbloqueio: conta par + 4 e passa à pista seguinte
    if (S.sunk) return;
    S.strokes = PISTAS[S.lvl].par + 4; S.scores[S.lvl] = S.strokes; S.moving = false; S.sunk = true; S.ball.x = PISTAS[S.lvl].hole[0]; S.ball.y = PISTAS[S.lvl].hole[1];
    show('jg-skip', false); ui(); msg(t('jg_skipped'));
    if (S.lvl < PISTAS.length - 1) show('jg-next', true); else fim();
    draw();
  });
  if (window.VG) window.VG.onLang.push(function () { ui(); if (S.over) fim(); else if (S.sunk) msg(t('jg_in')); });

  load(0);
  kick();
})();
