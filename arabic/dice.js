/* Объёмный бросок d20: икосаэдр с физикой падает на стол, рисуется крупными пикселями на canvas.
   Число заранее известно (его даёт сервер): траектория считается честно, а нумерация граней поворачивается
   так, чтобы на верхней грани оказалось это число. Библиотек нет.
   DICE.create(canvas, { manual }) → { press(), move(u, v), release(), result(n), show(n), onrest, onhit, step(dt), state }
   move – где палец, в долях ширины и высоты холста: кубик идёт за ним над столом. Отпустили – сразу падает:
   неподвижная рука роняет, взмах бросает. Ответ сервера ещё не пришёл – кубик крутится волчком на столе. */
(function () {
  'use strict';
  var W = 176, H = 120;                       // размер кадра в «крупных» пикселях
  var TX = 3.7, TZ = 2.5, RIM = 0.55, G = 34; // полуразмеры стола, высота бортика, тяжесть
  var INERTIA = 0.29;                         // момент инерции сплошного икосаэдра при m = R = 1
  var DT = 1 / 240, FOC = 205;

  /* --- геометрия --- */
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function lim(x, m) { return Math.max(-m, Math.min(m, x)); }
  function ease(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
  var P = (1 + Math.sqrt(5)) / 2;
  var V = [[-1, P, 0], [1, P, 0], [-1, -P, 0], [1, -P, 0], [0, -1, P], [0, 1, P], [0, -1, -P], [0, 1, -P], [P, 0, -1], [P, 0, 1], [-P, 0, -1], [-P, 0, 1]].map(norm);
  var F = [], N = [];
  (function () {
    var edge = 1.06;
    function near(a, b) { return Math.sqrt(dot(sub(V[a], V[b]), sub(V[a], V[b]))) < edge; }
    for (var a = 0; a < 12; a++) for (var b = a + 1; b < 12; b++) for (var c = b + 1; c < 12; c++) {
      if (!near(a, b) || !near(b, c) || !near(a, c)) continue;
      var n = norm(cross(sub(V[b], V[a]), sub(V[c], V[a])));
      if (dot(n, V[a]) < 0) { F.push([a, c, b]); n = [-n[0], -n[1], -n[2]]; } else F.push([a, b, c]);
      N.push(n);
    }
  })();
  // Нумерация: на противоположных гранях в сумме 21, соседние числа далеко друг от друга
  var BASE = [];
  (function () {
    var order = [20, 8, 14, 2, 17, 5, 11, 18, 6, 9], k = 0;
    F.forEach(function (f, i) {
      if (BASE[i]) return;
      var op = 0; N.forEach(function (n, j) { if (dot(n, N[i]) < -0.99) op = j; });
      BASE[i] = { n: order[k], up: f[0] }; BASE[op] = { n: 21 - order[k], up: F[op][0] }; k++;
    });
  })();
  // 60 поворотов икосаэдра как перестановки вершин
  var ROT = [];
  (function () {
    function frame(a, b) { var x = V[a], z = norm(cross(V[a], V[b])); return [x, cross(z, x), z]; }
    var A = frame(F[0][0], F[0][1]);
    for (var a = 0; a < 12; a++) for (var b = 0; b < 12; b++) {
      var d = dot(V[a], V[b]); if (d < 0.4 || d > 0.5) continue;
      var B = frame(a, b);
      ROT.push(V.map(function (v) {
        var c = [dot(v, A[0]), dot(v, A[1]), dot(v, A[2])];
        var w = [0, 1, 2].map(function (i) { return c[0] * B[0][i] + c[1] * B[1][i] + c[2] * B[2][i]; });
        var best = 0; V.forEach(function (u, i) { if (dot(u, w) > dot(V[best], w)) best = i; });
        return best;
      }));
    }
  })();
  function faceOf(vs) { for (var i = 0; i < 20; i++) if (vs.every(function (v) { return F[i].indexOf(v) >= 0; })) return i; return -1; }
  // Все нумерации, у которых на грани top стоит число n (их три – отличаются поворотом цифры)
  function labelsFor(top, n) {
    return ROT.map(function (p) {
      var L = []; F.forEach(function (f, i) { L[faceOf(f.map(function (v) { return p[v]; }))] = { n: BASE[i].n, up: p[BASE[i].up] }; });
      return L;
    }).filter(function (L) { return L[top].n === n; });
  }

  /* --- повороты: кватернион [w,x,y,z] --- */
  function qmul(a, b) {
    return [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
      a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
  }
  function qn(q) { var l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]); return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; }
  function spin(q, w, dt) { var d = qmul([0, w[0], w[1], w[2]], q); return qn([q[0] + d[0] * dt / 2, q[1] + d[1] * dt / 2, q[2] + d[2] * dt / 2, q[3] + d[3] * dt / 2]); }
  function mat(q) {
    var w = q[0], x = q[1], y = q[2], z = q[3];
    return [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
      2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];
  }
  function rot(m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; }
  function topFace(q) { var m = mat(q), b = 0, by = -2; N.forEach(function (n, i) { var y = m[3] * n[0] + m[4] * n[1] + m[5] * n[2]; if (y > by) { by = y; b = i; } }); return b; }
  function level(q) { // довернуть так, чтобы верхняя грань легла ровно
    var n = rot(mat(q), N[topFace(q)]), ax = cross(n, [0, 1, 0]);
    return qn(qmul(qn([1 + n[1], ax[0], ax[1], ax[2]]), q));
  }
  function nlerp(a, b, k) {
    var s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
    return qn([0, 1, 2, 3].map(function (i) { return a[i] * (1 - k) + s * b[i] * k; }));
  }
  var REST_Y = dot(N[0], V[F[0][0]]);         // высота центра, когда кубик лежит на грани

  /* --- физика: удары вершин о стол и бортики --- */
  function simulate(p, q, v, w) {
    p = p.slice(); v = v.slice(); w = w.slice();
    var tr = [], hits = [], calm = 0, lastHit = -1;
    for (var s = 0; s < 240 * 3.4; s++) {
      v[1] -= G * DT;
      p[0] += v[0] * DT; p[1] += v[1] * DT; p[2] += v[2] * DT;
      q = spin(q, w, DT);
      var m = mat(q), R = V.map(function (u) { return rot(m, u); }), it, i, k, deep = [0, 0, 0, 0, 0], power = 0;
      for (it = 0; it < 4; it++) for (i = 0; i < 12; i++) {
        var r = R[i], x = p[0] + r[0], y = p[1] + r[1], z = p[2] + r[2];
        for (k = 0; k < 5; k++) {
          var pen = k === 0 ? -y : k === 1 ? -TX - x : k === 2 ? x - TX : k === 3 ? -TZ - z : z - TZ;
          if (pen <= 0) continue;
          var n = k === 0 ? [0, 1, 0] : k === 1 ? [1, 0, 0] : k === 2 ? [-1, 0, 0] : k === 3 ? [0, 0, 1] : [0, 0, -1];
          if (pen > deep[k]) deep[k] = pen;
          var c = cross(w, r), u = [v[0] + c[0], v[1] + c[1], v[2] + c[2]], un = dot(u, n);
          if (un >= 0) continue;
          var rn = cross(r, n), e = it === 0 && un < -1.6 ? (k ? 0.5 : 0.44) : 0;
          var j = -(1 + e) * un / (1 + dot(rn, rn) / INERTIA);
          if (-un > power) power = -un;
          push(j, n, r);
          c = cross(w, r); u = [v[0] + c[0], v[1] + c[1], v[2] + c[2]]; un = dot(u, n);
          var t = [u[0] - n[0] * un, u[1] - n[1] * un, u[2] - n[2] * un], tl = Math.sqrt(dot(t, t));
          if (tl > 1e-5) {
            t = [t[0] / tl, t[1] / tl, t[2] / tl];
            var rt = cross(r, t);
            push(-Math.min(0.32 * j, tl / (1 + dot(rt, rt) / INERTIA)), t, r);
          }
        }
      }
      p[1] += deep[0] * 0.6; p[0] += (deep[1] - deep[2]) * 0.6; p[2] += (deep[3] - deep[4]) * 0.6;
      var f = deep[0] > 0 ? 0.9965 : 0.9998;
      w[0] *= f; w[1] *= f; w[2] *= f;
      if (power > 2.2 && s - lastHit > 14) { hits.push({ t: s * DT, f: Math.min(1, power / 13), p: p.slice() }); lastHit = s; }
      tr.push([p[0], p[1], p[2], q[0], q[1], q[2], q[3]]);
      calm = dot(v, v) < 0.03 && dot(w, w) < 0.08 && p[1] < REST_Y + 0.03 ? calm + 1 : 0;
      if (calm > 14) return { tr: tr, hits: hits, q: q, p: p };
    }
    return null;
    function push(j, n, r) {
      v[0] += j * n[0]; v[1] += j * n[1]; v[2] += j * n[2];
      var a = cross(r, n); w[0] += a[0] * j / INERTIA; w[1] += a[1] * j / INERTIA; w[2] += a[2] * j / INERTIA;
    }
  }
  // Бросок со скоростью v0 и закруткой w0: перебираем чуть разные и берём тот, где цифра легла почти прямо
  function plan(p, q, v0, w0, n) {
    var best = null, t0 = Date.now(), ex = Math.max(1.9, Math.abs(p[0])), ez = Math.max(1, Math.abs(p[2]));
    for (var k = 0; k < 60 && !(best && Date.now() - t0 > 30); k++) { // не дольше пары кадров: кубик падает сразу
      var r = function (d) { return (Math.random() - 0.5) * d; };
      var v = [v0[0] + r(1.6), v0[1], v0[2] + r(1.6)], w = [w0[0] + r(9), w0[1] + r(9), w0[2] + r(9)];
      var s = simulate(p, q, v, w); if (!s) continue;
      var end = level(s.q), top = topFace(end), m = mat(end), T = s.tr.length * DT;
      labelsFor(top, n).forEach(function (L) {
        var u = rot(m, V[L[top].up]), tilt = Math.abs(Math.atan2(u[0], -u[2]));
        var bad = tilt * 3 + Math.max(0, Math.abs(s.p[0]) - ex) * 2 + Math.max(0, Math.abs(s.p[2]) - ez) * 2 + Math.max(0, 0.6 - T) * 3 + Math.max(0, T - 2.4) * 3;
        if (!best || bad < best.bad) best = { bad: bad, sim: s, end: end, top: top, L: L, T: T };
      });
      if (best && best.bad < 0.45) break;
    }
    return best;
  }

  /* --- рисование --- */
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (x) { return x / 16 - 0.47; });
  var DIE = [[13, 26, 58], [20, 42, 88], [30, 64, 124], [44, 93, 168], [78, 132, 204], [134, 180, 232], [196, 222, 248]];
  var HOT = [[120, 76, 20], [160, 104, 30], [196, 134, 42], [227, 180, 90], [240, 204, 124], [250, 226, 164], [255, 244, 210]];
  var WOOD = [[38, 21, 13], [54, 31, 18], [74, 43, 25], [95, 57, 33], [118, 73, 42], [142, 91, 53]];
  var RIMC = [[28, 15, 9], [46, 26, 15], [70, 40, 23], [104, 63, 36], [150, 98, 57], [178, 122, 74]];
  var GLYPH = ['0110100110011001100110010110', '0010011000100010001000100111', '0110100100010010010010001111', '1110000100010110000100011110', '1001100110011111000100010001',
    '1111100011100001000110010110', '0110100010001110100110010110', '1111000100100010010001000100', '0110100110010110100110010110', '0110100110010111000100010110'];
  function ink(n, x, y) { // x, y – клетки надписи от центра; у 6 и 9 снизу черта
    var s = String(n), w = s.length * 5 - 1, cx = Math.floor(x + w / 2), cy = Math.floor(y + 3.5);
    if ((n === 6 || n === 9) && cy === 8 && cx >= 0 && cx < 4) return true;
    if (cx < 0 || cx >= w || cy < 0 || cy > 6 || cx % 5 === 4) return false;
    return GLYPH[+s.charAt(Math.floor(cx / 5))].charAt(cy * 4 + cx % 5) === '1';
  }
  function hash(a, b) { var s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
  var LAMP = norm([-0.5, 1.25, 0.32]);

  function create(cv, opt) {
    opt = opt || {};
    cv.width = W; cv.height = H;
    var cx = cv.getContext('2d'), img = cx.createImageData(W, H), px = img.data, zb = new Float32Array(W * H);
    var me = { state: 'hold', onrest: null, onhit: null, press: press, move: move, release: release, result: result, show: show, step: step, stop: function () { dead = true; } };
    var t = 0, ts = 0, dead = false, last = 0, lastTick = 0, pos = [0, 2.1, 0.9], q = qn([0.8, 0.45, 0.3, 0.2]), L = BASE, cam = 0, glow = 0;
    var want = null, pl = null, hi = 0, dust = [], sparks = [], hold = [0, 2.1, 0.9], spinW = [0.5, 0.9, 0.25];
    var hand = hold.slice(), at0 = hold.slice(), vel = [0, 0, 0], w = [0, 0, 0], topV = null;

    function press() { if (me.state !== 'hold') return; me.state = 'shake'; ts = t; }
    function move(u, v) { // луч из камеры общего вида до высоты, на которой держат кубик; он чуть выше пальца
      var c = Math.cos(0.98), n = Math.sin(0.98), a = (u - 0.5) * W / FOC, b = ((0.5 - v) * H + 10) / FOC;
      var dy = -n + c * b, dz = -c - n * b, k = (hold[1] - 0.25 - n * 10.4) / Math.min(-0.2, dy);
      hand = [lim(a * k, TX - 1.05), hold[1], lim(-0.3 + c * 10.4 + dz * k, TZ - 1.05)];
    }
    function release() {
      if (me.state !== 'shake') return;
      var l = Math.sqrt(vel[0] * vel[0] + vel[2] * vel[2]), k = l > 13 ? 13 / l : l < 1 ? 0 : 1;
      vel = [vel[0] * k, 0, vel[2] * k]; w = [vel[2] * 1.3 + w[0] * 0.35, w[1] * 0.35, -vel[0] * 1.3 + w[2] * 0.35];
      me.state = 'fall'; ts = t;
    }
    function throwIt() {
      pl = plan(pos, q, vel, w, want);
      if (!pl) { show(want); if (me.onrest) me.onrest(want); return; }
      L = pl.L; hi = 0; me.state = 'fly'; ts = t;
    }
    function result(n) { want = n; }
    function show(n) { // без движения: сразу лежит нужной гранью
      var i = 0; q = level(q); i = topFace(q);
      var m = mat(q), best = null, bt = 9;
      labelsFor(i, n).forEach(function (l) { var u = rot(m, V[l[i].up]), a = Math.atan2(u[0], -u[2]); if (Math.abs(a) < Math.abs(bt)) { bt = a; best = l; } });
      q = qn(qmul([Math.cos(bt / 2), 0, Math.sin(bt / 2), 0], q));
      L = best; want = n; pos = [0, REST_Y, 0]; cam = 1; glow = 1; pl = { top: i }; me.state = 'done'; draw();
    }
    function step(dt) {
      t += dt;
      var k, i;
      if (me.state === 'hold') {
        q = spin(q, spinW, dt); pos = [hold[0], hold[1] + Math.sin(t * 2.4) * 0.12, hold[2]];
      } else if (me.state === 'shake') {
        k = Math.min(1, (t - ts) / 0.15);
        w = [Math.sin(t * 31) * 26 * k, Math.cos(t * 23) * 20 * k, Math.sin(t * 27 + 1) * 24 * k];
        q = spin(q, w, dt);
        var go = 1 - Math.exp(-dt * 24), was = at0.slice();
        for (i = 0; i < 3; i++) { at0[i] += (hand[i] - at0[i]) * go; if (dt > 0) vel[i] = mix(vel[i], (at0[i] - was[i]) / dt, 1 - Math.exp(-dt * 30)); }
        pos = [lim(at0[0] + Math.sin(t * 38) * 0.2 * k, TX - 1.02), at0[1] + Math.sin(t * 47 + 1) * 0.16 * k, lim(at0[2] + Math.cos(t * 33) * 0.12 * k, TZ - 1.02)];
        if (t - lastTick > 0.11) { lastTick = t; if (me.onhit) me.onhit(0.1); }
      } else if (me.state === 'fall') {
        if (want) return throwIt();
        vel[1] -= G * dt; q = spin(q, w, dt); slide(dt, 0);
        if (pos[1] <= 1) { // встал на вершину и закрутился волчком
          pos[1] = 1; vel[1] = 0; me.state = 'top'; ts = t; if (me.onhit) me.onhit(0.6);
          var m = mat(q); topV = 0; V.forEach(function (v, j) { if (rot(m, v)[1] < rot(m, V[topV])[1]) topV = j; });
        }
      } else if (me.state === 'top') {
        if (want) { w = [Math.cos(t * 5) * 6, 12, Math.sin(t * 5) * 6]; vel = [lim(vel[0] - pos[0], 3), 1.5, lim(vel[2] - pos[2], 3)]; return throwIt(); }
        var d = rot(mat(q), V[topV]), g = [Math.cos(t * 5) * 0.16, -1, Math.sin(t * 5) * 0.16], ax = cross(d, norm(g));
        q = spin(q, [ax[0] * 14, 17 * Math.min(1, (t - ts) / 0.15 + 0.3), ax[2] * 14], dt); slide(dt, 1.6);
      } else if (me.state === 'fly') {
        var at = t - ts, tr = pl.sim.tr, f = at / DT, a = tr[Math.min(tr.length - 1, Math.floor(f))];
        pos = [a[0], a[1], a[2]]; q = [a[3], a[4], a[5], a[6]];
        k = ease((at - pl.T + 0.14) / 0.14);
        if (k > 0) { q = nlerp(q, pl.end, k); pos[1] = mix(pos[1], REST_Y, k); }
        while (hi < pl.sim.hits.length && pl.sim.hits[hi].t <= at) {
          var h = pl.sim.hits[hi++]; if (me.onhit) me.onhit(h.f);
          if (h.p[1] < 1.3) for (i = 0; i < 3 + h.f * 9; i++) { k = Math.random() * 6.283; dust.push({ p: [h.p[0] + Math.cos(k) * 0.5, 0.06, h.p[2] + Math.sin(k) * 0.5], v: [Math.cos(k) * (1 + 2 * Math.random()), 1.2 * Math.random() + 0.4, Math.sin(k) * (1 + 2 * Math.random())], t: 0.22 + 0.25 * Math.random() }); }
        }
        if (at >= pl.T) { q = pl.end; pos[1] = REST_Y; me.state = 'zoom'; ts = t; }
      } else if (me.state === 'zoom') {
        cam = ease((t - ts - 0.12) / 0.5); glow = ease((t - ts - 0.35) / 0.25);
        if (t - ts > 0.65) {
          me.state = 'done'; cam = glow = 1;
          if (want === 20) for (i = 0; i < 46; i++) { k = Math.random() * 6.283; var s = 1.5 + 3.5 * Math.random(); sparks.push({ p: [pos[0], 1.7, pos[2]], v: [Math.cos(k) * s, 2 + 4 * Math.random(), Math.sin(k) * s], t: 0.5 + 0.6 * Math.random() }); }
          if (me.onrest) me.onrest(want);
        }
      }
      [dust, sparks].forEach(function (A, g) {
        for (i = A.length - 1; i >= 0; i--) { var d = A[i]; d.t -= dt; if (d.t <= 0) { A.splice(i, 1); continue; } d.v[1] -= (g ? 9 : 3) * dt; for (k = 0; k < 3; k++) d.p[k] += d.v[k] * dt; }
      });
      draw();
    }

    function slide(dt, fr) { // едет по столу, от бортиков отскакивает
      var k = Math.exp(-dt * fr);
      for (var i = 0; i < 3; i++) pos[i] += vel[i] * dt;
      [0, 2].forEach(function (i) { var e = (i ? TZ : TX) - 1; if (Math.abs(pos[i]) > e) { pos[i] = lim(pos[i], e); vel[i] *= -0.5; } vel[i] *= k; });
    }
    function draw() {
      // Камера: общий вид стола → наезд на кубик, почти сверху
      var tx = pos[0] * cam, tz = mix(-0.3, pos[2] - 0.05, cam), ty = mix(0.25, 1, cam), an = mix(0.98, 1.2, cam), D = mix(10.4, 5.3, cam), foc = FOC;
      var eye = [tx, ty + Math.sin(an) * D, tz + Math.cos(an) * D], fw = norm(sub([tx, ty, tz], eye)), up = cross([1, 0, 0], fw);
      function proj(p) { var d = sub(p, eye), z = dot(d, fw); return [W / 2 + d[0] / z * foc, H / 2 - dot(d, up) / z * foc, 1 / z]; }
      function put(o, c) { px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255; }
      var m = mat(q), WV = V.map(function (v) { var r = rot(m, v); return [r[0] + pos[0], r[1] + pos[1], r[2] + pos[2]]; });
      // Тень: проекция вершин вдоль света, выпуклая оболочка
      var sh = hull(WV.map(function (v) { var k = v[1] / LAMP[1]; return [v[0] - LAMP[0] * k, v[2] - LAMP[2] * k]; }));
      var soft = Math.max(0, pos[1] - REST_Y), x, y, o, i;
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        var a = (x + 0.5 - W / 2) / foc, b = (H / 2 - y - 0.5) / foc;
        var dy = fw[1] + up[1] * b, dz = fw[2] + up[2] * b, k = -eye[1] / dy, fx = eye[0] + a * k, fz = eye[2] + dz * k;
        o = y * W + x; zb[o] = 1 / k;
        var pz = (fz + 10) / 0.83, pi = Math.floor(pz), fr = pz - pi, jn = Math.abs((fx + hash(pi, 1) * 7) % 5.2);
        var ld = (fx + 1.1) * (fx + 1.1) * 0.05 + (fz + 0.2) * (fz + 0.2) * 0.09;
        var c = 4.1 - ld * 1.5 + (hash(pi, 2) - 0.5) * 0.9 + (hash(Math.floor(fx * 2.2 + hash(pi, 4) * 9), Math.floor(pz * 7)) - 0.5) * 0.75;
        if (fr < 0.05 || (jn < 0.06)) c -= 1.9;
        c += BAYER[(y & 3) * 4 + (x & 3)] * 0.9;
        if (inside(sh, fx, fz)) c -= Math.max(0.7, 2 - soft * 0.45);
        put(o * 4, WOOD[c < 0 ? 0 : c > 5 ? 5 : Math.floor(c)]);
      }
      // Бортики
      var A = TX, B = TZ, e = 0.42, hR = RIM;
      quad([-A, 0, -B], [A, 0, -B], [A, hR, -B], [-A, hR, -B], RIMC, 2.2); quad([-A - e, hR, -B - e], [A + e, hR, -B - e], [A + e, hR, -B], [-A - e, hR, -B], RIMC, 4.3);
      quad([-A, 0, -B], [-A, 0, B], [-A, hR, B], [-A, hR, -B], RIMC, 1.2); quad([-A - e, hR, -B], [-A, hR, -B], [-A, hR, B], [-A - e, hR, B], RIMC, 4);
      quad([A, 0, -B], [A, 0, B], [A, hR, B], [A, hR, -B], RIMC, 3); quad([A, hR, -B], [A + e, hR, -B], [A + e, hR, B], [A, hR, B], RIMC, 4);
      quad([-A - e, hR, B], [A + e, hR, B], [A + e, hR, B + e], [-A - e, hR, B + e], RIMC, 4.3);
      quad([-A - e, hR, B + e], [A + e, hR, B + e], [A + e, -3, B + e], [-A - e, -3, B + e], RIMC, 0.6);
      quad([-A - e, hR, -B - e], [-A - e, hR, B + e], [-A - e - 6, -3, B + e], [-A - e - 6, -3, -B - e], RIMC, 0.6);
      quad([A + e, hR, -B - e], [A + e, hR, B + e], [A + e + 6, -3, B + e], [A + e + 6, -3, -B - e], RIMC, 0.6);
      quad([-A - e - 6, hR, -B - e], [A + e + 6, hR, -B - e], [A + e + 6, hR + 1, -B - e - 9], [-A - e - 6, hR + 1, -B - e - 9], RIMC, 0.6);
      // Кубик
      F.forEach(function (f, i) {
        var n = rot(m, N[i]), c0 = WV[f[0]];
        if (dot(n, sub(eye, c0)) <= 0) return;
        var lab = L[i], j = f.indexOf(lab.up), g = [f[j], f[(j + 1) % 3], f[(j + 2) % 3]];
        var li = dot(n, LAMP), hot = pl && i === pl.top ? glow : 0;
        tri(WV[g[0]], WV[g[1]], WV[g[2]], DIE, 1.1 + Math.max(0, li) * 3.1 + Math.max(0, n[1]) * 0.35, lab, hot);
      });
      dust.forEach(function (d) { dotp(d.p, [176, 132, 88], 1); });
      sparks.forEach(function (d, i) { dotp(d.p, i % 3 ? [255, 214, 110] : [255, 246, 214], 2); });
      cx.putImageData(img, 0, 0);

      function dotp(p, c, s) {
        var r = proj(p), X = Math.round(r[0]), Y = Math.round(r[1]);
        for (var j = 0; j < s; j++) for (var i = 0; i < s; i++) if (X + i >= 0 && X + i < W && Y + j >= 0 && Y + j < H && zb[(Y + j) * W + X + i] <= r[2] + 0.004) put(((Y + j) * W + X + i) * 4, c);
      }
      function quad(a, b, c, d, pal, s) { tri(a, b, c, pal, s); tri(a, c, d, pal, s); }
      function tri(a, b, c, pal, shade, lab, hot) {
        // Всё перед камерой: стол целиком лежит впереди неё, отсечение не нужно
        var A = proj(a), B = proj(b), C = proj(c), area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
        if (Math.abs(area) < 1e-6 || A[2] <= 0 || B[2] <= 0 || C[2] <= 0) return;
        var x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
        var y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
        for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
          var X = x + 0.5, Y = y + 0.5;
          var u = ((B[0] - X) * (C[1] - Y) - (B[1] - Y) * (C[0] - X)) / area, v = ((C[0] - X) * (A[1] - Y) - (C[1] - Y) * (A[0] - X)) / area, w = 1 - u - v;
          if (u < 0 || v < 0 || w < 0) continue;
          var z = u * A[2] + v * B[2] + w * C[2], o = y * W + x;
          if (z < zb[o]) continue;
          zb[o] = z;
          var P0 = pal, s = shade + BAYER[(y & 3) * 4 + (x & 3)] * 0.55;
          if (lab) {
            u = u * A[2] / z; v = v * B[2] / z; w = 1 - u - v;
            if (hot && u + (1 - hot) * 0.8 > 0 && hot > 0.5) P0 = HOT;
            // Плоские координаты грани: вершина lab.up сверху; v – справа или слева по обходу
            var lx = (w - v) * 0.5257, ly = u * 0.607 - (v + w) * 0.3035;
            if (Math.min(u, v, w) < 0.035) s += 1.3;
            if (ink(lab.n, lx / 0.05, -(ly + 0.05) / 0.05)) { put(o * 4, P0 === HOT ? [58, 28, 8] : s > 1.6 ? [255, 240, 200] : [190, 176, 150]); continue; }
          }
          put(o * 4, P0[s < 0 ? 0 : s >= P0.length ? P0.length - 1 : Math.floor(s)]);
        }
      }
    }
    if (!opt.manual) requestAnimationFrame(function loop(now) {
      if (dead || (last && !cv.isConnected)) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
      step(dt);
      if (me.state !== 'done' || sparks.length) requestAnimationFrame(loop);
    });
    draw();
    return me;
  }
  function hull(p) {
    p = p.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function half(p) { var h = []; p.forEach(function (c) { while (h.length > 1) { var a = h[h.length - 2], b = h[h.length - 1]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break; h.pop(); } h.push(c); }); h.pop(); return h; }
    return half(p).concat(half(p.slice().reverse()));
  }
  function inside(h, x, y) {
    for (var i = 0; i < h.length; i++) { var a = h[i], b = h[(i + 1) % h.length]; if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false; }
    return true;
  }
  window.DICE = { create: create, _plan: plan, _top: topFace };
})();
