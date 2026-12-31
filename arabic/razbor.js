/* Разбор дня: цель на 100 дней, свободные записи, одна отметка за день, разбор записи по желанию.
   Данные – в облачном хранилище Telegram (CloudStorage) этого бота:
   rz_g – цель и пройденные цели; rz_dГГ – журнал дней за год (ГГММДД + отметка + число частей записей);
   rz_n_ГГММДД_N – записи дня, JSON-массив [{k, h, x, f, r}] (ключ, время, текст, факт и домысел, «в следующий раз скажу»).
   Несохранённый текст – в localStorage rz_txt и rz_ed.
   Прежний формат (rz_s, rz_l, rz_e_*) один раз переносится в новый и остаётся нетронутым.
   Подключается из index.html: RZ.init(deps), затем RZ.open(). */
(function () {
  'use strict';
  var D = null, G = null, DAYS = {}, NOTES = {}, ready = false, err = '', busy = false, mem = {}, ver = 0, shown = 15, ed = null, moreBusy = false;
  var GOAL = 100, PART = 4000, PARTS = 9; // предел значения в CloudStorage – 4096 символов
  var FIRST = 'Перестать показывать внутреннего себя чужим';
  // Отметка дня: y – получилось, n – сорвался, c – случая не было, 0 – не отмечено
  var MARKS = [['y', 'Держал при себе'], ['n', 'Показал лишнее'], ['c', 'Случая не было']];
  var PHRASES = ['Давай без этого, я серьёзно', 'Я вижу это иначе', 'Я закончу мысль', 'Уточню и отвечу до пятницы'];
  var WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  function ic(p, w) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 3) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + p + '"/></svg>'; }
  var OK = ic('M5 12.5l4.5 4.5L19 7.5'), PEN = ic('M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z', 2);

  function $(id) { return document.getElementById(id); }
  function each(el, sel, f) { Array.prototype.forEach.call(el.querySelectorAll(sel), f); }
  function esc(s) { return D.esc(s); }
  function plural(n, a, b, c) { var x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : (x >= 2 && x <= 4 && (y < 12 || y > 14) ? b : c); }
  // День – по Москве и до 4 утра: запись после полуночи относится к прошедшему дню
  function today() { return new Date(Date.now() - 3600000).toISOString().slice(0, 10); }
  function msk() { return new Date(Date.now() + 3 * 3600000).toISOString().slice(11, 16); }
  function late() { var t = msk(); return t >= '21:30' || t < '04:00'; }
  function addDays(ymd, n) { var d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function dateRu(ymd) {
    if (ymd === today()) return 'Сегодня'; if (ymd === addDays(today(), -1)) return 'Вчера';
    var o = { day: 'numeric', month: 'long', timeZone: 'UTC' }; if (ymd.slice(0, 4) !== today().slice(0, 4)) o.year = 'numeric';
    return new Date(ymd + 'T00:00:00Z').toLocaleDateString('ru-RU', o).replace(/ г\.$/, '');
  }
  function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }

  /* ---------- хранилище ---------- */
  function cloud() {
    var tg = window.Telegram && window.Telegram.WebApp;
    return (!D.demo && tg && tg.CloudStorage && tg.isVersionAtLeast && tg.isVersionAtLeast('6.9')) ? tg.CloudStorage : null;
  }
  function getItems(keys) {
    return new Promise(function (res, rej) {
      var c = cloud(), o = {};
      if (!keys.length) { res(o); return; }
      if (!c) { keys.forEach(function (k) { o[k] = D.demo ? mem[k] || '' : lsGet(k); }); res(o); return; }
      c.getItems(keys, function (e, v) { if (e) rej(new Error('Не удалось прочитать записи из Telegram')); else res(v || {}); });
    });
  }
  function setItem(k, v) {
    return new Promise(function (res, rej) {
      var c = cloud(), fail = function () { rej(new Error('Не удалось сохранить, попробуйте ещё раз')); };
      if (!c) { if (D.demo) mem[k] = v; else try { localStorage.setItem(k, v); } catch (e) { fail(); return; } res(); return; }
      c.setItem(k, v, function (e) { if (e) fail(); else res(); });
    });
  }
  function ymd6(d) { return d.replace(/-/g, '').slice(2); }
  function nkey(d, i) { return 'rz_n_' + ymd6(d) + '_' + i; }
  function years() { var a = [], y = Number(today().slice(0, 4)); for (var i = 2026; i <= y; i++) a.push('rz_d' + String(i).slice(2)); return a; }
  function packYear(days, yy) {
    return Object.keys(days).filter(function (d) { return d.slice(2, 4) === yy; }).sort().map(function (d) { return ymd6(d) + days[d].m + days[d].p; }).join(',');
  }
  function unpack(s, into) {
    String(s || '').split(',').forEach(function (x) {
      var m = /^(\d\d)(\d\d)(\d\d)([ync0])(\d)$/.exec(x);
      if (m) into['20' + m[1] + '-' + m[2] + '-' + m[3]] = { m: m[4], p: Number(m[5]) };
    });
    return into;
  }
  function parse(s, def) { try { return JSON.parse(s) || def; } catch (e) { return def; } }
  // Записи дня по частям: каждая часть помещается в одно значение хранилища
  function split(list) {
    var parts = [], cur = [];
    list.forEach(function (n) {
      if (JSON.stringify([n]).length > PART) throw new Error('Запись слишком длинная, разделите её на две');
      if (cur.length && JSON.stringify(cur.concat(n)).length > PART) { parts.push(cur); cur = []; }
      cur.push(n);
    });
    if (cur.length) parts.push(cur);
    if (parts.length > PARTS) throw new Error('На сегодня записей слишком много');
    return parts;
  }
  function readDays(ds) {
    var keys = [];
    ds = ds.filter(function (d) { return !NOTES[d]; });
    ds.forEach(function (d) { for (var i = 1; i <= DAYS[d].p; i++) keys.push(nkey(d, i)); });
    return getItems(keys).then(function (v) {
      ds.forEach(function (d) { var a = []; for (var i = 1; i <= DAYS[d].p; i++) a = a.concat(parse(v[nkey(d, i)], [])); NOTES[d] = a; });
    });
  }
  // Сначала записи, потом журнал: если связь оборвётся, журнал не сошлётся на несохранённое
  function saveDay(d, mark, list) {
    var parts, days = Object.assign({}, DAYS), yy = d.slice(2, 4);
    try { parts = split(list); } catch (e) { return Promise.reject(e); }
    if (mark === '0' && !parts.length) delete days[d]; else days[d] = { m: mark, p: parts.length };
    return Promise.all(parts.map(function (p, i) { return setItem(nkey(d, i + 1), JSON.stringify(p)); }))
      .then(function () { return setItem('rz_d' + yy, packYear(days, yy)); })
      .then(function () {
        ver++; DAYS = days; NOTES[d] = list;
        if (d === today() && days[d] && D.closed) D.closed(d); // сервер не напоминает о дне, в котором уже есть запись
      });
  }

  /* ---------- перенос прежнего формата ---------- */
  function migrate() {
    return getItems(['rz_s', 'rz_l']).then(function (v) {
      var old = String(v.rz_l || '').split(',').map(function (x) { var m = /^(\d\d)(\d\d)(\d\d)\d([rc])[01][01]*$/.exec(x); return m && { d: '20' + m[1] + '-' + m[2] + '-' + m[3], k: m[4] }; }).filter(Boolean);
      var ek = function (d) { return 'rz_e_' + d.replace(/-/g, ''); };
      var rs = old.filter(function (x) { return x.k === 'r'; }).map(function (x) { return ek(x.d); });
      return getItems(rs).then(function (es) {
        var hurt = ['Не услышали', 'Обесценили', 'Сравнили', 'Тон', 'При других', 'Своё'], days = {}, ps = [];
        old.forEach(function (x) {
          var e = x.k === 'r' ? parse(es[ek(x.d)], null) : null, list = [];
          if (e && e.w) {
            var hs = (e.h || []).map(function (i) { return i === 5 ? e.ht || hurt[5] : hurt[i]; }).join(', ');
            list = [{ k: 'm' + ymd6(x.d), h: '', x: e.w, f: [hs && 'Задело: ' + hs, e.f && 'Факт: ' + e.f, e.g && 'Додумал: ' + e.g].filter(Boolean).join('\n'), r: e.r || '' }];
          }
          var parts = split(list);
          parts.forEach(function (p, i) { ps.push(setItem(nkey(x.d, i + 1), JSON.stringify(p))); });
          days[x.d] = { m: x.k === 'c' ? 'c' : '0', p: parts.length };
        });
        var g = { v: 2, t: FIRST, s: old.length ? old[0].d : today(), past: [] };
        // Незаконченный прежний разбор: текст остаётся в поле ввода
        var dr = parse(lsGet('rz_now'), null); if (dr && dr.w && !lsGet('rz_txt')) lsSet('rz_txt', dr.w);
        return Promise.all(ps).then(function () { return Promise.all(years().map(function (k) { return setItem(k, packYear(days, k.slice(4))); })); })
          .then(function () { return setItem('rz_g', JSON.stringify(g)); }).then(function () { lsSet('rz_now', ''); ver++; G = g; DAYS = days; });
      });
    });
  }
  var loading = null;
  function load() {
    if (loading) return loading;
    var at = ver;
    loading = getItems(['rz_g'].concat(years())).then(function (v) {
      if (!v.rz_g) return migrate();
      if (at !== ver) return; // пока читали, уже сохранили новое
      var g = parse(v.rz_g, null); if (!g || g.v !== 2) throw new Error('Не удалось прочитать цель');
      var days = {}; years().forEach(function (k) { unpack(v[k], days); });
      G = g; DAYS = days; NOTES = {};
    }).then(function () { return readDays(withNotes().slice(0, shown)); })
      .then(function () { ready = true; err = ''; }).catch(function (e) { err = e.message; }).then(function () { loading = null; });
    return loading;
  }

  /* ---------- экран раздела ---------- */
  function withNotes() { return Object.keys(DAYS).filter(function (d) { return DAYS[d].p; }).sort().reverse(); }
  function count() { return Object.keys(DAYS).filter(function (d) { return d >= G.s; }).length; }
  function markOf(d) { return DAYS[d] ? DAYS[d].m : '0'; }
  function weekHtml() {
    var t = today(), w = (new Date(t + 'T00:00:00Z').getUTCDay() + 6) % 7, h = '';
    for (var i = 0; i < 7; i++) {
      var d = addDays(t, i - w), on = !!DAYS[d];
      h += '<span class="' + (on ? 'y' : '') + (i === w ? ' t' : i > w ? ' f' : '') + '"' + (on ? ' aria-label="' + WD[i] + ': есть запись"' : '') + '>' + WD[i] + '<i>' + (on ? OK : '') + '</i></span>';
    }
    return '<div class="rz-w">' + h + '</div>';
  }
  function text(s) { return esc(s).replace(/\n/g, '<br>'); }
  function noteHtml(d, n) {
    var done = n.f || n.r;
    return '<div class="rz-e"><small><span>' + dateRu(d) + (n.h ? ', ' + esc(n.h) : '') + '</span><button class="rz-link" data-n="' + d + '|' + esc(n.k) + '">' + (done ? 'Изменить' : 'Разобрать') + '</button></small><p>' + text(n.x) + '</p>' +
      (n.f ? '<p class="g">' + text(n.f) + '</p>' : '') + (n.r ? '<p class="g">В следующий раз: «' + esc(n.r) + '»</p>' : '') + '</div>';
  }
  function render() {
    var box = $('rz-main'); if (!box) return;
    if (!ready) {
      box.innerHTML = '<div class="card"><div class="empty">' + (err ? esc(err) : 'Загружаю записи…') + '</div>' + (err ? '<button class="ghost" id="rz-retry">Повторить</button>' : '') + '</div>';
      if (err) $('rz-retry').onclick = open; return;
    }
    var n = Math.min(count(), GOAL), full = n >= GOAL, t = today(), m = markOf(t), any = !!DAYS[t], ds = withNotes(), list = '';
    ds.slice(0, shown).forEach(function (d) { (NOTES[d] || []).slice().reverse().forEach(function (x) { list += noteHtml(d, x); }); });
    box.innerHTML = '<div class="card rz-goal"><div class="rz-gh"><span>Цель ' + (G.past.length + 1) + '</span><button id="rz-pen" aria-label="Изменить цель">' + PEN + '</button></div><div class="rz-gt">' + esc(G.t) + '</div>' +
      '<div class="rz-gn num"><b>' + n + '</b> из ' + GOAL + ' дней</div><div class="track"><div class="fill" style="transform:scaleX(' + n / GOAL + ')"></div></div>' +
      (full ? '<button class="save" id="rz-new">Выбрать следующую цель</button>' : '') + '</div>' +
      '<div class="card">' + weekHtml() + '<textarea class="rz-in" id="rz-in" rows="' + (any ? 2 : 4) + '" maxlength="3000" placeholder="' + (NOTES[t] && NOTES[t].length ? 'Ещё мысль' : 'О чём думаю сегодня') + '">' + esc(lsGet('rz_txt')) + '</textarea><div class="hint" id="rz-hint"></div><button class="save" id="rz-add">Записать</button></div>' +
      '<div class="card"><h2 class="h">Сегодня с чужими</h2><div class="rz-m">' + MARKS.map(function (x) { return '<button data-m="' + x[0] + '" class="' + (m === x[0] ? 'on' : '') + '" aria-pressed="' + (m === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
      (list ? '<div class="card"><h2 class="h" style="margin-bottom:8px">Записи</h2>' + list + (ds.length > shown ? '<button class="ghost" id="rz-more">Показать ещё</button>' : '') + '</div>' : '');
    var ta = $('rz-in');
    var grow = function () { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
    ta.oninput = function () { lsSet('rz_txt', ta.value); $('rz-hint').textContent = ''; grow(); };
    if (ta.value) grow();
    $('rz-add').onclick = add;
    $('rz-pen').onclick = function () { goalForm(false); };
    if (full) $('rz-new').onclick = function () { goalForm(true); };
    each(box, '[data-m]', function (b) { b.onclick = function () { setMark(b.getAttribute('data-m')); }; });
    each(box, '[data-n]', function (b) { b.onclick = function () { var a = b.getAttribute('data-n').split('|'); noteForm(a[0], a[1]); }; });
    if ($('rz-more')) $('rz-more').onclick = function () {
      if (moreBusy) return; moreBusy = true;
      readDays(ds.slice(0, shown + 15)).then(function () { shown += 15; moreBusy = false; render(); }).catch(function (e) { moreBusy = false; D.toast(e.message, true); });
    };
  }
  function run(p, then) {
    if (busy) return; busy = true;
    p().then(function () { busy = false; D.haptic('ok'); then(); }).catch(function (e) { busy = false; D.haptic('error'); D.toast(e.message, true); });
  }
  function dayNotes(d) { return DAYS[d] && DAYS[d].p && !NOTES[d] ? readDays([d]).then(function () { return NOTES[d]; }) : Promise.resolve(NOTES[d] || []); }
  function add() {
    var x = $('rz-in').value.trim(), d = today();
    if (!x) { $('rz-hint').textContent = 'Напишите хотя бы строку'; D.haptic('error'); return; }
    run(function () { return dayNotes(d).then(function (l) { return saveDay(d, markOf(d), l.concat({ k: Date.now().toString(36), h: msk(), x: x, f: '', r: '' })); }); },
      function () { if (lsGet('rz_txt').trim() === x) lsSet('rz_txt', ''); render(); });
  }
  // Повторное нажатие снимает отметку
  function setMark(m) {
    var d = today(), v = markOf(d) === m ? '0' : m;
    run(function () { return dayNotes(d).then(function (l) { return saveDay(d, v, l); }); }, render);
  }

  /* ---------- окна ---------- */
  function page(title, label, html, foot) {
    D.prog(0); D.open(label);
    D.body('<div class="rz-title">' + title + '</div>' + html + '<div class="hint" id="rz-eh"></div><div class="rz-foot">' + foot + '</div>');
  }
  function area(id, v, max, rows) { return '<textarea class="field rz-ta" id="' + id + '" maxlength="' + max + '" rows="' + rows + '">' + esc(v) + '</textarea>'; }
  function noteForm(d, k) {
    var n = (NOTES[d] || []).filter(function (x) { return x.k === k; })[0]; if (!n) return;
    var dr = parse(lsGet('rz_ed'), null), sure = false;
    ed = dr && dr.d === d && dr.k === k ? dr : { d: d, k: k, x: n.x, f: n.f, r: n.r };
    page('Разобрать запись', dateRu(d) + (n.h ? ', ' + n.h : ''), area('rz-x', ed.x, 3000, 3) + '<div class="rz-l">Что тут факт, а что я додумал</div>' + area('rz-f', ed.f, 600, 3) +
      '<div class="rz-l">В следующий раз скажу</div>' + area('rz-r', ed.r, 160, 2) + '<div class="chips rz-ch">' + PHRASES.map(function (p, i) { return '<button class="chip" data-p="' + i + '">' + p + '</button>'; }).join('') + '</div>',
      '<button class="save" id="rz-ok">Сохранить</button><button class="rz-link rz-del" id="rz-del">Удалить запись</button>');
    var body = $('ar-body');
    var mark = function () { each(body, '[data-p]', function (b) { b.classList.toggle('on', PHRASES[Number(b.getAttribute('data-p'))] === ed.r); }); };
    var keep = function () { lsSet('rz_ed', JSON.stringify(ed)); $('rz-eh').textContent = ''; mark(); };
    [['rz-x', 'x'], ['rz-f', 'f'], ['rz-r', 'r']].forEach(function (a) { $(a[0]).oninput = function () { ed[a[1]] = this.value; keep(); }; });
    each(body, '[data-p]', function (b) { b.onclick = function () { ed.r = PHRASES[Number(b.getAttribute('data-p'))]; $('rz-r').value = ed.r; D.haptic('tap'); keep(); }; });
    mark();
    var put = function (fn) { run(function () { return saveDay(d, markOf(d), fn(NOTES[d])); }, function () { lsSet('rz_ed', ''); D.close(); }); };
    $('rz-ok').onclick = function () {
      if (!ed.x.trim()) { $('rz-eh').textContent = 'Запись пустая. Чтобы убрать её, нажмите «Удалить запись»'; return; }
      put(function (l) { return l.map(function (x) { return x.k === k ? { k: k, h: x.h, x: ed.x.trim(), f: ed.f.trim(), r: ed.r.trim().replace(/^«([^«»]*)»$/, '$1') } : x; }); });
    };
    $('rz-del').onclick = function () {
      if (!sure) { sure = true; this.textContent = 'Точно удалить?'; return; }
      put(function (l) { return l.filter(function (x) { return x.k !== k; }); });
    };
  }
  function goalForm(next) {
    page(next ? 'Следующая цель' : 'Цель', next ? 'Пройдено ' + GOAL + ' дней' : 'Цель ' + (G.past.length + 1), area('rz-g', next ? '' : G.t, 120, 3), '<button class="save" id="rz-ok">' + (next ? 'Начать' : 'Сохранить') + '</button>');
    $('rz-ok').onclick = function () {
      var t = $('rz-g').value.trim().replace(/\s+/g, ' ');
      if (!t) { $('rz-eh').textContent = 'Напишите цель'; return; }
      var g = parse(JSON.stringify(G), {});
      // день, засчитанный прошлой цели, второй раз не считается
      if (next) { g.past.push({ t: G.t, s: G.s, e: today() }); g.s = DAYS[today()] ? addDays(today(), 1) : today(); }
      g.t = t;
      run(function () { return setItem('rz_g', JSON.stringify(g)).then(function () { ver++; G = g; }); }, D.close);
    };
  }

  // Подпись кнопки в меню «Доп»
  function menuText() {
    if (!ready) return '';
    if (late() && !DAYS[today()]) return 'Сегодня ещё нет записи';
    var n = Math.min(count(), GOAL); return n + ' ' + plural(n, 'день', 'дня', 'дней') + ' из ' + GOAL;
  }
  function open() { err = ''; render(); return load().then(function () { var a = document.activeElement; if (!(a && a.id === 'rz-in')) render(); }); }
  window.RZ = { init: function (deps) { D = deps; }, load: load, open: open, render: render, menuText: menuText };
})();
