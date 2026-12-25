/* «Моя библиотека»: книжная полка из фотографий книг. Подключается из index.html: BK.init(deps), затем BK.open().
   Картинки своих 38 книг – файлы books/NNc.webp (обложка), NNs.webp (корешок), shelf.webp (все корешки одной лентой).
   Данные – CloudStorage Telegram: bk_s – порядок, обложкой вперёд, статусы; добавленная книга – bk_m_<id> (описание)
   и куски картинок bk_d_<id>_s0…, bk_d_<id>_c0… (JPEG base64, не больше 4000 знаков в ключе). */
(function () {
  'use strict';
  var D = null, ready = false, loading = null, err = '', mem = {}, els = {}, query = '', DIR = 'books/', SW = 1893, SH = 420, PART = 4000;
  // номер, название, автор, высота относительно самой высокой, ширина/высота обложки, ширина/высота корешка, место в ленте, ширина в ленте, цвет
  var OWN = [
    [1,"Невидимки","Чак Паланик",0.88,0.642,0.128,0,54,"#b07355"],
    [2,"1984","Джордж Оруэлл",0.97,0.652,0.1,56,42,"#2e2c27"],
    [3,"Шантарам. Том 2","Грегори Дэвид Робертс",0.9,0.642,0.107,100,45,"#7a653b"],
    [4,"Стрелок","Стивен Кинг",0.94,0.647,0.133,147,56,"#746464"],
    [5,"Заводной апельсин","Энтони Бёрджесс",0.88,0.641,0.106,205,44,"#876952"],
    [6,"Слушай песню ветра. Пинбол 1973","Харуки Мураками",0.93,0.643,0.065,251,27,"#8c8783"],
    [7,"Шантарам. Том 1","Грегори Дэвид Робертс",0.9,0.641,0.136,280,57,"#6d5a3b"],
    [8,"О происхождении видов","Чарлз Дарвин",0.88,0.64,0.087,339,37,"#694b19"],
    [9,"Дэнс, дэнс, дэнс","Харуки Мураками",0.93,0.639,0.133,378,56,"#c1bcb9"],
    [10,"Извлечение троих","Стивен Кинг",0.94,0.645,0.134,436,56,"#737072"],
    [11,"Грозовой перевал","Эмили Бронте",0.88,0.635,0.188,494,79,"#868064"],
    [12,"Фундаментальные законы человеческой глупости","Карло Чиполла",0.86,0.757,0.083,575,35,"#af986a"],
    [13,"Мемуары гейши","Артур Голден",0.88,0.638,0.163,612,69,"#ba8e74"],
    [14,"Возлюби ближнего своего","Эрих Мария Ремарк",0.88,0.631,0.136,683,57,"#c28054"],
    [15,"Жизнь и удивительные приключения Робинзона Крузо","Даниель Дефо",0.96,0.631,0.072,742,30,"#856949"],
    [16,"Убийство командора. Книга 1. Возникновение замысла","Харуки Мураками",0.93,0.637,0.098,774,41,"#afaaa7"],
    [17,"Мы","Евгений Замятин",0.96,0.647,0.05,817,21,"#232222"],
    [18,"Скотный двор","Джордж Оруэлл",0.97,0.634,0.09,840,38,"#433f3a"],
    [19,"Скорбь Сатаны","Мария Корелли",0.97,0.632,0.149,880,63,"#667094"],
    [20,"Убийства по алфавиту","Агата Кристи",0.9,0.689,0.078,945,33,"#4e4d51"],
    [21,"Мир, полный демонов","Карл Саган",0.92,0.692,0.206,980,86,"#282533"],
    [22,"Мусульмане в советском Петрограде – Ленинграде (1917–1991)","Ренат Беккин",1.0,0.662,0.02,1068,8,"#7d6754"],
    [23,"Этнографические записки о нижегородских татарах. Портрет глазами современников","",1.0,0.676,0.047,1078,20,"#536a37"],
    [24,"Очерки по истории Казанского ханства","Михаил Худяков",0.96,0.652,0.087,1100,36,"#6f554a"],
    [25,"Бесы","Фёдор Достоевский",0.95,0.627,0.169,1138,71,"#6b4a31"],
    [26,"Тайные учения от каббалы до масонского символизма","Мэнли П. Холл",0.94,0.679,0.165,1211,69,"#b9b295"],
    [27,"Дюна","Фрэнк Герберт",0.88,0.634,0.177,1282,75,"#856c41"],
    [28,"Атлант расправил плечи","Айн Рэнд",0.97,0.643,0.235,1359,99,"#0c597a"],
    [29,"Политический ислам: в поисках «земного рая»","В. С. Полосин",0.97,0.738,0.085,1460,36,"#282a24"],
    [30,"На 100 лет вперёд","Роман Кржнарик",0.96,0.669,0.102,1498,43,"#9e9a94"],
    [31,"Вий","Николай Гоголь",0.87,0.623,0.077,1543,33,"#554c34"],
    [32,"Великий Гэтсби","Фрэнсис Скотт Фицджеральд",0.88,0.633,0.112,1578,47,"#82817c"],
    [33,"Дары волхвов","О. Генри",0.88,0.636,0.155,1627,65,"#866a43"],
    [34,"На Западном фронте без перемен","Эрих Мария Ремарк",0.88,0.647,0.076,1694,32,"#a56f38"],
    [35,"Возвращение в дивный новый мир","Олдос Хаксли",0.88,0.642,0.053,1728,22,"#9b6a34"],
    [36,"О дивный новый мир","Олдос Хаксли",0.88,0.63,0.095,1752,40,"#b99462"],
    [37,"Зов Ктулху","Говард Филлипс Лавкрафт",0.88,0.632,0.089,1794,37,"#292b23"],
    [38,"Чёрный монах","Антон Чехов",0.88,0.623,0.138,1833,58,"#917e6a"]
  ];
  var ORDER = [7, 3, 25, 18, 19, 31, 20, 4, 10, 17, 11, 14, 34, 32, 33, 38, 13, 5, 1, 27, 36, 35, 9, 6, 16, 8, 28, 2, 37, 21, 15, 24, 22, 23, 29, 30, 12, 26];
  var FACE = [31, 27, 9, 15, 24];
  var BOOKS = {}, ST = null;
  OWN.forEach(function (b) { BOOKS[b[0]] = { id: b[0], t: b[1], a: b[2], h: b[3], c: b[4], s: b[5], x: b[6], w: b[7], col: b[8] }; });
  var STAT = ['Хочу прочитать', 'Читаю', 'Прочитано'];
  function def() { return { o: ORDER.slice(), f: FACE.slice(), p: {} }; }
  ST = def();

  function $(id) { return document.getElementById(id); }
  function el(cls, tag) { var e = document.createElement(tag || 'div'); if (cls) e.className = cls; return e; }
  function ic(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + p + '"/></svg>'; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function words(n) { var a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? 'книга' : a > 1 && a < 5 && (b < 12 || b > 14) ? 'книги' : 'книг'); }
  function stat(id) { var v = ST.p[id]; return v === 0 || v === 1 ? v : 2; }
  function isFace(b) { return ST.f.indexOf(b.id) >= 0 && !!(b.x !== undefined || b.ci); }
  function coverUrl(b) { return b.x !== undefined ? DIR + pad(b.id) + 'c.webp' : b.ci; }
  function spineUrl(b) { return b.x !== undefined ? DIR + pad(b.id) + 's.webp' : b.si; }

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
      c.getItems(keys, function (e, v) { if (e) rej(new Error('Не удалось прочитать полку из Telegram')); else res(v || {}); });
    });
  }
  function setItem(k, v) {
    return new Promise(function (res, rej) {
      var c = cloud();
      if (!c) { try { if (D.demo) mem[k] = v; else localStorage.setItem(k, v); res(); } catch (e) { rej(new Error('На телефоне нет места для полки')); } return; }
      c.setItem(k, v, function (e) { if (e) rej(new Error('Не удалось сохранить полку в Telegram')); else res(); });
    });
  }
  function delItems(keys) {
    return new Promise(function (res) {
      var c = cloud();
      if (!keys.length) { res(); return; }
      if (!c) { keys.forEach(function (k) { if (D.demo) delete mem[k]; else try { localStorage.removeItem(k); } catch (e) {} }); res(); return; }
      c.removeItems(keys, function () { res(); });
    });
  }
  function dkeys(id, kind, n) { var a = []; for (var i = 0; i < n; i++) a.push('bk_d_' + id + '_' + kind + i); return a; }
  // Описание книги приходит из хранилища: пропускаем только ожидаемые типы и границы
  function readMeta(id, raw) {
    var m; try { m = JSON.parse(raw); } catch (e) { return null; }
    if (!m || typeof m.t !== 'string' || !(m.s > 0.005 && m.s < 1.5) || !(m.ns > 0 && m.ns < 20) || !(m.nc >= 0 && m.nc < 20)) return null;
    return { id: id, t: m.t, a: String(m.a || ''), h: 0.93, c: m.c > 0.2 && m.c < 2 ? m.c : 0.65, s: m.s, col: /^#[0-9a-f]{6}$/.test(m.col) ? m.col : '#6b5a45', ns: m.ns, nc: m.nc };
  }
  function normal(v) {
    var s = def(), seen = {}, o;
    try { o = JSON.parse(v || 'null'); } catch (e) { o = null; }
    if (o && Array.isArray(o.o)) {
      s.o = o.o.filter(function (i) { var ok = (BOOKS[i] && BOOKS[i].x !== undefined) || /^u[0-9a-z]+$/.test(i); if (!ok || seen[i]) return false; seen[i] = 1; return true; });
      ORDER.forEach(function (i) { if (!seen[i]) s.o.push(i); });
      s.f = Array.isArray(o.f) ? o.f : [];
      s.p = o.p && typeof o.p === 'object' ? o.p : {};
    }
    return s;
  }
  function load() {
    if (ready) return Promise.resolve();
    if (loading) return loading;
    loading = getItems(['bk_s']).then(function (v) {
      var s = normal(v.bk_s), users = s.o.filter(function (i) { return typeof i === 'string'; });
      return getItems(users.map(function (i) { return 'bk_m_' + i; })).then(function (m) {
        var chain = Promise.resolve();
        users.forEach(function (i) {
          var b = readMeta(i, m['bk_m_' + i]); if (!b) return;
          chain = chain.then(function () { return getItems(dkeys(i, 's', b.ns).concat(dkeys(i, 'c', b.nc))); }).then(function (d) {
            var join = function (k, n) { return dkeys(i, k, n).map(function (x) { return d[x] || ''; }).join(''); };
            var a = join('s', b.ns), c = join('c', b.nc), re = /^[A-Za-z0-9+\/=]+$/;
            if (!re.test(a)) return;
            b.si = 'data:image/jpeg;base64,' + a; if (re.test(c)) b.ci = 'data:image/jpeg;base64,' + c;
            BOOKS[i] = b;
          });
        });
        return chain.then(function () { ST = s; ready = true; err = ''; });
      });
    }).catch(function (e) { err = e.message; }).then(function () { loading = null; });
    return loading;
  }
  // Пока полка не прочитана, не пишем: иначе исходный порядок затёр бы сохранённый
  function save() {
    if (!ready) return Promise.reject(new Error('Полка ещё не загружена'));
    return setItem('bk_s', JSON.stringify(ST));
  }
  function saveQuiet() { save().catch(function (e) { D.toast(e.message, true); }); }
  function list() { return ST.o.filter(function (i) { return BOOKS[i]; }); }

  /* ---------- раскладка ---------- */
  // Строка набирается, пока помещается; ряд ставится по центру доски
  function layout(ids, width, H) {
    var rows = [], cur = null, G = 1;
    ids.forEach(function (id) {
      var b = BOOKS[id], h = Math.round(H * b.h), f = isFace(b), w = Math.max(6, Math.round(h * (f ? b.c : b.s)));
      if (!cur || cur.w + w > width) { cur = { w: 0, it: [] }; rows.push(cur); }
      cur.it.push({ id: id, x: cur.w, w: w, h: h, f: f }); cur.w += w + G;
    });
    rows.forEach(function (r) { var d = Math.round((width - r.w) / 2); r.it.forEach(function (i) { i.x += d; }); });
    return rows;
  }
  function paint(e, b, it) {
    e.style.width = it.w + 'px'; e.style.height = it.h + 'px';
    e.classList.toggle('face', it.f); e.classList.toggle('now', stat(b.id) === 1);
    if (it.f) { e.style.backgroundImage = 'url("' + coverUrl(b) + '")'; e.style.backgroundSize = '100% 100%'; e.style.backgroundPosition = '0 0'; }
    else if (b.x !== undefined) {
      var k = it.w / b.w;
      e.style.backgroundImage = 'url("' + DIR + 'shelf.webp")'; e.style.backgroundSize = (SW * k) + 'px ' + it.h + 'px'; e.style.backgroundPosition = (-b.x * k) + 'px 0';
    } else { e.style.backgroundImage = 'url("' + b.si + '")'; e.style.backgroundSize = '100% 100%'; e.style.backgroundPosition = '0 0'; }
    e.style.backgroundColor = b.col;
  }
  var rowsNow = [], P = { side: 14, top: 16, gap: 22 };
  function geom() {
    var w = $('view-bk').clientWidth || 390, H = Math.round(Math.min(168, Math.max(132, w * 0.4)));
    return { w: w, H: H, step: H + P.gap + 24 };
  }
  function arrange() {
    var box = $('lib-sh'); if (!box) return;
    var g = geom(), ids = list(), q = query.trim().toLowerCase().replace(/ё/g, 'е'), first = null;
    rowsNow = layout(ids, g.w - P.side * 2, g.H);
    var n = Math.max(rowsNow.length + 1, Math.ceil(((window.innerHeight || 800) - 90) / g.step));
    box.style.height = (P.top + n * g.step + 20) + 'px';
    var boards = box.querySelectorAll('.lib-board');
    for (var i = boards.length; i < n; i++) box.appendChild(el('lib-board'));
    Array.prototype.forEach.call(box.querySelectorAll('.lib-board'), function (e, i) { if (i >= n) e.remove(); else e.style.top = (P.top + g.H + i * g.step) + 'px'; });
    Object.keys(els).forEach(function (id) { if (!BOOKS[id] || ST.o.map(String).indexOf(id) < 0) { els[id].remove(); delete els[id]; } });
    rowsNow.forEach(function (r, ri) {
      r.it.forEach(function (it) {
        var b = BOOKS[it.id], e = els[it.id];
        if (!e) {
          e = els[it.id] = el('lib-b', 'button'); e.setAttribute('data-id', it.id);
          e.setAttribute('aria-label', b.t + (b.a ? ', ' + b.a : '')); box.appendChild(e);
        }
        paint(e, b, it);
        it.y = P.top + ri * g.step + g.H - it.h; it.x += P.side;
        e.style.transform = 'translate(' + it.x + 'px,' + it.y + 'px)';
        var hit = !q || (b.t + ' ' + b.a).toLowerCase().replace(/ё/g, 'е').indexOf(q) >= 0;
        e.classList.toggle('dim', !hit); if (q && hit && !first) first = e;
      });
    });
    var read = ids.filter(function (i) { return stat(i) === 2; }).length;
    $('lib-n').textContent = words(ids.length) + (read < ids.length ? ', прочитано ' + read : '');
    return first;
  }

  function open() {
    var v = $('lib-main');
    if (!v.firstChild) {
      v.innerHTML = '<div class="lib-top"><div class="lib-bar"><button class="lib-i" id="lib-back" aria-label="Назад">' + ic('M15 6l-6 6 6 6') + '</button>' +
        '<div><h2 class="lib-h">Моя библиотека</h2><div class="lib-n num" id="lib-n"></div></div>' +
        '<button class="lib-i" id="lib-find" aria-label="Найти книгу">' + ic('M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M16 16l4 4') + '</button>' +
        '<button class="lib-i main" id="lib-add" aria-label="Добавить книгу">' + ic('M12 5v14M5 12h14') + '</button></div>' +
        '<input class="lib-q" id="lib-q" type="search" placeholder="Название или автор" autocomplete="off" enterkeyhint="search" hidden></div>' +
        '<div id="lib-err"></div><div class="lib-sh" id="lib-sh"></div>';
      $('lib-back').addEventListener('click', function () { D.exit(); });
      $('lib-find').addEventListener('click', function () {
        var q = $('lib-q'), on = q.hidden; q.hidden = !on; $('lib-find').classList.toggle('on', on);
        if (on) q.focus(); else { q.value = query = ''; arrange(); }
      });
      $('lib-q').addEventListener('input', function () { query = this.value; toBook(arrange()); });
      $('lib-q').addEventListener('keydown', function (e) { if (e.key === 'Enter') this.blur(); });
      $('lib-add').addEventListener('click', function () { if (ready) addStart(); else D.toast('Полка ещё загружается', true); });
      bindShelf($('lib-sh'));
      window.addEventListener('resize', function () { if (!$('view-bk').hidden) arrange(); });
    }
    arrange(); showErr();
    return load().then(function () { arrange(); showErr(); });
  }
  function toBook(e) {
    if (!e) return;
    var r = e.getBoundingClientRect(), top = 130, h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    if (r.top < top || r.bottom > h - 30) window.scrollBy({ top: r.top - top - 10, behavior: 'smooth' });
  }
  function showErr() {
    var b = $('lib-err'); b.className = err ? 'lib-err' : ''; b.textContent = err;
    if (err) { var r = el('', 'button'); r.textContent = 'Повторить'; r.addEventListener('click', open); b.appendChild(r); }
  }

  /* ---------- перестановка: долгое нажатие поднимает книгу ---------- */
  function bindShelf(box) {
    var id = null, timer = 0, sx = 0, sy = 0, dx = 0, dy = 0, px = 0, py = 0, ghost = null, raf = 0, justDragged = 0, pid = null;
    function clear() { clearTimeout(timer); timer = 0; }
    function lift() {
      timer = 0; if (!ready) return;
      var e = els[id], r = e.getBoundingClientRect();
      ghost = e.cloneNode(true); ghost.classList.add('lift'); ghost.style.transform = 'none';
      dx = sx - r.left; dy = sy - r.top; document.body.appendChild(ghost); e.classList.add('gone');
      D.haptic('tap'); move(); tick();
    }
    function move() { ghost.style.left = (px - dx) + 'px'; ghost.style.top = (py - dy - 10) + 'px'; }
    // Место вставки: ближайший ряд по высоте, затем первая книга, центр которой правее пальца
    function place() {
      var r = box.getBoundingClientRect(), g = geom(), mx = px - dx + ghost.offsetWidth / 2 - r.left, my = py - r.top;
      var ri = Math.max(0, Math.min(rowsNow.length - 1, Math.floor((my - P.top) / g.step))), row = rowsNow[ri]; if (!row) return;
      var rest = ST.o.filter(function (i) { return String(i) !== String(id); }), items = row.it.filter(function (i) { return String(i.id) !== String(id); });
      var before = null, i;
      for (i = 0; i < items.length; i++) if (mx < items[i].x + items[i].w / 2) { before = items[i].id; break; }
      var at = before !== null ? rest.indexOf(before) : items.length ? rest.indexOf(items[items.length - 1].id) + 1 : ST.o.map(String).indexOf(String(id));
      if (my > P.top + rowsNow.length * g.step) at = rest.length;
      var real = BOOKS[id].id, next = rest.slice(); next.splice(at, 0, real);
      if (next.join() !== ST.o.join()) { ST.o = next; arrange(); els[id].classList.add('gone'); }
    }
    function tick() {
      if (!ghost) return;
      var h = window.innerHeight, v = py < 120 ? -(120 - py) / 9 : py > h - 90 ? (py - h + 90) / 7 : 0;
      if (v) window.scrollBy(0, v);
      place(); raf = requestAnimationFrame(tick);
    }
    function drop() {
      clear(); if (!ghost) return;
      cancelAnimationFrame(raf); ghost.remove(); ghost = null; if (els[id]) els[id].classList.remove('gone');
      justDragged = Date.now(); D.haptic('tap'); saveQuiet();
    }
    box.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('.lib-b'); if (!b || ghost || !e.isPrimary) return;
      id = b.getAttribute('data-id'); pid = e.pointerId; sx = px = e.clientX; sy = py = e.clientY; clear(); timer = setTimeout(lift, 380);
    });
    window.addEventListener('pointermove', function (e) {
      if (e.pointerId !== pid) return;
      px = e.clientX; py = e.clientY;
      if (ghost) move(); else if (timer && Math.abs(px - sx) + Math.abs(py - sy) > 10) clear();
    });
    window.addEventListener('pointerup', function (e) { if (e.pointerId === pid) drop(); });
    window.addEventListener('pointercancel', function (e) { if (e.pointerId === pid) drop(); });
    box.addEventListener('touchmove', function (e) { if (ghost && e.cancelable) e.preventDefault(); }, { passive: false });
    box.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.lib-b'); if (!b || Date.now() - justDragged < 400) return;
      viewer(BOOKS[b.getAttribute('data-id')], b);
    });
  }

  /* ---------- окно ---------- */
  var ov = null, onBack = null;
  function overlay(cls, back) {
    if (ov) ov.remove();
    ov = el('lib-ov ' + (cls || '')); onBack = back || shut; document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    var x = el('lib-x', 'button'); x.innerHTML = ic('M6 6l12 12M18 6L6 18'); x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', function () { onBack(); }); ov.appendChild(x);
    var o = ov; requestAnimationFrame(function () { requestAnimationFrame(function () { o.classList.add('show'); }); });
    return ov;
  }
  function shut() {
    if (!ov) return;
    var o = ov; ov = null; onBack = null; document.body.style.overflow = ''; o.classList.remove('show'); o.style.pointerEvents = 'none';
    setTimeout(function () { o.remove(); }, 280);
  }
  // «Назад» Telegram: true – закрыли своё окно, раздел остаётся
  function back() { if (!ov) return false; onBack(); return true; }

  /* ---------- книга в объёме ---------- */
  function box3d(stage, b, H) {
    var W = Math.round(H * b.c), T = Math.max(5, Math.round(H * b.s)), k = el('lib-bk'), I = 2;
    k.style.width = W + 'px'; k.style.height = H + 'px'; k.style.margin = (-H / 2) + 'px 0 0 ' + (-W / 2) + 'px';
    function face(cls, w, h, tr, bg) {
      var f = el(cls, 'i'); f.style.cssText = 'width:' + w + 'px;height:' + h + 'px;left:' + ((W - w) / 2) + 'px;top:' + ((H - h) / 2) + 'px;transform:' + tr;
      if (bg) f.style.backgroundImage = 'url("' + bg + '")'; k.appendChild(f); return f;
    }
    var fr = face('fr', W, H, 'translateZ(' + T / 2 + 'px)', coverUrl(b)); fr.style.backgroundColor = b.col; if (!coverUrl(b)) fr.textContent = b.t;
    face('bc', W, H, 'rotateY(180deg) translateZ(' + T / 2 + 'px)').style.backgroundColor = b.col;
    face('sp', T, H, 'rotateY(-90deg) translateZ(' + W / 2 + 'px)', spineUrl(b)).style.backgroundColor = b.col;
    face('pg', T, H - I * 2, 'rotateY(90deg) translateZ(' + (W / 2 - I) + 'px)');
    face('pt', W - I * 2, T, 'rotateX(90deg) translateZ(' + (H / 2 - I) + 'px)');
    face('pt', W - I * 2, T, 'rotateX(-90deg) translateZ(' + (H / 2 - I) + 'px)');
    stage.appendChild(k); return k;
  }
  function pose(k, p) { k.style.transform = 'translate3d(' + p.x + 'px,' + p.y + 'px,0) scale(' + p.s + ') rotateX(' + p.rx + 'deg) rotateY(' + p.ry + 'deg)'; }
  // from – элемент на полке: книга вылетает с его места и туда же возвращается
  function stage3d(o, b, from) {
    var st = el('lib-3d'); o.insertBefore(st, o.querySelector('.lib-card'));
    var r = st.getBoundingClientRect(), H = Math.min(r.height - 96, (r.width - 90) / Math.max(b.c, 0.6), 420), k = box3d(st, b, Math.max(140, H)), hh = Math.max(140, H);
    var rest = { x: 0, y: 14, s: 1, rx: -4, ry: 30 }, cur = Object.assign({}, rest);
    function origin() {
      if (!from || !from.isConnected) return null;
      var q = from.getBoundingClientRect();
      return { x: q.left + q.width / 2 - (r.left + r.width / 2), y: q.top + q.height / 2 - (r.top + r.height / 2), s: q.height / hh, rx: 0, ry: from.classList.contains('face') ? 0 : 90 };
    }
    var a = origin(); pose(k, a || { x: 0, y: 40, s: 0.8, rx: 0, ry: 60 }); k.getBoundingClientRect(); if (a) from.classList.add('gone');
    requestAnimationFrame(function () { k.classList.add('go'); pose(k, rest); });
    var on = null, vy = 0, lx = 0, ly = 0, raf = 0;
    st.addEventListener('pointerdown', function (e) { if (on !== null) return; on = e.pointerId; lx = e.clientX; ly = e.clientY; vy = 0; cancelAnimationFrame(raf); k.classList.remove('go'); try { st.setPointerCapture(on); } catch (x) {} });
    st.addEventListener('pointermove', function (e) {
      if (e.pointerId !== on) return;
      vy = (e.clientX - lx) * 0.55; cur.ry += vy; cur.rx = Math.max(-28, Math.min(28, cur.rx - (e.clientY - ly) * 0.25)); lx = e.clientX; ly = e.clientY; pose(k, cur);
    });
    function end(e) { if (e.pointerId !== on) return; on = null; (function spin() { if (on !== null || Math.abs(vy) < 0.05) return; vy *= 0.94; cur.ry += vy; pose(k, cur); raf = requestAnimationFrame(spin); })(); }
    st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
    return { home: function () {
      cancelAnimationFrame(raf); var h = origin(); if (!h) return;
      h.ry += Math.round((cur.ry - h.ry) / 360) * 360; k.classList.add('go'); pose(k, h);
      setTimeout(function () { from.classList.remove('gone'); }, 260);
    } };
  }
  function seg(val, set) {
    var s = el('lib-seg');
    STAT.forEach(function (t, i) {
      var b = el(i === val ? 'on' : '', 'button'); b.textContent = t; b.setAttribute('aria-pressed', String(i === val));
      b.addEventListener('click', function () { Array.prototype.forEach.call(s.children, function (c, j) { c.classList.toggle('on', j === i); c.setAttribute('aria-pressed', String(j === i)); }); set(i); });
      s.appendChild(b);
    });
    return s;
  }
  function btn(cls, text, fn) { var b = el(cls, 'button'); b.textContent = text; b.addEventListener('click', fn); return b; }
  function viewer(b, from) {
    var s3, o = overlay('view', function () { s3.home(); shut(); }), c = el('lib-card'), h = el('', 'h3'), p = el('', 'p');
    h.textContent = b.t; p.textContent = b.a; c.appendChild(h); if (b.a) c.appendChild(p);
    c.appendChild(seg(stat(b.id), function (i) { if (!ready) return; if (i === 2) delete ST.p[b.id]; else ST.p[b.id] = i; D.haptic('tap'); arrange(); saveQuiet(); }));
    var row = el('lib-row');
    if (coverUrl(b)) {
      var fb = btn('soft', '', function () {
        if (!ready) return;
        var i = ST.f.indexOf(b.id); if (i < 0) ST.f.push(b.id); else ST.f.splice(i, 1);
        name(); D.haptic('tap'); arrange(); saveQuiet();
      }), name = function () { fb.textContent = isFace(b) ? 'Поставить корешком' : 'Поставить обложкой'; };
      name(); row.appendChild(fb);
    }
    if (b.x === undefined) {
      row.appendChild(btn('soft', 'Изменить', function () { form(b); }));
      var sure = false, rm = btn('soft', 'Убрать', function () {
        if (!sure) { sure = true; rm.textContent = 'Точно убрать?'; return; }
        var was = ST.o.slice(); ST.o = ST.o.filter(function (i) { return i !== b.id; });
        save().then(function () {
          delete ST.p[b.id]; ST.f = ST.f.filter(function (i) { return i !== b.id; }); delete BOOKS[b.id]; arrange(); shut();
          return delItems(['bk_m_' + b.id].concat(dkeys(b.id, 's', b.ns), dkeys(b.id, 'c', b.nc)));
        }).catch(function (e) { ST.o = was; D.toast(e.message, true); });
      });
      row.appendChild(rm);
    }
    if (row.firstChild) c.appendChild(row);
    o.appendChild(c); s3 = stage3d(o, b, from);
  }

  /* ---------- новая книга: снимок, углы, выравнивание ---------- */
  function addStart() { shot('spine', {}); }
  function pick(cb) {
    var i = el('', 'input'); i.type = 'file'; i.accept = 'image/*'; i.style.display = 'none'; document.body.appendChild(i);
    i.addEventListener('change', function () {
      var f = i.files && i.files[0]; i.remove(); if (!f) return;
      var u = URL.createObjectURL(f), im = new Image();
      im.onload = function () {
        var k = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)), c = el('', 'canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); cb(c);
      };
      im.onerror = function () { URL.revokeObjectURL(u); D.toast('Не удалось открыть снимок', true); };
      im.src = u;
    });
    i.click();
  }
  // Экран снимка: сначала предложение снять, потом четыре угла поверх фото
  function shot(kind, nb) {
    var spine = kind === 'spine', o = overlay(''), cap = el('lib-cap'); o.appendChild(cap);
    cap.textContent = spine ? 'Сначала корешок' : 'Теперь обложка';
    var area = el('lib-crop'), two = el('lib-two'); o.appendChild(area); o.appendChild(two);
    var hint = el('', 'p'); hint.style.cssText = 'position:absolute;left:32px;right:32px;top:50%;transform:translateY(-50%);margin:0;text-align:center;font-size:16px;line-height:1.5;color:#D9D3BD';
    hint.textContent = spine ? 'Снимите книгу корешком к себе, целиком в кадре.' : 'Снимите лицевую сторону той же книги. Держите её сзади, чтобы пальцы не закрывали край.'; area.appendChild(hint);
    if (!spine) two.appendChild(btn('', 'Без обложки', function () { form(null, nb); }));
    two.appendChild(btn('y', 'Сфотографировать', function () { pick(function (c) { if (ov === o) crop(c); }); }));
    function crop(src) {
      area.innerHTML = ''; two.innerHTML = ''; cap.textContent = 'Поставьте точки на углы ' + (spine ? 'корешка' : 'обложки');
      var R = area.getBoundingClientRect(), k = Math.min((R.width - 24) / src.width, R.height / src.height), w = src.width * k, h = src.height * k, x0 = (R.width - w) / 2, y0 = (R.height - h) / 2;
      src.style.cssText = 'left:' + x0 + 'px;top:' + y0 + 'px;width:' + w + 'px;height:' + h + 'px'; area.appendChild(src);
      var fw = spine ? 0.13 : 0.32, q = [[0.5 - fw, 0.14], [0.5 + fw, 0.14], [0.5 + fw, 0.86], [0.5 - fw, 0.86]].map(function (p) { return [p[0] * src.width, p[1] * src.height]; });
      var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), pl = document.createElementNS(ns, 'polygon');
      svg.setAttribute('style', 'left:0;top:0;width:100%;height:100%'); pl.setAttribute('fill', 'rgba(243,226,179,.12)'); pl.setAttribute('stroke', '#F3E2B3'); pl.setAttribute('stroke-width', '2'); svg.appendChild(pl); area.appendChild(svg);
      var lp = el('lib-loupe', 'canvas'); lp.width = lp.height = 224; lp.hidden = true;
      var hs = q.map(function (p, i) {
        var e = el('lib-hd'), dx = 0, dy = 0; area.appendChild(e);
        e.addEventListener('pointerdown', function (v) { e.setPointerCapture(v.pointerId); dx = q[i][0] * k + x0 + R.left - v.clientX; dy = q[i][1] * k + y0 + R.top - v.clientY; lp.hidden = false; draw(i); });
        e.addEventListener('pointermove', function (v) {
          if (!e.hasPointerCapture(v.pointerId)) return;
          q[i] = [Math.max(0, Math.min(src.width, (v.clientX + dx - R.left - x0) / k)), Math.max(0, Math.min(src.height, (v.clientY + dy - R.top - y0) / k))]; draw(i);
        });
        ['pointerup', 'pointercancel'].forEach(function (t) { e.addEventListener(t, function () { lp.hidden = true; }); });
        return e;
      });
      area.appendChild(lp);
      function draw(i) {
        pl.setAttribute('points', q.map(function (p) { return (p[0] * k + x0) + ',' + (p[1] * k + y0); }).join(' '));
        hs.forEach(function (e, j) { e.style.left = (q[j][0] * k + x0) + 'px'; e.style.top = (q[j][1] * k + y0) + 'px'; });
        if (i === undefined) return;
        // лупа в верхнем углу с противоположной от пальца стороны
        var g = lp.getContext('2d'), z = 40 / k; g.fillStyle = '#14100D'; g.fillRect(0, 0, 224, 224); g.drawImage(src, q[i][0] - z / 2, q[i][1] - z / 2, z, z, 0, 0, 224, 224);
        g.strokeStyle = '#C4573F'; g.lineWidth = 3; g.beginPath(); g.moveTo(112, 92); g.lineTo(112, 132); g.moveTo(92, 112); g.lineTo(132, 112); g.stroke();
        var left = q[i][0] * k + x0 > R.width / 2; lp.style.left = left ? '14px' : (R.width - 126) + 'px'; lp.style.top = '8px';
      }
      draw();
      two.appendChild(btn('', 'Переснять', function () { pick(function (c) { if (ov === o) crop(c); }); }));
      two.appendChild(btn('y', 'Готово', function () {
        var r = warp(src, q, 520); if (!r) { D.toast('Углы пересеклись, поправьте точки', true); return; }
        var pic = pack(r, spine ? 12000 : 24000);
        if (spine) { nb.s = +(r.width / r.height).toFixed(3); nb.si = pic; nb.col = mean(r); shot('cover', nb); }
        else { nb.c = +(r.width / r.height).toFixed(3); nb.ci = pic; form(null, nb); }
      }));
    }
  }
  function len(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  // Выпрямление четырёхугольника: проективное преобразование из прямоугольника w×h в точки q
  function warp(src, q, h) {
    var s = 0; for (var i = 0; i < 4; i++) { var a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4]; if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0) s++; }
    if (s !== 4) return null;
    var hh = (len(q[0], q[3]) + len(q[1], q[2])) / 2, ww = (len(q[0], q[1]) + len(q[3], q[2])) / 2, w = Math.round(h * ww / hh);
    if (w < 4 || w > h * 1.5) return null;
    var dx1 = q[1][0] - q[2][0], dx2 = q[3][0] - q[2][0], dx3 = q[0][0] - q[1][0] + q[2][0] - q[3][0], dy1 = q[1][1] - q[2][1], dy2 = q[3][1] - q[2][1], dy3 = q[0][1] - q[1][1] + q[2][1] - q[3][1];
    var d = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / d, m = (dx1 * dy3 - dx3 * dy1) / d;
    var A = q[1][0] - q[0][0] + g * q[1][0], B = q[3][0] - q[0][0] + m * q[3][0], C = q[1][1] - q[0][1] + g * q[1][1], E = q[3][1] - q[0][1] + m * q[3][1];
    var S = src.getContext('2d').getImageData(0, 0, src.width, src.height).data, out = el('', 'canvas'); out.width = w; out.height = h;
    var ctx = out.getContext('2d'), im = ctx.createImageData(w, h), O = im.data, hist = new Uint32Array(256), n = 0, sub = [0.25, 0.75];
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++, n += 4) {
      var r = 0, gg = 0, bb = 0;
      for (var j = 0; j < 4; j++) {
        var u = (x + sub[j & 1]) / w, v = (y + sub[j >> 1]) / h, z = g * u + m * v + 1;
        var X = Math.max(0, Math.min(src.width - 1, Math.round((A * u + B * v + q[0][0]) / z))), Y = Math.max(0, Math.min(src.height - 1, Math.round((C * u + E * v + q[0][1]) / z))), t = (Y * src.width + X) * 4;
        r += S[t]; gg += S[t + 1]; bb += S[t + 2];
      }
      O[n] = r / 4; O[n + 1] = gg / 4; O[n + 2] = bb / 4; O[n + 3] = 255; hist[Math.max(O[n], O[n + 1], O[n + 2])]++;
    }
    // тёмный снимок осветляем так, чтобы самые светлые 3 % дошли до 235, но не больше чем в 1,6 раза
    var need = w * h * 0.03, lv = 255; while (lv > 1 && need > 0) need -= hist[lv--];
    var kf = Math.max(1, Math.min(1.6, 235 / lv)); if (kf > 1.02) for (n = 0; n < O.length; n++) if ((n & 3) !== 3) O[n] = O[n] * kf;
    ctx.putImageData(im, 0, 0); return out;
  }
  function mean(c) {
    var t = el('', 'canvas'); t.width = t.height = 1; var g = t.getContext('2d'); g.drawImage(c, 0, 0, 1, 1); var p = g.getImageData(0, 0, 1, 1).data;
    return '#' + [p[0], p[1], p[2]].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }
  // JPEG, который влезает в отведённое число знаков: сначала снижаем качество, потом размер
  function pack(c, max) {
    for (var k = 1; k > 0.3; k *= 0.82) {
      var t = el('', 'canvas'); t.width = Math.max(1, Math.round(c.width * k)); t.height = Math.round(c.height * k); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
      for (var q = 0.82; q > 0.5; q -= 0.1) { var u = t.toDataURL('image/jpeg', q); if (u.length - 23 <= max) return u; }
    }
    return u;
  }
  function form(b, nb) {
    var edit = !!b, x = b || nb, o = overlay('view'), c = el('lib-card'), t = el('f', 'input'), a = el('f', 'input'), st = edit ? stat(b.id) : 2;
    if (!edit) { x.c = x.c || 0.65; x.t = ''; x.a = ''; }
    t.placeholder = 'Название'; a.placeholder = 'Автор'; t.maxLength = 160; a.maxLength = 80; t.value = x.t; a.value = x.a; t.setAttribute('aria-label', 'Название'); a.setAttribute('aria-label', 'Автор');
    var h = el('', 'h3'); h.textContent = edit ? 'Описание книги' : 'Новая книга'; c.appendChild(h); c.appendChild(t); c.appendChild(a);
    c.appendChild(seg(st, function (i) { st = i; }));
    var go = btn('lib-go', edit ? 'Сохранить' : 'Поставить на полку', function () {
      var tt = t.value.trim(); if (!tt) { D.toast('Напишите название', true); t.focus(); return; }
      go.disabled = true;
      (edit ? change(b, tt, a.value.trim()) : create(nb, tt, a.value.trim())).then(function (id) {
        if (st === 2) delete ST.p[id]; else ST.p[id] = st;
        return save().then(function () { shut(); D.haptic('success'); arrange(); els[id].setAttribute('aria-label', tt); if (!edit) setTimeout(function () { toBook(els[id]); }, 60); });
      }).catch(function (e) { go.disabled = false; D.toast(e.message, true); });
    });
    c.appendChild(go); o.appendChild(c); stage3d(o, x, null);
  }
  function meta(b) { return JSON.stringify({ t: b.t, a: b.a, s: b.s, c: b.c, col: b.col, ns: b.ns, nc: b.nc }); }
  function change(b, t, a) {
    var n = Object.assign({}, b, { t: t, a: a });
    return setItem('bk_m_' + b.id, meta(n)).then(function () { b.t = t; b.a = a; return b.id; });
  }
  // Сначала картинки, потом описание, последней – запись в порядок полки (её делает form): оборванное сохранение не оставит битую книгу
  function create(nb, t, a) {
    if (nb.id && BOOKS[nb.id]) return change(BOOKS[nb.id], t, a);
    var id = 'u' + Date.now().toString(36), cut = function (u) { return u ? u.slice(u.indexOf(',') + 1).match(new RegExp('.{1,' + PART + '}', 'g')) : []; };
    var s = cut(nb.si), c = cut(nb.ci), b = { id: id, t: t, a: a, h: 0.93, c: nb.c, s: nb.s, col: nb.col, si: nb.si, ci: nb.ci, ns: s.length, nc: c.length };
    var ks = dkeys(id, 's', s.length).concat(dkeys(id, 'c', c.length)), vs = s.concat(c), chain = Promise.resolve();
    ks.forEach(function (k, i) { chain = chain.then(function () { return setItem(k, vs[i]); }); });
    return chain.then(function () { return setItem('bk_m_' + id, meta(b)); }).then(function () { nb.id = id; BOOKS[id] = b; ST.o.push(id); return id; },
      function (e) { return delItems(ks).then(function () { throw e; }); });
  }

  /* ---------- карточка меню «Доп» ---------- */
  function menu(art, sub) {
    var w = art.clientWidth || 358, H = 100, row = layout(list(), 4000, H)[0], x = 0;
    art.innerHTML = '';
    if (row) {
      var x0 = row.it[0].x, tot = 0, n = 0; while (n < row.it.length && tot + row.it[n].w < w - 28) { tot += row.it[n].w + 1; n++; }
      x = (w - tot) / 2 - x0;
      row.it.slice(0, n).forEach(function (it) { var e = el('lib-b', 'span'); paint(e, BOOKS[it.id], it); e.style.transform = 'translate(' + (it.x + x) + 'px,' + (110 - it.h) + 'px)'; art.appendChild(e); });
    }
    var bd = el('lib-board'); bd.style.top = '110px'; art.appendChild(bd);
    var now = list().filter(function (i) { return stat(i) === 1; });
    sub.textContent = now.length ? 'Читаю: ' + BOOKS[now[0]].t : words(list().length) + ' на полке';
  }
  window.BK = { init: function (deps) { D = deps; }, load: load, open: open, back: back, menu: menu };
})();
