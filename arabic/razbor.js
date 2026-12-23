/* Разбор дня: этапы по две недели, вечерняя запись, проверка по последним пяти случаям.
   Данные – в облачном хранилище Telegram (CloudStorage) этого бота: rz_s (состояние и очередь этапов),
   rz_l (журнал дней), rz_e_ГГГГММДД (запись дня). Незаконченный разбор – в localStorage rz_now.
   Подключается из index.html: RZ.init(deps), затем RZ.open(). */
(function () {
  'use strict';
  var D = null, ST = null, LOG = [], ready = false, err = '', busy = false, mem = {}, dr = null, chk = null, ver = 0, pageKey = '';
  var LEN = 14, EXT = 7, NEED = 4, OF = 5, MAX_SEQ = 20;
  /* when – сигнал, how – приём, plan – правило «если – то», ask – вопрос себе на время паузы, then – что делать по ответу, yes/no – подписи счётчиков, tasks – задания по неделям */
  var STAGES = [
    { when: 'Отвечаю мгновенно', how: 'Пауза 2 секунды', plan: 'Если хочется ответить сразу, то вдох и вопрос себе', yes: 'Сказал одну мысль', no: 'Ушёл в поток',
      ask: 'Что я хочу, чтобы они поняли?', then: [['Есть одна ясная мысль', 'сказать её и остановиться'], ['Хочется просто вставить своё', 'записать и пропустить']],
      tasks: ['В компании задать один вопрос и дослушать ответ до конца', 'В одном разговоре трижды сделать вдох, прежде чем ответить'] },
    { when: '«Просто», оправдания', how: '«Я предлагаю…», одна фраза', plan: 'Если хочется оправдаться, то «Я предлагаю…» и точка', yes: 'Сказал прямо', no: 'Оправдывался',
      tasks: ['Попросить о чём-то одной фразой, без объяснения причин', 'Высказать предложение, начав с «Я предлагаю…»'] },
    { when: '«Не знаю»', how: '«Уточню и отвечу до пятницы»', plan: 'Если нет ответа, то «Уточню и отвечу» и точный срок', yes: 'Назвал срок', no: 'Сказал «не знаю»',
      tasks: ['Назвать срок ответа и уложиться в него', 'На вопрос без готового ответа сказать, что уточнишь и когда ответишь'] },
    { when: 'Много вопросов, быстрая речь', how: 'Один вопрос, спокойный темп', plan: 'Если стало интересно, то один вопрос, остальные записать', yes: 'Один вопрос, спокойно', no: 'Не удержался',
      tasks: ['Перед встречей выбрать один главный вопрос, остальные записать', 'Рассказать о том, что увлекло, тремя спокойными фразами'] },
    { when: 'Перебили', how: '«Я закончу мысль»', plan: 'Если перебили, то «Я закончу мысль», тем же голосом', yes: 'Сказал', no: 'Промолчал',
      tasks: ['Высказать мысль там, где говорят несколько человек', 'Дождаться паузы и начать с «Добавлю по этому пункту»'] },
    { when: 'Задели статус, а я молчу', how: 'Короткая дружеская поправка', plan: 'Если задели статус, то вдох и одна спокойная фраза', yes: 'Поправил', no: 'Промолчал',
      tasks: ['Попросить близкого сказать колкость и ответить вслух своей фразой', 'Поправить неточность о себе одной спокойной фразой'] }
  ];
  // Порядок этапов в плане. Номера в STAGES записаны в журнал и состояние, поэтому сам массив не переставлять
  var ORDER = [0, 5, 1, 2, 3, 4];
  function num(i) { return ORDER.indexOf(i) + 1; }
  var HURT = ['Не услышали', 'Обесценили', 'Сравнили', 'Тон', 'При других', 'Своё'];
  var IFS = [
    { n: 'Принизили', t: 'принизили', p: ['Давай без этого, я серьёзно', 'Давайте по сути вопроса', 'Это не так. Факт такой: …', 'Я вижу это иначе'] },
    { n: 'Перебили', t: 'перебили', p: ['Я закончу мысль', 'Добавлю по этому пункту', 'Вернусь к своей мысли'] },
    { n: 'Хочется вставить сразу', t: 'хочется вставить сразу', p: ['Дослушаю и добавлю', 'У меня один вопрос'] },
    { n: 'Не знаю ответа', t: 'не знаю ответа', p: ['Уточню и отвечу до пятницы', 'Проверю и вернусь с ответом завтра'] },
    { n: 'Своё', t: '', p: [] }
  ];
  var WHY = ['Забывал', 'Волновался', 'Не подходит приём'];
  function ic(p, w) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 3) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + p + '"/></svg>'; }
  var OK = ic('M5 12.5l4.5 4.5L19 7.5'), NO = ic('M7 7l10 10M17 7L7 17');

  function $(id) { return document.getElementById(id); }
  function esc(s) { return D.esc(s); }
  // День разбора – по Москве и до 4 утра: разбор после полуночи относится к прошедшему дню
  function today() { return new Date(Date.now() - 3600000).toISOString().slice(0, 10); }
  function late() { var d = new Date(Date.now() + 3 * 3600000), m = d.getUTCHours() * 60 + d.getUTCMinutes(); return m >= 21 * 60 + 30 || m < 240; }
  function addDays(ymd, n) { var d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function diff(a, b) { return Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000); }
  function dateRu(ymd) { return new Date(ymd + 'T00:00:00Z').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' }); }

  /* ---------- хранилище ---------- */
  function cloud() {
    var tg = window.Telegram && window.Telegram.WebApp;
    return (!D.demo && tg && tg.CloudStorage && tg.isVersionAtLeast && tg.isVersionAtLeast('6.9')) ? tg.CloudStorage : null;
  }
  function getItems(keys) {
    return new Promise(function (res, rej) {
      var c = cloud(), o = {};
      if (!keys.length) { res(o); return; }
      if (!c) { try { keys.forEach(function (k) { o[k] = (D.demo ? mem[k] : localStorage.getItem(k)) || ''; }); } catch (e) {} res(o); return; }
      c.getItems(keys, function (e, v) { if (e) rej(new Error('Не удалось прочитать разбор из Telegram')); else res(v || {}); });
    });
  }
  function setItem(k, v) {
    return new Promise(function (res, rej) {
      var c = cloud(), fail = function () { rej(new Error('Не удалось сохранить разбор, попробуйте ещё раз')); };
      if (!c) { if (D.demo) mem[k] = v; else try { localStorage.setItem(k, v); } catch (e) { fail(); return; } res(); return; }
      c.setItem(k, v, function (e) { if (e) fail(); else res(); });
    });
  }
  function delItem(k) {
    return new Promise(function (res, rej) {
      var c = cloud();
      if (!c) { if (D.demo) delete mem[k]; else try { localStorage.removeItem(k); } catch (e) {} res(); return; }
      c.removeItem(k, function (e) { if (e) rej(new Error('Не удалось удалить запись')); else res(); });
    });
  }
  function ekey(d) { return 'rz_e_' + d.replace(/-/g, ''); }
  // Журнал: ГГММДД, номер этапа (9 – без этапа), вид (r – с записью, c – спокойный день, b – фоновый этап), задание недели, случаи по порядку
  function pack(log) {
    var a = log.map(function (x) { return x.d.replace(/-/g, '').slice(2) + x.s + x.k + (x.t ? 1 : 0) + x.q; });
    while (a.join(',').length > 4000) a.shift(); // предел значения в CloudStorage – 4096 символов
    return a.join(',');
  }
  function unpack(s) {
    return String(s || '').split(',').map(function (x) {
      var m = /^(\d\d)(\d\d)(\d\d)(\d)([rcb])([01])([01]*)$/.exec(x);
      return m && { d: '20' + m[1] + '-' + m[2] + '-' + m[3], s: Number(m[4]), k: m[5], t: m[6] === '1', q: m[7] };
    }).filter(Boolean);
  }
  function fresh() {
    return { v: 1, ord: 1, start: today(), ext: 0, q: ORDER.map(function (i) { return [i, LEN]; }), done: [], bg: [], how: {}, ph: null };
  }
  // Состояние, созданное до смены порядка: защита статуса встаёт сразу после паузы, текущий этап не меняется
  function reorder(s) {
    var x = s.q.filter(function (y) { return y[0] === 5; })[0];
    if (x && s.q[0] !== x) {
      s.q.splice(s.q.indexOf(x), 1);
      var p = s.q.map(function (y) { return y[0]; }).indexOf(0);
      s.q.splice(p < 0 ? 1 : p + 1, 0, x);
    }
    s.ord = 1;
  }
  function saveDraft() { try { if (dr) localStorage.setItem('rz_now', JSON.stringify(dr)); else localStorage.removeItem('rz_now'); } catch (e) {} }
  function readDraft() {
    try { var x = JSON.parse(localStorage.getItem('rz_now') || 'null'); return x && x.d === today() ? x : null; } catch (e) { return null; }
  }
  function load() {
    var at = ver;
    return getItems(['rz_s', 'rz_l']).then(function (v) {
      if (at !== ver) return; // пока читали, уже сохранили новое
      var s = null; try { s = v.rz_s ? JSON.parse(v.rz_s) : null; } catch (e) {}
      ST = s && s.v === 1 ? s : fresh(); LOG = unpack(v.rz_l); ready = true; err = '';
      var old = !ST.ord; if (old) reorder(ST);
      if (!v.rz_s || old) return setItem('rz_s', JSON.stringify(ST));
    }).catch(function (e) { err = e.message; });
  }

  /* ---------- этапы ---------- */
  function cur() { return ST.q.length ? ST.q[0][0] : -1; }
  function len() { return ST.q[0][1] + EXT * ST.ext; }
  function dayNo() { return diff(today(), ST.start) + 1; }
  function how(i) { return ST.how[i] || STAGES[i].how; }
  function planOf(i) { return ST.how[i] ? STAGES[i].when + ' → ' + ST.how[i] : STAGES[i].plan; }
  function week() { return Math.max(0, Math.floor((dayNo() - 1) / 7)); }
  function task() { var t = STAGES[cur()].tasks; return t[week() % t.length]; }
  function taskDone(skipToday) {
    var from = addDays(ST.start, week() * 7);
    return LOG.some(function (x) { return x.t && x.s === cur() && x.d >= from && !(skipToday && x.d === today()); });
  }
  function seqOf(i, from) { return LOG.filter(function (x) { return x.s === i && (!from || x.d >= from); }).map(function (x) { return x.q; }).join('').slice(-OF); }
  function good(q) { return q.split('1').length - 1; }
  function closed(d) { return LOG.filter(function (x) { return x.d === d && x.k !== 'b'; })[0] || null; }
  function checkDue() { return cur() >= 0 && (dayNo() > len() || (dayNo() === len() && !!closed(today()))); }
  function five(q) {
    var h = ''; for (var i = 0; i < OF; i++) h += i < q.length ? (q.charAt(i) === '1' ? '<i class="y">' + OK + '</i>' : '<i class="n">' + NO + '</i>') : '<i></i>';
    return '<div class="rz-5" role="img" aria-label="Получилось ' + good(q) + ' из ' + q.length + '">' + h + '</div>';
  }

  /* ---------- экран раздела ---------- */
  function askHtml(i) {
    var x = STAGES[i]; if (!x.ask) return '';
    return '<div class="rz-ask"><div class="rz-q">«' + esc(x.ask) + '»</div>' + x.then.map(function (t) { return '<p><span>' + esc(t[0]) + '</span> – ' + esc(t[1]) + '</p>'; }).join('') + '</div>';
  }
  function render() {
    var box = $('rz-main'); if (!box) return;
    if (err) { box.innerHTML = '<div class="card"><div class="empty">' + esc(err) + '</div><button class="ghost" id="rz-retry">Повторить</button></div>'; $('rz-retry').onclick = open; return; }
    if (!ready) { box.innerHTML = '<div class="card"><div class="empty">Загружаю разбор…</div></div>'; return; }
    var c = cur(), cl = closed(today()), draft = readDraft(), h = '<div class="card">';
    if (c >= 0) {
      var n = Math.min(Math.max(1, dayNo()), len()), q = seqOf(c, ST.start), td = taskDone();
      h += '<div class="rz-h num"><span>Этап ' + num(c) + ' из ' + STAGES.length + '</span><span>День ' + n + ' из ' + len() + '</span></div><div class="rz-n">' + esc(how(c)) + '</div><div class="rz-if">' + esc(planOf(c)) + '</div>' + askHtml(c) +
        '<div class="track"><div class="fill" style="transform:scaleX(' + n / len() + ')"></div></div>' +
        '<div class="rz-b"><div class="rz-h num"><span>Последние ' + OF + ' случаев</span><span>' + good(q) + ' из ' + OF + ', нужно ' + NEED + '</span></div>' + five(q) + '</div>';
      if (!checkDue()) h += '<div class="rz-b"><div class="rz-h"><span>Задание недели</span>' + (td ? '<span>Сделано</span>' : '') + '</div><div class="rz-t">' + esc(task()) + '</div></div>';
    } else h += '<div class="rz-n">Все этапы пройдены</div><div class="rz-if">Любой этап можно повторить: нажмите его в плане</div>';
    if (ST.ph) h += '<div class="rz-b"><div class="rz-if">Если ' + esc(ST.ph.i) + ', то скажу:</div><div class="rz-q">«' + esc(ST.ph.r) + '»</div></div>';
    if (cl) h += '<div class="rz-b rz-row"><span>' + (cl.k === 'c' ? 'Сегодня спокойный день' : 'Сегодня разобрано') + '</span><button class="rz-link" id="rz-edit">Изменить</button></div>';
    else h += '<div class="sheet-actions">' + (draft ? '' : '<button class="btn2 rz-calm" id="rz-calm">Спокойный день</button>') + '<button class="save" id="rz-go">' + (draft ? 'Продолжить разбор' : 'Разобрать день') + '</button></div>';
    if (checkDue()) h += '<button class="save" id="rz-check">Проверка этапа</button>';
    h += '</div><div class="card"><h2 class="h" style="margin-bottom:4px">План</h2>' + ORDER.map(function (i) {
      var x = STAGES[i], st = i === c ? 'on' : ST.done.indexOf(i) >= 0 ? 'ok' : '';
      return '<button class="rz-r ' + st + '" data-st="' + i + '"><u>' + (st === 'ok' ? OK : num(i)) + '</u><span><small>' + esc(x.when) + '</small><b>' + esc(how(i)) + '</b></span></button>';
    }).join('') + '<button class="ghost" id="rz-all">Все записи</button></div>';
    box.innerHTML = h;
    if ($('rz-go')) $('rz-go').onclick = function () { begin(draft); };
    if ($('rz-calm')) $('rz-calm').onclick = function () { dr = blank(); finish('c'); };
    if ($('rz-edit')) $('rz-edit').onclick = edit;
    if ($('rz-check')) $('rz-check').onclick = function () { chk = { why: '', slip: {} }; pageKey = ''; D.open(''); check(); };
    $('rz-all').onclick = function () { pageKey = ''; D.open(''); all(0); };
    each(box, '[data-st]', function (b) { b.onclick = function () { info(Number(b.getAttribute('data-st'))); }; });
  }
  function each(el, sel, f) { Array.prototype.forEach.call(el.querySelectorAll(sel), f); }

  /* ---------- вечерний разбор ---------- */
  function blank() { return { d: today(), step: 1, st: cur(), seq: '', bg: {}, task: false, w: '', h: [], f: '', g: '', i: -1, it: '', r: '', n: 0 }; }
  function begin(d, keep) { dr = d || blank(); if (!keep && dr.st !== cur()) { dr.st = cur(); dr.seq = ''; dr.task = false; } if (steps() === 4 && dr.step < 2) dr.step = 2; pageKey = ''; D.open(''); step(); }
  function edit() {
    var d = today(), x = closed(d);
    getItems([ekey(d)]).then(function (v) {
      var e = null; try { e = JSON.parse(v[ekey(d)] || 'null'); } catch (er) {}
      var b = Object.assign(blank(), e || {}, { d: d, step: 1, n: 0, st: x.s === 9 ? -1 : x.s, seq: x.q, task: x.t });
      LOG.forEach(function (y) { if (y.d === d && y.k === 'b') b.bg[y.s] = y.q; });
      begin(b, true);
    }).catch(function (e) { D.toast(e.message, true); });
  }
  function page(title, label, prog, html, foot) {
    D.prog(prog); D.title(label);
    var h = '<div class="rz-title">' + title + '</div>' + html + '<div class="rz-foot">' + foot + '</div>', key = title + label;
    if (key === pageKey) $('ar-body').innerHTML = h; else D.body(h); // та же страница – прокрутка остаётся на месте
    pageKey = key;
  }
  function steps() { return dr.st < 0 && !ST.bg.length ? 4 : 5; }
  function lab(n) { var k = steps() === 5 ? n : n - 1; return ['Разбор · ' + k + ' из ' + steps(), k / steps()]; }
  function counter(key, yes, no) {
    var q = key === 'cur' ? dr.seq : dr.bg[key] || '';
    var row = function (l, v) {
      var n = q.split(v).length - 1;
      return '<div class="rz-st"><span>' + esc(l) + '</span><span class="rz-pm"><button data-c="' + key + '" data-v="' + v + '" data-o="-" aria-label="' + esc(l) + ': меньше"' + (n ? '' : ' disabled') + '>–</button><b class="num">' + n + '</b><button data-c="' + key + '" data-v="' + v + '" data-o="+" aria-label="' + esc(l) + ': больше"' + (q.length < MAX_SEQ ? '' : ' disabled') + '>+</button></span></div>';
    };
    return '<div class="rz-box">' + row(yes, '1') + row(no, '0') + '</div>';
  }
  function chips(a, on, attr) { return '<div class="chips rz-ch">' + a.map(function (x, i) { return '<button class="chip' + (on(i, x) ? ' on' : '') + '" ' + attr + '="' + i + '">' + esc(x) + '</button>'; }).join('') + '</div>'; }
  function area(id, v, max, ph) { return '<textarea class="field rz-ta" id="' + id + '" maxlength="' + max + '" rows="3" placeholder="' + (ph || '') + '">' + esc(v) + '</textarea>'; }
  function bindText(id, k) { $(id).oninput = function () { dr[k] = this.value; saveDraft(); $('rz-hint').textContent = ''; }; }
  var HINT = '<div class="hint" id="rz-hint"></div>';
  function hint(t) { $('rz-hint').textContent = t; D.haptic('error'); }
  function go(n) { dr.step = n; step(); }
  function nav(n, label) { return HINT + '<div class="sheet-actions" style="margin-top:4px">' + (n > 2 || steps() === 5 ? '<button class="btn2" id="rz-back">Назад</button>' : '') + '<button class="save" id="rz-next">' + label + '</button></div>'; }
  function bindBack(n) { if ($('rz-back')) $('rz-back').onclick = function () { go(n); }; }

  function step() {
    saveDraft();
    var n = dr.step, l = lab(n), c = dr.st, had = closed(dr.d), keep = !!had && had.k === 'r', h = '', body = $('ar-body');
    if (n === 1) {
      if (c >= 0) {
        h += '<div class="rz-l">Сколько раз сегодня</div>' + counter('cur', STAGES[c].yes, STAGES[c].no);
        if (c === cur() && !taskDone(true)) h += '<div class="rz-l">Задание недели</div><div class="rz-box rz-pad">' + esc(task()) + '<div class="rz-2"><button data-t="1" class="' + (dr.task ? 'on' : '') + '">Сделал</button><button data-t="0" class="' + (dr.task ? '' : 'on') + '">Ещё нет</button></div></div>';
      }
      ST.bg.forEach(function (i) { h += '<div class="rz-l">' + esc(how(i)) + '</div>' + counter(i, STAGES[i].yes, STAGES[i].no); });
      page(c >= 0 ? esc(how(c)) : 'Как прошёл день', l[0], l[1], h, HINT + '<button class="ghost" id="rz-none">' + (keep ? 'Сохранить' : 'Негатива не было, закончить') + '</button><button class="save" id="rz-next">Разобрать случай</button>');
      each(body, '[data-c]', function (b) {
        b.onclick = function () {
          var k = b.getAttribute('data-c'), v = b.getAttribute('data-v'), q = k === 'cur' ? dr.seq : dr.bg[k] || '';
          if (b.getAttribute('data-o') === '+') q += v; else { var p = q.lastIndexOf(v); q = q.slice(0, p) + q.slice(p + 1); }
          if (k === 'cur') dr.seq = q; else dr.bg[k] = q;
          D.haptic('tap'); step();
        };
      });
      each(body, '[data-t]', function (b) { b.onclick = function () { dr.task = b.getAttribute('data-t') === '1'; D.haptic('tap'); step(); }; });
      $('rz-none').onclick = function () { finish(keep ? 'r' : 'c'); };
      $('rz-next').onclick = function () { go(2); };
    } else if (n === 2) {
      page('Что случилось', l[0], l[1], '<div class="rz-l">Что сказали или сделали, дословно</div>' + area('rz-w', dr.w, 700) + '<div class="rz-l">Что задело</div>' + chips(HURT, function (i) { return dr.h.indexOf(i) >= 0; }, 'data-h') +
        '<div id="rz-hs"' + (dr.h.indexOf(HURT.length - 1) >= 0 ? '' : ' hidden') + '><input class="field" id="rz-ht" maxlength="100" style="margin-top:10px;background:var(--card)" placeholder="Что именно" value="' + esc(dr.ht || '') + '"></div>', nav(n, 'Дальше'));
      bindText('rz-w', 'w'); bindText('rz-ht', 'ht'); bindBack(1);
      each(body, '[data-h]', function (b) {
        b.onclick = function () { var i = Number(b.getAttribute('data-h')), p = dr.h.indexOf(i); if (p >= 0) dr.h.splice(p, 1); else dr.h.push(i); b.classList.toggle('on', p < 0); $('rz-hs').hidden = dr.h.indexOf(HURT.length - 1) < 0; saveDraft(); D.haptic('tap'); };
      });
      $('rz-next').onclick = function () { if (!dr.w.trim()) { hint('Напишите, что произошло'); return; } go(3); };
    } else if (n === 3) {
      page('Факт и домысел', l[0], l[1], '<div class="rz-l">Что увидел бы посторонний</div>' + area('rz-f', dr.f, 500) + '<div class="rz-l">Что я додумал</div>' + area('rz-g', dr.g, 500), nav(n, 'Дальше'));
      bindText('rz-f', 'f'); bindText('rz-g', 'g'); bindBack(2);
      $('rz-next').onclick = function () { go(4); };
    } else if (n === 4) {
      var x = IFS[dr.i], own = dr.i === IFS.length - 1;
      page('План на завтра', l[0], l[1], '<div class="rz-l">Если</div>' + chips(IFS.map(function (y) { return y.n; }), function (i) { return i === dr.i; }, 'data-i') +
        (own ? '<input class="field" id="rz-it" maxlength="80" style="margin-top:10px;background:var(--card)" placeholder="Например: торопят с ответом" value="' + esc(dr.it) + '">' : '') +
        '<div class="rz-l">То скажу</div>' + area('rz-rp', dr.r, 160) + (x && x.p.length ? '<div class="rz-s">Готовые фразы</div>' + chips(x.p, function (i, p) { return p === dr.r; }, 'data-p') : ''), nav(n, 'Дальше'));
      bindText('rz-rp', 'r'); if (own) bindText('rz-it', 'it'); bindBack(3);
      each(body, '[data-i]', function (b) { b.onclick = function () { dr.i = Number(b.getAttribute('data-i')); D.haptic('tap'); step(); }; });
      each(body, '[data-p]', function (b) { b.onclick = function () { dr.r = x.p[Number(b.getAttribute('data-p'))]; D.haptic('tap'); step(); }; });
      $('rz-next').onclick = function () {
        if (dr.i < 0 || (own && !dr.it.trim())) { hint('Выберите, в какой ситуации'); return; }
        if (!dr.r.trim()) { hint('Напишите фразу'); return; }
        dr.n = 0; go(5);
      };
    } else {
      var t = '';
      for (var i = 0; i < 3; i++) t += '<i class="' + (i < dr.n ? 'on' : '') + '">' + OK + '</i>';
      page('', l[0], l[1], '<div class="rz-big"><p>Если ' + esc(ifText()) + ', то скажу:</p><h2>«' + esc(clean(dr.r)) + '»</h2><div class="rz-3">' + t + '</div></div>', nav(n, dr.n < 3 ? 'Сказал вслух' : 'Закончить'));
      bindBack(4);
      $('rz-next').onclick = function () { if (dr.n < 3) dr.n++; D.haptic('tap'); if (dr.n < 3) step(); else { step(); finish('r'); } };
    }
  }
  function ifText() { return dr.i === IFS.length - 1 ? dr.it.trim() : (IFS[dr.i] || { t: '' }).t; }
  function clean(s) { return s.trim().replace(/^«([^«»]*)»$/, '$1'); }

  function finish(kind) {
    if (busy) return; busy = true;
    var x = dr, d = x.d, had = closed(d), c = x.st, st = JSON.parse(JSON.stringify(ST));
    var log = LOG.filter(function (y) { return y.d !== d; });
    log.push({ d: d, s: c < 0 ? 9 : c, k: kind, t: !!x.task, q: x.seq });
    ST.bg.forEach(function (i) { if (x.bg[i]) log.push({ d: d, s: i, k: 'b', t: false, q: x.bg[i] }); });
    log.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    var ps = [];
    if (kind === 'r') {
      st.ph = { i: ifText(), r: clean(x.r), d: d };
      ps.push(setItem(ekey(d), JSON.stringify({ w: x.w.trim(), h: x.h, ht: x.ht || '', f: x.f.trim(), g: x.g.trim(), i: x.i, it: x.it.trim(), r: clean(x.r) })));
    } else if (had && had.k === 'r') { // день стал спокойным: старую запись не храним
      ps.push(delItem(ekey(d)));
      if (st.ph && st.ph.d === d) st.ph = null;
    }
    // Фоновый этап: набралось пять случаев – либо пройден, либо возвращается на неделю
    st.bg = st.bg.filter(function (i) {
      var q = log.filter(function (y) { return y.s === i; }).map(function (y) { return y.q; }).join('').slice(-OF);
      if (q.length < OF) return true;
      if (good(q) >= NEED) { if (st.done.indexOf(i) < 0) st.done.push(i); } else {
        if (!st.q.length) { st.start = addDays(today(), 1); st.ext = 0; }
        st.q.splice(1, 0, [i, EXT]);
      }
      return false;
    });
    Promise.all(ps).then(function () { return setItem('rz_l', pack(log)); }).then(function () { return setItem('rz_s', JSON.stringify(st)); }).then(function () {
      ver++; LOG = log; ST = st; dr = null; saveDraft(); busy = false; D.haptic('ok'); D.close();
    }).catch(function (e) { busy = false; D.toast(e.message, true); D.haptic('error'); });
  }

  /* ---------- проверка этапа ---------- */
  function saveState(st, then) {
    if (busy) return; busy = true;
    setItem('rz_s', JSON.stringify(st)).then(function () { busy = false; ver++; ST = st; D.haptic('ok'); then(); })
      .catch(function (e) { busy = false; D.toast(e.message, true); });
  }
  function check() {
    var c = cur(), q = seqOf(c, ST.start), k = good(q), few = q.length < OF, pass = !few && k >= NEED, move = pass || (few && ST.ext > 0);
    var old = ST.done.filter(function (i) { return i !== c; });
    var after = ST.q[1] ? ST.q[1][0] : -1, h = '<div class="rz-box rz-c"><div class="label">Последние ' + OF + ' случаев</div>' + five(q) + '<div class="rz-num num">' + (few ? 'Случаев: ' + q.length : k + ' из ' + OF) + '</div></div>';
    var sl = old.filter(function (i) { return chk.slip[i] === 1; }), nx = sl.length ? sl[0] : after;
    if (pass) h += '<p class="rz-p">Этап пройден.' + (nx >= 0 ? ' Следующий: ' + esc(how(nx)) + '.' : '') + '</p>';
    else if (move) h += '<p class="rz-p">Случаев набралось мало, поэтому идём дальше, а этот этап отмечается вечером вместе со следующим.</p>';
    else if (few) h += '<p class="rz-p">Случаев пока меньше ' + OF + '. Ещё неделя на этом этапе.</p>';
    else h += '<p class="rz-p">Ещё неделя на этом этапе. Что мешало чаще всего?</p><div style="margin-top:12px">' + chips(WHY, function (i, x) { return chk.why === x; }, 'data-w') + '</div>' +
      (chk.why === WHY[2] ? '<div class="rz-l">Новый приём</div><input class="field" id="rz-how" maxlength="60" style="background:var(--card)" value="' + esc(how(c)) + '">' : '');
    if (move && old.length) h += '<div class="rz-l">Прошлые этапы держатся?</div>' + old.map(function (i) {
      return '<div class="rz-box rz-pad" style="margin-bottom:8px">' + esc(how(i)) + '<div class="rz-2"><button data-k="' + i + '" data-v="0" class="' + (chk.slip[i] === 0 ? 'on' : '') + '">Держится</button><button data-k="' + i + '" data-v="1" class="' + (chk.slip[i] === 1 ? 'on' : '') + '">Срываюсь</button></div></div>';
    }).join('');
    page('Проверка', 'Этап ' + num(c) + ' · день ' + dayNo(), 1, h, HINT + '<button class="save" id="rz-next">' + (move ? (nx >= 0 ? 'Дальше' : 'Закончить план') : 'Продолжить этап ' + num(c)) + '</button>');
    var body = $('ar-body');
    each(body, '[data-w]', function (b) { b.onclick = function () { chk.why = WHY[Number(b.getAttribute('data-w'))]; D.haptic('tap'); check(); }; });
    each(body, '[data-k]', function (b) { b.onclick = function () { chk.slip[b.getAttribute('data-k')] = Number(b.getAttribute('data-v')); D.haptic('tap'); check(); }; });
    $('rz-next').onclick = function () {
      var st = JSON.parse(JSON.stringify(ST));
      if (!move) {
        if (!few && !chk.why) { hint('Выберите, что мешало'); return; }
        var nh = $('rz-how') && $('rz-how').value.trim();
        if ($('rz-how') && !nh) { hint('Напишите новый приём'); return; }
        if (nh && nh !== how(c)) st.how[c] = nh;
        // если проверку открыли позже срока, неделя считается с сегодняшнего дня
        while (diff(today(), st.start) + 1 >= st.q[0][1] + EXT * st.ext) st.ext++;
        saveState(st, D.close); return;
      }
      if (old.some(function (i) { return chk.slip[i] == null; })) { hint('Отметьте прошлые этапы'); return; }
      st.q.shift(); st.ext = 0;
      if (pass) { if (st.done.indexOf(c) < 0) st.done.push(c); } else if (st.bg.indexOf(c) < 0) st.bg.push(c);
      old.filter(function (i) { return chk.slip[i] === 1; }).reverse().forEach(function (i) { st.done.splice(st.done.indexOf(i), 1); st.q.unshift([i, EXT]); });
      st.start = closed(today()) ? addDays(today(), 1) : today();
      saveState(st, D.close);
    };
  }

  /* ---------- этап из плана ---------- */
  function info(i) {
    var x = STAGES[i], on = i === cur();
    pageKey = ''; D.open('');
    page(esc(how(i)), 'Этап ' + num(i), 0, '<div class="rz-box rz-pad"><div class="rz-if">' + esc(x.when) + '</div><div class="rz-t">' + esc(planOf(i)) + '</div>' + askHtml(i) + '</div><div class="rz-l">Задания</div><div class="rz-box rz-pad">' + x.tasks.map(function (t) { return '<div class="rz-tk">' + esc(t) + '</div>'; }).join('') + '</div>',
      on ? '<button class="save" id="rz-next">Закрыть</button>' : '<button class="save" id="rz-next">Заняться этим этапом сейчас</button>');
    $('rz-next').onclick = function () {
      if (on) { D.close(); return; }
      var st = JSON.parse(JSON.stringify(ST));
      st.q = st.q.filter(function (y) { return y[0] !== i; }); st.q.unshift([i, LEN]);
      st.done = st.done.filter(function (y) { return y !== i; }); st.bg = st.bg.filter(function (y) { return y !== i; });
      st.ext = 0; st.start = closed(today()) ? addDays(today(), 1) : today();
      saveState(st, D.close);
    };
  }

  /* ---------- все записи ---------- */
  function all(sure) {
    var ds = LOG.filter(function (x) { return x.k === 'r'; }).map(function (x) { return x.d; }).reverse().slice(0, 60);
    getItems(ds.map(ekey)).then(function (v) {
      var cnt = {}, list = '';
      ds.forEach(function (d) {
        var e = null; try { e = JSON.parse(v[ekey(d)] || 'null'); } catch (er) {} if (!e) return;
        var own = e.i === IFS.length - 1, t = own ? e.it : (IFS[e.i] || { t: '' }).t, nm = own ? 'Своё' : (IFS[e.i] || { n: '' }).n;
        cnt[nm] = (cnt[nm] || 0) + 1;
        var hs = (e.h || []).map(function (i) { return i === HURT.length - 1 ? e.ht || 'Своё' : HURT[i]; }).join(', ');
        list += '<div class="rz-box rz-pad rz-e"><div class="rz-h"><span>' + dateRu(d) + '</span><button class="rz-link" data-del="' + d + '">' + (sure === d ? 'Точно удалить?' : 'Удалить') + '</button></div><div class="rz-t">' + esc(e.w) + '</div>' +
          [['Задело', hs], ['Факт', e.f], ['Додумал', e.g]].map(function (r) { return r[1] ? '<p><span>' + r[0] + ':</span> ' + esc(r[1]) + '</p>' : ''; }).join('') + '<p><span>Если ' + esc(t) + ':</span> «' + esc(e.r) + '»</p></div>';
      });
      var ks = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; });
      page('Все записи', 'Разбор', 0, list ? '<div class="rz-l">Что повторяется</div><div class="rz-box">' + ks.map(function (k) { return '<div class="rz-st"><span>' + esc(k) + '</span><b class="num">' + cnt[k] + '</b></div>'; }).join('') + '</div><div class="rz-l">По дням</div>' + list : '<div class="empty">Записей пока нет</div>', '');
      each($('ar-body'), '[data-del]', function (b) {
        b.onclick = function () {
          var d = b.getAttribute('data-del');
          if (sure !== d) { all(d); return; }
          var log = LOG.map(function (x) { return x.d === d && x.k === 'r' ? { d: d, s: x.s, k: 'c', t: x.t, q: x.q } : x; }), st = JSON.parse(JSON.stringify(ST));
          if (st.ph && st.ph.d === d) st.ph = null;
          delItem(ekey(d)).then(function () { return setItem('rz_l', pack(log)); }).then(function () { return setItem('rz_s', JSON.stringify(st)); }).then(function () { ver++; LOG = log; ST = st; all(0); }).catch(function (e) { D.toast(e.message, true); });
        };
      });
    }).catch(function (e) { D.close(); D.toast(e.message, true); });
  }

  // Подпись кнопки в меню «Доп»
  function menuText() {
    if (!ready) return '';
    if (checkDue()) return 'Проверка этапа ' + num(cur());
    if (late() && !closed(today())) return 'Сегодня ещё не разобран';
    return cur() >= 0 ? 'Этап ' + num(cur()) + ': ' + how(cur()) : 'Все этапы пройдены';
  }
  function open() { err = ''; render(); return load().then(render); }
  window.RZ = { init: function (deps) { D = deps; }, load: load, open: open, render: render, menuText: menuText };
})();
