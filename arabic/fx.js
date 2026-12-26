/* Оживление экранов: печать за задание дня, улика на столе, лампа угрозы. Крупные пиксели на canvas, без библиотек.
   FX.seal(canvas, {date}) · FX.clue(canvas, {item})  – после FX.load(clues.json) · FX.lamp(canvas, {level}) → { step(dt), press(), release(dx, dy), … } */
(function () {
  'use strict';
  var W = 176, BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (x) { return x / 16 - 0.47; });
  var TAM = ['....................#.', '.................##.#.', '......................', '......................', '........#.............', '.....#######.....####.', '.....#######.....####.', '....####.####....####.', '...#####.############.', '.####################.', '.###################..', '####....#.............', '####..................', '####..................', '####..................', '####..................', '......................'];
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function cl(k) { return Math.max(0, Math.min(1, k)); }
  function ease(k) { k = cl(k); return k * k * (3 - 2 * k); }
  function hash(a, b) { var s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
  function hex(s) { return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; }
  var WOOD = [[38, 21, 13], [54, 31, 18], [74, 43, 25], [95, 57, 33], [118, 73, 42], [142, 91, 53]];
  var LAMP = norm([-0.5, 1.25, 0.32]);

  /* --- маленький 3D-растеризатор: стол, текстурные грани, буфер глубины --- */
  function World(cv, H, an, D, tz) {
    cv.width = W; cv.height = H;
    var cx = cv.getContext('2d'), img = cx.createImageData(W, H), px = img.data, zb = new Float32Array(W * H), foc = 205;
    var bg = new Float32Array(W * H), bz = new Float32Array(W * H), gx = new Float32Array(W * H), gz = new Float32Array(W * H);
    var eye = [0, Math.sin(an) * D, tz + Math.cos(an) * D], fw = norm(sub([0, 0, tz], eye)), up = cross([1, 0, 0], fw), x, y, o;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var a = (x + 0.5 - W / 2) / foc, b = (H / 2 - y - 0.5) / foc, k = -eye[1] / (fw[1] + up[1] * b), fx = eye[0] + a * k, fz = eye[2] + (fw[2] + up[2] * b) * k;
      o = y * W + x; bz[o] = 1 / k; gx[o] = fx; gz[o] = fz;
      var pz = (fz + 10) / 0.95, pi = Math.floor(pz), fr = pz - pi, jn = Math.abs((fx + hash(pi, 1) * 7) % 5.2);
      var c = 4.2 - ((fx + 1.1) * (fx + 1.1) * 0.05 + (fz + 0.2) * (fz + 0.2) * 0.07) * 1.5 + (hash(pi, 2) - 0.5) * 0.9 + (hash(Math.floor(fx * 2.2 + hash(pi, 4) * 9), Math.floor(pz * 7)) - 0.5) * 0.75;
      if (fr < 0.05 || jn < 0.06) c -= 1.9;
      bg[o] = c + BAYER[(y & 3) * 4 + (x & 3)] * 0.9;
    }
    var me = {
      H: H, proj: proj,
      begin: function (shadow) {
        for (var o = 0; o < W * H; o++) {
          var c = bg[o] - (shadow ? shadow(gx[o], gz[o]) : 0), p = WOOD[c < 0 ? 0 : c > 5 ? 5 : Math.floor(c)];
          zb[o] = bz[o]; px[o * 4] = p[0]; px[o * 4 + 1] = p[1]; px[o * 4 + 2] = p[2]; px[o * 4 + 3] = 255;
        }
      },
      // Лист на столе: tex(u, v) → цвет или null, лежит прямо в плоскости стола
      sheet: function (x0, z0, x1, z1, tex, shadow, turn) {
        var cs = Math.cos(turn || 0), sn = Math.sin(turn || 0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, w = x1 - x0, h = z1 - z0;
        for (var o = 0; o < W * H; o++) {
          var dx = gx[o] - mx, dz = gz[o] - mz, u = (dx * cs + dz * sn) / w + 0.5, v = (-dx * sn + dz * cs) / h + 0.5;
          if (u > -0.004 && u < 1.03 && v > 0 && v < 1.045 && !(u < 1 && u >= 0 && v < 1)) { px[o * 4] *= 0.6; px[o * 4 + 1] *= 0.6; px[o * 4 + 2] *= 0.6; continue; }
          if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
          var c = tex(u, v); if (!c) continue;
          var s = shadow && shadow(gx[o], gz[o]) > 0.6 ? 0.68 : 1;
          px[o * 4] = c[0] * s; px[o * 4 + 1] = c[1] * s; px[o * 4 + 2] = c[2] * s;
        }
      },
      tri: tri, quad: function (a, b, c, d, col, s, ua, ub, uc, ud) { tri(a, b, c, col, s, ua, ub, uc); tri(a, c, d, col, s, ua, uc, ud); },
      dot: function (p, c, s) {
        var r = proj(p), X = Math.round(r[0]), Y = Math.round(r[1]);
        for (var j = 0; j < s; j++) for (var i = 0; i < s; i++) if (X + i >= 0 && X + i < W && Y + j >= 0 && Y + j < H && zb[(Y + j) * W + X + i] <= r[2] + 0.004) { var o = ((Y + j) * W + X + i) * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; }
      },
      flat: function (rows, pal, X, Y, sx, sy) { // плоская картинка поверх сцены
        var h = rows.length * sy, w = rows[0].length * sx;
        for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
          var c = pal[rows[Math.floor(j / sy)].charAt(Math.floor(i / sx))], a = Math.round(X) + i, b = Math.round(Y) + j;
          if (!c || a < 0 || a >= W || b < 0 || b >= H) continue;
          var o = (b * W + a) * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2];
        }
      },
      end: function (dy) { if (dy) { cx.fillStyle = '#1c0f09'; cx.fillRect(0, 0, W, H); } cx.putImageData(img, 0, dy || 0); }
    };
    return me;
    function proj(p) { var d = sub(p, eye), z = dot(d, fw); return [W / 2 + d[0] / z * foc, H / 2 - dot(d, up) / z * foc, 1 / z]; }
    function tri(a, b, c, col, shade, ua, ub, uc) {
      var A = proj(a), B = proj(b), C = proj(c), area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(area) < 1e-6 || A[2] <= 0 || B[2] <= 0 || C[2] <= 0) return;
      var x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
      var y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
        var X = x + 0.5, Y = y + 0.5, u = ((B[0] - X) * (C[1] - Y) - (B[1] - Y) * (C[0] - X)) / area, v = ((C[0] - X) * (A[1] - Y) - (C[1] - Y) * (A[0] - X)) / area, w = 1 - u - v;
        if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
        var z = u * A[2] + v * B[2] + w * C[2], o = y * W + x; if (z < zb[o]) continue;
        var k = col;
        if (typeof col === 'function') { u = u * A[2] / z; v = v * B[2] / z; w = 1 - u - v; k = col(u * ua[0] + v * ub[0] + w * uc[0], u * ua[1] + v * ub[1] + w * uc[1]); if (!k) continue; }
        zb[o] = z;
        var s = Math.round((shade + BAYER[(y & 3) * 4 + (x & 3)] * 0.12) * 7) / 7;
        px[o * 4] = Math.min(255, k[0] * s); px[o * 4 + 1] = Math.min(255, k[1] * s); px[o * 4 + 2] = Math.min(255, k[2] * s);
      }
    }
  }
  function runner(cv, me, opt) {
    if (opt.manual) return me;
    var last = 0, on = false, gap = opt.fps ? 1000 / opt.fps - 4 : 0;
    requestAnimationFrame(function loop(now) {
      if (me.dead || (on && !cv.isConnected) || (me.idle && me.idle())) return;
      on = true; requestAnimationFrame(loop);
      if (opt.paused && opt.paused()) { last = now; return; }
      if (last && now - last < gap) return;
      me.step(last ? Math.min(0.06, (now - last) / 1000) : 0.016); last = now;
    });
    return me;
  }
  function puffs() {
    var A = [];
    return { size: function () { return A.length; }, add: function (p, n, sp, c, t) { for (var i = 0; i < n; i++) { var k = Math.random() * 6.283, s = sp * (0.4 + Math.random()); A.push({ p: [p[0] + Math.cos(k) * p[3], p[1], p[2] + Math.sin(k) * p[3]], v: [Math.cos(k) * s, 0.5 + 1.4 * Math.random(), Math.sin(k) * s], t: t * (0.5 + Math.random()), c: c }); } },
      step: function (dt) { for (var i = A.length - 1; i >= 0; i--) { var d = A[i]; d.t -= dt; if (d.t <= 0) { A.splice(i, 1); continue; } d.v[1] -= 4 * dt; for (var k = 0; k < 3; k++) d.p[k] += d.v[k] * dt; d.p[1] = Math.max(0.03, d.p[1]); } },
      draw: function (w) { A.forEach(function (d) { w.dot(d.p, d.c, 1); }); } };
  }

  /* --- 1. печать за задание дня --- */
  var NUM = ['0110100110011001100110010110', '0010011000100010001000100111', '0110100100010010010010001111', '1110000100010110000100011110', '1001100110011111000100010001', '1111100011100001000110010110', '0110100010001110100110010110', '1111000100100010010001000100', '0110100110010110100110010110', '0110100110010111000100010110'];
  // Лист: ш × в в «крупных» пикселях; строки задания – почерк, галочки, место под печать
  function paper(TW, TH, rows) {
    var P = [], ink = [44, 34, 58];
    for (var y = 0; y < TH; y++) for (var x = 0; x < TW; x++) {
      var e = 238 - 10 * hash(Math.floor(x / 3), Math.floor(y / 3)) - (x < 3 || y < 3 || x > TW - 4 || y > TH - 4 ? 16 : 0) - (hash(x, y) > 0.985 ? 24 : 0);
      P.push([e, e * 0.93, e * 0.77]);
    }
    function put(x, y, c) { if (x >= 0 && y >= 0 && x < TW && y < TH) P[y * TW + x] = c; }
    for (x = 10; x < TW - 10; x++) { put(x, 13, [150, 96, 70]); if (x % 2) put(x, 15, [150, 96, 70]); }
    rows.forEach(function (n, r) { // справа налево, как в тетради шакирда
      var y0 = 25 + r * 13, X = TW - 24;
      for (var i = 0; i < 7; i++) for (var j = 0; j < 7; j++) if (i === 0 || j === 0 || i === 6 || j === 6) put(TW - 17 + i, y0 - 5 + j, ink);
      [[1, 0], [2, 1], [3, 2], [4, 0], [5, -2], [6, -4], [7, -6], [2, 2], [3, 3], [4, 1], [5, -1], [6, -3]].forEach(function (d) { put(TW - 17 + d[0], y0 - 2 + d[1], [38, 108, 78]); });
      for (var w = 0; w < n; w++) {
        var len = 7 + Math.floor(hash(r, w) * 9);
        for (i = 0; i < len; i++) { put(X - i, y0, ink); if (hash(r * 9 + w, i) > 0.62) { put(X - i, y0 - 1, ink); put(X - i, y0 - 2, ink); } if (hash(i, r + w * 7) > 0.84) put(X - i, y0 + 2 - (w % 2) * 6, ink); }
        X -= len + 4;
      }
    });
    return { get: function (u, v) { return P[Math.floor(v * TH) * TW + Math.floor(u * TW)]; }, P: P, W: TW, H: TH };
  }
  function seal(cv, opt) {
    opt = opt || {};
    var H = 128, w = World(cv, H, 1.16, 9.6, 0.05), t = 0, ts = 0, wet = 0, jolt = 0, tick = 0, fx = puffs();
    var S = [-1.2, 0, 0.6], SH = 1.08, PX = [-2.75, -1.95, 2.75, 2.0], sc = 24, pg = paper(Math.round((PX[2] - PX[0]) * sc), Math.round((PX[3] - PX[1]) * sc), [5, 4, 3]), wetMap = {};
    var pos = [1.35, 1.7, 0.5], home = pos.slice(), lean = 0, held = false;
    var me = { state: 'hold', onhit: null, onstamp: null, press: press, release: release, step: step, idle: function () { return me.state === 'done' && !wet && !fx.size(); } };
    if (opt.done) { imprint(); me.state = 'done'; }
    function press() { if (me.state !== 'hold') return; held = true; me.state = 'aim'; ts = t; }
    function release() { held = false; }
    function imprint() {
      var R = Math.round(SH * sc), cx = Math.round((S[0] - PX[0]) * sc), cy = Math.round((S[2] - PX[1]) * sc), d = String(opt.date || 26), dw = d.length * 5 - 1;
      for (var y = -R; y <= R; y++) for (var x = -R; x <= R; x++) {
        var r = Math.sqrt(x * x + y * y), a = Math.atan2(y, x), on = false, txt = false;
        if (r > R + 0.3) continue;
        if (r > R - 1.6) on = true;                                             // внешнее кольцо
        else if (r > R - 5.8 && r < R - 2.6) on = Math.abs(((a / 6.2832 * 20 + 40) % 1) - 0.5) < 0.25; // зубцы звёзд
        else if (r > R - 7.4 && r < R - 6.3) on = true;
        var tx = x + Math.floor(TAM[0].length / 2), ty = y + Math.floor(TAM.length / 2) + 7;
        if (TAM[ty] && TAM[ty].charAt(tx) === '#') on = txt = true;
        var nx = Math.floor((x + dw) / 2), ny = Math.floor((y - 1) / 2);
        if (ny >= 0 && ny < 7 && nx >= 0 && nx < dw && nx % 5 < 4 && NUM[+d.charAt(Math.floor(nx / 5))].charAt(ny * 4 + nx % 5) === '1') on = txt = true;
        if (!on || !txt && hash(x + 3, y * 7) > 0.93 || !txt && (x * 0.8 + y > R * 0.95 && hash(x, y) > 0.55)) continue; // непропечатанные крапинки
        var i = (cy + y) * pg.W + cx + x, o = pg.P[i]; if (!o) continue;
        var k = 0.84 + 0.12 * hash(y, x); pg.P[i] = [mix(o[0], 58, k), mix(o[1], 40, k), mix(o[2], 132, k)]; wetMap[i] = hash(x * 3, y) * 0.7 + 0.3;
      }
    }
    function step(dt) {
      t += dt; var k;
      if (me.state === 'hold') { pos = [home[0], home[1] + Math.sin(t * 2.4) * 0.1, home[2]]; lean = Math.sin(t * 1.7) * 0.04; }
      if (me.state === 'aim') { k = ease((t - ts) / 0.26); pos = [mix(home[0], S[0], k), mix(home[1], 2.1, k), mix(home[2], S[2], k)]; lean = (1 - k) * 0.05 - Math.sin(k * 3.14) * 0.2; if (k >= 1) { me.state = 'fall'; ts = t; } }
      if (me.state === 'fall') { k = cl((t - ts) / 0.1); pos = [S[0], 2.1 * (1 - k * k), S[2]]; lean = 0; if (k >= 1) { me.state = 'down'; ts = t; jolt = 1; imprint(); wet = 1; fx.add([S[0], 0.06, S[2], SH], 26, 3.2, [196, 160, 116], 0.4); if (me.onhit) me.onhit(1); } }
      if (me.state === 'down') { // пока держат – печать притирают
        pos = [S[0], 0, S[2]]; lean = held ? Math.sin((t - ts) * 9) * 0.05 : 0;
        if (held && t - tick > 0.18) { tick = t; if (me.onhit) me.onhit(0.1); }
        if (!held && t - ts > 0.28 || t - ts > 1.6) { me.state = 'up'; ts = t; if (me.onstamp) me.onstamp(); }
      }
      if (me.state === 'up') { k = ease((t - ts) / 0.5); pos = [mix(S[0], 5.4, k * k), 1.9 * Math.sin(Math.min(1, k * 1.3) * 1.57), mix(S[2], 0.9, k)]; lean = -0.25 * k; if (k >= 1) { me.state = 'done'; } }
      if (wet > 0 && me.state !== 'down') wet = Math.max(0, wet - dt / 1.7);
      jolt = Math.max(0, jolt - dt * 7); fx.step(dt); draw();
    }
    function draw() {
      var h = pos[1], bx = pos[0] - LAMP[0] / LAMP[1] * h, bz = pos[2] - LAMP[2] / LAMP[1] * h, r = 1.15;
      var hx = pos[0] - LAMP[0] / LAMP[1] * (h + 1.7), hz = pos[2] - LAMP[2] / LAMP[1] * (h + 1.7);
      function sh(x, z) { // тень: основание и рукоять
        var a = (x - bx) * (x - bx) + (z - bz) * (z - bz) < r * r; if (a) return 1.7;
        var dx = hx - bx, dz = hz - bz, k = cl(((x - bx) * dx + (z - bz) * dz) / (dx * dx + dz * dz)), ex = x - bx - dx * k, ez = z - bz - dz * k;
        return ex * ex + ez * ez < 0.2 ? 1.7 : 0;
      }
      if (me.state === 'done') sh = null;
      w.begin(sh);
      w.sheet(PX[0], PX[1], PX[2], PX[3], function (u, v) {
        var i = Math.floor(v * pg.H) * pg.W + Math.floor(u * pg.W), c = pg.P[i];
        if (wet && wetMap[i] && wet > 1 - wetMap[i] * 0.9) return [c[0] * 0.62 + (wetMap[i] > 0.9 ? 120 : 0), c[1] * 0.62 + (wetMap[i] > 0.9 ? 120 : 0), c[2] * 0.85 + (wetMap[i] > 0.9 ? 90 : 0)];
        return c;
      }, sh, -0.035);
      if (me.state !== 'done') {
        // Точёная печать: латунное основание, деревянная рукоять
        var PR = [[1.1, 0, 0], [1.1, 0.3, 0], [0.95, 0.42, 0], [0.34, 0.52, 0], [0.26, 0.62, 1], [0.24, 0.95, 1], [0.42, 1.25, 1], [0.5, 1.55, 1], [0.4, 1.85, 1], [0.16, 1.98, 1], [0, 2, 1]], n = 18, sn = Math.sin(lean), cs = Math.cos(lean);
        function P(i, j) { var a = j / n * 6.28319, r = PR[i][0], x = Math.cos(a) * r, y = PR[i][1], z = Math.sin(a) * r; return [pos[0] + x * cs + y * sn, pos[1] + y * cs - x * sn + 0.01, pos[2] + z]; }
        for (var i = 0; i < PR.length - 1; i++) for (var j = 0; j < n; j++) {
          var a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j), nn = norm(cross(sub(c, a), sub(b, a))), nd = norm(cross(sub(d, a), sub(c, a)));
          if (!isFinite(nn[0]) || Math.abs(dot(nn, nn) - 1) > 0.1) nn = nd;
          var am = (j + 0.5) / n * 6.28319; if (nn[0] * Math.cos(am) + nn[2] * Math.sin(am) + nn[1] * 0.3 < 0) nn = [-nn[0], -nn[1], -nn[2]];
          var li = dot(nn, LAMP), brass = !PR[i + 1][2];
          w.quad(a, b, c, d, brass ? [226, 172, 78] : [150, 66, 40], 0.38 + Math.max(0, li) * 0.62 + (li > 0.95 ? 0.35 : 0));
        }
      }
      fx.draw(w); w.end(jolt > 0.6 ? 2 : jolt > 0.25 ? -1 : 0);
    }
    draw(); return runner(cv, me, opt);
  }

  /* --- 2. улика --- */
  var ITEMS = {}, DATA = null;
  // Улики лежат в clues.json: items – картинки (строки и палитра), map – улика → картинка
  function item(key) {
    var id = DATA && (DATA.map[key] || key), src = id && DATA.items[id]; if (!src) return null;
    if (ITEMS[id]) return ITEMS[id];
    var it = ITEMS[id] = { rows: src.rows, back: src.back, pal: {}, u: src.u, th: src.th, side: 0.75, w: src.rows[0].length, h: src.rows.length, sides: [] };
    Object.keys(src.pal).forEach(function (c) { it.pal[c] = hex(src.pal[c]); });
    // Боковины: у каждого крайнего пикселя картинки – своя стенка, отсюда толщина вещи
    function f(x, y) { return y >= 0 && y < it.h && x >= 0 && x < it.w && it.rows[y].charAt(x) !== '.'; }
    for (var y = 0; y < it.h; y++) for (var x = 0; x < it.w; x++) if (f(x, y)) {
      var c = it.pal[it.rows[y].charAt(x)];
      if (!f(x, y - 1)) it.sides.push([x, y, x + 1, y, c, 0, -1]); if (!f(x, y + 1)) it.sides.push([x, y + 1, x + 1, y + 1, c, 0, 1]);
      if (!f(x - 1, y)) it.sides.push([x, y, x, y + 1, c, -1, 0]); if (!f(x + 1, y)) it.sides.push([x + 1, y, x + 1, y + 1, c, 1, 0]);
    }
    return it;
  }
  function flat(cv, key) { // та же картинка плоско – для списка улик
    var it = item(key); if (!it) return false;
    cv.width = it.w; cv.height = it.h; var cx = cv.getContext('2d'), im = cx.createImageData(it.w, it.h);
    for (var y = 0; y < it.h; y++) for (var x = 0; x < it.w; x++) { var c = it.pal[it.rows[y].charAt(x)]; if (c) { var o = (y * it.w + x) * 4; im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = 255; } }
    cx.putImageData(im, 0, 0); return true;
  }
  // Кватернионы и падение плоской коробки: те же удары о стол, что у кубика, но с разной инерцией по осям
  function qmul(a, b) { return [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]]; }
  function qn(q) { var l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]); return q.map(function (x) { return x / l; }); }
  function axis(a, x, y, z) { var s = Math.sin(a / 2); return [Math.cos(a / 2), x * s, y * s, z * s]; }
  function mat(q) { var w = q[0], x = q[1], y = q[2], z = q[3]; return [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]; }
  function rot(m, v) { return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]; }
  function rotT(m, v) { return [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]]; }
  function drop(hs, p, q, v, wv) { // hs – полуразмеры; ось y вещи – вверх из лицевой стороны
    p = p.slice(); v = v.slice(); wv = wv.slice();
    var DT = 1 / 480, I = [(hs[1] * hs[1] + hs[2] * hs[2]) / 3 + 0.02, (hs[0] * hs[0] + hs[2] * hs[2]) / 3 + 0.02, (hs[0] * hs[0] + hs[1] * hs[1]) / 3 + 0.02], C = [], tr = [], hits = [], calm = 0, lh = -99, i, m;
    for (i = 0; i < 8; i++) C.push([i & 1 ? hs[0] : -hs[0], i & 2 ? hs[1] : -hs[1], i & 4 ? hs[2] : -hs[2]]);
    function inv(a) { var b = rotT(m, a); return rot(m, [b[0] / I[0], b[1] / I[1], b[2] / I[2]]); }
    function push(j, n, r) { for (var k = 0; k < 3; k++) v[k] += j * n[k]; var a = inv(cross(r, n)); for (k = 0; k < 3; k++) wv[k] += a[k] * j; }
    for (var s = 0; s < 480 * 3; s++) {
      v[1] -= 21 * DT; for (i = 0; i < 3; i++) p[i] += v[i] * DT;
      var d = qmul([0, wv[0], wv[1], wv[2]], q); q = qn(q.map(function (x, i) { return x + d[i] * DT / 2; })); m = mat(q);
      var deep = 0, pw = 0;
      for (var it = 0; it < 4; it++) for (i = 0; i < 8; i++) {
        var r = rot(m, C[i]), y = p[1] + r[1]; if (y >= 0) continue; deep = Math.max(deep, -y);
        var c = cross(wv, r), u = [v[0] + c[0], v[1] + c[1], v[2] + c[2]], n = [0, 1, 0]; if (u[1] >= 0) continue;
        var j = -(1 + (it === 0 && u[1] < -1.5 ? 0.3 : 0)) * u[1] / (1 + dot(cross(inv(cross(r, n)), r), n)); pw = Math.max(pw, -u[1]); push(j, n, r);
        c = cross(wv, r); u = [v[0] + c[0], 0, v[2] + c[2]]; var tl = Math.sqrt(dot(u, u));
        if (tl > 1e-5) { u = [u[0] / tl, 0, u[2] / tl]; push(-Math.min(0.45 * j, tl / (1 + dot(cross(inv(cross(r, u)), r), u))), u, r); }
      }
      p[1] += deep * 0.5; if (deep) for (i = 0; i < 3; i++) wv[i] *= 0.996;
      if (pw > 1.8 && s - lh > 30) { hits.push({ t: s * DT, f: Math.min(1, pw / 11) }); lh = s; }
      tr.push([p[0], p[1], p[2], q[0], q[1], q[2], q[3]]);
      calm = dot(v, v) < 0.02 && dot(wv, wv) < 0.05 ? calm + 1 : 0; if (calm > 20) break;
    }
    if (calm <= 20 || m[4] < 0.98) return null;
    return { tr: tr, hits: hits, p: p, q: q, yaw: Math.atan2(m[2], m[8]), T: tr.length * DT, DT: DT };
  }
  var BAGP = { k: [42, 26, 18], b: [124, 76, 42], c: [104, 58, 32], g: [226, 180, 78], d: [92, 50, 38], h: [168, 98, 60], s: [214, 154, 110], o: [24, 13, 9] };
  // Сумка из приложения, с откинутым верхом: сначала рисуется нутро, потом вещь, потом передняя стенка
  var BAGF = (function () {
    var r = [], y, x, s; for (y = 0; y < 34; y++) { s = ''; for (x = 0; x < 36; x++) s += x === 0 || x === 35 || y === 33 || y === 0 ? 'k' : (x > 7 && x < 11) || (x > 24 && x < 28) ? (y > 11 && y < 17 ? (y === 12 || y === 16 || x === 8 || x === 10 || x === 25 || x === 27 ? 'g' : 'k') : 'c') : x === 1 ? 'h' : x === 4 && y % 2 ? 's' : x === 31 && y % 2 ? 's' : x > 28 ? 'd' : y < 3 ? 'g' : 'b'; r.push(s); } return r;
  })();
  var BAGI = (function () { var r = [], y; for (y = 0; y < 7; y++) r.push(y === 0 ? '..kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk..' : '.k' + new Array(33).join('o') + 'k.'); return r; })();
  function clue(cv, opt) {
    opt = opt || {};
    var H = 128, w = World(cv, H, 1.12, 9.4, 0.1), it = item(opt.item), hs = [it.w * it.u / 2, it.th / 2, it.h * it.u / 2], fx = puffs();
    var t = 0, ts = 0, pos = [0, 9, 0], q = [1, 0, 0, 0], sim = null, hi = 0, bag = 0, sq = 0, from = null, jolt = 0, tw = 0;
    var me = { state: 'wait', onhit: null, onland: null, onbag: null, start: start, take: take, step: step, idle: function () { return me.state === 'done' && !fx.size(); },
      still: function () { pos = [0, hs[1], 0]; q = [1, 0, 0, 0]; bag = 1; me.state = 'lie'; draw(); }, press: function () {}, release: function (dx, dy) { if (me.state === 'lie') take(); } };
    function start() {
      var best = null;
      for (var k = 0; k < 160; k++) {
        var s = drop(hs, [(Math.random() - 0.5) * 0.8, 6.4, -2.2], qn(qmul(axis(Math.random() * 6.28, 0.93, 0.1, 0.35), axis((Math.random() - 0.5) * 1.2, 0, 1, 0))), [(Math.random() - 0.5) * 1.5, 1, 2.4 + Math.random()], [7 + Math.random() * 7, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 8]);
        if (!s) continue;
        var bad = Math.abs(s.yaw) * 2 + Math.abs(s.p[0]) + Math.abs(s.p[2] + 0.1) + (s.hits.length < 3 ? 0.4 : 0) + Math.max(0, s.T - 1.8);
        if (!best || bad < best.bad) { best = s; best.bad = bad; } if (bad < 0.5) break;
      }
      sim = best; me.state = sim ? 'fly' : 'lie'; ts = t; hi = 0; if (!sim) { pos = [0, hs[1], 0]; if (me.onland) me.onland(); }
    }
    function take() { if (me.state !== 'lie') return; me.state = 'take'; ts = t; from = [pos.slice(), q.slice()]; }
    function step(dt) {
      t += dt; var k;
      if (me.state === 'fly') {
        var at = t - ts, a = sim.tr[Math.min(sim.tr.length - 1, Math.floor(at / sim.DT))]; pos = a.slice(0, 3); q = a.slice(3);
        while (hi < sim.hits.length && sim.hits[hi].t <= at) { var h = sim.hits[hi++]; if (h.f > 0.5) jolt = h.f; if (me.onhit) me.onhit(h.f); fx.add([pos[0], 0.06, pos[2], Math.min(hs[0], hs[2])], Math.round(h.f * 22), 2.6, [190, 150, 104], 0.35); }
        if (at >= sim.T) { me.state = 'lie'; ts = t; if (me.onland) me.onland(); }
      } else if (me.state === 'lie') { bag = ease((t - ts - 0.25) / 0.35); tw += dt; }
      else if (me.state === 'take') {
        k = cl((t - ts) / 0.62); var e = ease(k); bag = 1;
        pos = [mix(from[0][0], 2.62, e), from[0][1] + Math.sin(k * 3.14) * 1.5 + k * 0.6, mix(from[0][2], 0.72, e) - Math.sin(k * 3.14) * 0.5];
        q = qn(qmul(axis(-e * 0.55, 0.5, 0, 0.86), from[1]));
        if (k >= 1) { me.state = 'in'; ts = t; sq = 1; if (me.onhit) me.onhit(0.5); if (me.onbag) me.onbag(); }
      } else if (me.state === 'in') { sq = Math.max(0, 1 - (t - ts) / 0.3); if (t - ts > 0.9) bag = 1 - ease((t - ts - 0.9) / 0.4); if (t - ts > 1.4) me.state = 'done'; }
      jolt = Math.max(0, jolt - dt * 8); fx.step(dt); draw();
    }
    function draw() {
      var show = me.state !== 'wait' && me.state !== 'in' && me.state !== 'done', m = mat(q), k = me.state === 'take' ? 1 - 0.5 * ease((t - ts) / 0.62) : 1, G;
      function P(x, y, z) { var r = rot(m, [(x - it.w / 2) * it.u * k, y * k, (z - it.h / 2) * it.u * k]); return [r[0] + pos[0], r[1] + pos[1], r[2] + pos[2]]; }
      function sh(x, z) { // тень точная: луч к лампе пересекает плоскость вещи, смотрим, есть ли там пиксель
        var d = m[1] * LAMP[0] + m[4] * LAMP[1] + m[7] * LAMP[2]; if (Math.abs(d) < 0.05) return 0;
        var o = [x - pos[0], -pos[1], z - pos[2]], s = -(m[1] * o[0] + m[4] * o[1] + m[7] * o[2]) / d; if (s <= 0) return 0;
        var h = rotT(m, [o[0] + LAMP[0] * s, o[1] + LAMP[1] * s, o[2] + LAMP[2] * s]), X = Math.floor(h[0] / it.u / k + it.w / 2), Y = Math.floor(h[2] / it.u / k + it.h / 2);
        return Y >= 0 && Y < it.h && X >= 0 && X < it.w && it.rows[Y].charAt(X) !== '.' ? Math.max(0.8, 1.9 - pos[1] * 0.2) : 0;
      }
      w.begin(show ? sh : null);
      var bx = W - 42, by = H - 34 + Math.round((1 - bag) * 46) + (sq > 0.5 ? 2 : sq > 0.1 ? 1 : 0);
      if (bag > 0) w.flat(BAGI, BAGP, bx, by - 6, 1, 1);
      if (show) {
        var y = it.th / 2, n = [m[1], m[4], m[7]], li = dot(n, LAMP), f = function (x, z) { var r = it.rows[Math.floor(z)]; return r ? it.pal[r.charAt(Math.floor(x))] || null : null; }, back = function (x, z) { return f(x, z) ? it.pal[it.back] : null; };
        var hot = me.state === 'lie' ? Math.max(0, Math.sin(tw * 3.2)) * 0.14 : 0;
        w.quad(P(0, y, 0), P(it.w, y, 0), P(it.w, y, it.h), P(0, y, it.h), f, 0.55 + Math.max(0, li) * 0.5 + hot, [0, 0], [it.w, 0], [it.w, it.h], [0, it.h]);
        w.quad(P(0, -y, 0), P(it.w, -y, 0), P(it.w, -y, it.h), P(0, -y, it.h), back, 0.5 + Math.max(0, -li) * 0.45, [0, 0], [it.w, 0], [it.w, it.h], [0, it.h]);
        it.sides.forEach(function (s) { var sn = rot(m, [s[5], 0, s[6]]); w.quad(P(s[0], y, s[1]), P(s[2], y, s[3]), P(s[2], -y, s[3]), P(s[0], -y, s[1]), s[4], it.side * (0.55 + 0.5 * Math.max(0, dot(sn, LAMP)))); });
      }
      fx.draw(w);
      if (bag > 0) w.flat(BAGF, BAGP, bx, by, 1, 1);
      w.end(jolt > 0.6 ? 1 : 0);
    }
    draw(); return runner(cv, me, opt);
  }

  /* --- 3. лампа угрозы: 0 – спокойно, 6 – гость у окна --- */
  function lamp(cv, opt) {
    opt = opt || {};
    var H = 104; cv.width = W; cv.height = H;
    var cx = cv.getContext('2d'), img = cx.createImageData(W, H), px = img.data, t = 0, lv = opt.level || 0, to = lv, smoke = [];
    var LX = 38, FY = 50, X0 = 78, X1 = 164, Y0 = 9, Y1 = 71;       // лампа и проём окна
    var me = { set: function (n) { to = n; }, step: step, get level() { return lv; } }, C = new Float32Array(W * H * 3), Z = new Uint8Array(W * H); // Z: 1 – за окном, 2 – сама лампа
    function r(x, y, w, h, c, z) { c = typeof c === 'string' ? hex(c) : c; for (var j = Math.max(0, Math.round(y)); j < Math.min(H, Math.round(y + h)); j++) for (var i = Math.max(0, Math.round(x)); i < Math.min(W, Math.round(x + w)); i++) { if (z === 1 && (i < X0 || i >= X1 || j < Y0 || j >= Y1)) continue; var o = j * W + i; C[o * 3] = c[0]; C[o * 3 + 1] = c[1]; C[o * 3 + 2] = c[2]; Z[o] = z || 0; } }
    function rows(x, y, a, c, z) { a.forEach(function (s, j) { for (var i = 0; i < s.length; i++) if (s.charAt(i) !== '.') r(x + i, y + j, 1, 1, typeof c === 'object' ? c[s.charAt(i)] : c, z); }); }
    var HORSE = ['...........................................##..', '................#########..................###.', '...............###########................#####', '..............####.....####..............######', '..............###.......###............#####.##', '..............###.......###..#################.', '..............###.......#######################', '........###################.##################.', '....#######################.#################..', '...########################..################..', '....#####################....##..##....##..##..', '...##...##.........##...##...##...#....##...#..', '..#..###..#.......#..###..#..#....#....#....#..', '..#..###..#.......#..###..#..#....#....#....#..', '...##...##.........##...##...##...##...##...##.'];
    var BACK = null;
    function build() {
      var i, j;
      for (j = 0; j < H; j++) for (i = 0; i < W; i++) r(i, j, 1, 1, j < 80 ? (hash(Math.floor(i / 5), Math.floor(j / 4)) > 0.82 ? 'B9A58A' : 'C6B296') : 'A0683C'); // белёная стена и стол
      for (j = 80; j < H; j++) for (i = 0; i < W; i++) if (j === 80) r(i, j, 1, 1, 'D29A60'); else if (hash(Math.floor(i / 11 + j * 3), j) > 0.72) r(i, j, 1, 1, '8E5A32');
      r(X0 - 7, Y0 - 7, X1 - X0 + 14, Y1 - Y0 + 14, '6E4326'); r(X0 - 7, Y0 - 7, X1 - X0 + 14, 1, 'A06A3E'); r(X0 - 7, Y0 - 7, 1, Y1 - Y0 + 14, 'A06A3E'); r(X0 - 2, Y0 - 2, X1 - X0 + 4, Y1 - Y0 + 4, '3E2414');
      r(X0 - 11, Y1 + 4, X1 - X0 + 22, 6, '8E5A34'); r(X0 - 11, Y1 + 4, X1 - X0 + 22, 1, 'C08850');
      for (j = Y0; j < Y1; j++) for (i = X0; i < X1; i++) { var k = (j - Y0) / 44; r(i, j, 1, 1, [mix(16, 44, k) + BAYER[(j & 3) * 4 + (i & 3)] * 9, mix(22, 58, k) + BAYER[(j & 3) * 4 + (i & 3)] * 9, mix(52, 104, k) + BAYER[(j & 3) * 4 + (i & 3)] * 12], 1); }
      for (i = 0; i < 16; i++) r(X0 + hash(i, 1) * 84, Y0 + hash(i, 2) * 26, 1, 1, i % 3 ? '8FA6D6' : 'E6ECF8', 1);
      r(146, 15, 8, 8, 'E9E4C8', 1); r(145, 17, 1, 4, 'E9E4C8', 1); r(154, 17, 1, 4, 'E9E4C8', 1); r(143, 14, 8, 7, [22, 29, 62], 1); // месяц
      // Крыши и мечеть слободы: минарет на крыше
      r(78, 47, 86, 3, '141B34', 1); r(84, 42, 20, 6, '141B34', 1); r(87, 40, 14, 2, '141B34', 1); r(92, 27, 4, 14, '141B34', 1); r(91, 31, 6, 1, '141B34', 1); r(93, 23, 2, 4, '141B34', 1); r(108, 43, 17, 6, '141B34', 1); r(111, 41, 11, 2, '141B34', 1); r(134, 44, 22, 5, '141B34', 1);
      r(113, 45, 2, 2, 'E3B45A', 1);
      r(78, 50, 86, 24, '222A44', 1); for (i = 0; i < 60; i++) r(X0 + hash(i, 7) * 84, 51 + hash(i, 8) * 19, 3, 1, i % 2 ? '1B2238' : '2C3654', 1);
      r(78, 48, 12, 14, '10162B', 1); r(150, 48, 14, 14, '10162B', 1); for (i = 0; i < 12; i += 3) { r(79 + i, 46, 2, 2, '10162B', 1); r(151 + i, 46, 2, 2, '10162B', 1); } // забор и ворота
      BACK = [C.slice(), Z.slice()];
    }
    function book(x, y, w, c, tilt) { r(x + (tilt || 0), y, w, 5, c); r(x + (tilt || 0), y, w, 1, [255, 235, 200]); r(x + (tilt || 0) + w - 1, y + 1, 1, 3, 'EADFC4'); r(x + (tilt || 0) + 3, y + 1, 2, 4, 'C9A040'); }
    function step(dt) {
      t += dt; lv = lv < to ? Math.min(to, lv + dt * 1.6) : Math.max(to, lv - dt * 1.6);
      if (!BACK) build(); C.set(BACK[0]); Z.set(BACK[1]);
      var n = Math.round(lv), i, j, sw = Math.sin(t * 1.3);
      // Приметы копятся: каждая ступень добавляет свою
      if (n >= 3) rows(97, 45 + 2, HORSE.map(function (s, y) { return y > 10 && y < 14 && Math.sin(t * 0.9) > 0.8 ? s.replace(/##\.\.##\.$/, '#.#.##.') : s; }), '0A0E1D', 1), r(110, 53, 1, 2, Math.sin(t * 7) > -0.7 ? 'FFC860' : 'C08030', 1);
      if (n === 5) { r(140 + Math.round(sw), 48, 5, 5, '05070F', 1); r(138 + Math.round(sw), 53, 9, 15, '05070F', 1); r(135 + Math.round(sw), 60, 2, 3, 'FFC860', 1); r(134 + Math.round(sw), 59, 4, 1, '6A4A20', 1); }
      if (n >= 6) { var b = Math.sin(t * 1.6) > 0 ? 1 : 0; // гость в армяке и шапке вплотную к стеклу
        var gx = 142;
        for (j = 0; j < 62; j++) { // силуэт по строкам: шапка, лицо, шея, покатые плечи
          var hw = j < 3 ? 5 + j : j < 8 ? 8 : j < 11 ? 10 : j < 22 ? 7 - (j > 19 ? j - 19 : 0) : j < 26 ? 5 + (j - 22) * 2 : Math.min(21, 13 + (j - 26) * 1.3), yy = 12 + b + j;
          r(gx - hw, yy, hw * 2, 1, j < 11 ? '0C1020' : '04060D', 1); r(gx + hw - 1, yy, 1, 1, '5A6A9A', 1); if (j < 11 && j % 2) r(gx - hw + 2, yy, hw * 2 - 4, 1, '141A30', 1);
        }
        if ((t % 3.7) > 0.16) { r(gx - 5, 26 + b, 3, 1, 'E8EEFF', 1); r(gx + 2, 26 + b, 3, 1, 'E8EEFF', 1); } }
      r(119, Y0, 3, Y1 - Y0, '5A3620'); r(119, Y0, 1, Y1 - Y0, '8A5834'); r(X0, 37, X1 - X0, 3, '5A3620'); r(X0, 37, X1 - X0, 1, '8A5834');
      if (n >= 1) for (i = 0; i < 26; i++) r(71 + hash(i, 21) * 26 * (0.4 + hash(i, 3)), Y1 + 3 - (hash(i, 5) > 0.6 ? 1 : 0) - (hash(i, 9) > 0.85 ? 1 : 0), 2, 1, i % 3 ? 'FFE08A' : 'D9A84A');
      if (n >= 4) { book(4, 90, 22, '7A2E24', 5); book(5, 85, 20, '2F5D50', -3); r(6, 79, 5, 6, '2C4A7A'); } else { book(4, 90, 22, '7A2E24'); book(5, 85, 20, '2F5D50'); book(4, 80, 21, '2C4A7A'); }
      if (n >= 2) { [[62, 88, 15], [84, 94, 17], [74, 84, 12], [108, 90, 14]].forEach(function (p, k) { r(p[0], p[1], p[2], 7, k % 2 ? 'E6D8B8' : 'D8C7A2'); r(p[0], p[1], 2, 7, '9A4A34'); for (j = 2; j < 6; j += 2) r(p[0] + 4, p[1] + j, p[2] - 6, 1, '6A5A6A'); }); r(98, 88, 5, 2, 'D8C7A2'); r(126, 97, 3, 2, 'D8C7A2'); }
      // Лампа: резервуар, горелка, стекло
      r(LX - 13, 90, 27, 4, 'A8752E', 2); r(LX - 13, 90, 27, 1, 'F0C878', 2); r(LX - 4, 84, 9, 6, 'A8752E', 2); r(LX - 11, 70, 23, 14, '3E7A6A', 2); r(LX - 13, 73, 27, 8, '3E7A6A', 2); r(LX - 9, 72, 3, 9, '8FC8B0', 2); r(LX - 11, 82, 23, 2, '27544A', 2);
      r(LX - 6, 64, 13, 6, 'C08A38', 2); r(LX - 6, 64, 13, 1, 'F0C878', 2); r(LX + 7, 66, 5, 2, 'C08A38', 2);
      var fl = Math.sin(t * 11) * 0.5 + Math.sin(t * 17.3) * 0.35 + Math.sin(t * 5.1) * 0.3, weak = lv / 6, pow = mix(1, 0.32, weak) * (1 + fl * mix(0.03, 0.2, weak * weak));
      if (lv > 5.5 && Math.sin(t * 2.1) > 0.86) pow *= 0.45;
      var fh = Math.max(2, Math.round(mix(17, 4, weak) + fl * 1.2)), soot = Math.round(mix(0, 15, cl(weak * 1.2 - 0.2)));
      // Свет: тёплый от лампы, холодный из окна
      for (j = 0; j < H; j++) for (i = 0; i < W; i++) {
        var o = j * W + i, d = Math.sqrt((i - LX) * (i - LX) + (j - FY) * (j - FY) * 1.25), z = Z[o], b0 = BAYER[(j & 3) * 4 + (i & 3)];
        var a = z === 1 ? 1 : pow * 1.25 / (1 + Math.pow(d / 62, 2) * 1.3), R, Gg, B;
        if (z === 1) { var g = pow * 14 / (1 + d / 60); R = C[o * 3] + g * 1.3; Gg = C[o * 3 + 1] + g * 0.8; B = C[o * 3 + 2]; }
        else { if (j < 80 && Math.abs(i - LX) < 9 && j < 34) a *= 1; a = Math.round((a + b0 * 0.13) * 8) / 8; a = Math.max(0.06, a); var cold = j > 76 && i > 74 ? 0.13 : 0.05; R = C[o * 3] * (a * 1.08 + cold * 0.5); Gg = C[o * 3 + 1] * (a * 0.86 + cold * 0.7); B = C[o * 3 + 2] * (a * 0.58 + cold * 1.5); }
        px[o * 4] = Math.min(255, R); px[o * 4 + 1] = Math.min(255, Gg); px[o * 4 + 2] = Math.min(255, B); px[o * 4 + 3] = 255;
      }
      function p(x, y, c, k) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; var o = (y * W + x) * 4; for (var q = 0; q < 3; q++) px[o + q] = mix(px[o + q], c[q], k); }
      // Стекло с копотью сверху, огонь и дым
      for (j = 24; j < 64; j++) { var hw = j < 40 ? 4 : j < 46 ? 4 + (j - 40) * 0.7 : j < 58 ? 8 : 8 - (j - 58) * 0.5; hw = Math.round(hw);
        for (i = -hw; i <= hw; i++) { var e = Math.abs(i) === hw; p(LX + i, j, [255, 226, 160], e ? 0.35 + pow * 0.3 : 0.1 + pow * 0.16); if (j < 26 + soot && (e || hash(i, j) < 1 - (j - 24) / (soot + 2))) p(LX + i, j, [16, 11, 9], 0.8); } p(LX - hw + 1, j, [255, 250, 230], 0.35 * pow); }
      for (j = 0; j < fh; j++) { var kf = j / fh, wd = Math.max(0, Math.round((kf < 0.35 ? 2 + kf * 5 : 4 * (1 - kf) * 1.35) * mix(1, 0.55, weak))), off = Math.round(fl * kf * 1.4); for (i = -wd; i <= wd; i++) p(LX + i + off, 63 - j, Math.abs(i) < wd * 0.55 && kf < 0.7 ? [255, 250, 214] : weak > 0.75 ? [240, 120, 40] : [255, 186, 66], 1); }
      if (Math.random() < dt * mix(0, 26, cl(weak * 1.6 - 0.6))) smoke.push({ x: LX + Math.random() * 4 - 2, y: 24, t: 0, s: Math.random() * 6 });
      for (i = smoke.length - 1; i >= 0; i--) { var s = smoke[i]; s.t += dt; s.y -= dt * 11; if (s.t > 2.2) { smoke.splice(i, 1); continue; } var q = 1 + Math.floor(s.t * 1.6), X = s.x + Math.sin(s.t * 3 + s.s) * (1 + s.t * 2); for (j = 0; j < q + 1; j++) for (var u = 0; u < q + 1; u++) p(X + u - q / 2, s.y + j, [22, 17, 16], 0.5 * (1 - s.t / 2.2)); }
      cx.putImageData(img, 0, 0);
    }
    step(0); return runner(cv, me, opt);
  }
  window.FX = { seal: seal, clue: clue, lamp: lamp, flat: flat, has: function (k) { return !!item(k); }, load: function (d) { DATA = d; } };
})();
