/* Сцена на карте: камера подходит от карты слободы к дому, внутри – люди и вещи в пиксельной графике.
   Места (фон, глубина, проходимость) и люди (листы кадров) посчитаны заранее; здесь только движение, свет и перекрытия. */
(function (root) {
  'use strict';
  var A = 96, SP = .7, CP = Math.sqrt(1 - .49), RAD = Math.PI / 180;
  var TWOK = { talk: .55, write: .45, strike: .5, bow: .7, reach: 1.1, kneel: .9, sitk: 1.3, floor: 1.4, run: 1 };
  /* ---- язык постановки ---- */
  function parse(s) {
    return String(s || '').split('|').map(function (ph) {
      return ph.split(';').map(function (c) { c = c.trim(); if (!c) return null; return cmd(c); }).filter(Boolean);
    });
  }
  function cmd(c) {
    var w = c.split(/\s+/), h = w[0], o, m;
    if (h[0] === '@') { m = w[1].split(',').map(Number); return { t: 'cam', set: h.slice(1), x: m[0], z: m[1], k: m[2] || 1 }; }
    if (h[0] === '+' || h[0] === '-') return { t: 'st', n: h.slice(1), on: h[0] === '+' };
    if (h[0] === '#') return { t: 'fx', n: h.slice(1), p: w[1] ? w[1].split(',').map(Number) : null };
    if (/^(day|night|dusk|dawn|dark)$/.test(h)) return { t: 'light', n: h };
    if (h === 'crowd') return w[1] === '-' ? { t: 'crowd', n: 0 } : { t: 'crowd', n: +w[1], a: w[2].split(',').map(Number), b: w[3].split(',').map(Number), dir: +w[4], pose: w[5] };
    o = { t: 'a', n: h, say: false, opt: false };
    if (/\?$/.test(o.n)) { o.opt = true; o.n = o.n.slice(0, -1); }
    if (/\*$/.test(o.n)) { o.say = true; o.n = o.n.slice(0, -1); }
    if (w[1] === '-') { o.del = true; return o; }
    if (w[1][0] === '^') { m = w[1].slice(1).split(','); o.on = '~' + m[0]; o.off = +m[1]; o.up = +m[2]; w.splice(1, 1, '^'); if (!/^\d$/.test(w[2])) w.splice(2, 0, ''); }
    else if (w[1] !== '.') o.path = w[1].split('>').map(function (p) { return p.split(',').map(Number); });
    if (/^\d$/.test(w[2])) o.dir = +w[2]; else if (w[2]) w.splice(2, 0, '');
    m = (w[3] || '').split(':'); if (m[0]) { o.pose = m[0]; o.item = m[1] || ''; }
    return o;
  }
  var CROWD = ['kup1', 'lav1', 'shak1', 'kup2', 'lav2', 'kup3', 'shak2', 'lav3', 'lav4', 'shak3'];
  function crowdOf(c) { // места зрителей: ряды со сдвигом, всегда одни и те же
    var l = [], s = 11, r = function () { s = s * 16807 % 2147483647; return s / 2147483647; }, w = c.a[1] - c.a[0], d = c.b[1] - c.b[0], rows = Math.max(1, Math.round(Math.sqrt(c.n * d / w * 1.6))), per = Math.ceil(c.n / rows);
    for (var i = 0; i < c.n; i++) { var q = i % per, k = Math.floor(i / per); l.push([c.a[0] + (q + .5 + (k % 2) * .4 - .2 + (r() - .5) * .35) * w / per, c.b[0] + (rows > 1 ? k * d / (rows - 1) : d / 2) + (r() - .5) * .25]); }
    return l;
  }
  function crowdDir(c, i) { var m = [0, 0, -1, 0, 1, 0, 0, -1, 1][i * 5 % 9]; return (c.dir + m + 8) % 8; }
  function snap(yawRel) { return ((Math.round(yawRel / (Math.PI / 4)) % 8) + 8) % 8; }
  /* состояние после списка реплик – для возврата к месту и для подсчёта кадров */
  function blank() { return { cam: null, st: {}, light: 'day', act: {}, crowd: null, fx: [] }; }
  function fold(S, c, SETS) {
    if (c.t === 'cam') { S.cam = c; } else if (c.t === 'st') { if (c.on) S.st[c.n] = 1; else delete S.st[c.n]; } else if (c.t === 'light') S.light = c.n; else if (c.t === 'crowd') S.crowd = c.n ? c : null; else if (c.t === 'fx') S.fx.push(c);
    else {
      if (c.del) { delete S.act[c.n]; return; }
      if (c.opt && !S.act[c.n]) return;
      var a = S.act[c.n] || (S.act[c.n] = { n: c.n, dir: 0, pose: 'idle', item: '' });
      a.say = c.say; if (c.on) { a.on = c.on; a.off = c.off; a.up = c.up; } else if (c.path) { a.on = null; var e = c.path[c.path.length - 1]; a.x = e[0]; a.z = e[1]; a.up = e[2] || 0; }
      if (c.dir !== undefined) a.dir = c.dir; if (c.pose) { a.pose = c.pose; a.item = c.item; }
      a.set = S.cam ? S.cam.set : '';
    }
  }
  var api = { parse: parse, fold: fold, blank: blank, crowdOf: crowdOf, crowdDir: crowdDir, CROWD: CROWD, TWOK: TWOK };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ---- браузер ---- */
  var V = 3, DIR = 'arabic/stage/', META = null, metaP = null, IMG = {}, SETS = {}, CH = {}, cv = null, cx = null, run = 0, raf = 0, host = null;
  var FAM = { up: 'med', low: 'med', cellar: 'med', yard: 'med', yard5: 'med', mosque: 'mos', myard: 'mos', bai: 'bai', baiext: 'bai', police: 'pol', polext: 'pol', bulak: 'bul', kaban: 'kab', lodge: 'lod', uprava: 'upr' };
  var OUT = { yard: 1, yard5: 1, myard: 1, baiext: 1, polext: 1, bulak: 1, kaban: 1 };
  var STAIR = { cellar: [15.95, 21.4, 1.9, 3.65], myard: [10.6, 16.4, 12.9, 16.6], bulak: [-15, -8.8, 5, 12.4], yard: [12.9, 17.1, 12.4, 14.2], yard5: [12.9, 17.1, 12.4, 14.2] };
  /* свет: общий тон и лампы [x, z, высота, радиус, цвет] */
  var AMB = { up: { night: '#4a5280', day: '#fffaf0' }, low: { night: '#4c5380', day: '#fffaf0' }, cellar: { day: '#a3a8c0', dawn: '#7c84a8', night: '#454d78', dark: '#7680ac' }, lodge: { night: '#5a5c80' }, yard: { day: '#ffffff', dusk: '#9b90b4', night: '#3c4a7c' }, yard5: { day: '#ffffff', dusk: '#9b90b4', night: '#4a5a90' }, bulak: { night: '#46558a' }, mosque: { day: '#fffaf0' }, polext: { day: '#fff', night: '#46548a' } };
  var W1 = '#ffb45c', LAMPS = {
    up: { night: [[9.95, 2, .9, 4, W1], [19.45, 1, 1.1, 5.5, W1], [21.3, 5.2, .5, 2.6, '#ff8a3c'], [24.95, 1, 1.1, 5.5, W1], [14.6, 10.6, 1.8, 4.5, W1]] },
    low: { night: [[4.6, 6.5, 1.1, 5, W1], [23.3, 5.2, 1.3, 5.6, W1], [26.7, 1, 1.2, 3.6, W1], [14, 9.6, 2, 5, W1]] },
    cellar: { day: [[7, 3.4, 1.4, 5.5, '#8ea4c8'], [10.4, 2.4, 1.1, 3.6, '#c8703c']], dawn: [[7, 3.4, 1.4, 4.6, '#6a7ea8'], [10.4, 2.4, 1.1, 3.6, '#c8703c'], [14.6, 3, 1.2, 4, '#a87a4c']], night: [[10.4, 2.4, 1.1, 3.8, '#c86a38']], dark: [[7, 3.4, 1.4, 4.4, '#667aa4'], [10.4, 2.4, 1.1, 3.4, '#a85c34']] },
    lodge: { night: [[3.3, 1.95, 1.2, 5.4, W1], [1.2, 2.2, .6, 2.4, '#ff8a3c']] },
    yard: { dusk: [[2.1, 22.2, 1.3, 3, W1]], night: [[2.1, 22.2, 1.3, 3.4, W1], [15, 13.4, 2.6, 3.6, W1]] }, yard5: { night: [[2.1, 22.2, 1.3, 3.4, W1], [15, 13.4, 2.6, 3.6, W1]] },
    bulak: { night: [[6, 9.2, 2.2, 6.4, '#ffc24a'], [5, 7.4, .6, 5, '#ffb03c'], [-12.3, 7.4, 3.6, 5, W1]] }, polext: { night: [[9, 11.4, 2.4, 5, W1], [5, 11, 1.8, 3, W1]] }
  };
  var CARRY = { lamp: [3.9, '#ffc078'], lantern: [4.6, '#ffb84e'], candle: [3.4, '#ffb45c'] };
  // картинка разбирается вне основного потока: иначе первый её показ останавливает движение
  function byTag(f) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error(f)); }; i.src = DIR + f + '?v=' + V; }); }
  function byBlob(f) { return fetch(DIR + f + '?v=' + V).then(function (r) { if (!r.ok) throw new Error(f); return r.blob(); }).then(function (q) { return createImageBitmap(q).catch(function () { return byTag(f); }); }); }
  function img(f) {
    if (IMG[f]) return IMG[f]; var n = 0, get = window.createImageBitmap ? byBlob : byTag, all = IMG;
    var p = IMG[f] = (function go() { return get(f).catch(function (e) { if (n++ < 2) return new Promise(function (ok) { setTimeout(ok, 700 * n); }).then(go); if (all[f] === p) delete all[f]; throw e; }); })(); return p;
  }
  function meta() { return metaP || (metaP = fetch(DIR + 'stage.json?v=' + V).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(function (d) { META = d; return d; }).catch(function (e) { metaP = null; throw e; })); }
  function depth(s, i) { // карта глубины читается полосами, между ними идут кадры
    var w = s.dw = i.width, h = s.dh = i.height, o = s.dep = new Uint8Array(w * h), c = document.createElement('canvas'), g, y = 0, own = IMG; c.width = w; c.height = 128; g = c.getContext('2d', { willReadFrequently: true });
    return new Promise(function (ok, no) { (function band() { if (own !== IMG) { c.width = 0; return no(new Error('закрыто')); } var n = Math.min(128, h - y); g.globalCompositeOperation = 'copy'; g.drawImage(i, 0, y, w, n, 0, 0, w, n); var d = g.getImageData(0, 0, w, n).data; for (var k = 0, b = y * w; k < w * n; k++) o[b + k] = d[k * 4]; y += n; if (y < h) setTimeout(band, 0); else { c.width = 0; ok(); } })(); });
  }
  function loadSet(n) {
    if (SETS[n]) return SETS[n].p;
    var s = SETS[n] = { n: n, ok: false }, m = META.sets[n], jobs = [img(n + '.webp'), img(n + '_d.webp')]; for (var k in m.st) { jobs.push(img(n + '_s.webp')); break; }
    s.p = Promise.all(jobs).then(function (r) { return depth(s, r[1]).then(function () { return r; }); }).then(function (r) {
      s.m = m; s.bg = r[0]; s.tiles = r[2];
      s.cb = Math.cos(m.B * RAD); s.sb = Math.sin(m.B * RAD); s.y = m.y; s.d0 = m.d[0]; s.dk = (m.d[1] - m.d[0]) / 254;
      var q = m.g, W = q[2], H = q[3], h = s.gh = new Float32Array(W * H), f = s.free = new Uint8Array(W * H), sr = STAIR[n]; s.gx = q[0]; s.gz = q[1]; s.gw = W; s.gd = H;
      for (var i = 0; i < h.length; i++) { h[i] = q[4][i] === '~' ? 99 : (q[4].charCodeAt(i) - 48) * .08 + m.y - 1; var x = q[0] + (i % W + .5) * .25, z = q[1] + (Math.floor(i / W) + .5) * .25; s.isS = sr; f[i] = Math.abs(h[i] - m.y) < .16 || (sr && x > sr[0] && x < sr[1] && z > sr[2] && z < sr[3] && h[i] < m.y + 3.4) ? 1 : 0; }
      s.ok = true; return s;
    }); s.p.catch(function () { if (SETS[n] === s) delete SETS[n]; }); return s.p;
  }
  function loadCh(n) {
    if (CH[n]) return CH[n].p; var m = META.ch[n], c = CH[n] = { n: n, f: {} }; if (!m) { c.p = Promise.reject(new Error('нет ' + n)); c.p.catch(function () {}); return c.p; }
    c.p = img('c_' + n.replace('~', '_') + '.webp').then(function (i) { c.i = i; c.m = m; c.ok = true; return c; }); c.p.catch(function () { if (CH[n] === c) delete CH[n]; }); return c.p;
  }
  var fc = null, fg = null;
  function bits(i, x, y, w, h) { if (!fc) { fc = document.createElement('canvas'); fg = fc.getContext('2d', { willReadFrequently: true }); } if (fc.width < w || fc.height < h) { fc.width = Math.max(fc.width, w); fc.height = Math.max(fc.height, h); } fg.clearRect(0, 0, w, h); fg.drawImage(i, x, y, w, h, 0, 0, w, h); return fg.getImageData(0, 0, w, h); }
  function frame(c, key, talk) { // кадр: точки и смещение ноги; говорящий рот – накладка
    var id = key + (talk ? 't' : ''), r = c.f[id]; if (r) return r; var m = c.m[key]; if (!m) return null; if (talk && !m[6]) return frame(c, key, false);
    var d = bits(c.i, m[0], m[1], m[2], m[3]).data; if (talk) { var t = m[6], q = bits(c.i, t[0], t[1], t[2], t[3]).data; for (var y = 0; y < t[3]; y++) for (var x = 0; x < t[2]; x++) { var a = (y * t[2] + x) * 4; if (q[a + 3]) { var b = ((y + t[5]) * m[2] + x + t[4]) * 4; d[b] = q[a]; d[b + 1] = q[a + 1]; d[b + 2] = q[a + 2]; d[b + 3] = 255; } } }
    return c.f[id] = { w: m[2], h: m[3], ox: m[4], oy: m[5], d: d };
  }
  function needs(list) { var s = {}, c = {}; list.forEach(function (b) { parse(b).forEach(function (p) { p.forEach(function (q) { if (q.t === 'cam') s[q.set] = 1; else if (q.t === 'a' && !q.del && !q.opt) c[q.n] = 1; else if (q.t === 'crowd' && q.n) CROWD.forEach(function (k) { c[k] = 1; }); }); }); }); return { s: Object.keys(s), c: Object.keys(c) }; }
  function loadFor(list) { var n = needs(list); return Promise.all(n.s.map(loadSet).concat(n.c.map(loadCh), n.s.map(function (q) { var m = midOf(q); return m ? img(m.f) : null; }))); }
  function midOf(set) { var f = FAM[set]; return META.mid[set === 'yard5' || (sea > 4 && f === 'med') ? 'med5' : f] || null; }

  /* ---- состояние показа ---- */
  var W = 0, H = 0, D = 1, cam = null, tgt = null, mv = null, cur = null, prev = null, pt = 1, LS = 'day', st = {}, act = {}, fx = [], snow = false, phases = [], pi = 0, wait = 0, talking = false, still = false, inset = 260, insetT = 260, dimmed = false, buf = null, bg = null, lm = null, lg = null, T0 = 0, last = 0, clock = 0, seaV = 4, sea = 4, shake = 0, flakes = null, intro = null, drew = '', topIn = 60, fade = 0, crowdC = null, token = 0;
  function S(n) { return SETS[n]; }
  function scrX(s, x, z) { return x * s.cb - z * s.sb; }
  function scrY(s, x, y, z) { return (x * s.sb + z * s.cb) * SP - y * CP; }
  function dep(s, x, y, z) { return s.sb * CP * x + SP * y + s.cb * CP * z; }
  function floorY(s, x, z) { var r = STAIR[s.n]; if (!r || x < r[0] || x > r[1] || z < r[2] || z > r[3]) return s.y; var i = Math.floor((x - s.gx) * 4), j = Math.floor((z - s.gz) * 4); if (i < 0 || j < 0 || i >= s.gw || j >= s.gd) return s.n === 'bulak' ? .2 : s.y; var h = s.gh[j * s.gw + i]; return h > s.y + 3.4 ? s.y : h; }
  function route(s, a, b) { // поиск пути по клеткам пола, затем спрямление
    var w = s.gw, h = s.gd, f = s.free, G = s.gh, cl = function (x, z) { return [Math.max(0, Math.min(w - 1, Math.floor((x - s.gx) * 4))), Math.max(0, Math.min(h - 1, Math.floor((z - s.gz) * 4)))]; };
    var inb = function (p) { return p[0] >= s.gx && p[0] <= s.gx + w / 4 && p[1] >= s.gz && p[1] <= s.gz + h / 4; }; if (!inb(a) || !inb(b)) return [a, b];
    var ok = function (i, j) { if (i < 0 || j < 0 || i >= w || j >= h || !f[j * w + i]) return false; for (var u = -1; u < 2; u++) for (var v = -1; v < 2; v++) { var p = i + u, q = j + v; if (p < 0 || q < 0 || p >= w || q >= h) continue; if (!f[q * w + p] && !(u && v)) return false; } return true; };
    var near = function (c) { for (var r = 0; r < 9; r++) { var best = null, bd = 1e9; for (var i = -r; i <= r; i++) for (var j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && ok(c[0] + i, c[1] + j) && i * i + j * j < bd) { bd = i * i + j * j; best = [c[0] + i, c[1] + j]; } if (best) return best; } return c; };
    var p0 = near(cl(a[0], a[1])), p1 = near(cl(b[0], b[1])), N = w * h, dist = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), q = [[]], start = p0[1] * w + p0[0], end = p1[1] * w + p1[0]; dist[start] = 0; q = [start]; var heads = 0;
    // волна по Дейкстре с корзинами: сетка мала
    var B = [[start]], cur = 0; while (cur < B.length) { var L = B[cur]; if (!L || !L.length) { cur++; continue; } var k = L.pop(); if (dist[k] * 4 < cur - 1) continue; if (k === end) break; var i = k % w, j = (k - i) / w; for (var u = -1; u < 2; u++) for (var v = -1; v < 2; v++) { if (!u && !v) continue; if (!ok(i + u, j + v)) continue; var n = (j + v) * w + i + u; if (Math.abs(G[n] - G[k]) > .4) continue; var nd = dist[k] + (u && v ? 1.414 : 1); if (nd < dist[n] - 1e-4) { dist[n] = nd; from[n] = k; var bk = Math.floor(nd * 4); (B[bk] || (B[bk] = [])).push(n); } } }
    if (from[end] < 0 && start !== end) return [a, b];
    var P = [], e = end; while (e >= 0) { P.push([s.gx + (e % w + .5) / 4, s.gz + (Math.floor(e / w) + .5) / 4]); e = from[e]; } P.reverse();
    var los = function (p, r) { var n = Math.ceil(Math.hypot(r[0] - p[0], r[1] - p[1]) * 8), hp = null; for (var i = 0; i <= n; i++) { var c = cl(p[0] + (r[0] - p[0]) * i / n, p[1] + (r[1] - p[1]) * i / n); if (!ok(c[0], c[1])) return false; var hh = G[c[1] * w + c[0]]; if (hp !== null && Math.abs(hh - hp) > .4) return false; hp = hh; } return true; };
    var R = [a], ii = 0; while (ii < P.length - 1) { var jj = P.length - 1; while (jj > ii + 1 && !los(P[ii], P[jj])) jj--; R.push(P[ii]); ii = jj; } R.push(P[P.length - 1], b); return R.filter(function (p, i) { return !i || Math.hypot(p[0] - R[i - 1][0], p[1] - R[i - 1][1]) > .02; });
  }
  function scale(k) { var b = D * 64 / A, n = Math.max(1, Math.round(b)); var v = k < .95 ? Math.max(k * n, n > 1 ? Math.max(1, Math.round(k * n)) : k) : k > 1.2 ? (n > 1 ? n + 1 : n * 1.5) : n; return v * A / D; }   // css-точек на единицу мира: целое число точек экрана на точку рисунка
  function camOf(c) { var s = S(c.set); return { x: scrX(s, c.x, c.z), y: scrY(s, c.x, s.y + .75, c.z), z: scale(c.k) }; }
  function go(to, dur) { tgt = to; if (still || !cam || !dur) { cam = { x: to.x, y: to.y, z: to.z }; mv = null; return; } mv = { a: { x: cam.x, y: cam.y, z: cam.z }, b: to, t: 0, d: dur }; }
  /* Кадр подбирается под людей: кто действует в этой реплике, виден целиком; кого режет край, по возможности берётся в кадр */
  var shot = null, inF = {}, fitI = 0;
  function endOf(a) { if (a.walk) return a.walk.p[a.walk.p.length - 1]; return [a.x, a.z]; }
  function boxOf(s, a) {
    var p, d = a.next ? a.next.dir : a.dir; if (a.on) { var o = act[a.on]; if (!o || o.gone) return null; p = endOf(o); var v = vec(s, o.next ? o.next.dir : o.dir); p = [p[0] + v[0] * a.off, p[1] + v[1] * a.off]; } else p = endOf(a);
    var y = floorY(s, p[0], p[1]) + (a.up || 0), X = scrX(s, p[0], p[1]), Y = scrY(s, p[0], y, p[1]), ps = a.next ? a.next.pose : a.pose;
    if (a.n[0] === '~') { var u = vec(s, d), f = [p[0] + u[0] * 2.1, p[1] + u[1] * 2.1], b = [p[0] - u[0] * 2.3, p[1] - u[1] * 2.3], x1 = scrX(s, f[0], f[1]), x2 = scrX(s, b[0], b[1]), y1 = scrY(s, f[0], y, f[1]), y2 = scrY(s, b[0], y, b[1]); return [Math.min(x1, x2) - .4, Math.max(x1, x2) + .4, Math.min(y1, y2) - 1.5, Math.max(y1, y2) + .2]; }
    var hgt = /^(sit|sitk|kneel)$/.test(ps) ? 1.15 : ps === 'floor' ? .85 : ps === 'lie' ? .5 : 1.5, w = /^(point|reach|hug|strike|push|lie|fall)$/.test(ps) ? .62 : .42; return [X - w, X + w, Y - hgt, Y + .1];
  }
  function away(a) { var o = a.on && act[a.on], e = endOf(o || a); return Math.hypot(e[0] - shot.x, e[1] - shot.z) > 7; } // уходит из кадра – камера за ним не идёт
  function reframe(instant) {
    var s = S(cur); if (!s || !s.ok || !shot || !cam) return; var fresh = shot.now, base = fresh || !tgt ? camOf(shot) : tgt, k0 = base.z * D / A, R = null, B = {}, k; shot.now = false;
    for (k in act) { var a = act[k]; if (a.set !== cur || a.gone || a.crowd) continue; var b = boxOf(s, a); if (!b) continue; B[k] = b; if (inF[k] && !away(a)) R = R ? [Math.min(R[0], b[0]), Math.max(R[1], b[1]), Math.min(R[2], b[2]), Math.max(R[3], b[3])] : b; }
    if (!R) { if (!fresh) return; R = [base.x - .01, base.x + .01, base.y - .01, base.y + .01]; }
    var av = Math.max(120, H - insetT - topIn), hw, up, dn, z, L = [3, 2, 1.5, 1.25, 1, .75, .6].filter(function (q) { return q < k0 - .01 && q >= k0 * .49; }); L.unshift(k0); fitI = insetT;
    var room = function (q) { z = q * A / D; hw = (W / 2 - 12) / z; up = (av * .54 - 4) / z; dn = (av * .46 - 4) / z; }, ok = function (r) { return r[1] - r[0] <= 2 * hw && r[3] - r[2] <= up + dn; };
    for (var i = 0; i < L.length; i++) { room(L[i]); if (ok(R)) break; }
    var put = function (r) { return ok(r) ? [Math.max(r[1] - hw, Math.min(r[0] + hw, base.x)), Math.max(r[3] - dn, Math.min(r[2] + up, base.y))] : [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2 + (up - dn) / 2]; }, c = put(R);
    var side = Object.keys(B).filter(function (q) { return !inF[q]; }).sort(function (p, q) { return Math.abs((B[p][0] + B[p][1]) / 2 - c[0]) - Math.abs((B[q][0] + B[q][1]) / 2 - c[0]); });
    side.forEach(function (q) { var b = B[q], e = W / 2 / z; if (b[1] < c[0] - e || b[0] > c[0] + e || b[3] < c[1] - up || b[2] > c[1] + dn) return; var r = [Math.min(R[0], b[0]), Math.max(R[1], b[1]), Math.min(R[2], b[2]), Math.max(R[3], b[3])]; if (ok(r)) { R = r; c = put(R); } });
    var to = { x: c[0], y: c[1], z: z }; if (instant || still) return go(to, 0); var o = tgt || cam, d = Math.hypot(to.x - o.x, to.y - o.y), rz = Math.abs(Math.log(to.z / o.z)); if (d < .12 && rz < .02 && tgt) return;
    d = Math.hypot(to.x - cam.x, to.y - cam.y); rz = Math.abs(Math.log(to.z / cam.z)); go(to, Math.min(2.4, .8 + d * .09 + rz * .8));
  }
  function wide(m) { // самый общий вид, при котором карта ещё закрывает весь экран
    var my = topIn + Math.max(120, H - inset - topIn) * .54, w = m.i ? m.i.width : 1152, h = m.i ? m.i.height : 1216, u = 2 * CP; return Math.max(11, W / 32 / (m.o[0] / 16), W / 32 / ((w - m.o[0]) / 16), my / (m.o[1] / 16 - u), (H - my) / ((h - m.o[1]) / 16 + u)) * 1.02;
  }
  function yawDir(s, dx, dz) { return snap(Math.atan2(s.sb, s.cb) - Math.atan2(dx, dz)); }
  function vec(s, dir) { var a = Math.atan2(s.sb, s.cb) - dir * Math.PI / 4; return [Math.sin(a), Math.cos(a)]; }

  function exec(c, instant) {
    if (c.t === 'cam') {
      var s = S(c.set); if (!s || !s.ok) return; var nw = cur !== c.set;
      if (nw) { var same = cur && FAM[cur] === FAM[c.set]; if (cur && !instant && !still) { prev = same ? cur : null; pt = 0; if (!same) { fade = 1; } } for (var k in act) if (act[k].set !== c.set && !act[k].on) act[k].gone = true; cur = c.set; if (!same) { cam = null; } }
      shot = { set: c.set, x: c.x, z: c.z, k: c.k, now: true }; inF = {}; if (nw) tgt = null; if (!cam) { cam = camOf(c); }
    } else if (c.t === 'st') { if (c.on) st[c.n] = 1; else delete st[c.n]; } else if (c.t === 'light') LS = c.n;
    else if (c.t === 'fx') { if (c.n === 'снег') snow = true; else if (c.n === 'стук') shake = instant ? 0 : 1; else fx.push({ n: c.n, p: c.p, q: [], e: 0 }); }
    else if (c.t === 'crowd') { crowdC = c.n ? c : null; for (var i = 0; i < 40; i++) delete act['толпа' + i]; if (c.n) crowdOf(c).forEach(function (p, i) { act['толпа' + i] = { n: 'толпа' + i, look: CROWD[i % CROWD.length], x: p[0], z: p[1], dir: crowdDir(c, i), pose: c.pose, item: '', set: cur, ph: i * .7, up: 0, crowd: 1 }; }); }
    else actor(c, instant);
  }
  function actor(c, instant) {
    if (c.del) { delete act[c.n]; return; } var a = act[c.n]; if (c.opt && !a) return; inF[c.n] = 1;
    var s = S(cur); if (!a || a.gone) { var old = a; a = act[c.n] = { n: c.n, look: c.n, x: 0, z: 0, dir: old ? old.dir : 0, pose: old ? old.pose : 'idle', item: old ? old.item : '', ph: c.n.length * 1.3, up: 0, fresh: true }; } else a.fresh = false;
    var was = a.on; a.set = cur; a.say = c.say; a.gone = false; a.next = null;
    var fin = { dir: c.dir !== undefined ? c.dir : a.dir, pose: c.pose || (a.pose === 'walk' ? 'idle' : a.pose), item: c.pose ? c.item : a.item };
    if (c.on) { a.on = c.on; a.off = c.off; a.up = c.up; a.dir = fin.dir; a.own = c.dir !== undefined; a.pose = fin.pose; a.item = fin.item; a.walk = null; return; }
    if (c.path) {
      a.on = null; var P = c.path, e = P[P.length - 1], from = P.length > 1 ? P[0] : [a.x, a.z]; a.up = e[2] || 0; var tele = instant || still || (P.length === 1 && (a.fresh || was));
      if (tele) { a.x = e[0]; a.z = e[1]; a.walk = null; }
      else {
        var way = [from]; if (P.length > 1) { a.x = from[0]; a.z = from[1]; } var last = from; (P.length > 1 ? P.slice(1) : P).forEach(function (q) { if (c.n[0] === '~') way.push(q); else way = way.concat(route(s, last, q).slice(1)); last = q; });
        var L = 0; for (var i = 1; i < way.length; i++) L += Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]);
        if (L > .15) { var rn = fin.pose === 'run', v = c.n[0] === '~' ? 3.4 : rn ? 3.3 : 1.7; if (c.n[0] !== '~' && L / v > 6) v = L / 6; a.walk = { p: way, i: 1, v: v, run: rn, it: fin.item, d: 0 }; a.next = fin; return; } a.x = e[0]; a.z = e[1];
      }
    }
    a.walk = null; a.dir = fin.dir; a.pose = fin.pose === 'walk' || fin.pose === 'run' ? 'idle' : fin.pose; a.item = fin.item;
  }
  function settle() { for (var k in act) { var a = act[k]; if (a.walk) { var e = a.walk.p[a.walk.p.length - 1]; a.x = e[0]; a.z = e[1]; a.walk = null; } if (a.next) { a.dir = a.next.dir; a.pose = a.next.pose === 'run' || a.next.pose === 'walk' ? 'idle' : a.next.pose; a.item = a.next.item; a.next = null; } } }
  function flush() { settle(); while (pi < phases.length) { phases[pi].forEach(function (c) { exec(c, true); }); pi++; } settle(); reframe(true); }
  function newBeat() { inF = {}; fx = []; snow = false; for (var k in act) act[k].say = false; }

  /* ---- кадр ---- */
  function step(dt) {
    clock += dt; if (mv) { mv.t += dt / mv.d; var t = Math.min(1, mv.t), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; cam.z = Math.exp(Math.log(mv.a.z) + (Math.log(mv.b.z) - Math.log(mv.a.z)) * e); var q = Math.abs(mv.b.z - mv.a.z) < .01 ? e : (1 / mv.a.z - 1 / cam.z) / (1 / mv.a.z - 1 / mv.b.z); cam.x = mv.a.x + (mv.b.x - mv.a.x) * q; cam.y = mv.a.y + (mv.b.y - mv.a.y) * q; if (t >= 1) { cam = { x: mv.b.x, y: mv.b.y, z: mv.b.z }; mv = null; intro = null; } }
    inset += (insetT - inset) * Math.min(1, dt * 6); if (Math.abs(insetT - inset) < .5) inset = insetT; if (pt < 1) pt = Math.min(1, pt + dt / .8); else prev = null; if (fade > 0) fade = Math.max(0, fade - dt / .5); if (shake > 0) shake = Math.max(0, shake - dt * 1.2);
    var busy = false; for (var k in act) { var a = act[k], w = a.walk; if (!w) continue; if (a.set !== cur && !a.on) { a.walk = null; continue; } busy = busy || k[0] !== '~'; var left = w.v * dt; w.d += left; while (left > 0 && w.i < w.p.length) { var p = w.p[w.i], dx = p[0] - a.x, dz = p[1] - a.z, L = Math.hypot(dx, dz); if (L > .001) a.dir = yawDir(S(cur), dx, dz); if (L <= left) { a.x = p[0]; a.z = p[1]; w.i++; left -= L; } else { a.x += dx / L * left; a.z += dz / L * left; left = 0; } } if (w.i >= w.p.length) { a.walk = null; if (a.next) { a.dir = a.next.dir; a.pose = a.next.pose === 'run' || a.next.pose === 'walk' ? 'idle' : a.next.pose; a.item = a.next.item; a.next = null; } } }
    if (pi < phases.length && !busy && !(mv && intro)) { wait -= dt; if (wait <= 0) { var ph = phases[pi]; var need = ph.filter(function (c) { return c.t === 'cam' && !(S(c.set) && S(c.set).ok); }); if (need.length) wait = .1; else { pi++; ph.forEach(function (c) { exec(c, false); }); reframe(false); wait = .55; } } }
  }
  function pose(a) { // ключ кадра и зеркало
    var p = a.pose, k = 0, it = a.item || '', d = a.dir; if (a.n[0] === '~') { var h = act[a.n]; if (a.walk) { p = 'w'; k = Math.floor(clock * 7) % 4; } else { p = 's'; k = -1; } it = st.boxsled && a.n === '~black' ? 'b' : ''; }
    else if (a.walk) { p = a.walk.run ? 'run' : 'walk'; k = Math.floor(a.walk.d / (a.walk.run ? 2.1 : 1.35) * 6) % 6; it = a.walk.it || ''; } else if (TWOK[p]) { var on = p === 'write' || p === 'strike' || p === 'bow' || p === 'kneel' || p === 'reach' || (a.say && talking); k = on && !still ? Math.floor((clock + a.ph) / TWOK[p]) % 2 : 0; if (p === 'strike' && k && !a.k0 && !still) shake = Math.max(shake, .5); a.k0 = k; }
    var fl = d > 4, dd = fl ? 8 - d : d; return { key: p + '|' + k + '|' + it + '|' + dd, fl: fl };
  }
  var tmpC = {};
  function drawActor(g, s, a, bx, by) {
    var x = a.x, z = a.z, y, up = a.up || 0, dir = a.dir; if (a.on) { var o = act[a.on]; if (!o || o.gone) return; var v = vec(s, o.dir); x = o.x + v[0] * a.off; z = o.z + v[1] * a.off; if (o.walk || !a.own) dir = o.dir; }
    y = floorY(s, x, z) + up; var c = CH[a.look]; if (!c || !c.ok) return; var sv = a.dir; a.dir = dir; var q = pose(a); a.dir = sv; var talk = a.say && talking && !still && (Math.floor(clock * 7.3 + a.ph) * 7 % 5) < 3, f = frame(c, q.key, talk); if (!f) { f = frame(c, 'idle|0||' + (q.fl ? 8 - dir : dir), 0) || frame(c, Object.keys(c.m)[0], 0); if (root.STAGE_DBG) root.STAGE_DBG(a.look + ' ' + q.key); if (!f) return; }
    var X = Math.round((scrX(s, x, z) - s.m.o[0]) * A), Y = Math.round((scrY(s, x, y, z) - s.m.o[1]) * A), ox = q.fl ? f.w - f.ox : f.ox, x0 = X - ox, y0 = Y - f.oy; if (x0 > bx + buf.width || y0 > by + buf.height || x0 + f.w < bx || y0 + f.h < by) return;
    var br = !still && !a.walk && a.n[0] !== '~' && !/^(lie|strike|run)$/.test(a.pose) && Math.sin(clock * 1.9 + a.ph) > .25 ? 1 : 0, ck = q.key + q.fl + talk + br + X + ',' + Y + s.n, t = tmpC[a.n] || (tmpC[a.n] = document.createElement('canvas'));
    if (a.ck !== ck) { a.ck = ck; if (t.width !== f.w || t.height !== f.h + 1) { t.width = f.w; t.height = f.h + 1; } var tg = a.tg = t.getContext('2d'), im = tg.createImageData(f.w, f.h + 1), O = im.data, I = f.d, base = dep(s, x, y, z) + .24, prop = a.n[0] === '~' || a.on, cut = Math.round(f.oy * .55);
      for (var j = 0; j < f.h; j++) { var hh = Math.max(0, (f.oy - j) / A / .91), dv = base + SP * hh, lim = (dv - s.d0) / s.dk + 1, dy = br && j < cut ? 1 : 0, sy = (y0 + j + dy) >> 1; for (var i = 0; i < f.w; i++) { var b = (j * f.w + (q.fl ? f.w - 1 - i : i)) * 4; if (!I[b + 3]) continue; if (!prop) { var sx = (x0 + i) >> 1; if (sx >= 0 && sy >= 0 && sx < s.dw && sy < s.dh && s.dep[sy * s.dw + sx] > lim) continue; } var e = ((j + dy) * f.w + i) * 4; O[e] = I[b]; O[e + 1] = I[b + 1]; O[e + 2] = I[b + 2]; O[e + 3] = 255; } }
      if (br) for (i = 0; i < f.w; i++) { var r0 = (cut * f.w + i) * 4; } tg.putImageData(im, 0, 0); }
    g.drawImage(t, x0 - bx, y0 - by);
    if (CARRY[a.walk ? a.walk.it : a.item]) { var l = CARRY[a.walk ? a.walk.it : a.item], vv = vec(s, dir); a.lit = [x + vv[0] * .35, z + vv[1] * .35, y - s.y + .95, l[0], l[1]]; } else a.lit = null;
  }
  function drawSet(g, s, bx, by, al) {
    var m = s.m, x = Math.max(0, bx), y = Math.max(0, by), w = Math.min(m.w, bx + buf.width) - x, h = Math.min(m.h, by + buf.height) - y; if (w <= 0 || h <= 0) return; g.globalAlpha = al; g.drawImage(s.bg, x, y, w, h, x - bx, y - by, w, h);
    var L = Object.keys(st), nt = LS === 'night' || LS === 'dark' || LS === 'dusk'; if (nt) L.unshift('night'); L.forEach(function (n) { var t = m.st[n]; if (t && s.tiles) t.forEach(function (q) { g.drawImage(s.tiles, q[4], q[5], q[2], q[3], q[0] - bx, q[1] - by, q[2], q[3]); }); }); g.globalAlpha = 1;
  }
  function hexA(h, a) { var v = parseInt(h.slice(1), 16); return 'rgba(' + (v >> 16) + ',' + (v >> 8 & 255) + ',' + (v & 255) + ',' + a + ')'; }
  function light(s, bx, by) { // карта света: общий тон плюс пятна ламп, умножается на картинку
    var am = (AMB[s.n] || {})[LS] || '#ffffff', k = 6, w = Math.ceil(buf.width / k), h = Math.ceil(buf.height / k), day = LS === 'day' && s.n !== 'cellar'; if (day && am === '#ffffff') return; if (lm.width !== w || lm.height !== h) { lm.width = w; lm.height = h; } lg.globalCompositeOperation = 'source-over'; lg.fillStyle = am; lg.fillRect(0, 0, w, h);
    if (!day) { lg.globalCompositeOperation = 'lighter'; var L = ((LAMPS[s.n] || {})[LS] || []).slice(); if (s.n === 'cellar' && st.lamp0) L.push([15.4, 2.7, 2.2, 5.4, '#ffc078']); for (var q in act) if (act[q].lit && act[q].set === cur) L.push(act[q].lit); L.forEach(function (l, i) { var fl = still ? 1 : 1 + Math.sin(clock * 9 + i * 2) * .018 + Math.sin(clock * 23 + i) * .012, x = ((scrX(s, l[0], l[1]) - s.m.o[0]) * A - bx) / k, y = ((scrY(s, l[0], s.y + l[2], l[1]) - s.m.o[1]) * A - by) / k, r = l[3] * A / k * fl; lg.save(); lg.translate(x, y + r * .1); lg.scale(1, .82); var gr = lg.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, hexA(l[4], .95)); gr.addColorStop(.35, hexA(l[4], .6)); gr.addColorStop(.7, hexA(l[4], .18)); gr.addColorStop(1, hexA(l[4], 0)); lg.fillStyle = gr; lg.fillRect(-r, -r, 2 * r, 2 * r); lg.restore(); }); }
    bg.globalCompositeOperation = 'multiply'; bg.imageSmoothingEnabled = true; bg.drawImage(lm, 0, 0, w, h, 0, 0, w * k, h * k); bg.globalCompositeOperation = 'source-over'; bg.imageSmoothingEnabled = false;
  }
  function puffs(g, s, bx, by, dt) {
    fx.forEach(function (f) { if (!f.p) return; var kind = f.n; f.e += dt; var rate = kind === 'пыль' ? .09 : kind === 'пар' ? .22 : .07; while (!still && f.e > rate) { f.e -= rate; f.q.push({ x: f.p[0] + (Math.random() - .5) * (kind === 'пар' ? 3 : kind === 'пыль' ? 2.4 : .3), z: f.p[1] + (Math.random() - .5) * (kind === 'пар' ? 1.6 : .4), y: f.p[2] || .2, t: 0, l: 2 + Math.random() * 1.6, r: 3 + Math.random() * 5, v: (Math.random() - .5) * .25 }); }
      f.q = f.q.filter(function (p) { return (p.t += dt) < p.l; }); f.q.forEach(function (p) { var e = p.t / p.l, x = (scrX(s, p.x + p.v * p.t + e * .5, p.z + e * .5) - s.m.o[0]) * A - bx, y = (scrY(s, p.x, s.y + p.y + p.t * (kind === 'дым' ? .5 : kind === 'пар' ? .4 : .16), p.z) - s.m.o[1]) * A - by, r = p.r * (1 + e * (kind === 'дым' ? 4 : 3)); g.fillStyle = kind === 'дым' ? 'rgba(24,22,26,' + (.42 * (1 - e)) + ')' : kind === 'пар' ? 'rgba(225,235,245,' + (.17 * (1 - e)) + ')' : 'rgba(190,150,120,' + (.2 * (1 - e)) + ')'; r = Math.round(r); x = Math.round(x); y = Math.round(y); var q = Math.max(1, Math.round(r * .35)); g.fillRect(x - r, y - r + q, 2 * r, 2 * r - 2 * q); g.fillRect(x - r + q, y - r, 2 * r - 2 * q, 2 * r); }); });
  }
  function render(dt) {
    var s = S(cur); if (!s || !s.ok || !cam) return; var u = A / cam.z, rest = !mv, px1 = cam.z * D / A; // точек экрана на точку рисунка
    var mx = W / 2, my = topIn + Math.max(120, H - inset - topIn) * .54, vx = (cam.x - s.m.o[0]) * A - mx * u, vy = (cam.y - s.m.o[1]) * A - my * u; if (shake > 0) vy += Math.sin(clock * 70) * shake * 2.2;
    var far = cam.z < 34, al = intro ? Math.max(0, Math.min(1, (cam.z - 17) / 22)) : 1; cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingEnabled = false; cx.fillStyle = '#0e1016'; cx.fillRect(0, 0, cv.width, cv.height);
    var m = midOf(cur), mi = m && m.i; if (m && !mi) { var own = IMG; img(m.f).then(function (i) { if (own === IMG) m.i = i; }, function () {}); } if (mi) { var k = cam.z * D / 16, ax = scrX(s, m.a[0], m.a[1]), ay = scrY(s, m.a[0], 0, m.a[1]), dx = ((ax - cam.x) * cam.z + mx) * D - m.o[0] * k, dy = ((ay - cam.y) * cam.z + my) * D - m.o[1] * k; cx.drawImage(mi, dx, dy, mi.width * k, mi.height * k); var am = (AMB[s.n] || {})[LS]; if (OUT[cur] && am && LS !== 'day') { cx.globalCompositeOperation = 'multiply'; cx.fillStyle = am; cx.fillRect(0, 0, cv.width, cv.height); cx.globalCompositeOperation = 'source-over'; } if (!OUT[cur]) { cx.fillStyle = 'rgba(10,12,18,' + (cur === 'cellar' ? .9 : LS === 'day' ? .62 : .84) * al + ')'; cx.fillRect(0, 0, cv.width, cv.height); } }
    if (al > 0) {
      var bx = Math.floor(vx), by = Math.floor(vy), bw = Math.ceil(W * u) + 2, bh = Math.ceil(H * u) + 2; if (bw * bh > 5e6) { bw = Math.min(bw, 2200); bh = Math.min(bh, 2200); } if (buf.width !== bw || buf.height !== bh) { buf.width = bw; buf.height = bh; } bg.imageSmoothingEnabled = false; bg.clearRect(0, 0, bw, bh);
      if (prev && pt < 1 && S(prev) && S(prev).ok) { var ps = S(prev), sx = Math.round((ps.m.o[0] - s.m.o[0]) * A), sy = Math.round((ps.m.o[1] - s.m.o[1]) * A); drawSet(bg, ps, bx - sx, by - sy, 1 - pt); } drawSet(bg, s, bx, by, prev ? pt : 1);
      var list = []; for (var k2 in act) { var a = act[k2]; if (a.set !== cur || a.gone) continue; var o = a.on && act[a.on]; a.zz = o ? dep(s, o.x, 0, o.z) + .3 + (a.off < -1 ? 0 : .02) : dep(s, a.x, 0, a.z); if (!a.on && a.pose !== 'lie') { var fy = floorY(s, a.x, a.z) + (a.up || 0), X = (scrX(s, a.x, a.z) - s.m.o[0]) * A - bx, Y = (scrY(s, a.x, fy, a.z) - s.m.o[1]) * A - by; var hx = Math.round(X + bx) >> 1, hy = Math.round(Y + by) >> 1, hid = k2[0] !== '~' && hx >= 0 && hy >= 0 && hx < s.dw && hy < s.dh && s.dep[hy * s.dw + hx] > (dep(s, a.x, fy, a.z) + .45 - s.d0) / s.dk + 1; bg.fillStyle = hid ? 'rgba(0,0,0,0)' : 'rgba(18,14,24,.26)'; bg.beginPath(); if (k2[0] === '~') { var vv = vec(s, a.dir), an = Math.atan2(scrY(s, vv[0], 0, vv[1]), scrX(s, vv[0], vv[1])); bg.ellipse(X, Y, 250 * Math.hypot(scrX(s, vv[0], vv[1]), scrY(s, vv[0], 0, vv[1])), 52, an, 0, 7); } else if (!/^(sit|sitk|steps)$/.test(a.pose) || a.walk) bg.ellipse(X + 3, Y - 1, 27, 13, 0, 0, 7); bg.fill(); } list.push(a); }
      list.sort(function (p, q) { return p.zz - q.zz; }); bg.globalAlpha = prev ? pt : 1; list.forEach(function (a) { drawActor(bg, s, a, bx, by); }); bg.globalAlpha = 1; puffs(bg, s, bx, by, dt);
      bg.globalCompositeOperation = 'destination-over'; if (!OUT[cur] || !mi) { bg.fillStyle = 'rgba(0,0,0,0)'; } bg.globalCompositeOperation = 'source-over';
      lightMasked(s, bx, by); cx.globalAlpha = al; var fxo = (bx - vx) * px1, fyo = (by - vy) * px1; if (rest && Math.abs(px1 - Math.round(px1)) < .01) { fxo = Math.round(fxo); fyo = Math.round(fyo); } cx.imageSmoothingEnabled = px1 < .98; cx.drawImage(buf, fxo, fyo, bw * px1, bh * px1); cx.globalAlpha = 1;
    }
    if (snow && !still) { flakes = flakes || Array.from({ length: 110 }, function () { return [Math.random(), Math.random(), .5 + Math.random(), Math.random() * 6]; }); var inn = !OUT[cur]; if (!inn) { cx.fillStyle = 'rgba(240,246,255,.9)'; flakes.forEach(function (f) { f[1] += dt * (.06 + .07 * f[2]); f[0] -= dt * (.05 + .04 * Math.sin(clock + f[3])); if (f[1] > 1) f[1] -= 1; if (f[0] < 0) f[0] += 1; var r = Math.round((f[2] > 1 ? 3 : 2) * D * .9); cx.fillRect(Math.round(f[0] * cv.width), Math.round(f[1] * cv.height), r, r); }); } }
    if (fade > 0) { cx.fillStyle = 'rgba(8,9,14,' + Math.min(1, fade * 1.6) + ')'; cx.fillRect(0, 0, cv.width, cv.height); }
  }
  var mk = null, mg = null;
  function lightMasked(s, bx, by) { // свет только там, где есть рисунок: вокруг разреза остаётся карта
    if (!mk) { mk = document.createElement('canvas'); mg = mk.getContext('2d'); } var am = (AMB[s.n] || {})[LS]; if (!am || (LS === 'day' && s.n !== 'cellar')) return; if (OUT[cur]) return light0(s, bx, by); if (mk.width !== buf.width || mk.height !== buf.height) { mk.width = buf.width; mk.height = buf.height; } mg.globalCompositeOperation = 'copy'; mg.drawImage(buf, 0, 0); light(s, bx, by); bg.globalCompositeOperation = 'destination-in'; bg.drawImage(mk, 0, 0); bg.globalCompositeOperation = 'source-over';
  }
  function light0(s, bx, by) { if (mk.width !== buf.width || mk.height !== buf.height) { mk.width = buf.width; mk.height = buf.height; } mg.globalCompositeOperation = 'copy'; mg.drawImage(buf, 0, 0); light(s, bx, by); bg.globalCompositeOperation = 'destination-in'; bg.drawImage(mk, 0, 0); bg.globalCompositeOperation = 'source-over'; }
  function size() { if (!cv) return; var r = host.getBoundingClientRect(), w = r.width || root.innerWidth, h = r.height || root.innerHeight; D = Math.min(dq, root.devicePixelRatio || 1); if (w === W && h === H && cv.width === Math.round(w * D)) return; W = w; H = h; cv.width = Math.round(W * D); cv.height = Math.round(H * D); if (tgt && cam && !mv) cam.z = tgt.z; }
  var dq = 3, slow = 17; // на слабом устройстве плотность холста убавляется сама
  function loop(t) {
    if (!run) return; raf = requestAnimationFrame(loop); var dt = Math.min(.05, (t - last) / 1000 || .016); if (document.hidden) { last = t; return; } var calm = !mv && pt >= 1 && !shake && !fade && inset === insetT && pi >= phases.length; if (calm) for (var k in act) if (act[k].walk) { calm = false; break; } if (dimmed && clock > 1) { last = t; return; } if (calm && t - last < 48) return; if (!calm && last && t - last < 600) { slow += (t - last - slow) * .12; if (slow > 42 && Math.min(dq, root.devicePixelRatio || 1) > 1) { dq = dq > 2 ? 2 : dq > 1.5 ? 1.5 : 1; slow = 17; } } last = t; size(); step(dt); render(dt);
  }
  api.V = V;
  api.has = function (id) { return !!(META && META.scenes[id]); };
  api.meta = meta;
  api.scene = function (id) { return META.scenes[id]; };
  api.open = function (el, o) { api.close(); host = el; o = o || {}; still = !!o.still; sea = o.season || 4; topIn = o.top || 60; cv = document.createElement('canvas'); cv.id = 'ar-stage'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Сцена на карте слободы'); el.insertBefore(cv, el.firstChild); cx = cv.getContext('2d', { alpha: false }); buf = document.createElement('canvas'); bg = buf.getContext('2d'); lm = document.createElement('canvas'); lg = lm.getContext('2d'); W = 0; cam = tgt = mv = cur = prev = intro = shot = null; inF = {}; st = {}; act = {}; fx = []; snow = false; phases = []; pi = 0; LS = 'day'; pt = 1; fade = 0; shake = 0; dimmed = false; talking = false; inset = insetT = o.inset || 260; size(); run = 1; last = 0; token++; raf = requestAnimationFrame(loop); };
  api.close = function () { run = 0; token++; cancelAnimationFrame(raf); if (cv && cv.parentNode) cv.parentNode.removeChild(cv); if (cv) { cv.width = 0; } if (buf) buf.width = 0; if (mk) mk.width = 0; cv = null; act = {}; tmpC = {}; };
  api.free = function () { for (var q in IMG) IMG[q].then(function (i) { if (i.close) i.close(); }, function () {}); SETS = {}; CH = {}; IMG = {}; for (var k in (META || {}).mid || {}) META.mid[k].i = null; };
  api.load = loadFor;
  /* перейти к состоянию после списка реплик и сыграть следующую; first – подлёт от карты */
  api.jump = function (done, next, first) {
    var tk = token; return loadFor(done.concat([next || ''])).then(function () { if (tk !== token || !run) return; st = {}; act = {}; phases = []; pi = 0; cur = null; cam = null; prev = null; pt = 1; fade = 0; LS = 'day'; crowdC = null; newBeat(); done.forEach(function (b, i) { newBeat(); parse(b).forEach(function (p) { p.forEach(function (c) { exec(c, true); }); settle(); }); }); reframe(true);
      if (next !== undefined) { if (first && !still) { newBeat(); phases = parse(next); var c = null; phases.forEach(function (p) { p.forEach(function (q) { if (!c && q.t === 'cam') c = q; }); }); if (c && midOf(c.set) && META.mid[FAM[c.set]]) { phases[0].forEach(function (q) { exec(q, false); }); reframe(true); pi = 1; wait = 0; var to = tgt, m = midOf(c.set), s = S(c.set); cam = { x: scrX(s, m.a[0], m.a[1]), y: scrY(s, m.a[0], 2, m.a[1]), z: wide(m) }; intro = true; mv = { a: { x: cam.x, y: cam.y, z: cam.z }, b: to, t: -.22, d: 3 }; fade = 0; prev = null; } else { phases = parse(next); pi = 0; wait = 0; } } else api.play(next); } });
  };
  api.play = function (b) { flush(); newBeat(); phases = parse(b); pi = 0; wait = 0; };
  api.finish = function () { if (pi < phases.length) flush(); else settle(); };
  api.talk = function (v) { talking = !!v; };
  api.inset = function (v) { insetT = v; if (still) inset = v; if (Math.abs(v - fitI) > 24 && cam && tgt && !intro) reframe(false); };
  api.dim = function (v) { dimmed = !!v; if (cv) cv.classList.toggle('dim', dimmed); };
  api.warm = function (list) { return loadFor(list); };
  api.busy = function () { return !!mv || pi < phases.length || Object.keys(act).some(function (k) { return act[k].walk; }); };
  api.debug = function () { return { act: act, cam: cam, cur: cur, st: st, light: LS, sets: SETS, step: function (dt) { step(dt); render(dt); }, route: route }; };
  root.STAGE = api;
})(typeof window !== 'undefined' ? window : this);
