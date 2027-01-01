/* Сцена на карте: камера подходит от карты слободы к дому, внутри – люди и вещи в пиксельной графике.
   Места и люди посчитаны заранее; картинки готовит отдельный поток, рисует видеопроцессор, поэтому движение не прерывается загрузкой. */
(function (root) {
  'use strict';
  var A = 96, SP = .7, CP = Math.sqrt(1 - .49), RAD = Math.PI / 180;
  var TWOK = { talk: .55, write: .45, strike: .5, bow: .7, reach: 1.1, kneel: .9, sitk: 1.3, floor: 1.4, run: 1, sew: .8, knead: .7, carve: .6, pray: 2 };
  /* ---- язык постановки ---- */
  function parse(s) {
    return String(s || '').split('|').map(function (ph) {
      return ph.split(';').map(function (c) { c = c.trim(); if (!c) return null; return cmd(c); }).filter(Boolean);
    });
  }
  function cmd(c) {
    var w = c.split(/\s+/), h = w[0], o, m;
    if (h[0] === '@') { m = w[1].split(',').map(Number); return { t: 'cam', set: h.slice(1), x: m[0], z: m[1], k: m[2] || 1 }; }
    if (h[0] === '%') { m = (w[1] || '0,0').split(',').map(Number); return { t: 'view', f: h.slice(1), x: m[0], y: m[1], k: m[2] || 1 }; }
    if (h[0] === '=') return { t: 'hold', d: +h.slice(1) };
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
  /* Толпа: люди сходятся кучками по одному–пять, ближе к говорящему теснее, к краям реже. Места всегда одни и те же. */
  var AREA = [6.2, 20.8, 17.7, 23.5], FOCUS = [13.3, 15], KEEP = [[10.6, 20.2], [12, 20.4], [13.6, 18.2], [12.6, 18], [14.4, 17.6], [14, 17.6], [12, 18], [11.2, 23], [13.4, 17.2], [13.4, 18.6], [13.4, 20], [13, 25.4]], SPOT = null;
  function rnd(s) { return function () { s = s * 16807 % 2147483647; return s / 2147483647; }; }
  function spots() {
    if (SPOT) return SPOT; var r = rnd(31), l = [], G = [], size = [5, 3, 4, 1, 4, 2, 3, 1, 2, 1], near = function (x, z, d) { return l.some(function (p) { return Math.hypot(p[0] - x, p[1] - z) < d; }) || KEEP.some(function (p) { return Math.hypot(p[0] - x, p[1] - z) < .8; }); };
    size.forEach(function (n, g) { for (var t = 0; t < 900; t++) { var x = AREA[0] + r() * (AREA[1] - AREA[0]), z = AREA[2] + r() * (AREA[3] - AREA[2]), R = n > 1 ? .22 + n * .085 : .25; if (r() > Math.exp(-Math.pow((x - FOCUS[0]) / 3.7, 2) - Math.pow((z - 18) / 3.2, 2))) continue; if (near(x, z, .7) || G.some(function (q) { return Math.hypot(q[0] - x, q[1] - z) < q[2] + R + .75 + r() * .5; })) continue; G.push([x, z, R]); var a = r() * 6.28;
      for (var i = 0, k = 0; i < n && k < 120; k++) { var u = a + r() * 6.28, q = i || n > 1 ? R * (.8 + r() * .5) : 0, px = x + Math.cos(u) * q * 1.15, pz = z + Math.sin(u) * q; if (px < AREA[0] || px > AREA[1] || pz < AREA[2] || pz > AREA[3] || near(px, pz, .5 + r() * .1)) continue; l.push([px, pz, g, r()]); i++; } break; } });
    return SPOT = l;
  }
  function crowdOf(c) {
    if (c.pose !== 'floor') return spots().slice(0, c.n);
    var l = [], r = rnd(11), w = c.a[1] - c.a[0], d = c.b[1] - c.b[0], rows = Math.max(1, Math.round(Math.sqrt(c.n * d / w * 1.6))), per = Math.ceil(c.n / rows); // сидят рядами, но не по линейке
    for (var i = 0; i < c.n; i++) { var q = i % per, k = Math.floor(i / per); l.push([c.a[0] + (q + .5 + (k % 2) * .5 - .25 + (r() - .5) * .75) * w / per, c.b[0] + (rows > 1 ? k * d / (rows - 1) : d / 2) + (r() - .5) * .7, k, r()]); }
    return l;
  }
  // куда смотрит: каждый со своего места на говорящего, кто-то вполоборота к соседу
  function crowdDir(c, i) { var p = crowdOf(c)[i]; if (!p || c.pose === 'floor' || c.dir !== 4) return (c.dir + (p && p[3] < .2 ? -.5 : p && p[3] > .8 ? .5 : 0) + 8) % 8; var y = (-15.124 * Math.PI / 180 - Math.atan2(FOCUS[0] - p[0], FOCUS[1] - p[1])) / (Math.PI / 4) + (p[3] < .25 ? -.6 : p[3] > .75 ? .6 : 0); return ((Math.round(y * 2) / 2) % 8 + 8) % 8; }
  var STAND = ['idle', 'rest', 'back', 'idle', 'belt', 'rest', 'fold', 'back', 'idle', 'rest', 'fold'];
  function snap(yawRel) { return ((Math.round(yawRel / (Math.PI / 4)) % 8) + 8) % 8; }
  /* состояние после списка реплик – для возврата к месту и для подсчёта кадров */
  function blank() { return { cam: null, st: {}, light: 'day', act: {}, crowd: null, fx: [] }; }
  function fold(S, c, SETS) {
    if (c.t === 'cam') { S.cam = c; S.view = null; } else if (c.t === 'view') S.view = c; else if (c.t === 'hold') {} else if (c.t === 'st') { if (c.on) S.st[c.n] = 1; else delete S.st[c.n]; } else if (c.t === 'light') S.light = c.n; else if (c.t === 'crowd') S.crowd = c.n ? c : null; else if (c.t === 'fx') S.fx.push(c);
    else {
      if (c.del) { delete S.act[c.n]; return; }
      if (c.opt && !S.act[c.n]) return;
      var a = S.act[c.n] || (S.act[c.n] = { n: c.n, dir: 0, pose: 'idle', item: '' });
      a.say = c.say; if (c.on) { a.on = c.on; a.off = c.off; a.up = c.up; } else if (c.path) { a.on = null; var e = c.path[c.path.length - 1]; a.x = e[0]; a.z = e[1]; a.up = e[2] || 0; }
      if (c.dir !== undefined) a.dir = c.dir; if (c.pose) { a.pose = c.pose; a.item = c.item; }
      a.set = S.cam ? S.cam.set : '';
    }
  }
  var api = { parse: parse, fold: fold, blank: blank, crowdOf: crowdOf, crowdDir: crowdDir, STAND: STAND, CROWD: CROWD, TWOK: TWOK };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

    /* ---- браузер ---- */
  var V = 5, DIR = 'arabic/stage3/', META = null, metaP = null, GEO = {}, AT = null, atP = null, atN = '', cv = null, gl = null, run = 0, raf = 0, host = null;
  var FAM = { up: 'med', low: 'med', cellar: 'med', yard: 'med', yard5: 'med', mosque: 'mos', myard: 'mos', bai: 'bai', baiext: 'bai', police: 'pol', polext: 'pol', bulak: 'bul', kaban: 'kab', lodge: 'med', uprava: 'upr' };
  var OUT = { yard: 1, yard5: 1, myard: 1, baiext: 1, polext: 1, bulak: 1, kaban: 1, sage: 1, sagep: 1, bakp: 1, woodf: 1, wooda: 1, carv: 1, cem: 1, tash: 1, baz: 1, gile: 1, dvor: 1, bulv: 1, kabv: 1 }, WARM = { cem: 1, carv: 1, tash: 1, baz: 1, gile: 1, dvor: 1, bulv: 1 }, REP = { med1: 'yard', med: 'yard', mos: 'myard', bai: 'baiext', pol: 'polext', bul: 'bulak', kab: 'kaban' };
  var STAIR = { sage: [6, 8.4, 6.4, 8.4], sagep: [6, 8.4, 6.4, 8.4], bakp: [4, 7.2, 6.2, 8.6], tash: [15.6, 19.6, 1.6, 5.6], bulv: [-19, -11.6, -16, 33], cellar: [15.95, 21.4, 1.9, 3.65], myard: [10.6, 16.4, 12.9, 16.6], bulak: [-15, -8.8, 5, 12.4], yard: [12.9, 17.1, 12.4, 14.2], yard5: [12.9, 17.1, 12.4, 14.2] };
  /* дорожки прохожих на улице: [x0, z0, x1, z1, высота] */
  var LANES = { sage: [[-9, 15.4, 30, 15.4], [-9, 19.6, 30, 19.6], [-9, 17.6, 30, 17.6, 0, 1]], sagep: [[-9, 15.4, 30, 15.4]], bakp: [[-6, 13.4, 26, 13.4]], wooda: [[-12, 19, 30, 19], [-12, 21, 30, 21, 0, 1]], cem: [[-8, 22.2, 28, 22.2], [-8, 20.4, 28, 20.4, 0, 1]], baz: [[-9, 16.9, 34, 16.9], [-9, 21, 34, 21], [-9, 19, 34, 19, 0, 1]], gile: [[-9, 14.4, 26, 14.4], [-9, 16.8, 26, 16.8, 0, 1]], yard: [[-9, 26, 42, 26], [-9, 32.6, 42, 32.6], [-9, 29.2, 42, 29.2, 0, 1]], yard5: [[-9, 26, 42, 26], [-9, 32.6, 42, 32.6], [-9, 29.2, 42, 29.2, 0, 1]], myard: [[-6, 26.2, 42, 26.2], [-6, 31.4, 42, 31.4], [-6, 28, 42, 28, 0, 1]], baiext: [[-6, 26.4, 44, 26.4], [-6, 28, 44, 28], [-6, 22.3, 44, 22.3, 0, 1]], polext: [[-6, 21.4, 34, 21.4], [-6, 23.6, 34, 23.6], [-6, 18, 34, 18, 0, 1]], bulak: [[-13.2, -14, -13.2, 32, .2], [-17.4, -14, -17.4, 32, .2], [17.4, -14, 17.4, 32, .2]] };
  var SMOKE = {}, WALKERS = ['kup1', 'shak2', 'vodonos', 'kup3', 'lav3'], WALKW = ['kup3', 'lav1', 'shak3', 'babs1', 'vodonos_s'], FIRES = { woodf: [[-4.7, 9, 2.4, 4.4, 1.5], [1, 9, 2.7, 4.6, 1.6], [13.1, 9, 2.6, 4.8, 1.6], [-3.5, 4.6, 2.7, 4.6, 1.4], [3.5, 4.6, 2.5, 4.6, 1.4], [13.5, 4.6, 2.7, 4.8, 1.5], [18.5, 9, 2.3, 4, 1.4], [-2, 12, .5, 4, .9], [13.5, 12, .5, 5, 1]] };
  var AMB = { sag: { night: '#56598a', dusk: '#b39ba6' }, sagv: { night: '#56598a', dusk: '#b8a0a4', dawn: '#a29ab4' }, fat: { night: '#565a88', dusk: '#b09aa6' }, huj: { night: '#52568a', dusk: '#b49a9c' }, gil: { dusk: '#bca29c' }, bak: { day: '#fff4e6' }, up: { night: '#4a5280', day: '#fffaf0' }, low: { night: '#4c5380', day: '#fffaf0' }, cellar: { day: '#a3a8c0', dawn: '#7c84a8', night: '#454d78', dark: '#8b95c0' }, lodge: { night: '#5a5c80' }, yard: { day: '#ffffff', dusk: '#9b90b4', night: '#3c4a7c' }, yard5: { day: '#ffffff', dusk: '#9b90b4', night: '#4a5a90' }, bulak: { night: '#46558a' }, mosque: { day: '#fffaf0' }, polext: { day: '#fff', night: '#46548a' } };
  var W1 = '#ffb45c', LAMPS = {
    sag: { night: [[.95, 5.1, 2.1, 4.6, W1], [8.5, 2.6, 1.2, 3.6, W1], [1.2, 1.7, .5, 2.4, '#ff8a3c'], [3.6, 4.4, 1.3, 3.2, W1]], dusk: [[.95, 5.1, 2.1, 3.6, W1], [8.5, 2.6, 1.2, 2.8, W1], [1.2, 1.7, .5, 2, '#ff8a3c']] },
    sagv: { night: [[.95, 5.1, 2.1, 4.6, W1], [8.5, 2.6, 1.2, 3.6, W1], [3.6, 4.4, 1.3, 3.2, W1]], dusk: [[.95, 5.1, 2.1, 3.4, W1], [8.5, 2.6, 1.2, 2.6, W1]] },
    fat: { night: [[3.9, 2.4, 1.2, 4.2, W1], [6.9, 1.9, .5, 2, '#ff8a3c']], dusk: [[3.9, 2.4, 1.2, 3.4, W1]] },
    huj: { night: [[4.1, 2.3, 1.2, 4.6, W1], [7.3, 2, .5, 2, '#ff8a3c']], dusk: [[4.1, 2.3, 1.2, 3.4, W1]] },
    bak: { day: [[8.2, 2.2, .8, 3, '#ff9a4c']] },
    sage: { night: [[7.2, 6.8, 2.2, 3.2, W1]] },
    up: { night: [[9.95, 2, .9, 4, W1], [19.45, 1, 1.1, 5.5, W1], [21.3, 5.2, .5, 2.6, '#ff8a3c'], [24.95, 1, 1.1, 5.5, W1], [14.6, 10.6, 1.8, 4.5, W1]] },
    low: { night: [[4.6, 6.5, 1.1, 5, W1], [23.3, 5.2, 1.3, 5.6, W1], [26.7, 1, 1.2, 3.6, W1], [14, 9.6, 2, 5, W1]] },
    cellar: { day: [[7, 3.4, 1.4, 5.5, '#8ea4c8'], [10.4, 2.4, 1.1, 3.6, '#c8703c']], dawn: [[7, 3.4, 1.4, 4.6, '#6a7ea8'], [10.4, 2.4, 1.1, 3.6, '#c8703c'], [14.6, 3, 1.2, 4, '#a87a4c']], night: [[10.4, 2.4, 1.1, 3.8, '#c86a38']], dark: [[7, 3.4, 1.4, 4.4, '#667aa4'], [10.4, 2.4, 1.1, 3.4, '#a85c34']] },
    lodge: { night: [[3.3, 1.95, 1.2, 5.4, W1], [1.2, 2.2, .6, 2.4, '#ff8a3c']] },
    yard: { dusk: [[2.1, 22.2, 1.3, 3, W1]], night: [[2.1, 22.2, 1.3, 3.4, W1], [15, 13.4, 2.6, 3.6, W1]] }, yard5: { night: [[2.1, 22.2, 1.3, 3.4, W1], [15, 13.4, 2.6, 3.6, W1]] },
    bulak: { night: [[6, 9.2, 2.2, 6.4, '#ffc24a'], [5, 7.4, .6, 5, '#ffb03c'], [-12.3, 7.4, 3.6, 5, W1]] }, polext: { night: [[9, 11.4, 2.4, 5, W1], [5, 11, 1.8, 3, W1]] }
  };
  var CARRY = { lamp: [3.9, '#ffc078'], lantern: [4.6, '#ffb84e'], candle: [3.4, '#ffb45c'] };
  /* ---- картинки: отдельный поток разбирает файл и отдаёт полосами, полоса за кадр уходит в видеопамять ---- */
  var BOX = 'stage3-' + V, TX = {}, upQ = [], wk = null, jobs = {}, jid = 0, epoch = 0, STRIP = 256;
  var WSRC = 'onmessage=async function(e){var d=e.data;try{var r=null,c=null;try{c=await caches.open(d.c);r=await c.match(d.u)}catch(x){}if(!r){r=await fetch(d.u);if(!r.ok)throw new Error(r.status);try{if(c)await c.put(d.u,r.clone())}catch(x){}}var q=await r.blob(),o={premultiplyAlpha:"premultiply",colorSpaceConversion:"none"},b;try{b=await createImageBitmap(q,o)}catch(x){b=await createImageBitmap(q)}postMessage({i:d.i,w:b.width,h:b.height});for(var y=0;y<b.height;y+=d.s){var h=Math.min(d.s,b.height-y),p;try{p=await createImageBitmap(b,0,y,b.width,h,o)}catch(x){p=await createImageBitmap(b,0,y,b.width,h)}postMessage({i:d.i,y:y,p:p},[p])}b.close();postMessage({i:d.i,e:1})}catch(x){postMessage({i:d.i,x:String(x&&x.message||x)})}}';
  function onPart(m) { var j = jobs[m.i]; if (!j) { if (m.p) m.p.close(); return; } if (m.x) { delete jobs[m.i]; return j.no(new Error(j.f + ': ' + m.x)); } if (m.w) j.t.w = m.w, j.t.h = m.h; upQ.push({ j: j, m: m }); if (m.e) delete jobs[m.i]; }
  function worker() { if (wk || wk === 0) return wk; try { wk = new Worker(URL.createObjectURL(new Blob([WSRC], { type: 'text/javascript' }))); wk.onmessage = function (e) { onPart(e.data); }; wk.onerror = function () { wk = 0; var l = jobs; jobs = {}; for (var k in l) l[k].no(new Error('поток')); }; } catch (e) { wk = 0; } return wk; }
  function plain(d) { // запасной путь, если отдельный поток не запустился
    var i = new Image(); i.onload = function () { onPart({ i: d.i, w: i.naturalWidth, h: i.naturalHeight }); onPart({ i: d.i, y: 0, p: i }); onPart({ i: d.i, e: 1 }); }; i.onerror = function () { onPart({ i: d.i, x: 'не загрузилась' }); }; i.crossOrigin = 'anonymous'; i.src = d.u;
  }
  function tex(f, kind) { // kind: '' – как есть, 'm' – с уменьшенными копиями, 'd' – глубина
    if (TX[f]) { TX[f].use = ++epoch; return TX[f]; } var t = TX[f] = { f: f, ok: false, use: ++epoch, kind: kind, w: 0, h: 0 }, n = 0;
    t.p = (function go() { return new Promise(function (ok, no) { var j = { t: t, f: f, ok: ok, no: no }, d = { i: ++jid, u: new URL(DIR + f + '?v=' + V, location.href).href, s: STRIP, c: BOX }; jobs[d.i] = j; var w = worker(); if (w) w.postMessage(d); else plain(d); }).catch(function (e) { if (n++ < 2 && TX[f] === t) return new Promise(function (ok) { setTimeout(ok, 600 * n); }).then(go); if (TX[f] === t) delete TX[f]; throw e; }); })(); t.p.catch(function () {}); return t;
  }
  function upload(max) { // в видеопамять – порциями
    var t0 = performance.now(), did = 0; while (upQ.length && did < max && (performance.now() - t0 < 6 || !did)) {
      var q = upQ.shift(), t = q.j.t, m = q.m; if (TX[t.f] !== t || !gl || gl.isContextLost()) { if (m.p && m.p.close) m.p.close(); if (m.e) q.j.no(new Error('закрыто')); continue; } gl.activeTexture(gl.TEXTURE0);
      if (m.w) { t.g = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t.g); var mip = t.kind === 'm'; gl.texStorage2D(gl.TEXTURE_2D, mip ? 3 : 1, t.kind === 'd' ? gl.R8 : gl.RGBA8, m.w, m.h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, t.kind === 'd' ? gl.NEAREST : mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, t.kind === 'd' ? gl.NEAREST : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); continue; }
      gl.bindTexture(gl.TEXTURE_2D, t.g); if (m.p) { did++; if (m.p.nodeName) gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); if (t.kind === 'd') gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, m.y, gl.RED, gl.UNSIGNED_BYTE, m.p); else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, m.y, gl.RGBA, gl.UNSIGNED_BYTE, m.p); if (m.p.close) m.p.close(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
      if (m.e) { if (t.kind === 'm') gl.generateMipmap(gl.TEXTURE_2D); t.ok = true; q.j.ok(t); }
    }
  }
  function drop(f) { var t = TX[f]; if (!t) return; delete TX[f]; if (t.g && gl) gl.deleteTexture(t.g); }
  function trim() { // в памяти держим не больше четырёх снимков мест
    var on = {}; [cur, prev].forEach(function (n) { if (n) { on[picOf(n, LS)] = 1; if (GEO[n].k) on[GEO[n].k] = 1; } }); var l = Object.keys(PIC).filter(function (k) { return TX[k + '.webp'] && TX[k + '.webp'].ok && !on[k]; }).sort(function (a, b) { return TX[a + '.webp'].use - TX[b + '.webp'].use; }); while (l.length > 3) { var k = l.shift(); [k + '.webp', k + '_p.webp', k + '_s.webp'].forEach(drop); }
  }
  /* имя снимка: у наружных мест и общих видов на каждое время дня – свой */
  var PIC = {}, ALT = { day: ['day', 'dusk', 'night'], dusk: ['dusk', 'night', 'day'], dawn: ['dusk', 'day', 'night'], night: ['night', 'dusk', 'day'], dark: ['night', 'dusk', 'day'] };
  function pick2(lt, L) { var a = ALT[L] || ALT.day; for (var i = 0; i < 3; i++) if (lt[a[i]]) return a[i]; return a[0]; }
  function picOf(n, L) { var m = META.sets[n], k = m.lt ? n + '~' + pick2(m.lt, L) : n; PIC[k] = n; return k; }
  function stOf(n, k) { var m = META.sets[n]; return m.lt ? m.lt[k.split('~')[1]] : m.st; }
  function has(o) { for (var k in o) return true; return false; }
  function full(k, kind) { var t = TX[k + '.webp']; return !!(t && t.ok); }
  function shown(k) { return full(k) || !!(TX[k + '_p.webp'] && TX[k + '_p.webp'].ok); }
  function getJ(f) { return grab(f).then(function (r) { return r.json(); }); }
  function grab(f) { // файл из хранилища, иначе из сети – и в хранилище
    var u = new URL(DIR + f + '?v=' + V, location.href).href, net = function (c) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(f + ' ' + r.status); if (c) try { c.put(u, r.clone()).catch(function () {}); } catch (e) {} return r; }); };
    try { return caches.open(BOX).then(function (c) { return c.match(u).then(function (r) { return r || net(c); }, function () { return net(null); }); }, function () { return net(null); }); } catch (e) { return net(null); }
  }
  function meta() { return metaP || (metaP = getJ('stage.json').then(function (d) { META = d; for (var n in d.sets) geom(n); return d; }).catch(function (e) { metaP = null; throw e; })); }
  function geom(n) {
    var m = META.sets[n], s = GEO[n] = { n: n, m: m, cb: Math.cos(m.B * RAD), sb: Math.sin(m.B * RAD), y: m.y, d0: m.d[0], dk: (m.d[1] - m.d[0]) / 254 }, q = m.g, W = q[2], H = q[3], h = s.gh = new Float32Array(W * H), f = s.free = new Uint8Array(W * H), sr = STAIR[n]; s.gx = q[0]; s.gz = q[1]; s.gw = W; s.gd = H;
    for (var i = 0; i < h.length; i++) { h[i] = q[4][i] === '~' ? 99 : (q[4].charCodeAt(i) - 48) * .08 + m.y - 1; var x = q[0] + (i % W + .5) * .25, z = q[1] + (Math.floor(i / W) + .5) * .25; f[i] = Math.abs(h[i] - m.y) < .16 || (sr && x > sr[0] && x < sr[1] && z > sr[2] && z < sr[3] && h[i] < m.y + 3.4) ? 1 : 0; }
  }
  function ready(n, L) { var b = TX[n + '_d.webp']; return !!(b && b.ok && shown(picOf(n, L || LS))); }
  function loadSet(n, L, all) { // сначала глубина и малая копия – с ними место уже видно, полный снимок следом
    var k = picOf(n, L || LS), l = [tex(n + '_d.webp', 'd').p, full(k) ? null : tex(k + '_p.webp', '').p]; var big = function () { var q = [tex(k + '.webp', '').p]; if (has(stOf(n, k))) q.push(tex(k + '_s.webp', '').p); return Promise.all(q); };
    return all ? Promise.all(l.concat(big())) : Promise.all(l).then(function () { big().catch(function () {}); });
  }
  function midK(f) { return f === 'med' && sea > 4 ? 'med5' : f; }
  function midOf(f) { return META.mid[midK(f)] || null; }
  function midPic(m, L) { return m.f + '~' + pick2(m.lt, L); }
  function loadMid(f, L, all) { var m = midOf(f); if (!m) return Promise.resolve(); var k = midPic(m, L || LS), l = [tex(m.d8, 'd').p, full(k) ? null : tex(k + '_p.webp', '').p]; return all ? Promise.all(l.concat(tex(k + '.webp', 'm').p)) : Promise.all(l).then(function () { tex(k + '.webp', 'm').p.catch(function () {}); }); }
  /* люди: часть a – первые реплики, b – остальные, w – прохожие, v – мелкие для общих видов */
  var LV = 0, FIRST = 2;
  function addPart(id, part, name) { return Promise.all([getJ(name + '.json'), tex(name + '.webp', 'm').p]).then(function (r) { if (atN !== id) return; var A0 = AT || (AT = { f: {}, ix: {}, got: {} }), f = r[0]; for (var n in f) { var T = A0.f[n] || (A0.f[n] = {}), X = A0.ix[n] || (A0.ix[n] = {}); if (f[n] instanceof Array) { A0.f[n] = f[n]; f[n].forEach(function (e) { e.t = r[1]; }); continue; } for (var k in f[n]) { var e = f[n][k]; e.t = r[1]; T[k] = e; var q = k.split('|'), g = q[0] + '|' + q[1] + '|' + q[2]; (X[g] || (X[g] = [])).push(+q[3]); } } A0.got[part] = 1; }); }
  function loadPeople(id, all) { if (atN !== id || !atP) { atN = id; AT = null; atP = addPart(id, 'a', 'p_' + id + '_a'); atP.catch(function () { if (atN === id) atP = null; }); }
    return atP.then(function () { return all ? loadRest(id) : null; }); }
  function lifeOf(id) { var T = META && META.scenes[id]; return T && T.lw ? 'p_lifew' : 'p_life'; }
  function loadRest(id) { if (atR && atRN === id) return atR; atRN = id; atR = addPart(id, 'b', 'p_' + id + '_b'); atR.then(function () { return addPart(id, 'v', 'p_view'); }).then(function () { return addPart(id, 'w', lifeOf(id)); }).catch(function () {}); atR.catch(function () { atR = null; }); return atR; }
  var atR = null, atRN = '';
  function wants(list, L0) { var s = {}, f = {}, L = L0 || LS; list.forEach(function (b) { parse(b).forEach(function (p) { p.forEach(function (q) { if (q.t === 'light') L = q.n; }); p.forEach(function (q) { if (q.t === 'cam') { s[q.set + ' ' + L] = 1; if (FAM[q.set] && !OUT[q.set]) f[FAM[q.set] + ' ' + L] = 1; } else if (q.t === 'view') f[q.f + ' ' + L] = 1; }); }); }); var sp = function (o) { return Object.keys(o).map(function (k) { return k.split(' '); }); }; return { s: sp(s), f: sp(f).filter(function (q) { return midOf(q[0]); }), L: L }; }
  function lack(ph) { // последнему месту шага не хватает картинок: сразу запросить
    if (nb > FIRST && !(AT && AT.got.b)) { loadPeople(scene, 1).catch(function () {}); return true; }
    var q = null, L = LS; ph.forEach(function (c) { if (c.t === 'cam' || c.t === 'view') q = c; if (c.t === 'light') L = c.n; }); if (!q) return false;
    if (q.t === 'cam') { if (ready(q.set, L)) return false; loadSet(q.set, L).catch(function () {}); return true; }
    var m = midOf(q.f); if (!m || shown(midPic(m, L))) return false; loadMid(q.f, L).catch(function () {}); return true;
  }
  function loadFor(list, L) { var n = wants(list, L); return Promise.all(n.f.map(function (q) { return loadMid(q[0], q[1]); }).concat(n.s.map(function (q) { return loadSet(q[0], q[1]); }))); }

  /* ---- состояние показа ---- */
  var W = 0, H = 0, D = 1, cam = null, tgt = null, mv = null, cur = null, prev = null, pt = 1, LS = 'day', st = {}, act = {}, ghosts = [], fx = [], snow = false, phases = [], pi = 0, wait = 0, talking = false, still = false, inset = 260, insetT = 260, dimmed = false, last = 0, clock = 0, sea = 4, shake = 0, topIn = 60, veil = 0, cut = null, token = 0, view = null, hi = 1, extras = [], nextEx = 0, flock = null, nextFl = 5, puff = [], tone = null, scene = '', dead = false, sinceBeat = 0, walkedOff = false, nb = 0, pend = null;
  function S(n) { return GEO[n]; }
  function scrX(s, x, z) { return x * s.cb - z * s.sb; }
  function scrY(s, x, y, z) { return (x * s.sb + z * s.cb) * SP - y * CP; }
  function dep(s, x, y, z) { return s.sb * CP * x + SP * y + s.cb * CP * z; }
  function floorY(s, x, z) { var r = STAIR[s.n]; if (!r || x < r[0] || x > r[1] || z < r[2] || z > r[3]) return s.y; var i = Math.floor((x - s.gx) * 4), j = Math.floor((z - s.gz) * 4); if (i < 0 || j < 0 || i >= s.gw || j >= s.gd) return s.n === 'bulak' ? .2 : s.y; var h = s.gh[j * s.gw + i]; return h > s.y + 3.4 ? s.y : h; }
  function tread(s, a) { // высота под идущим: на ступенях – среднее вдоль шага, чтобы человек сходил плавно, а не прыгал по клеткам
    var c = floorY(s, a.x, a.z), w = a.walk, p = w && w.p[w.i]; if (!p || !STAIR[s.n]) return c; var dx = p[0] - a.x, dz = p[1] - a.z, L = Math.hypot(dx, dz); if (L < .02) return c; var t = 0, n = 0; for (var i = -2; i < 3; i++) { var h = floorY(s, a.x + dx / L * i * .11, a.z + dz / L * i * .11); if (Math.abs(h - c) < .5) { t += h; n++; } } return t / n;
  }
  function route(s, a, b, md) { md = md || 0; // md: 0 – с запасом от предметов, 1 – вплотную, 2 – через помеху, но по самому короткому месту
    // поиск пути по клеткам пола, затем спрямление
    var w = s.gw, h = s.gd, f = s.free, G = s.gh, cl = function (x, z) { return [Math.max(0, Math.min(w - 1, Math.floor((x - s.gx) * 4))), Math.max(0, Math.min(h - 1, Math.floor((z - s.gz) * 4)))]; };
    var inb = function (p) { return p[0] >= s.gx && p[0] <= s.gx + w / 4 && p[1] >= s.gz && p[1] <= s.gz + h / 4; }; if (!inb(a) || !inb(b)) return [a, b];
    var ok = function (i, j) { if (i < 0 || j < 0 || i >= w || j >= h) return false; if (md > 1) return true; if (!f[j * w + i]) return false; if (md) return true; for (var u = -1; u < 2; u++) for (var v = -1; v < 2; v++) { var p = i + u, q = j + v; if (p < 0 || q < 0 || p >= w || q >= h) continue; if (!f[q * w + p] && !(u && v)) return false; } return true; };
    var near = function (c) { for (var r = 0; r < 9; r++) { var best = null, bd = 1e9; for (var i = -r; i <= r; i++) for (var j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && ok(c[0] + i, c[1] + j) && i * i + j * j < bd) { bd = i * i + j * j; best = [c[0] + i, c[1] + j]; } if (best) return best; } return c; };
    var p0 = near(cl(a[0], a[1])), p1 = near(cl(b[0], b[1])), N = w * h, dist = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), q = [[]], start = p0[1] * w + p0[0], end = p1[1] * w + p1[0]; dist[start] = 0; q = [start]; var heads = 0;
    // волна по Дейкстре с корзинами: сетка мала
    var B = [[start]], cur = 0; while (cur < B.length) { var L = B[cur]; if (!L || !L.length) { cur++; continue; } var k = L.pop(); if (dist[k] * 4 < cur - 1) continue; if (k === end) break; var i = k % w, j = (k - i) / w; for (var u = -1; u < 2; u++) for (var v = -1; v < 2; v++) { if (!u && !v) continue; if (!ok(i + u, j + v)) continue; var n = (j + v) * w + i + u; var jm = Math.abs(G[n] - G[k]) > .5, bl = md > 1 && (!f[n] || jm); if (jm && !bl) continue; var nd = dist[k] + (u && v ? 1.414 : 1) * (bl ? 12 : 1); if (nd < dist[n] - 1e-4) { dist[n] = nd; from[n] = k; var bk = Math.floor(nd * 4); (B[bk] || (B[bk] = [])).push(n); } } }
    if (from[end] < 0 && start !== end) return md < 2 ? route(s, a, b, md + 1) : [a, b];
    var P = [], e = end; while (e >= 0) { P.push([s.gx + (e % w + .5) / 4, s.gz + (Math.floor(e / w) + .5) / 4]); e = from[e]; } P.reverse();
    var los = function (p, r) { var n = Math.ceil(Math.hypot(r[0] - p[0], r[1] - p[1]) * 8), hp = null; for (var i = 0; i <= n; i++) { var c = cl(p[0] + (r[0] - p[0]) * i / n, p[1] + (r[1] - p[1]) * i / n); if (!ok(c[0], c[1]) || (md > 1 && !f[c[1] * w + c[0]])) return false; var hh = G[c[1] * w + c[0]]; if (hp !== null && Math.abs(hh - hp) > .5) return false; hp = hh; } return true; };
    var R = [a], ii = 0; while (ii < P.length - 1) { var jj = P.length - 1; while (jj > ii + 1 && !los(P[ii], P[jj])) jj--; R.push(P[ii]); ii = jj; } R.push(P[P.length - 1], b); return R.filter(function (p, i) { return !i || Math.hypot(p[0] - R[i - 1][0], p[1] - R[i - 1][1]) > .02; });
  }
  /* ---- камера ---- */
  function famGeo() { return S(cur && !(view && view.f !== FAM[cur]) ? cur : REP[view ? view.f : 'med']); }
  function scale(k) { return Math.max(40, Math.min(74, 48 * Math.sqrt(W / 400))) * (k > 1.2 ? 1.42 : k); }   // css-точек на единицу мира
  function ctrY() { return topIn + Math.max(120, H - inset - topIn) * .54; }
  function minZ(s) { return OUT[s.n] ? Math.max(W / (s.m.w / A), H / (s.m.h / A)) * 1.035 : 0; }
  function clampTo(s, c, my) { // слой места закрывает весь экран, края не видно
    if (!OUT[s.n]) return c; c.z = Math.max(c.z, minZ(s)); var g = .12, x0 = s.m.o[0] + g + W / 2 / c.z, x1 = s.m.o[0] + s.m.w / A - g - W / 2 / c.z, y0 = s.m.o[1] + g + my / c.z, y1 = s.m.o[1] + s.m.h / A - g - (H - my) / c.z; c.x = x0 > x1 ? (x0 + x1) / 2 : Math.max(x0, Math.min(x1, c.x)); c.y = y0 > y1 ? (y0 + y1) / 2 : Math.max(y0, Math.min(y1, c.y)); return c;
  }
  function camOf(c) { var s = S(c.set); return clampTo(s, { x: scrX(s, c.x, c.z), y: scrY(s, c.x, s.y + .75, c.z), z: scale(c.k) }, ctrY()); }
  function viewCam(v) { // общий вид: карта слободы вокруг дома
    var m = midOf(v.f), s = S(REP[v.f]), ax = scrX(s, m.a[0], m.a[1]), ay = scrY(s, m.a[0], 0, m.a[1]), my = ctrY(), Z = m.Z, L = m.o[0] / Z, R = (m.w - m.o[0]) / Z, U = m.o[1] / Z, B = (m.h - m.o[1]) / Z, z = Math.max(18 * Math.sqrt(W / 400) * v.k, W / (L + R) * 1.08, H / (U + B) * 1.08), g = .4, X = v.x, Y = v.y;
    X = Math.max(-L + g + W / 2 / z, Math.min(R - g - W / 2 / z, X)); Y = Math.max(-U + g + my / z, Math.min(B - g - (H - my) / z, Y)); return { x: ax + X, y: ay + Y, z: z };
  }
  function go(to, dur, swap) { tgt = to; if (still || !cam || !dur) { cam = { x: to.x, y: to.y, z: to.z }; mv = null; if (swap) hi = swap > 0 ? 1 : 0; return; } mv = { a: { x: cam.x, y: cam.y, z: cam.z }, b: to, t: 0, d: dur, sw: swap || 0, v: vel0() }; }
  function vel0() { return mv ? 1 : 0; }
  /* Кадр подбирается под людей: кто действует в этой реплике, виден целиком; кого режет край, по возможности берётся в кадр */
  var shot = null, inF = {}, fitI = 0;
  function endOf(a) { if (a.walk) return a.walk.p[a.walk.p.length - 1]; return [a.x, a.z]; }
  function boxOf(s, a) {
    var p, d = a.next ? a.next.dir : a.dir; if (a.on) { var o = act[a.on]; if (!o || o.gone) return null; p = endOf(o); var v = vec(s, hdg(o)); p = [p[0] + v[0] * a.off, p[1] + v[1] * a.off]; } else p = endOf(a);
    if (a.n[0] === '~') { var E = a.walk && a.walk.p, l = E && E.length; d = l > 1 ? yawEx(s, E[l - 1][0] - E[l - 2][0], E[l - 1][1] - E[l - 2][1]) : hdg(a); } var y = floorY(s, p[0], p[1]) + (a.up || 0), X = scrX(s, p[0], p[1]), Y = scrY(s, p[0], y, p[1]), ps = a.next ? a.next.pose : a.pose;
    if (a.n[0] === '~') { var u = vec(s, d), f = [p[0] + u[0] * 2.1, p[1] + u[1] * 2.1], b = [p[0] - u[0] * 2.3, p[1] - u[1] * 2.3], x1 = scrX(s, f[0], f[1]), x2 = scrX(s, b[0], b[1]), y1 = scrY(s, f[0], y, f[1]), y2 = scrY(s, b[0], y, b[1]); return [Math.min(x1, x2) - .4, Math.max(x1, x2) + .4, Math.min(y1, y2) - 1.5, Math.max(y1, y2) + .2]; }
    var hgt = /^(sit|sitk|kneel)$/.test(ps) ? 1.15 : ps === 'floor' ? .85 : ps === 'lie' ? .5 : 1.5, w = /^(point|reach|hug|strike|push|lie|fall)$/.test(ps) ? .62 : .42; return [X - w, X + w, Y - hgt, Y + .1];
  }
  function away(a) { var o = a.on && act[a.on], e = endOf(o || a); return Math.hypot(e[0] - shot.x, e[1] - shot.z) > 7; } // уходит из кадра – камера за ним не идёт
  function reframe(instant) {
    if (view) { var vt = viewCam(view); if (instant || still || !cam) { hi = 0; return go(vt, 0); } var was = tgt || cam; if (hi === 0 && !mv && Math.hypot(vt.x - was.x, vt.y - was.y) < .3 && Math.abs(vt.z - was.z) < .3) return; if (hi === 0 && mv) { mv.b = vt; tgt = vt; return; } return go(vt, hi ? 2.6 : 2.2, hi ? -1 : 0); }
    var s = S(cur); if (!s || !shot || !cam) return; var fresh = shot.now, base = fresh || !tgt ? camOf(shot) : { x: tgt.x, y: tgt.y, z: tgt.z }, k0 = base.z, R = null, B = {}, k; shot.now = false;
    for (k in act) { var a = act[k]; if (a.set !== cur || a.gone || a.crowd || a.out) continue; var b = boxOf(s, a); if (!b) continue; B[k] = b; if (inF[k] && !away(a)) R = R ? [Math.min(R[0], b[0]), Math.max(R[1], b[1]), Math.min(R[2], b[2]), Math.max(R[3], b[3])] : b; }
    if (!R) { if (!fresh) return; R = [base.x - .01, base.x + .01, base.y - .01, base.y + .01]; }
    var av = Math.max(120, H - insetT - topIn), hw, up, dn, z, L = [1, .85, .72, .6, .5].map(function (q) { return k0 * q; }); fitI = insetT;
    var room = function (q) { z = Math.max(q, minZ(s)); hw = (W / 2 - 14) / z; up = (av * .54 - 4) / z; dn = (av * .46 - 6) / z; }, ok = function (r) { return r[1] - r[0] <= 2 * hw && r[3] - r[2] <= up + dn; };
    for (var i = 0; i < L.length; i++) { room(L[i]); if (ok(R)) break; }
    var put = function (r) { return ok(r) ? [Math.max(r[1] - hw, Math.min(r[0] + hw, base.x)), Math.max(r[3] - dn, Math.min(r[2] + up, base.y))] : [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2 + (up - dn) / 2]; }, c = put(R);
    var side = Object.keys(B).filter(function (q) { return !inF[q]; }).sort(function (p, q) { return Math.abs((B[p][0] + B[p][1]) / 2 - c[0]) - Math.abs((B[q][0] + B[q][1]) / 2 - c[0]); });
    side.forEach(function (q) { var b = B[q], e = W / 2 / z; if (b[1] < c[0] - e || b[0] > c[0] + e || b[3] < c[1] - up || b[2] > c[1] + dn + .6) return; var r = [Math.min(R[0], b[0]), Math.max(R[1], b[1]), Math.min(R[2], b[2]), Math.max(R[3], b[3])]; if (ok(r)) { R = r; c = put(R); } });
    var to = clampTo(s, { x: c[0], y: c[1], z: z }, topIn + av * .54); if (instant || still) { hi = 1; return go(to, 0); } if (hi < 1) return go(to, mv && mv.sw > 0 ? Math.max(.8, mv.d * (1 - mv.t)) : 3, 1);
    var o = tgt || cam, d = Math.hypot(to.x - o.x, to.y - o.y), rz = Math.abs(Math.log(to.z / o.z)); if (d < .25 && rz < .04 && tgt) return;
    d = Math.hypot(to.x - cam.x, to.y - cam.y); rz = Math.abs(Math.log(to.z / cam.z)); go(to, Math.min(3, 1.1 + d * .12 + rz * 1.1));
  }
  function yawEx(s, dx, dz) { return ((Math.atan2(s.sb, s.cb) - Math.atan2(dx, dz)) / (Math.PI / 4) % 8 + 16) % 8; }
  function yawDir(s, dx, dz) { return Math.round(yawEx(s, dx, dz) * 2) / 2 % 8; }
  function hdg(a) { return a.n[0] === '~' && a.hd !== undefined ? a.hd : a.dv === undefined ? a.dir : a.dv; }
  function drives(a) { return a.on && a.off > -.9 && a.pose === 'sit'; }
  function vec(s, dir) { var a = Math.atan2(s.sb, s.cb) - dir * Math.PI / 4; return [Math.sin(a), Math.cos(a)]; }

  /* ---- реплики ---- */
  function hard(c) { if (c.t === 'view') return cur ? FAM[cur] !== c.f : view ? view.f !== c.f : false; if (c.t === 'cam') { var f = FAM[c.set]; if (cur) return FAM[cur] !== f; return view ? view.f !== f : false; } return false; } // другая часть города – через затемнение
  function ghost(a) { if (still || a.on || a.set !== cur) return; var g = {}; for (var k in a) g[k] = a[k]; g.gt = 1; g.walk = null; ghosts.push(g); }
  function exec(c, instant) {
    if (c.t === 'view') { if (hard(c)) { for (var q in act) act[q].gone = true; cur = null; cam = null; shot = null; prev = null; ghosts = []; } view = c; tgt = null; extras = []; if (!cam) { hi = 0; } }
    else if (c.t === 'cam') {
      var s = S(c.set); if (!s) return; var nw = cur !== c.set, far = hard(c); if (far) { cam = null; hi = 1; ghosts = []; prev = null; } if (view) { view = null; if (instant) hi = 1; }
      if (nw) { if (cur && !far && !instant && !still && hi) { prev = cur; pt = 0; for (var g in act) if (act[g].set === cur && !act[g].gone) { ghost(act[g]); ghosts[ghosts.length - 1] && (ghosts[ghosts.length - 1].gt = 1); } } for (var k in act) if (act[k].set !== c.set && !act[k].on) act[k].gone = true; cur = c.set; extras = []; nextEx = 0; puff = []; }
      shot = { set: c.set, x: c.x, z: c.z, k: c.k, now: true }; inF = {}; if (nw) tgt = null; if (!cam) { cam = camOf(c); hi = 1; }
    } else if (c.t === 'hold') wait = c.d; else if (c.t === 'st') { if (c.on) st[c.n] = 1; else delete st[c.n]; } else if (c.t === 'light') LS = c.n;
    else if (c.t === 'fx') { if (c.n === 'снег') snow = true; else if (c.n === 'стук') shake = instant ? 0 : 1; else fx.push({ n: c.n, p: c.p, q: [], e: 0 }); }
    else if (c.t === 'crowd') { var i, l = c.n ? crowdOf(c) : []; for (i = 0; i < 40; i++) { var o = act['толпа' + i]; if (!o) continue; if (l[i]) continue; if (!instant) ghost(o); delete act['толпа' + i]; } l.forEach(function (p, i) { var n = 'толпа' + i, a = act[n], d = crowdDir(c, i), it = a && !a.gone && a.set === cur ? a : (act[n] = { n: n, look: CROWD[i % CROWD.length], x: p[0], z: p[1], dir: d, dv: d, pose: c.pose, cp: STAND[(i * 7 + 3) % STAND.length], item: '', set: cur, ph: (i * 2.39) % 6.28, up: 0, crowd: 1, al: instant || still ? 1 : 0 }); it.gone = false; it.dir = d; it.pose = c.pose; if (Math.hypot(it.x - p[0], it.z - p[1]) > .3) { if (instant || still) { it.x = p[0]; it.z = p[1]; } else it.walk = { p: [[it.x, it.z], p], i: 1, v: 1.3, d: 0, s: 0 }, it.next = { dir: d, pose: c.pose, item: '' }; } }); }
    else actor(c, instant);
  }
  function actor(c, instant) {
    var a = act[c.n], here = a && !a.gone && a.set === cur && !a.on; if (c.del) { if (a && here && !instant) ghost(a); delete act[c.n]; return; } if (c.opt && !a) return; inF[c.n] = 1;
    var s = S(cur); if (!a || a.gone) { var old = a; a = act[c.n] = { n: c.n, look: c.n, x: old && old.set === cur ? endOf(old)[0] : 0, z: old && old.set === cur ? endOf(old)[1] : 0, dir: old ? old.dir : 0, pose: old ? old.pose : 'idle', item: old ? old.item : '', ph: c.n.length * 1.3, up: 0, fresh: true, al: instant || still ? 1 : 0 }; } else a.fresh = false;
    var was = a.on; if (window.STAGE_DBG && a.fresh && !c.path && !c.on && !a.x && !a.z) STAGE_DBG('БЕЗ МЕСТА ' + c.n); a.set = cur; a.say = c.say; a.gone = false; a.next = null; a.gl = 0;
    if (c.n[0] === '~' && a.hd === undefined) a.hd = c.dir !== undefined ? c.dir : a.dir; if (c.n[0] === '~' && c.path && c.path.length > 1 && s) { var pz = c.path.length; a.hd = yawEx(s, c.path[pz - 1][0] - c.path[pz - 2][0], c.path[pz - 1][1] - c.path[pz - 2][1]); } var fin = { dir: c.dir !== undefined ? c.dir : a.dir, pose: c.pose || (a.pose === 'walk' ? 'idle' : a.pose), item: c.pose ? c.item : a.item };
    if (c.on) { if (here && !instant && was !== c.on) { ghost(a); a.al = 0; } a.on = c.on; a.off = c.off; a.up = c.up; a.dir = a.dv = fin.dir; a.own = c.dir !== undefined; a.pose = fin.pose; a.item = fin.item; a.walk = null; return; }
    if (c.path && s) {
      a.on = null; var P = c.path, e = P[P.length - 1]; a.up = e[2] || 0; var free = !instant && !still, cont = here && free && Math.hypot(P[0][0] - a.x, P[0][1] - a.z) < 16, tele = !free || (P.length === 1 && (!here || Math.hypot(e[0] - a.x, e[1] - a.z) > 16));
      if (tele) { if (here && free) { ghost(a); a.al = 0; } if (was && free) a.al = 0; a.x = e[0]; a.z = e[1]; a.walk = null; if (free) a.dv = fin.dir; }
      else {
        if (!cont) { if (here) ghost(a); a.x = P[0][0]; a.z = P[0][1]; a.al = 0; } var pts = P.length > 1 ? P.slice(1) : P, lastP = [a.x, a.z], way = [lastP]; // кто уже в кадре, идёт с того места, где стоит
        pts.forEach(function (q) { if (c.n[0] === '~') way.push(q); else way = way.concat(route(s, lastP, q).slice(1)); lastP = q; });
        var L = 0; for (var i = 1; i < way.length; i++) L += Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]);
        if (L > .15) { var rn = fin.pose === 'run', v = c.n[0] === '~' ? 3.2 : rn ? 3.1 : 1.35; if (c.n[0] !== '~') v = Math.max(v, Math.min(rn ? 3.7 : 1.85, L / 8)); a.walk = { p: way, i: 1, v: v, run: rn, it: fin.item, d: 0, s: a.fresh ? 1 : 0, L: L }; a.next = fin; if (a.fresh) a.dv = a.dir = yawDir(s, way[1][0] - way[0][0], way[1][1] - way[0][1]); if (c.n[0] === '~') a.hd = yawEx(s, way[1][0] - way[0][0], way[1][1] - way[0][1]); return; } a.x = e[0]; a.z = e[1];
      }
    }
    if (a.walk && !c.path) { a.next = fin; return; } a.walk = null; a.dir = fin.dir; if (a.fresh || instant) a.dv = a.dir; a.pose = fin.pose === 'walk' || fin.pose === 'run' ? 'idle' : fin.pose; a.item = fin.item;
  }
  function land(a) { a.walk = null; if (a.next) { a.dir = a.next.dir; a.pose = a.next.pose === 'run' || a.next.pose === 'walk' ? 'idle' : a.next.pose; a.item = a.next.item; a.next = null; } }
  function settle() { for (var k in act) { var a = act[k]; if (a.walk) { var e = endOf(a); a.x = e[0]; a.z = e[1]; } land(a); a.dv = a.dir; a.al = 1; } ghosts = []; }
  function flush() { settle(); while (pi < phases.length) { phases[pi].forEach(function (c) { exec(c, true); }); pi++; } settle(); wait = 0; cut = null; veil = 0; reframe(true); }
  function newBeat() { nb++; inF = {}; fx.forEach(function (f) { f.end = 1; }); snow = false; for (var k in act) act[k].say = false; sinceBeat = 0; }

  /* ---- движение ---- */
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function step(dt) {
    clock += dt; sinceBeat += dt; if (mv) { mv.t += dt / mv.d; var t = Math.max(0, Math.min(1, mv.t)), e = mv.v ? easeOut(t) : ease(t); cam.z = Math.exp(Math.log(mv.a.z) + (Math.log(mv.b.z) - Math.log(mv.a.z)) * e); var q = Math.abs(mv.b.z - mv.a.z) < .01 ? e : (1 / mv.a.z - 1 / cam.z) / (1 / mv.a.z - 1 / mv.b.z); cam.x = mv.a.x + (mv.b.x - mv.a.x) * q; cam.y = mv.a.y + (mv.b.y - mv.a.y) * q; if (mv.sw > 0) hi = Math.max(hi, sm(.38, .74, e)); else if (mv.sw < 0) hi = Math.min(hi, 1 - sm(.22, .6, e)); if (t >= 1) { cam = { x: mv.b.x, y: mv.b.y, z: mv.b.z }; if (mv.sw) hi = mv.sw > 0 ? 1 : 0; mv = null; } }
    inset += (insetT - inset) * (1 - Math.exp(-dt * 4.5)); if (Math.abs(insetT - inset) < .3) inset = insetT; if (pt < 1) pt = Math.min(1, pt + dt / .9); else prev = null; if (shake > 0) shake = Math.max(0, shake - dt * 1.2); if (cut) veil = Math.min(1, veil + dt / .3); else if (veil > 0) veil = Math.max(0, veil - dt / .55);
    ghosts = ghosts.filter(function (g) { return (g.gt -= dt / .45) > 0; }); var am = toneOf(), busy = false, k, a; if (!tone) tone = am.slice(); for (k = 0; k < 3; k++) tone[k] += (am[k] - tone[k]) * (still ? 1 : 1 - Math.exp(-dt * 3));
    for (k in act) { a = act[k]; if (a.al < 1) a.al = Math.min(1, (a.al || 0) + dt / .45); if (a.walk) { if (a.set !== cur && !a.on) { a.walk = null; continue; } busy = busy || k[0] !== '~'; stride(S(cur), a, dt); if (!a.walk) land(a); } turn(a, dt); idle(a, dt); }
    life(dt);
    if (cut && veil >= 1) { cut.forEach(function (c) { exec(c, true); }); settle(); cut = null; if (phases[pi]) { var h = phases[pi++]; h.forEach(function (c) { if (c.t === 'cam' || c.t === 'view') exec(c, true); }); h.forEach(function (c) { if (c.t !== 'cam' && c.t !== 'view') exec(c, false); }); for (k in act) if (!act[k].walk) act[k].al = 1; reframe(true); wait = Math.max(wait, .55); } }
    else if (!cut && pi < phases.length && (!pi || !busy) && !(mv && mv.sw)) { wait -= dt; if (wait <= 0) { var ph = phases[pi]; if (lack(ph)) wait = .1; else if (skip) { skip = false; flush(); } else if (!still && ph.some(hard)) cut = []; else { pi++; wait = .55; ph.forEach(function (c) { exec(c, false); }); reframe(false); } } }
  }
  function sm(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function stride(s, a, dt) { var w = a.walk; w.s = Math.min(1, (w.s === undefined ? 1 : w.s) + dt * 3.2); var rem = Math.hypot(w.p[w.i][0] - a.x, w.p[w.i][1] - a.z); for (var j = w.i + 1; j < w.p.length; j++) rem += Math.hypot(w.p[j][0] - w.p[j - 1][0], w.p[j][1] - w.p[j - 1][1]); var left = w.v * Math.max(.25, w.s) * (a.ex ? 1 : Math.max(.4, Math.min(1, rem / .55))) * dt; w.d += left; while (left > 0 && w.i < w.p.length) { var p = w.p[w.i], dx = p[0] - a.x, dz = p[1] - a.z, L = Math.hypot(dx, dz); if (L > .001) { a.dir = yawDir(s, dx, dz); if (a.n[0] === '~') a.hd = yawEx(s, dx, dz); } if (L <= left) { a.x = p[0]; a.z = p[1]; w.i++; left -= L; } else { a.x += dx / L * left; a.z += dz / L * left; left = 0; } } if (w.i >= w.p.length) a.walk = null; }
  function turn(a, dt) { // плавный поворот: по пол-румба
    var want = (a.dir + (a.gl || 0) + 8) % 8; if (a.dv === undefined || still) { a.dv = want; return; } var d = ((want - a.dv) % 8 + 12) % 8 - 4; if (Math.abs(d) < .01) { a.dv = want; a.tt = 0; return; } a.tt = (a.tt || 0) + dt; if (a.tt < (clock < a.slow ? .12 : .045)) return; a.tt = 0; a.dv = (a.dv + (Math.abs(d) < .5 ? d : d > 0 ? .5 : -.5) + 8) % 8; }
  function idle(a, dt) { // живой человек на месте: у каждого свои редкие движения, общего такта нет
    if (still || a.n[0] === '~' || a.on || a.walk) { a.gl = 0; return; }
    if (a.crowd && /^(idle|talk)$/.test(a.pose)) return stand(a, dt);
    if (a.say || a.pose !== 'idle' || a.item) { a.gl = 0; return; } a.gn = a.gn === undefined ? 3 + Math.random() * 14 : a.gn - dt; if (a.gn > 0) return; a.slow = clock + 1.2;
    if (a.gl) { a.gl = 0; a.gn = 7 + Math.random() * 16; } else { a.gl = Math.random() < .5 ? 1 : -1; a.gn = .9 + Math.random() * 2.6; }
  }
  function stand(a, dt) { // слушатель в толпе
    var r = Math.random, loud = a.pose === 'talk'; if (a.mut > 0) { a.mut -= dt; if (a.mut <= 0) { a.gl = 0; a.slow = clock + 1.2; } return; }
    a.gn = a.gn === undefined ? r() * 16 : a.gn - dt; if (loud && !a.loud) a.gn = r() * 3; a.loud = loud; if (a.gn > 0) return; a.slow = clock + 1.2; a.gn = -Math.log(1 - r() * .97) * (loud ? 4 : 11) + 2.5;
    if (a.gl) { a.gl = 0; return; } var q = r(), s = S(cur), near = null, D0 = 1.3, k, b, busy = 0;
    if (q < .4) { a.gl = r() < .5 ? .5 : -.5; if (r() < .25) a.gl *= 2; a.gn = 1.2 + r() * 4; return; } // чуть повернулся
    if (q < .78 && !loud) { a.cp = STAND[Math.floor(r() * STAND.length)]; return; } // переменил положение рук
    for (k in act) { b = act[k]; if (!b.crowd || b.set !== cur) continue; if (b.mut > 0) busy++; if (b === a) continue; var d = Math.hypot(b.x - a.x, b.z - a.z); if (d < D0) { D0 = d; near = b; } }
    if (!near || busy > (loud ? 5 : 0)) return; var y = Math.round(((yawEx(s, near.x - a.x, near.z - a.z) - a.dir) % 8 + 12) % 8 - 4), g = Math.max(-1, Math.min(1, y)); a.gl = g; a.mut = 1.6 + r() * 2.6; // наклонился к соседу с парой слов
    if (r() < .6 && !(near.mut > 0)) { near.gl = -g || .5; near.gn = a.mut + r() * 2; near.slow = clock + 1.2; }
  }
  var TONES = { day: [1, .985, .96], dusk: [.86, .70, .70], dawn: [.72, .70, .82], night: [.40, .47, .70], dark: [.36, .42, .64] };
  function toneOf() { var n = view ? REP[view.f] : cur; if (n === 'bulv' && LS === 'dusk') return [.58, .60, .68]; if (OUT[n]) return TONES[LS] || TONES.day; var c = (AMB[n] || {})[LS] || (LS === 'night' ? '#46558a' : LS === 'dusk' ? '#9b90b4' : LS === 'dawn' ? '#a9a6c8' : '#ffffff'); c = parseInt((c.length < 5 ? '#ffffff' : c).slice(1), 16); return [(c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]; }
  /* жизнь вокруг: прохожие, сани, дым, пар изо рта, вороны – на действие сцены не влияют */
  function life(dt) {
    if (still) return; var dark = LS === 'night' || LS === 'dark', i, s = S(cur), n = 0;
    if (view && AT.got.v && !view.wm) { view.wm = 1; for (i = 0; i < 26; i++) spawnView(dark, true); } nextEx -= dt; if (nextEx <= 0) { nextEx = view ? .8 : dark ? 9 : 2.6 + Math.random() * 3; if (view) spawnView(dark); else if (s && LANES[cur] && hi === 1) spawn(s, dark); }
    extras = extras.filter(function (a) { if (a.mid) { a.d += a.v * dt; a.wd += a.v * dt; return a.d < a.len; } a.al = Math.min(1, a.al + dt / .5); stride(s, a, dt); if (a.walk) turn(a, dt); return !!a.walk; });
    nextFl -= dt; if (nextFl <= 0 && !flock && !dark && (view || OUT[cur])) { flock = { t: 0, y: .12 + Math.random() * .3, k: Math.random() < .5 ? 1 : -1, b: Array.from({ length: 3 + Math.floor(Math.random() * 4) }, function (_, i) { return [i * .075 + Math.random() * .04, (Math.random() - .5) * .13, Math.random() * 6, .8 + Math.random() * .5]; }) }; } if (flock) { flock.t += dt / 9; if (flock.t > 1.5) { flock = null; nextFl = 9 + Math.random() * 12; } }
    // дым и пар
    var src = []; if (view) { var m = midOf(view.f); m.smoke.forEach(function (p, i) { src.push(['дым', p[0], p[1], .55, i, 1]); }); } else if (s) { (SMOKE[cur] || []).forEach(function (p, i) { src.push(['дым', (p[0] - s.m.o[0]) * A, (p[1] - s.m.o[1]) * A, .35, i, 3]); }); if (OUT[cur] && !WARM[cur]) for (var k in act) { var a = act[k]; if (a.set === cur && !a.gone && !a.crowd) src.push(['изорта', a, 0, 3.1 + a.ph % 1, a.ph, 1]); } }
    src.forEach(function (q) { var p = q[2] === 0 ? q[1] : null, id = p || q; var c = Math.floor((clock + q[4] * .73) / q[3]), o = Math.floor((clock - dt + q[4] * .73) / q[3]); if (c === o || puff.length > 150) return; if (p) { if (p.bx) puff.push({ x: p.hx, y: p.hy, t: 0, l: 1.5, r: p.n[0] === '~' ? 8 : 5, g: p.n[0] === '~' ? 26 : 15, vx: 9 * p.fx, vy: -9, a: .3, c: 0, mid: 0 }); } else puff.push({ x: q[1], y: q[2], t: 0, l: view ? 7 : 5.5, r: view ? 5 : 11, g: view ? 26 : 46, vx: (view ? 7 : 16) + Math.random() * 4, vy: view ? -13 : -34, a: .42, c: 1, mid: view ? 1 : 0 }); });
    puff = puff.filter(function (p) { return (p.t += dt / p.l) < 1 && !!p.mid === !!view; });
    if (!view && s && FIRES[cur]) FIRES[cur].forEach(function (f) { f.e = (f.e || 0) + dt; f.q = f.q || []; while (f.e > .016) { f.e -= .016; var sp = Math.random() < .06, sm = !sp && Math.random() < .16; f.q.push({ x: f[0] + (Math.random() - .5) * f[3], z: f[1], y: f[2] + (Math.random() - .3) * .5, t: 0, l: sp ? 1.6 + Math.random() : sm ? 2.6 + Math.random() : .6 + Math.random() * .8, k: sp ? 1 : sm ? 2 : 0, r: sp ? 1.6 : (sm ? 20 : 20 + Math.random() * 20) * f[4], v: (Math.random() - .5) * (sp ? 1.4 : .3) }); } f.q = f.q.filter(function (p) { return (p.t += dt) < p.l; }); });
    fx.forEach(function (f) { if (!f.p || !s) return; var kind = f.n; f.e += dt; var rate = kind === 'пыль' ? .12 : kind === 'пар' ? .2 : .08; while (!f.end && f.e > rate) { f.e -= rate; f.q.push({ x: f.p[0] + (Math.random() - .5) * (kind === 'пар' ? 3 : kind === 'пыль' ? 2.4 : .3), z: f.p[1] + (Math.random() - .5) * (kind === 'пар' ? 1.6 : .4), y: f.p[2] || .2, t: 0, l: 2.4 + Math.random() * 1.8, r: 6 + Math.random() * 7, v: (Math.random() - .5) * .25 }); } f.q = f.q.filter(function (p) { return (p.t += dt) < p.l; }); }); fx = fx.filter(function (f) { return !f.end || f.q.length; });
  }
  function spawn(s, dark) {
    var L = LANES[cur], sled = Object.keys(act).some(function (k) { return k[0] === '~' && act[k].set === cur && !act[k].gone; }), l = L[Math.floor(Math.random() * L.length)], f = Math.random() < .5; if (extras.length > (dark ? 1 : 5) || (dark && Math.random() < .5) || !AT || !AT.got.w) return; if (l[5] && (sled || dark || extras.some(function (e) { return e.sl; }))) return;
    for (var k in act) { var a = act[k]; if (a.set !== cur || a.gone) continue; var e = endOf(a); if (l[1] === l[3] ? Math.abs(e[1] - l[1]) < 1.3 || Math.abs(a.z - l[1]) < 1.3 : Math.abs(e[0] - l[0]) < 1.3) return; }
    var A0 = f ? [l[0], l[1]] : [l[2], l[3]], B0 = f ? [l[2], l[3]] : [l[0], l[1]], sn = WARM[cur] ? '~cart' : '~wood', nm = l[5] ? sn : pick(); if (!nm || !AT.f[nm]) return; if (extras.some(function (e) { return e.look === nm; })) return; var o = { n: l[5] ? sn : '=' + nm, look: nm, ex: 1, sl: l[5], x: A0[0], z: A0[1] + (l[5] ? 0 : (Math.random() - .5) * .8), set: cur, pose: 'idle', item: '', ph: Math.random() * 9, up: l[4] || 0, al: 0, dir: 0, walk: { i: 1, v: l[5] ? 3 : 1.15 + Math.random() * .3, d: 0, s: 1 } }; o.walk.p = [[o.x, o.z], [B0[0], o.z === A0[1] ? B0[1] : B0[1] + o.z - A0[1]]]; o.dir = o.dv = yawDir(s, B0[0] - A0[0], B0[1] - A0[1]); extras.push(o);
  }
  function pick() { var l = (WARM[cur] ? WALKW : WALKERS).filter(function (n) { return AT.f[n] && !(act[n] && !act[n].gone) && !extras.some(function (e) { return e.look === n && !e.mid; }); }); return l[Math.floor(Math.random() * l.length)]; }
  function spawnView(dark, warm) {
    var m = midOf(view.f); if (!m.ways.length || !AT || !AT.got.v || extras.length > (dark ? 6 : 30)) return; var w = m.ways[Math.floor(Math.random() * m.ways.length)], sl = w[0] > 6 && view.f !== 'med1' && Math.random() < .16, f = Math.random() < .5, p = w[2], len = 0, l = [0]; for (var i = 1; i < p.length; i++) l.push(len += Math.hypot(p[i][0] - p[i - 1][0], (p[i][1] - p[i - 1][1]) / SP));
    var d = warm ? Math.random() * len : 0, E = { mid: 1, w: p, l: l, len: len, f: f, d: d, wd: 0, v: (sl ? 3 : 1.15 + Math.random() * .35) * m.Z, off: (sl ? (f ? 1.4 : -1.4) : (Math.random() < .5 ? 1 : -1) * w[0] * (.22 + Math.random() * .14)) * m.Z, n: sl ? '~wood' : '=', look: '.' + (sl ? Math.random() < .5 ? '~wood' : '~village' : WALKERS[Math.floor(Math.random() * WALKERS.length)]), ph: Math.random() * 9, born: clock }; if (warm && cam) for (var j = 0; j < 12; j++) { var o = onWay(E), v = viewCam(view), R = S(REP[view.f]), X = (o.x - m.o[0]) / m.Z + scrX(R, m.a[0], m.a[1]) - v.x, Y = (o.y - m.o[1]) / m.Z + scrY(R, m.a[0], 0, m.a[1]) - v.y; if (Math.abs(X) < W / 2 / v.z && Math.abs(Y) < H / 2 / v.z) break; E.d = Math.random() * len; } extras.push(E);
  }
  function wayAt(a, d) { d = Math.max(0, Math.min(a.len, a.f ? d : a.len - d)); var i = 1; while (i < a.l.length - 1 && a.l[i] < d) i++; var p = a.w[i - 1], q = a.w[i], t = Math.max(0, Math.min(1, (d - a.l[i - 1]) / (a.l[i] - a.l[i - 1] || 1))); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
  function onWay(a) { var g = a.n[0] === '~' ? 70 : 26, p = wayAt(a, a.d), m = wayAt(a, a.d - g), q = wayAt(a, a.d + g), dx = q[0] - m[0], dy = (q[1] - m[1]) / SP, L = Math.hypot(dx, dy) || 1, o = a.f ? a.off : -a.off; return { x: p[0] - dy / L * o, y: p[1] + dx / L * o * SP, dir: ((-Math.atan2(dx, dy) / (Math.PI / 4)) % 8 + 8) % 8 }; }

  /* ---- рисование ---- */
  var VS = '#version 300 es\nin vec2 q;uniform vec4 uD,uS;uniform vec2 uR,uK;uniform vec4 uP;out vec2 t,w,f;void main(){vec2 p=uD.xy+q*uD.zw+uK*(1.-q.y);t=uS.xy+q*uS.zw;f=q;w=uP.xy+p*uP.z;gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0.,1.);}';
  var FS = '#version 300 es\nprecision highp float;precision highp int;in vec2 t,w,f;out vec4 o;uniform int uM,uN;uniform vec4 uC,uB,uE,uG;uniform vec2 uT;uniform float uL,uQ,uY,uF,uZ;uniform vec3 uA;uniform vec4 uP1[10];uniform vec3 uP2[10];uniform vec4 uS;uniform sampler2D s0;uniform sampler2D s1;' +
    'float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}' +
    'vec4 tx(vec2 p){vec2 m=floor(p+.5),d=max(fwidth(p),vec2(1e-4));p=m+clamp((p-m)/d,-.5,.5);return textureLod(s0,p/uT,uL);}' +
    'float vis(float lim){vec2 p=w*uE.z-.5;ivec2 a=ivec2(floor(p)),z=textureSize(s1,0)-1;vec2 k=fract(p);float v=0.;for(int j=0;j<2;j++)for(int i=0;i<2;i++){float d=texelFetch(s1,clamp(a+ivec2(i,j),ivec2(0),z),0).r*255.;v+=(d>lim?0.:1.)*(i==0?1.-k.x:k.x)*(j==0?1.-k.y:k.y);}return v;}' +
    'vec3 lit(){vec3 c=uA;for(int i=0;i<uN;i++){vec2 d=(w-uP1[i].xy)/vec2(uP1[i].z,uP1[i].z*.82);float r=length(d),g=r<.35?mix(.95,.6,r/.35):r<.7?mix(.6,.18,(r-.35)/.35):r<1.?mix(.18,0.,(r-.7)/.3):0.;c+=uP2[i]*g*uP1[i].w;}float m=max(c.r,max(c.g,c.b));return mix(min(c,vec3(1.)),c/max(m,1.),.75);}' +
    'void main(){if(uM==1){o=vec4(uC.rgb*uC.a,uC.a);return;}' +
    'if(uM==2){float r=length(f-.5)*2.,a=pow(max(0.,1.-r),1.35);a*=mix(1.,.72+.56*h1(floor(f*uC.a*0.+floor(f*7.))+uG.xy),.0);vec3 c=uC.rgb*lit();a*=uC.a;if(uE.w>0.)a*=vis(uE.x);o=vec4(c*a,a);return;}' +
    'if(uM==5){vec2 p=vec2(gl_FragCoord.x,uG.w-gl_FragCoord.y)/uG.z;float a=0.;for(int i=0;i<3;i++){float c=float(i)*16.+30.,v=1.+float(i)*.45;vec2 u=(p+vec2(uG.x*26.*v+sin(uG.x*.7+float(i))*9.,-uG.x*52.*v))/c;vec2 g=floor(u),k=fract(u);vec2 z=vec2(h1(g+float(i)*7.),h1(g.yx+3.1+float(i)))*.7+.15;float R=(1.+float(i)*.7)/c;a+=(1.-smoothstep(R*.55,R*1.25,length(k-z)))*step(.25,h1(g+9.7))*(.62+.12*float(i));}a=min(a,1.)*uC.a;vec3 c=uC.rgb;o=vec4(c*a,a);return;}' +
    'vec2 p=t;if(uM>=3){if(uB.x!=0.){float y=f.y;p.y+=uB.x*(1.-smoothstep(uB.y-.12,uB.y+.16,y));}p=clamp(p,min(uS.xy,uS.xy+uS.zw)+.5,max(uS.xy,uS.xy+uS.zw)-.5);}' +
    'vec4 c=uM==3?textureLod(s0,p/uT,2.):tx(p);' +
    'if(uM==3){float a=c.a*uC.a*vis(uE.x+uZ*max(0.,w.y-uE.y));o=vec4(uC.rgb*a,a);return;}' +
    'if(uM==4){float hh=max(0.,(uE.y-w.y)/uF);float a=vis(uE.x+uQ*hh+uZ*max(0.,w.y-uE.y));if(a<=0.)discard;c*=a;float g=mix(uG.x,uG.y,f.x)*mix(1.,uG.z,smoothstep(.35,1.,f.y));c.rgb*=g*uC.rgb*lit();c*=uC.a;o=c;return;}' +
    'c.rgb*=lit()*uC.rgb;o=c*uC.a;}';
  var U = {}, pr = null, blank1 = null;
  function build() {
    var sh = function (t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }; pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); var fsh = sh(gl.FRAGMENT_SHADER, FS); gl.attachShader(pr, fsh); gl.bindAttribLocation(pr, 0, 'q'); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('шейдер ' + gl.getShaderInfoLog(fsh) + gl.getProgramInfoLog(pr)); gl.useProgram(pr);
    ['uD', 'uS', 'uR', 'uK', 'uP', 'uM', 'uN', 'uC', 'uB', 'uE', 'uG', 'uT', 'uL', 'uQ', 'uY', 'uF', 'uZ', 'uA', 'uP1', 'uP2', 's0', 's1'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); }); var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(U.s0, 0); gl.uniform1i(U.s1, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); blank1 = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, blank1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  }
  var bound = null;
  function bind(t) { if (bound !== t) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.g); gl.uniform2f(U.uT, t.w, t.h); bound = t; } }
  function quad(m, x, y, w, h, sx, sy, sw, sh) { gl.uniform1i(U.uM, m); gl.uniform4f(U.uD, x, y, w, h); gl.uniform4f(U.uS, sx || 0, sy || 0, sw || 0, sh || 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  function col(r, g, b, a) { gl.uniform4f(U.uC, r, g, b, a); }
  var C = null; // вид текущего прохода: начало рисунка в точках экрана и масштаб
  function pass(ox, oy, k, dt, ds) { C = { x: ox, y: oy, k: k }; gl.uniform4f(U.uP, -ox / k, -oy / k, 1 / k, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, dt && dt.ok ? dt.g : blank1); bound = null; gl.uniform4f(U.uE, 0, 0, ds, dt && dt.ok ? 1 : 0); C.ds = ds; C.dt = dt && dt.ok ? 1 : 0; gl.uniform1f(U.uL, Math.max(0, Math.min(2, -Math.log2(k)))); }
  function lights(list) { var n = Math.min(10, list.length), a = new Float32Array(40), b = new Float32Array(30); for (var i = 0; i < n; i++) { var l = list[i], fl = still ? 1 : 1 + Math.sin(clock * 9 + i * 2) * .02 + Math.sin(clock * 23 + i) * .013, v = parseInt(l[3].slice(1), 16); a[i * 4] = l[0]; a[i * 4 + 1] = l[1] + l[2] * .1; a[i * 4 + 2] = l[2] * fl; a[i * 4 + 3] = l[4] === undefined ? 1 : l[4]; b[i * 3] = (v >> 16) / 255; b[i * 3 + 1] = (v >> 8 & 255) / 255; b[i * 3 + 2] = (v & 255) / 255; } gl.uniform1i(U.uN, n); gl.uniform4fv(U.uP1, a); gl.uniform3fv(U.uP2, b); }
  function beatOf(a, p) { // жест сменяется не по счёту: каждый держится своё время
    if (a.gp !== p || clock >= a.ge) { var n = p === 'talk' || p === 'sitk' ? 3 : 2, k = a.gp === p ? (a.gk + 1 + (n > 2 && Math.random() < .5 ? 1 : 0)) % n : 0; a.gk = k; a.gp = p; a.ge = clock + TWOK[p] * (n > 2 ? 1 + Math.random() * 2.6 : .8 + Math.random() * .7); } return a.gk;
  }
  function pose(a) { // ключ кадра и зеркало
    var p = a.pose, k = 0, it = a.item || '', d = a.dd; if (drives(a) || a.drv) p = 'reins'; else if (a.on && p === 'sit') p = /rich|black/.test(a.on) ? 'lap' : a.on === '~wood' ? 'ridew' : 'ride'; if (a.crowd && !a.walk && /^(idle|talk)$/.test(p)) p = a.mut > 0 ? 'talk' : a.cp || 'idle';
    if (a.walk) { p = a.walk.run ? 'run' : 'walk'; k = Math.floor(a.walk.d / (a.walk.run ? 2.1 : 1.4) * 12) % 12; if (a.look[0] === '.') k &= ~1; it = a.walk.it || ''; } else if (TWOK[p]) { var on = !still && (/^(write|strike|bow|kneel|reach|sew|knead|carve|pray)$/.test(p) || (a.say && talking) || a.mut > 0); k = on ? beatOf(a, p) : p === 'talk' && !(still && a.say) ? 2 : p === 'sitk' ? 2 : 0; if (p === 'sitk' && k === 2) { p = 'sit'; k = 0; } if (p === 'strike' && k && !a.k0 && !still) shake = Math.max(shake, .5); a.k0 = k; }
    var fl = d > 4, dd = fl ? 8 - d : d; dd = Math.round(dd * 4) / 4; return { p: p, k: k, it: it, key: p + '|' + k + '|' + it + '|' + dd, fl: fl, dd: dd, g: p + it + (a.walk || /^(reins|lap|ride)/.test(p) ? '' : d) };
  }
  function nearest(a, p, k, it, dd) { var X = AT.ix[a.look], l = X && X[p + '|' + k + '|' + it]; if (!l) return null; var b = l[0]; for (var i = 1; i < l.length; i++) if (Math.abs(l[i] - dd) < Math.abs(b - dd)) b = l[i]; return AT.f[a.look][p + '|' + k + '|' + it + '|' + b]; }
  function frameOf(a, q) { var c = AT && AT.f[a.look]; if (!c) return null; var f = c[q.key]; if (f) return f; f = nearest(a, q.p, q.k, q.it, q.dd); if (f && (q.p === 'walk' || q.p === 'run' || /^(reins|lap|ride)/.test(q.p))) return f; if (root.STAGE_DBG && a.dv === a.dir) root.STAGE_DBG(a.look + ' ' + q.key); return f || nearest(a, q.p, q.k, '', q.dd) || nearest(a, q.p === 'reins' ? 'sit' : 'idle', 0, a.item || '', q.dd) || nearest(a, 'idle', 0, '', q.dd) || c[Object.keys(c)[0]]; }
  /* сани с лошадью: курс в градусах, лошадь бежит в такт пройденному пути */
  function sledF(a, part, hd, d) { var X = AT && AT.ix[a.look]; if (!X) return null; var g = ((hd * 45) % 360 + 360) % 360, k = d === null ? -1 : Math.floor(d / 2.4 * 10) % 10; if (a.look[0] === '.' || part === 't') k = k < 0 ? k : k & ~1; var it = part === 's' && st.boxsled && a.look === '~black' ? 'b' : '', l, h = part + '|' + (part === 's' && !/cart/.test(a.look) ? -1 : k) + '|' + it; l = X[h]; if (!l) { h = part + '|' + (k < 0 ? 0 : -1) + '|' + it; l = X[h] || X[h = part + '|-1|']; } if (!l) return null; var b = l[0], df = function (x) { var e = Math.abs(x - g) % 360; return Math.min(e, 360 - e); }; for (var i = 1; i < l.length; i++) if (df(l[i]) < df(b)) b = l[i]; return AT.f[a.look][h + '|' + b]; }
  var SEAT = [-.32, .17], RIDE = { village: [-1.4, .3], wood: [-1.45, .36], rich: [-1.72, .14], black: [-1.72, .14] }; // где сидят возница и седок: вдоль саней, высота
  function where(s, a) { var x = a.x, z = a.z, dir = a.dv === undefined ? a.dir : a.dv, up = a.up || 0; if (a.on) { var o = act[a.on]; if (!o || o.gone) return null; var od = hdg(o), v = vec(s, od); var pl = drives(a) ? SEAT : (a.pose === 'sit' && RIDE[a.on.slice(1)]) || [a.off, up]; x = o.x + v[0] * pl[0]; z = o.z + v[1] * pl[0]; up = pl[1]; dir = od; } return { x: x, z: z, y: a.ex ? s.y + (s.n === 'bulak' ? 2.7 : 0) + up : (a.on ? floorY(s, x, z) : tread(s, a)) + up, dir: dir }; }
  function sprite(a, q, f, X, Y, k, al, base, sk) { // X, Y – точка ноги в рисунке места
    var t = f.t, w = f[2], h = f[3], ox = q.fl ? w - f[4] : f[4], x = C.x + (X - ox * sk) * C.k, y = C.y + (Y - f[5] * sk) * C.k, kk = sk * C.k; bind(t); gl.uniform4f(U.uE, base, Y, C.ds, C.dt); col(1, 1, 1, al);
    if (q.fl) quad(4, x, y, w * kk, h * kk, f[0] + w, f[1], -w, h); else quad(4, x, y, w * kk, h * kk, f[0], f[1], w, h);
    if (a.mouth && f[6] !== undefined) { var mx = q.fl ? w - f[10] - f[8] : f[10]; gl.uniform4f(U.uB, 0, 0, 0, 0); if (q.fl) quad(4, x + mx * kk, y + (f[11] - (a.br || 0)) * kk, f[8] * kk, f[9] * kk, f[6] + f[8], f[7], -f[8], f[9]); else quad(4, x + mx * kk, y + (f[11] - (a.br || 0)) * kk, f[8] * kk, f[9] * kk, f[6], f[7], f[8], f[9]); }
  }
  var SUNS = { day: [1.74, -1.37, .36], dusk: [2.6, -.72, .26], night: [-.96, -.76, .2] }; // тень: вправо и вверх на точку роста, сила
  function sunny(s, x, z) { var m = s.m.sh && s.m.sh[pick2(s.m.lt, LS)]; if (!m) return 1; var i = Math.floor((x - s.gx) * 2), j = Math.floor((z - s.gz) * 2), w = s.gw >> 1; if (i < 0 || j < 0 || i >= w || j >= m.length / w) return 1; return m[j * w + i] === '1' ? 1 : 0; }
  // фонари улиц ночью: x, высота, z, сила; человек отбрасывает тень от самого яркого для него
  var GLOWS = { sage: [[7.2, 2.4, 7.2, 9]], woodf: [[7, 4, 9, 60]], bulak: [[6, -.6, 9.2, 16], [-11.95, 3.8, 7.8, 16], [8.6, -1.2, 8, 6]], polext: [[9, 2.9, 11.3, 11], [-4, 3.5, 15.5, 12]], yard: [[15, 3.4, 13.5, 10], [31, 3.6, 25.2, 16]] };
  function nearGlow(s, o) { var b = 0, r = null; if (LS !== 'night' || !GLOWS[s.n]) return null; GLOWS[s.n].forEach(function (q) { var x = o.x - q[0], z = o.z - q[2], d = Math.sqrt(x * x + z * z), k = q[3] / (1 + d * d); if (d < 9 && d > .3 && k > b) { b = k; var h = Math.max(.6, q[1] - o.y - 1.7), n = Math.min(d * 1.7 / h, 2.6) / d; r = [x * n, z * n, .5 * Math.min(1, k * 2.2)]; } }); return r; }
  function tint(a, k) { a.lt = a.lt === undefined ? k : a.lt + (k - a.lt) * .12; var c = .74 + .26 * a.lt; gl.uniform3f(U.uA, tone[0] * c, tone[1] * (c + .02), tone[2] * (c + .07 * (1 - a.lt))); }
  function drawSled(s, a, al, part) {
    var hd = hdg(a), y = a.ex ? s.y + (a.up || 0) : floorY(s, a.x, a.z), X = (scrX(s, a.x, a.z) - s.m.o[0]) * A, Y = (scrY(s, a.x, y, a.z) - s.m.o[1]) * A; if (C.x + (X + 520) * C.k < 0 || C.x + (X - 520) * C.k > cv.width || C.y + (Y + 420) * C.k < 0 || C.y + (Y - 420) * C.k > cv.height) return; var f = sledF(a, part, hd, a.walk ? a.walk.d : null); if (!f) return; gl.uniform4f(U.uB, 0, 0, 0, 0); gl.uniform4f(U.uE, 999, Y, C.ds, 0); bind(f.t);
    if (part === 't') { var sd = SUNS[LS] || SUNS.day, v = vec(s, hd), vx = scrX(s, v[0], v[1]) * A, vy = scrY(s, v[0], 0, v[1]) * A; for (var i = -1; i < 4; i++) soft(X + vx * (i * .8 - .6), Y + vy * (i * .8 - .6), 130, 60, .12 * al); bind(f.t); gl.uniform4f(U.uE, 999, 0, C.ds, 0); col(.13, .19, .36, sd[2] * al * (LS === 'day' ? 1 : .8)); quad(3, C.x + (X - f[4] * 2) * C.k, C.y + (Y - f[5] * 2) * C.k, f[2] * 2 * C.k, f[3] * 2 * C.k, f[0], f[1], f[2], f[3]); return; }
    tint(a, sunny(s, a.x, a.z)); gl.uniform4f(U.uG, 1.06, .92, .94, 0); col(1, 1, 1, al); quad(4, C.x + (X - f[4]) * C.k, C.y + (Y - f[5]) * C.k, f[2] * C.k, f[3] * C.k, f[0], f[1], f[2], f[3]); if (part === 'h') { var w = vec(s, hd), hx = a.x + w[0] * 3.9, hz = a.z + w[1] * 3.9; a.hx = (scrX(s, hx, hz) - s.m.o[0]) * A; a.hy = (scrY(s, hx, y + 1.45, hz) - s.m.o[1]) * A; a.fx = scrX(s, w[0], w[1]); a.bx = [1]; }
  }
  function drawActor(s, a, al, sh) {
    var o = where(s, a); if (!o) return; a.dd = o.dir; var q = pose(a), f = frameOf(a, q); if (!f) return; var X = (scrX(s, o.x, o.z) - s.m.o[0]) * A, Y = (scrY(s, o.x, o.y, o.z) - s.m.o[1]) * A, prop = a.on || a.drv, base = prop ? 999 : (dep(s, o.x, o.y, o.z) + .3 - s.d0) / s.dk + 1;
    a.bx = [X - f[4], Y - f[5], f[2], f[3]]; a.hx = X + (o.dir > 4 ? -1 : o.dir && o.dir < 4 ? 1 : 0) * 12; a.hy = Y - f[5] + 34; a.fx = o.dir > 4 ? -1 : o.dir && o.dir < 4 ? 1 : .2; if (C.x + (X + 400) * C.k < 0 || C.x + (X - 400) * C.k > cv.width || C.y + (Y + 200) * C.k < 0 || C.y + (Y - 500) * C.k > cv.height) return; var ou = OUT[s.n];
    if (sh) { // тень: на улице – по солнцу или луне этого часа, иначе мягкое пятно у ног
      var sit = /^(sit|sitk|steps)$/.test(a.pose) && !a.walk; if (prop) return; var lit = ou ? sunny(s, o.x, o.z) : 0; a.sl = a.sl === undefined ? lit : a.sl + (lit - a.sl) * .12; if (!sit) { soft(X + 1, Y + 1, ou ? 58 : 82, ou ? 24 : 36, (ou ? .34 : .42) * al, base); if (ou) soft(X + 1, Y - 1, 34, 13, .4 * al, base); }
      if (!ou || a.pose === 'lie') return; var sd = SUNS[LS], ox = q.fl ? f[2] - f[4] : f[4]; function cast(dx, dy, k) { bind(f.t); gl.uniform4f(U.uE, base + 4, Y, C.ds, C.dt); col(.1, .13, .28, k * al); gl.uniform2f(U.uK, dx * C.k, 0); quad(3, C.x + (X - ox) * C.k, C.y + (Y + dy) * C.k, f[2] * C.k, -dy * C.k, q.fl ? f[0] + f[2] : f[0], f[1], q.fl ? -f[2] : f[2], f[5]); gl.uniform2f(U.uK, 0, 0); }
      var g = nearGlow(s, o); if (g) { var lx = scrX(s, g[0], g[1]) * A, ly = scrY(s, g[0], 0, g[1]) * A; if (Math.abs(ly) < 14) ly = ly < 0 ? -14 : 14; cast(lx, ly, g[2]); }
      if (sd && a.sl > .05) cast(sd[0] * f[5], sd[1] * f[5], sd[2] * a.sl * (g ? .5 : 1)); return;
    }
    if (ou && s.m.lt) tint(a, sunny(s, o.x, o.z));
    var alive = !still && !a.walk && a.n[0] !== '~' && !/^(lie|strike|run)$/.test(a.pose); a.br = alive ? (Math.sin(clock * 1.7 + a.ph) * .5 + .5) * 1.7 : 0; a.mouth = a.say && talking && !still && (Math.floor(clock * 7.3 + a.ph) * 7 % 5) < 3;
    // смена позы – наплывом
    if (!a.q || a.q.g !== q.g || (a.q.key !== q.key && !a.walk && !/^(reins|lap|ride)/.test(q.p))) { if (a.q && !still && !(a.walk && a.was) ) a.o = { q: a.q, f: a.f, t: clock }; a.q = q; a.f = f; } else { a.q = q; a.f = f; } a.was = !!a.walk; var e = a.o ? (clock - a.o.t) / .2 : 1, g = a.n[0] === '~' ? 1 : .97; if (e >= 1 || e < 0) a.o = null;
    gl.uniform4f(U.uG, 1.07 * g, .87 * g, .9, 0); if (a.o && al >= 1) { gl.uniform4f(U.uB, 0, 0, 0, 0); var m = a.mouth; a.mouth = 0; sprite(a, a.o.q, a.o.f, X, Y, 1, e < .5 ? 1 : 2 - 2 * e, base, 1); a.mouth = m; }
    gl.uniform4f(U.uB, a.br, /^(sit|sitk|floor|kneel|steps)/.test(a.pose) ? .62 : .5, 0, 0); sprite(a, q, f, X, Y, 1, a.o ? Math.min(1, e * 2) : al, base, 1); gl.uniform4f(U.uB, 0, 0, 0, 0);
    var it = CARRY[a.walk ? a.walk.it : a.item]; if (it) { var w = vec(s, o.dir); a.lit = [o.x + w[0] * .35, o.z + w[1] * .35, o.y - s.y + .95, it[0], it[1]]; } else a.lit = null;
  }
  function soft(X, Y, w, h, a, base) { gl.uniform4f(U.uE, base === undefined ? 0 : base, 0, C.ds, base === undefined ? 0 : C.dt); col(.07, .07, .13, a * 1.6); quad(2, C.x + (X - w / 2) * C.k, C.y + (Y - h / 2) * C.k, w * C.k, h * C.k); }
  function blob(X, Y, r, c, a) { gl.uniform4f(U.uE, 0, 0, C.ds, 0); col(c[0], c[1], c[2], a); quad(2, C.x + (X - r) * C.k, C.y + (Y - r) * C.k, 2 * r * C.k, 2 * r * C.k); }
  function drawPic(k, w, h, al, dt, mip) { // малая копия, поверх неё проявляется полный снимок
    var p = TX[k + '_p.webp'], t = TX[k + '.webp'], f = t && t.ok; if (f) t.fa = !(p && p.ok) || t.fa === 1 || still ? 1 : Math.min(1, (t.fa || 0) + dt / .35); if (p && p.ok && !(f && t.fa === 1)) { bind(p); p.use = ++epoch; col(1, 1, 1, al); quad(0, C.x, C.y, w * C.k, h * C.k, 0, 0, p.w, p.h); } if (f) { t.use = ++epoch; bind(t); col(1, 1, 1, al * t.fa); quad(0, C.x, C.y, w * C.k, h * C.k, 0, 0, t.w, t.h); } return f || (p && p.ok);
  }
  function drawKey(s, k, al, dt) {
    if (!drawPic(k, s.m.w, s.m.h, al, dt)) return; var t = TX[k + '.webp'], sT = TX[k + '_s.webp'], S0 = stOf(s.n, k); if (!t || !t.ok || !sT || !sT.ok) return; bind(sT); col(1, 1, 1, al);
    var L = Object.keys(st); if (!s.m.lt && (LS === 'night' || LS === 'dark' || LS === 'dusk')) L.unshift('night', 'lam'); L.forEach(function (n) { (S0[n] || []).forEach(function (q) { quad(0, C.x + q[0] * C.k, C.y + q[1] * C.k, q[2] * C.k, q[3] * C.k, q[4], q[5], q[2], q[3]); }); });
  }
  function drawSet(s, al, old, dt) { // смена времени дня – наплывом
    var w = old ? s.k : picOf(s.n, LS); if (!s.k || (!shown(s.k)) || still) s.k = w; if (w !== s.k && shown(w)) { s.kt = s.k2 === w ? s.kt + dt / 1.2 : 0; s.k2 = w; } else s.k2 = null; drawKey(s, s.k, al, dt); if (s.k2) { if (s.kt >= 1) { s.k = s.k2; s.k2 = null; drawKey(s, s.k, al, 0); } else drawKey(s, s.k2, al * ease(s.kt), dt); }
  }
  function flames(s) {
    gl.uniform3f(U.uA, 1, 1, 1); [2, 0, 1].forEach(function (kd) { FIRES[s.n].forEach(function (f) { (f.q || []).forEach(function (p) { if (p.k !== kd) return; var e = p.t / p.l, y = p.y + p.t * (kd === 2 ? 1.5 : kd ? 2.4 : 1.7), X = (scrX(s, p.x + p.v * p.t + (kd === 2 ? e * .8 : 0), p.z) - s.m.o[0]) * A, Y = (scrY(s, p.x, s.y + y, p.z) - s.m.o[1]) * A, fi = Math.min(1, e * 6) * (1 - e); if (kd === 2) blob(X, Y, p.r * 2 * (1 + e * 3), [.13, .10, .11], .42 * fi); else if (kd) blob(X, Y, p.r * 2, [1, .78, .36], .95 * fi); else { var r = p.r * 2 * (1 - e * .55); blob(X, Y, r, [1, .3 + .22 * (1 - e), .05], .62 * fi); blob(X, Y + r * .2, r * .58, [1, .86, .42], .85 * fi * (1 - e)); } }); }); });
  }
  function drawPuffs(k) { puff.forEach(function (p) { var e = p.t, a = p.a * Math.min(1, e * 6) * (1 - e) * (1 - e * .3); blob(p.x + p.vx * e * p.l, p.y + p.vy * e * p.l, p.r + p.g * e, p.c ? [.6, .61, .66] : [.93, .95, 1], a); }); }
  function render(dt) {
    if (!cam || !gl || !AT || gl.isContextLost()) return; var my = ctrY(), c = { x: cam.x, y: cam.y, z: cam.z }, s = S(cur), G = famGeo(), fam = view ? view.f : FAM[cur], m = midOf(fam);
    if (!still) { var u = 48 / c.z; c.z *= 1 + .014 * Math.sin(clock * .23); c.x += Math.sin(clock * .19) * .1 * u; c.y += Math.sin(clock * .27 + 1) * .07 * u; } if (hi === 1 && !mv && s) clampTo(s, c, my); if (shake > 0) c.y += Math.sin(clock * 70) * shake * .02;
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.uR, cv.width, cv.height); gl.uniform2f(U.uK, 0, 0); gl.uniform4f(U.uB, 0, 0, 0, 0); gl.uniform1f(U.uF, A * .91); gl.clearColor(.055, .063, .086, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform3f(U.uA, tone[0], tone[1], tone[2]); lights([]);
    var mt = m && midPic(m, LS); if (mt && shown(mt) && (hi < 1 || !OUT[cur])) {
      var R = S(REP[fam]) || G, k = c.z * D / m.Z, ax = scrX(R, m.a[0], m.a[1]), ay = scrY(R, m.a[0], 0, m.a[1]); pass(((ax - c.x) * c.z + W / 2) * D - m.o[0] * k, ((ay - c.y) * c.z + my) * D - m.o[1] * k, k, TX[m.d8], .5);
      var nt = LS === 'night' || LS === 'dusk' || LS === 'dark'; var lp = nt && m.lamps.slice(0, 10); if (nt) lights(lp.map(function (l) { return [l[0], l[1] + 40, 200, W1, LS === 'dusk' ? .5 : .8]; })); var q = 1; if (!view && !OUT[cur]) { q = cur === 'cellar' ? .14 : LS === 'day' ? .22 : .5; q = 1 + (q - 1) * hi; } gl.uniform3f(U.uA, q, q, q); var nl = gl.getUniform ? 0 : 0; gl.uniform1i(U.uN, 0); drawPic(mt, m.w, m.h, 1, dt); var tv = TONES[LS] || TONES.day; gl.uniform3f(U.uA, tv[0], tv[1], tv[2]);
      if (hi < 1) { var kd = (m.d[1] - m.d[0]) / 254, sk = m.Z / A * 1.12; var L2 = extras.filter(function (a) { return a.mid; }).map(function (a) { a.o = onWay(a); return a; }).sort(function (p, q) { return p.o.y - q.o.y; }); gl.uniform1f(U.uQ, SP / kd); gl.uniform1f(U.uF, CP * m.Z * 1.12); gl.uniform1f(U.uZ, CP / SP / m.Z / kd);
        if (nt) lights(m.lamps.slice(0, 10).map(function (l) { return [l[0], l[1] + 60, 240, W1, .7]; })); var kf = sk / META.vs, sd = SUNS[LS] || SUNS.day;
        [1, 0].forEach(function (sh) { L2.forEach(function (a) { if (!AT.got.v) return; var o = a.o, b = (o.y / m.Z * CP / SP + m.dc + .9 - m.d[0]) / kd + 1, x = C.x + o.x * C.k, y = C.y + o.y * C.k, al = (1 - hi) * Math.min(1, a.d / 40, (a.len - a.d) / 40, (clock - a.born) / .7 + (clock < .2 ? 1 : 0)), sl = a.n[0] === '~'; if (al <= 0 || x < -300 || y < -300 || x > cv.width + 300 || y > cv.height + 300) return; gl.uniform1f(U.uL, Math.max(0, Math.min(2, -Math.log2(kf * C.k)))); a.dd = o.dir;
          var put = function (f, m2, ox, oy) { bind(f.t); gl.uniform4f(U.uE, b, o.y, C.ds, C.dt); quad(m2, C.x + (o.x + ox - f[4] * kf) * C.k, C.y + (o.y + oy - f[5] * kf) * C.k, f[2] * kf * C.k, f[3] * kf * C.k, f[0], f[1], f[2], f[3]); }, gd = a.wd / m.Z / 1.12, f;
          if (sl) { if (sh) { f = sledF(a, 't', o.dir, null); if (f) { col(.13, .19, .36, sd[2] * al); put(f, 3, 0, 0); } return; } gl.uniform4f(U.uB, 0, 0, 0, 0); gl.uniform4f(U.uG, 1.05, .92, .94, 0); var P1 = function (p) { f = sledF(a, p, o.dir, gd); col(1, 1, 1, al); if (f) put(f, 4, 0, 0); }, v = [-Math.sin(o.dir * Math.PI / 4), Math.cos(o.dir * Math.PI / 4)], R0 = function () { var r = { n: '=', look: '.lav3', pose: 'sit', drv: 1, dd: o.dir, item: '', dv: 0, dir: 0 }, rq = pose(r), rf = frameOf(r, rq), z = m.Z * 1.12; if (rf) sprite(r, rq, rf, o.x + v[0] * SEAT[0] * z, o.y + v[1] * SEAT[0] * SP * z - SEAT[1] * CP * z, 1, al, b, kf); }; if (v[1] < 0) { P1('h'); P1('s'); R0(); } else { P1('s'); R0(); P1('h'); } }
          else { a.item = ''; a.walk = { d: gd, i: 0 }; var q = pose(a); f = frameOf(a, q); if (!f) return; if (sh) { soft(o.x, o.y, 22, 9, .3 * al, b); var hp = f[5] * kf, dx = sd[0] * hp, dy = sd[1] * hp, ox = (q.fl ? f[2] - f[4] : f[4]) * kf; bind(f.t); gl.uniform4f(U.uE, b + 2, o.y, C.ds, C.dt); col(.13, .19, .36, sd[2] * al); gl.uniform2f(U.uK, dx * C.k, 0); quad(3, C.x + (o.x - ox) * C.k, C.y + (o.y + dy) * C.k, f[2] * kf * C.k, -dy * C.k, q.fl ? f[0] + f[2] : f[0], f[1], q.fl ? -f[2] : f[2], f[5]); gl.uniform2f(U.uK, 0, 0); return; } gl.uniform4f(U.uB, 0, 0, 0, 0); gl.uniform4f(U.uG, 1.05, .88, .92, 0); sprite(a, q, f, o.x, o.y, 1, al, b, kf); } }); }); gl.uniform1f(U.uL, 0);
        if (view) drawPuffs(); }
    }
    if (hi > 0 && s && ready(cur)) {
      var P = [], kk = c.z * D / A; if (prev && pt < 1 && ready(prev)) P.push([S(prev), 1, true]); P.push([s, prev && pt < 1 ? ease(pt) : 1, false]);
      P.forEach(function (p) { var s = p[0], al = p[1] * hi, old = p[2]; pass(((s.m.o[0] - c.x) * c.z + W / 2) * D, ((s.m.o[1] - c.y) * c.z + my) * D, kk, TX[s.n + '_d.webp'], .5);
        var am = [tone[0], tone[1], tone[2]]; var ph = !!s.m.lt; gl.uniform3f(U.uA, ph ? 1 : am[0], ph ? 1 : am[1], ph ? 1 : am[2]); if (ph) { lights([]); drawSet(s, al, old, dt); gl.uniform3f(U.uA, am[0], am[1], am[2]); } var L = LS === 'day' && s.n !== 'cellar' ? [] : ((LAMPS[s.n] || {})[LS] || []).slice(); if (s.n === 'cellar' && st.lamp0) L.push([15.4, 2.7, 2.2, 5.4, '#ffc078']); for (var q in act) if (act[q].lit && act[q].set === s.n && !act[q].gone && (LS !== 'day' || s.n === 'cellar')) L.push(act[q].lit); lights(L.map(function (l) { return [(scrX(s, l[0], l[1]) - s.m.o[0]) * A, (scrY(s, l[0], s.y + l[2], l[1]) - s.m.o[1]) * A, l[3] * A, l[4]]; }));
        if (!ph) drawSet(s, al, old, dt); gl.uniform1f(U.uQ, SP / s.dk); gl.uniform1f(U.uZ, CP / SP / A / s.dk); gl.uniform1f(U.uF, A * .91); var list = [], k; if (!old) for (k in act) { var a = act[k]; if (a.set === cur && !a.gone) list.push([a, (a.al === undefined ? 1 : a.al) * al]); } ghosts.forEach(function (g) { if (g.set === s.n) list.push([g, Math.min(1, g.gt * 1.3) * (old ? 1 : al)]); }); if (!old) extras.forEach(function (a) { if (!a.mid) list.push([a, a.al * al]); });
        var L3 = []; list.forEach(function (l) { var a = l[0], o = a.on && act[a.on], d; if (a.n[0] === '~') { d = dep(s, a.x, 0, a.z); var v = vec(s, hdg(a)); L3.push([a, l[1], d, 's'], [a, l[1], dep(s, a.x + v[0] * 2.6, 0, a.z + v[1] * 2.6), 'h']); if (a.sl && AT.f[WARM[cur] ? 'lav1' : 'lav3']) L3.push([{ n: '=', look: WARM[cur] ? 'lav1' : 'lav3', x: a.x + v[0] * SEAT[0], z: a.z + v[1] * SEAT[0], dir: hdg(a), dv: hdg(a), pose: 'sit', drv: 1, item: '', ph: 1, up: SEAT[1] + (/cart/.test(a.n) ? .28 : 0) + (a.up || 0), ex: 1 }, l[1], d + .3, 'p']); return; } l[2] = o ? dep(s, o.x, 0, o.z) + .3 + (a.off < -.9 ? 0 : .02) : dep(s, a.x, 0, a.z); l[3] = 'p'; L3.push(l); }); L3.sort(function (p, q) { return p[2] - q[2]; });
        L3.forEach(function (l) { if (l[3] === 's') drawSled(s, l[0], l[1], 't'); else if (l[3] === 'p') drawActor(s, l[0], l[1], true); }); L3.forEach(function (l) { if (l[3] === 'p') drawActor(s, l[0], l[1], false); else drawSled(s, l[0], l[1], l[3]); });
        if (!old) { gl.uniform3f(U.uA, 1, 1, 1); if (!view) { gl.uniform3f(U.uA, tone[0], tone[1], tone[2]); drawPuffs(); if (FIRES[s.n]) flames(s); gl.uniform3f(U.uA, tone[0], tone[1], tone[2]); } fx.forEach(function (f) { f.q.forEach(function (p) { var e = p.t / p.l, kind = f.n, X = (scrX(s, p.x + p.v * p.t + e * .5, p.z + e * .5) - s.m.o[0]) * A, Y = (scrY(s, p.x, s.y + p.y + p.t * (kind === 'дым' ? .5 : kind === 'пар' ? .4 : .16), p.z) - s.m.o[1]) * A, r = p.r * 2 * (1 + e * (kind === 'дым' ? 4 : 3)), fi = Math.min(1, e * 5) * (1 - e); blob(X, Y, r, kind === 'дым' ? [.1, .09, .11] : kind === 'пар' ? [.88, .92, .97] : [.75, .6, .48], (kind === 'дым' ? .62 : kind === 'пар' ? .3 : .34) * fi); }); }); if (!OUT[s.n] && !still && LS === 'day') motes(s, c, my); }
      });
    }
    pass(0, 0, D, null, 0); lights([]); gl.uniform3f(U.uA, 1, 1, 1);
    if (flock && AT.f['@crow'] && (view || OUT[cur])) { bind(AT.f['@crow'][0].t); gl.uniform3f(U.uA, tone[0], tone[1], tone[2]); flock.b.forEach(function (b) { var x = (flock.t - b[0]) * 1.15 * W, f = AT.f['@crow'][Math.floor(clock * 6 * b[3] + b[2]) % 4 === 3 ? 1 : Math.floor(clock * 6 * b[3] + b[2]) % 4], k = view ? 1.1 : 1.9; if (x < -30 || x > W + 30) return; if (flock.k < 0) x = W - x; col(1, 1, 1, 1); quad(0, x, (flock.y + b[1]) * H * .9 + Math.sin(clock + b[2]) * 5 + topIn, f[2] * k, f[3] * k, flock.k < 0 ? f[0] + f[2] : f[0], f[1], flock.k < 0 ? -f[2] : f[2], f[3]); }); gl.uniform3f(U.uA, 1, 1, 1); }
    if (snow && !still && (view || OUT[cur])) { gl.uniform4f(U.uG, clock, 0, D, cv.height); col(.95, .97, 1, .95); quad(5, 0, 0, cv.width / D * D, cv.height); }
    if (veil > 0) { col(.035, .04, .06, sm(0, 1, veil)); quad(1, 0, 0, cv.width, cv.height); }
  }
  function motes(s, c, my) { for (var i = 0; i < 16; i++) { var x = ((i * .618 + clock * .006 * (1 + i % 3)) % 1), y = ((i * .377 + 1 - clock * .009 * (1 + i % 2) % 1 + 1) % 1), a = .16 * (Math.sin(clock * .9 + i * 2) * .5 + .5); blob((x * W * D - C.x) / C.k, (y * H * .7 * D - C.y) / C.k, 3.2 / C.k * D / 2, [1, .95, .8], a * 1.6); } }
  function size() { if (!cv) return; var r = host.getBoundingClientRect(), w = Math.round(r.width || root.innerWidth), h = Math.round(r.height || root.innerHeight); D = Math.min(dq, root.devicePixelRatio || 1); if (w === W && h === H && cv.width === Math.round(w * D)) return; var ch = w !== W || h !== H; W = w; H = h; cv.width = Math.round(W * D); cv.height = Math.round(H * D); if (ch && cam && (shot || view)) { if (shot) shot.now = true; tgt = null; reframe(true); } }
  var dq = 3, slow = 17, rz = 0; // на слабом устройстве плотность холста убавляется сама
  function loop(t) {
    if (!run) return; raf = requestAnimationFrame(loop); if (document.hidden || dead) { last = t; return; } var gap = last ? t - last : 16, dt = Math.min(.034, gap / 1000); if (dimmed && clock > 1 && !upQ.length) { last = t; return; }
    upload(cam && (mv || pi < phases.length) && drawn > 30 ? 1 : 4); if (last && gap < 400 && !upQ.length) { slow += (gap - slow) * .05; if (slow > 27 && D > 1.5 && clock - rz > 3) { dq = D > 2 ? 2 : 1.5; slow = 17; rz = clock; } } last = t; if (!cam || !AT) return; if (!(rzT++ % 20)) size(); step(dt); render(dt); drawn++;
  }
  var rzT = 0, drawn = 0;
  api.V = V;
  api.can = function () { if (api._can === undefined) { try { var c = document.createElement('canvas'), g = c.getContext('webgl2'); api._can = !!g && g.getParameter(g.MAX_TEXTURE_SIZE) >= 4096; if (g && g.getExtension('WEBGL_lose_context')) g.getExtension('WEBGL_lose_context').loseContext(); } catch (e) { api._can = false; } } return api._can; };
  api.has = function (id) { return !!(META && META.scenes[id]) && api.can(); };
  api.meta = meta;
  api.scene = function (id) { return META.scenes[id]; };
  api.open = function (el, o) {
    api.close(); skip = false; host = el; o = o || {}; still = !!o.still; sea = o.season || 4; topIn = o.top || 60; scene = o.id; cv = document.createElement('canvas'); cv.id = 'ar-stage'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Сцена на карте слободы'); el.insertBefore(cv, el.firstChild); gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'default' }); if (!gl) throw new Error('нет видеовывода'); build();
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); dead = true; }); cv.addEventListener('webglcontextrestored', function () { if (!run) return; var l = Object.keys(TX).map(function (f) { return [f, TX[f].kind]; }); TX = {}; upQ = []; jobs = {}; bound = null; build(); var keep = l.filter(function (q) { return q[0].indexOf('p_') === 0 || q[0].indexOf('m_') === 0 || (cur && q[0].split(/[.~_]/)[0] === cur); }); dead = false; keep.forEach(function (q) { var t = tex(q[0], q[1]); if (q[0].indexOf('p_') === 0) t.p.then(function () { if (AT) for (var n in AT.f) for (var k in AT.f[n]) if (AT.f[n][k].t && AT.f[n][k].t.f === t.f) AT.f[n][k].t = t; }); }); });
    W = 0; cam = tgt = mv = cur = prev = shot = view = cut = flock = tone = null; hi = 1; inF = {}; st = {}; act = {}; ghosts = []; extras = []; puff = []; fx = []; snow = false; phases = []; pi = 0; LS = 'day'; pt = 1; veil = 0; shake = 0; dimmed = false; talking = false; dead = false; nextFl = 4; inset = insetT = o.inset || 260; size(); run = 1; last = 0; drawn = 0; bound = null; token++; nb = 0; pend = null; for (var gn in GEO) GEO[gn].k = GEO[gn].k2 = null; loadPeople(scene).catch(function () {}); raf = requestAnimationFrame(loop);
  };
  api.close = function () { run = 0; token++; cancelAnimationFrame(raf); warmQ = []; for (var k in TX) if (TX[k].g && gl) gl.deleteTexture(TX[k].g); TX = {}; upQ.forEach(function (q) { if (q.m.p && q.m.p.close) q.m.p.close(); }); upQ = []; for (k in jobs) jobs[k].no(new Error('закрыто')); jobs = {}; if (cv && cv.parentNode) cv.parentNode.removeChild(cv); if (gl) { var x = gl.getExtension('WEBGL_lose_context'); if (x && cv) x.loseContext(); } if (cv) cv.width = cv.height = 1; cv = null; gl = null; act = {}; AT = null; atP = atR = null; atN = atRN = ''; pend = null; cam = null; };
  api.free = function () { if (wk) { wk.terminate(); wk = null; } };
  api.load = loadFor;
  /* перейти к состоянию после списка реплик и сыграть следующую; first – подлёт от карты */
  api.jump = function (done, next, first) {
    var tk = token, lastSet = null, P0 = pend = { done: done, next: next }; done.forEach(function (b) { parse(b).forEach(function (p) { p.forEach(function (c) { if (c.t === 'cam' || c.t === 'view') lastSet = c; }); }); }); nb = done.length; var need = [next || '']; if (lastSet) need.push(lastSet.t === 'cam' ? '@' + lastSet.set + ' 0,0' : '%' + lastSet.f); var c0 = null; parse(next || '').forEach(function (p) { p.forEach(function (q) { if (!c0 && q.t === 'cam') c0 = q; }); }); var fly = first && !still && c0 && midOf(FAM[c0.set]) && !hasView(next); if (fly) need.push('%' + FAM[c0.set]);
    var LD = 'day'; done.forEach(function (b) { LD = wants([b], LD).L; }); var need2 = need.slice(0, 1).map(function (b) { return parse(b).slice(0, 1); }), L1 = LD; need2[0] && need2[0][0] && need2[0][0].forEach(function (c) { if (c.t === 'light') L1 = c.n; if (c.t === 'cam' || c.t === 'view') c0 = c; }); need = need.slice(1); if (c0) need.push(c0.t === 'cam' ? '@' + c0.set + ' 0,0' : '%' + c0.f);
    return Promise.all([loadPeople(scene, nb >= FIRST), loadFor(need, L1)]).then(function () { if (tk !== token || !run || pend !== P0) return; done = P0.done; next = P0.next; pend = null; nb = -1; loadRest(scene).catch(function () {}); st = {}; act = {}; ghosts = []; phases = []; pi = 0; cur = null; cam = null; prev = null; view = null; hi = 1; pt = 1; veil = 0; cut = null; LS = 'day'; extras = []; puff = []; tone = null; nextEx = 0; newBeat(); done.forEach(function (b) { newBeat(); parse(b).forEach(function (p) { p.forEach(function (c) { exec(c, true); }); settle(); }); }); reframe(true); wait = 0;
      if (next !== undefined) { newBeat(); phases = parse(next); pi = 0; if (fly) { parse(next)[0].forEach(function (c) { if (c.t === 'light') LS = c.n; }); view = { f: FAM[c0.set], x: 0, y: 0, k: 1, t: 'view' }; hi = 0; reframe(true); phases.unshift([{ t: 'hold', d: .9 }]); } } if (hasView(next) || fly || (view && next === undefined)) { var v = view; if (!v) parse(next).forEach(function (p) { p.forEach(function (q) { if (!v && q.t === 'view') v = q; }); }); if (v && !still) { var o = view; view = v; for (var i = 0; i < 34; i++) spawnView(LS === 'night', true); view = o; if (!o) keepEx = extras; } }
      if (!cam && next !== undefined) { phases[0].forEach(function (c) { exec(c, false); }); if (keepEx) { extras = keepEx; keepEx = null; } pi = 1; wait = Math.max(wait, .55); reframe(true); } });
  };
  var keepEx = null, warmQ = [];
  function hasView(b) { return /%/.test(b || ''); }
  var skip = false; // нажали «пропустить», а новое место ещё грузится: конец покажем, как только будет картинка
  api.play = function (b) { skip = false;
    if (pend) { if (pend.next !== undefined) pend.done = pend.done.concat(pend.next); pend.next = b; return; } // картинка ещё грузится: догонит
    var rest = phases.slice(pi), nx = parse(b); newBeat(); wait = 0; veil = cut ? veil : veil; var big = rest.some(function (p) { return p.some(function (c) { return (c.t === 'cam' && c.set !== cur) || c.t === 'view'; }); }); cut = null;
    if (rest.length && (still || big)) { var l = []; rest.forEach(function (p) { l = l.concat(p); }); phases = nx; pi = 0; if (lack(l)) { phases = [l].concat(nx); } else if (still) { l.forEach(function (c) { exec(c, true); }); settle(); } else cut = l; return; }
    rest.forEach(function (p) { p.forEach(function (c) { exec(c, false); }); }); wait = 0; phases = nx; pi = 0;
  };
  api.finish = function () { if (pi < phases.length || cut) { if (cut) { cut.forEach(function (c) { exec(c, true); }); cut = null; } var l = []; phases.slice(pi).forEach(function (p) { l = l.concat(p); }); if (lack(l)) { phases = [l]; pi = 0; wait = 0; skip = true; } else flush(); } else { settle(); } };
  api.talk = function (v) { talking = !!v; };
  api.inset = function (v) { insetT = v; if (still) inset = v; if (Math.abs(v - fitI) > 24 && cam && tgt && !(mv && mv.sw)) reframe(false); };
  api.dim = function (v) { dimmed = !!v; if (cv) cv.classList.toggle('dim', dimmed); };
  /* следующие места готовятся заранее, по одному и только в покое */
  api.warm = function (list) { var tk = token; if (pend) return new Promise(function (ok) { setTimeout(function () { ok(tk === token && run ? api.warm(list) : null); }, 200); }); var L0 = LS; phases.slice(pi).forEach(function (p) { p.forEach(function (c) { if (c.t === 'light') L0 = c.n; }); }); var n = wants(list, L0); warmQ = n.s.map(function (q) { return function () { return ready(q[0], q[1]) && full(picOf(q[0], q[1])) ? null : loadSet(q[0], q[1], 1); }; }).concat(n.f.map(function (q) { return function () { return loadMid(q[0], q[1], 1); }; })); return new Promise(function (ok) { (function go() { if (tk !== token || !run) return ok(); if (mv) return setTimeout(go, 200); var f = warmQ.shift(); if (!f) { trim(); return ok(); } var p = f(); if (!p) return go(); p.then(go, go); })(); }); };
  /* заранее, ещё с карты: файлы сцены складываются в хранилище телефона по одному, начиная с нужных первыми */
  var prepOn = '';
  api.prep = function (id, season) {
    if (prepOn === id || !api.can() || !('caches' in root)) return Promise.resolve(); prepOn = id; if (!cv) sea = season || 4;
    return meta().then(function () { var T = META.scenes[id]; if (!T) return; var L = [], put = function (f) { if (L.indexOf(f) < 0) L.push(f); }, big = [], add = function (list, L0) { var n = wants(list, L0); n.f.forEach(function (q) { var m = midOf(q[0]), k = midPic(m, q[1]); put(m.d8); put(k + '_p.webp'); big.push(k + '.webp'); }); n.s.forEach(function (q) { var k = picOf(q[0], q[1]); put(q[0] + '_d.webp'); put(k + '_p.webp'); big.push(k + '.webp'); if (has(stOf(q[0], k))) big.push(k + '_s.webp'); }); return n.L; };
      put('p_' + id + '_a.json'); put('p_' + id + '_a.webp'); var c0 = parse(T.t[0])[0].filter(function (c) { return c.t === 'cam'; })[0], l0 = 'day'; if (c0 && midOf(FAM[c0.set])) { parse(T.t[0])[0].forEach(function (c) { if (c.t === 'light') l0 = c.n; }); add(['%' + FAM[c0.set]], l0); }
      var LL = add(T.t.slice(0, 2), 'day'); big.splice(0).forEach(put); put('p_' + id + '_b.json'); put('p_' + id + '_b.webp'); LL = add(T.t.slice(2), LL); for (var o in T.o) for (var w in T.o[o]) add(T.o[o][w].concat(T.a), LL); big.forEach(put); ['p_view.json', 'p_view.webp', lifeOf(id) + '.json', lifeOf(id) + '.webp'].forEach(put);
      try { caches.keys().then(function (k) { k.forEach(function (n) { if (/^stage\d+-/.test(n) && n !== BOX) caches.delete(n); }); }).catch(function () {}); } catch (e) {}
      return L.reduce(function (p, f) { return p.then(function () { return grab(f).then(function (r) { return r.body && r.body.cancel ? null : null; }); }); }, Promise.resolve()); }).catch(function () { prepOn = ''; });
  };
  api.busy = function () { return !!pend || !!mv || !!cut || pi < phases.length || Object.keys(act).some(function (k) { return act[k].walk; }); };
  api.debug = function () { return { act: act, cam: cam, cur: cur, st: st, light: LS, sets: GEO, view: view, hi: hi, extras: extras, inF: inF, W: W, H: H, tgt: tgt, mv: mv, tx: TX, q: upQ.length, D: D, box: function () { return { my: ctrY(), W: W, H: H }; }, step: function (dt) { upload(99); step(dt); render(dt); }, route: route }; };
  root.STAGE = api;
})(typeof window !== 'undefined' ? window : this);
