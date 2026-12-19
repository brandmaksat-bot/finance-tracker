/* Подборка продуктов: корзина, запуск сборщика на домашнем Mac, итог по магазинам.
   Корзина – в облачном хранилище Telegram (ключ gr_b), последний итог – в localStorage (gr:last).
   Связь с Mac – канал ntfy (TOPIC): трекер шлёт {t:'run'}, сборщик отвечает {t:'ack'|'store'|'done'|'err'}.
   Итог сборщик кладёт по адресу из сообщения done (поле url). Подключается из index.html: GROC.init(deps). */
(function () {
  'use strict';
  var NTFY = 'https://ntfy.sh/';
  var TOPIC = 'gr-c7f3a91e5d2b48e6a0f4';
  var ACK_WAIT = 30000, RUN_WAIT = 15 * 60000, POLL = 3000;
  var STORES = ['Пятёрочка', 'Магнит', 'Чижик', 'Лента', 'Ашан', 'Ozon Fresh'];
  var ADDR = 'Казань, ул. Чистопольская, 55';
  var GROUPS = ['Овощи и фрукты', 'Молочное и яйца', 'Крупы, мука, макароны', 'Прочее'];
  var DEF = [
    [0, 'Картофель', 3, 'кг'], [0, 'Капуста белокочанная', 1.5, 'кг'], [0, 'Лук репчатый', 1, 'кг'], [0, 'Морковь', 1, 'кг'],
    [0, 'Помидоры', 1, 'кг'], [0, 'Огурцы', 1, 'кг'], [0, 'Апельсины', 1, 'кг'], [0, 'Яблоки', 1, 'кг'], [0, 'Лимоны', 0.5, 'кг'],
    [1, 'Молоко 3,2%', 2, 'уп'], [1, 'Творог 9%', 2, 'уп'], [1, 'Масло сливочное 82%', 2, 'уп'], [1, 'Яйца куриные, 10 шт', 2, 'уп'],
    [2, 'Рис', 1, 'уп'], [2, 'Гречка', 1, 'уп'], [2, 'Булгур', 1, 'уп'], [2, 'Перловка', 1, 'уп'], [2, 'Манка', 1, 'уп'],
    [2, 'Мука пшеничная, 2 кг', 1, 'уп'], [2, 'Макароны, ~450 г', 3, 'уп'],
    [3, 'Сельдь, 200–250 г', 1, 'уп'], [3, 'Хлеб бородинский', 2, 'шт'], [3, 'Чай Richard чёрный листовой, 100 г', 1, 'уп'],
    [3, 'Горошек консервированный', 1, 'шт'], [3, 'Кукуруза консервированная', 1, 'шт'], [3, 'Фасоль консервированная', 1, 'шт']
  ];
  var D = null, B = null, OFF = {}, LAST = null, RUN = null, page = 'home', cur = 0, el = null, mem = {}, loadP = null;

  /* ---------- хранилище ---------- */
  function cloud() {
    var tg = window.Telegram && window.Telegram.WebApp;
    return (!D.demo && tg && tg.CloudStorage && tg.isVersionAtLeast && tg.isVersionAtLeast('6.9')) ? tg.CloudStorage : null;
  }
  function getItem(k) {
    return new Promise(function (res) {
      var c = cloud();
      if (!c) { if (D.demo) res(mem[k] || ''); else { try { res(localStorage.getItem('gr:' + k) || ''); } catch (e) { res(''); } } return; }
      c.getItem(k, function (err, v) { res(err ? '' : (v || '')); });
    });
  }
  function setItem(k, v) {
    return new Promise(function (res, rej) {
      var c = cloud();
      if (!c) { if (D.demo) mem[k] = v; else { try { localStorage.setItem('gr:' + k, v); } catch (e) {} } res(); return; }
      c.setItem(k, v, function (err) { if (err) rej(new Error('Не удалось сохранить корзину в Telegram')); else res(); });
    });
  }
  function load() {
    if (loadP) return loadP;
    loadP = Promise.all([getItem('gr_b'), getItem('gr_off')]).then(function (v) {
      try { B = JSON.parse(v[0]); } catch (e) { B = null; }
      if (!Array.isArray(B) || !B.length) B = DEF.map(function (x) { return { g: x[0], n: x[1], q: x[2], u: x[3] }; });
      try { OFF = JSON.parse(v[1]) || {}; } catch (e) { OFF = {}; }
      if (!D.demo) { try { LAST = JSON.parse(localStorage.getItem('gr:last') || 'null'); } catch (e) { LAST = null; } }
    });
    return loadP;
  }
  function saveBasket() { return setItem('gr_b', JSON.stringify(B)).catch(function (e) { D.toast(e.message, true); }); }

  /* ---------- форматирование ---------- */
  function esc(s) { return D.esc(s == null ? '' : s); }
  function rub(n) { return Math.round(n).toLocaleString('ru-RU').replace(/\u00a0|\s/g, '\u00a0') + '\u00a0₽'; }
  function qtxt(it) { return String(it.q).replace('.', ',') + '\u00a0' + it.u; }
  var MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  function when(iso) { var d = new Date(iso); return d.getDate() + '\u00a0' + MON[d.getMonth()] + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function hm(ms) { var d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  var I = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.2-6.5a1 1 0 0 0 0-1.7L9.5 4.6A1 1 0 0 0 8 5.5z"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    mac: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/></svg>'
  };

  /* ---------- итог: сравнение ---------- */
  // Недостающую позицию для рейтинга добавляем по средней цене у остальных магазинов,
  // иначе магазин без части корзины выглядел бы дешевле, чем есть.
  function rank(R) {
    var ok = R.stores.filter(function (s) { return s.ok; });
    var avg = {};
    ok.forEach(function (s) { s.items.forEach(function (it) { if (!it.miss && it.sum > 0) { (avg[it.n] = avg[it.n] || []).push(it.sum); } }); });
    Object.keys(avg).forEach(function (k) { var a = avg[k]; avg[k] = a.reduce(function (x, y) { return x + y; }, 0) / a.length; });
    var list = R.stores.map(function (s) {
      if (!s.ok) return { s: s, total: 0, cmp: Infinity, miss: 0 };
      var total = 0, cmp = 0, miss = 0;
      s.items.forEach(function (it) { if (it.miss) { miss++; cmp += avg[it.n] || 0; } else { total += it.sum; cmp += it.sum; } });
      return { s: s, total: total, cmp: cmp, miss: miss };
    });
    list.sort(function (a, b) { return a.cmp - b.cmp; });
    return list;
  }

  /* ---------- экраны ---------- */
  function hdr(title) { return '<div class="gr-top"><button class="gr-back" data-act="back" aria-label="Назад">' + I.back + '</button><h2 class="h">' + esc(title) + '</h2></div>'; }
  function lastLine() {
    if (!LAST) return '';
    var r = rank(LAST).filter(function (x) { return x.s.ok; })[0];
    return r ? when(LAST.at) + ' · дешевле всего ' + esc(r.s.name) + ',\u00a0' + rub(r.total) : '';
  }
  function home() {
    var on = STORES.filter(function (s) { return !OFF[s]; });
    var prev = B.slice(0, 13).map(function (it) { return esc(it.n.split(',')[0]) + ' ' + qtxt(it); }).join(', ') + (B.length > 13 ? '…' : '');
    return hdr('Подборка продуктов') +
      '<div class="card"><div class="gr-addr">' + I.pin + esc(ADDR) + '</div><div class="gr-stores">' +
      STORES.map(function (s) { return '<button class="chip' + (OFF[s] ? '' : ' on') + '" data-act="store" data-s="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div></div>' +
      '<div class="card"><div class="gr-bsum"><span class="h" style="margin:0">Корзина · ' + B.length + ' ' + plural(B.length, 'позиция', 'позиции', 'позиций') + '</span><button class="gr-ed" data-act="edit">Изменить</button></div>' +
      '<div class="gr-bprev">' + prev + '</div><div class="gr-sep"></div>' +
      '<div class="gr-bsum"><span style="font-weight:500">Халяль отдельно</span><span class="label">курица, сосиски</span></div></div>' +
      '<button class="gr-run" data-act="run"' + (on.length ? '' : ' disabled') + '>' + I.play + 'Запустить подборку</button>' +
      '<div class="gr-runnote">Цены собирает домашний Mac – он должен быть включён</div>' +
      (LAST ? '<div class="card" style="margin-top:14px"><button class="gr-last" data-act="result"><span><span class="gr-lt">Последняя подборка</span><span class="gr-ls">' + lastLine() + '</span></span><span class="gr-chev">' + I.next + '</span></button></div>' : '');
  }
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : (m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c); }
  function editor() {
    var h = hdr('Корзина') + '<div class="card">';
    GROUPS.forEach(function (g, gi) {
      var rows = B.map(function (it, i) { return [it, i]; }).filter(function (p) { return p[0].g === gi; });
      if (!rows.length) return;
      h += '<div class="gr-grp">' + esc(g) + '</div>' + rows.map(function (p) {
        var it = p[0], i = p[1];
        return '<div class="gr-it"><span class="gr-n"><b>' + esc(it.n) + '</b></span><span class="gr-step"><button data-act="dec" data-i="' + i + '" aria-label="Меньше">−</button><i class="num">' + qtxt(it) + '</i><button data-act="inc" data-i="' + i + '" aria-label="Больше">+</button></span><button class="gr-del" data-act="del" data-i="' + i + '" aria-label="Убрать">' + I.x + '</button></div>';
      }).join('');
    });
    h += '<div class="gr-add"><input class="field" id="gr-new" maxlength="80" placeholder="Добавить продукт"><button class="plus" data-act="add" aria-label="Добавить">' + I.plus + '</button></div></div>';
    return h;
  }
  function waiting() {
    var h = hdr('Подборка продуктов');
    if (RUN.fail) {
      return h + '<div class="card gr-wait"><div class="gr-macico">' + I.mac + '</div><div class="h" style="margin:0 0 6px">' + esc(RUN.fail.t) + '</div><div class="label">' + esc(RUN.fail.s) + '</div></div>' +
        '<button class="gr-run" data-act="run">' + I.play + 'Повторить</button>';
    }
    var got = RUN.got || {};
    var done = Object.keys(got).length;
    return h + '<div class="card gr-wait"><div class="gr-spin"></div><div class="h" style="margin:0 0 4px">' + (RUN.ack ? 'Mac проверяет магазины' : 'Ждём ответа от Mac') + '</div>' +
      '<div class="label">Запущено в ' + hm(RUN.t0) + (RUN.ack ? ' · готово ' + done + ' из ' + RUN.stores.length : '') + '</div>' +
      '<div class="gr-prog">' + RUN.stores.map(function (s) {
        var g = got[s];
        var v = g ? (g.ok ? '<span class="ok num">' + rub(g.total) + '</span>' : '<span class="bad">не удалось</span>') : '<span class="pend">' + (RUN.ack && RUN.now === s ? 'проверяет…' : 'в очереди') + '</span>';
        return '<div>' + esc(s) + '</div><div>' + v + '</div>';
      }).join('') + '</div></div>';
  }
  function P(it) {
    if (it.miss) return '<div class="gr-pr no"><span class="l"><b>' + esc(it.n) + '</b><span>' + esc(it.why || 'нет в наличии, в сумму не входит') + '</span></span><span class="r"><b>нет</b></span></div>';
    var cnt = it.cnt > 1 ? it.cnt + '\u00a0×\u00a0' + Math.round(it.price) : qtxt(it);
    return '<div class="gr-pr"><span class="l"><b>' + esc(it.n) + (it.promo ? '<span class="gr-sale">акция</span>' : '') + '</b><span>' + (it.url ? '<a href="' + esc(it.url) + '" data-act="link">' + esc(it.title) + '</a>' : esc(it.title)) + '</span></span>' +
      '<span class="r"><b class="num">' + rub(it.sum) + '</b><span class="num">' + cnt + '</span></span></div>';
  }
  function result() {
    var R = LAST, list = rank(R), okList = list.filter(function (x) { return x.s.ok; });
    if (cur >= list.length) cur = 0;
    var best = okList[0], worst = okList[okList.length - 1];
    var h = hdr('Подборка продуктов') + '<div class="card"><div class="row-top"><span class="h" style="margin:0">Итог ' + when(R.at) + '</span><span class="label">' + R.basketN + ' ' + plural(R.basketN, 'позиция', 'позиции', 'позиций') + '</span></div><div class="gr-rank">' +
      list.map(function (x, i) {
        return '<button class="gr-rrow' + (x === best ? ' best' : '') + (i === cur ? ' sel' : '') + '" data-act="pick" data-i="' + i + '"><span class="p">' + (i + 1) + '</span><span class="nm">' + esc(x.s.name) +
          (x.s.ok ? (x.miss ? '<span class="miss">нет ' + x.miss + '\u00a0поз.</span>' : '') : '<span class="miss">не удалось</span>') + '</span><span class="num">' + (x.s.ok ? (x.miss ? '≈\u00a0' + rub(x.cmp) : rub(x.total)) : '–') + '</span></button>';
      }).join('') + '</div></div>';
    var x = list[cur], s = x.s;
    h += '<div class="card"><div class="gr-shead"><button class="arrow" data-act="prev" aria-label="Предыдущий магазин">' + I.back + '</button><span class="gr-smid"><b>' + esc(s.name) + '</b><span>' + (cur + 1) + ' из ' + list.length + '</span></span><button class="arrow" data-act="next" aria-label="Следующий магазин">' + I.next + '</button></div>' +
      '<div class="mdots" style="margin-top:8px">' + list.map(function (_, i) { return '<i class="' + (i === cur ? 'on' : '') + '"></i>'; }).join('') + '</div>';
    if (!s.ok) {
      h += '<div class="gr-fail">' + esc(s.err || 'Сайт магазина не открылся') + '</div></div>';
    } else {
      var badge = x === best ? '<span class="gr-badge">дешевле всего' + (worst && worst !== best ? ' · −' + rub(worst.cmp - best.cmp) + ' к самому дорогому' : '') + '</span>'
        : '<span class="gr-badge">+' + rub(x.cmp - best.cmp) + ' к ' + esc(best.s.name) + '</span>';
      if (x.miss) badge += ' <span class="gr-badge w">нет ' + x.miss + ' ' + plural(x.miss, 'позиции', 'позиций', 'позиций') + '</span>';
      h += '<div class="gr-stot"><div class="hero-num num">' + Math.round(x.total).toLocaleString('ru-RU') + '<small>₽</small></div>' + badge + '</div>' +
        '<div style="margin-top:10px">' + s.items.filter(function (it) { return !it.miss; }).concat(s.items.filter(function (it) { return it.miss; })).map(P).join('') + '</div>' +
        (s.note ? '<div class="gr-foot">' + esc(s.note) + '</div>' : '') + '</div>';
      if (s.halal && s.halal.length) {
        h += '<div class="card"><div class="row-top"><span class="h" style="margin:0">Халяль в ' + esc(s.inName || s.name) + '</span><span class="label">не в сумме</span></div><div style="margin-top:6px">' +
          s.halal.map(function (q) {
            return '<div class="gr-pr"><span class="l"><b>' + esc(q.n) + '<span class="gr-htag">халяль</span></b><span>' + (q.url ? '<a href="' + esc(q.url) + '" data-act="link">' + esc(q.title) + '</a>' : esc(q.title)) + '</span></span><span class="r"><b class="num">' + rub(q.price) + '</b><span>' + esc(q.per || 'за уп') + '</span></span></div>';
          }).join('') + '</div></div>';
      } else {
        h += '<div class="card"><div class="row-top"><span class="h" style="margin:0">Халяль</span><span class="label">не в сумме</span></div><div class="empty">Халяльной курицы и сосисок не нашлось</div></div>';
      }
    }
    return h;
  }
  function render() {
    if (!el) return;
    if (!B) { el.innerHTML = hdr('Подборка продуктов') + '<div class="card"><div class="empty">Загрузка…</div></div>'; return; }
    el.innerHTML = page === 'edit' ? editor() : page === 'wait' && RUN ? waiting() : page === 'result' && LAST ? result() : home();
  }

  /* ---------- запуск и связь с Mac ---------- */
  function publish(obj) {
    return fetch(NTFY + TOPIC, { method: 'POST', body: JSON.stringify(obj) }).then(function (r) { if (!r.ok) throw new Error('ntfy ' + r.status); });
  }
  function run() {
    if (RUN && !RUN.fail && !RUN.end) { page = 'wait'; render(); return; }
    var stores = STORES.filter(function (s) { return !OFF[s]; });
    RUN = { id: Date.now().toString(36), t0: Date.now(), stores: stores, got: {}, ack: false };
    page = 'wait'; render(); D.haptic && D.haptic('light');
    if (D.demo) { demoRun(); return; }
    publish({ t: 'run', id: RUN.id, stores: stores, basket: B, addr: ADDR })
      .then(function () { poll(RUN); })
      .catch(function () { fail(RUN, 'Нет связи', 'Не удалось отправить задание. Проверьте интернет и нажмите ещё раз.'); });
  }
  function fail(R, t, s) { if (RUN !== R) return; R.fail = { t: t, s: s }; R.end = true; if (page === 'wait') render(); }
  function poll(R) {
    if (RUN !== R || R.end) return;
    var since = Math.floor(R.t0 / 1000) - 5;
    fetch(NTFY + TOPIC + '/json?poll=1&since=' + since).then(function (r) { return r.text(); }).then(function (txt) {
      txt.split('\n').forEach(function (line) {
        if (!line) return;
        var m; try { m = JSON.parse(JSON.parse(line).message || 'null'); } catch (e) { return; }
        if (!m || m.id !== R.id) return;
        if (m.t === 'ack') R.ack = true;
        if (m.t === 'now') { R.ack = true; R.now = m.store; }
        if (m.t === 'store') { R.ack = true; R.got[m.store] = { ok: m.ok, total: m.total }; }
        if (m.t === 'err') fail(R, 'Сборщик остановился', m.msg || 'Попробуйте ещё раз');
        if (m.t === 'done' && !R.end) { R.end = true; fetchResult(R, m.url); }
      });
      if (R.end) return;
      var age = Date.now() - R.t0;
      if (!R.ack && age > ACK_WAIT) { notifyOff(); fail(R, 'Mac выключен или спит', 'Включите Mac, дождитесь входа в систему и нажмите «Повторить».'); return; }
      if (age > RUN_WAIT) { fail(R, 'Mac не закончил подборку', 'Возможно, Mac уснул по ходу. Нажмите «Повторить».'); return; }
      if (page === 'wait') render();
      setTimeout(function () { poll(R); }, POLL);
    }).catch(function () { setTimeout(function () { poll(R); }, POLL * 2); });
  }
  function notifyOff() {
    var tg = window.Telegram && window.Telegram.WebApp;
    try { if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('warning'); } catch (e) {}
    try { if (tg && tg.isVersionAtLeast && tg.isVersionAtLeast('6.2')) tg.showAlert('Mac выключен или спит. Включите его и нажмите кнопку ещё раз.'); else D.toast('Mac выключен или спит', true); } catch (e) { D.toast('Mac выключен или спит', true); }
  }
  function fetchResult(R, url) {
    fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 'v=' + R.id, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (res) {
      LAST = res; cur = 0;
      try { localStorage.setItem('gr:last', JSON.stringify(res)); } catch (e) {}
      if (RUN === R) RUN = null;
      if (page === 'wait') { page = 'result'; render(); }
      D.haptic && D.haptic('success');
    }).catch(function () { R.end = false; fail(R, 'Итог не загрузился', 'Подборка готова, но файл не открылся. Нажмите «Повторить».'); });
  }

  /* ---------- демо ---------- */
  function demoRun() {
    var R = RUN, i = 0, res = demoResult();
    setTimeout(function () { R.ack = true; R.now = R.stores[0]; if (page === 'wait') render(); step(); }, 900);
    function step() {
      if (RUN !== R) return;
      var s = res.stores.filter(function (x) { return x.name === R.stores[i]; })[0];
      if (s) { var t = 0; s.items.forEach(function (it) { if (!it.miss) t += it.sum; }); R.got[s.name] = { ok: s.ok, total: t }; }
      i++; R.now = R.stores[i];
      if (page === 'wait') render();
      if (i < R.stores.length) setTimeout(step, 700);
      else setTimeout(function () { res.stores = res.stores.filter(function (x) { return R.stores.indexOf(x.name) >= 0; }); LAST = res; RUN = null; cur = 0; if (page === 'wait') { page = 'result'; render(); } }, 600);
    }
  }
  function demoResult() {
    var base = { 'Картофель': 56, 'Капуста белокочанная': 40, 'Лук репчатый': 45, 'Морковь': 55, 'Помидоры': 219, 'Огурцы': 169, 'Апельсины': 159, 'Яблоки': 149, 'Лимоны': 229,
      'Молоко 3,2%': 99, 'Творог 9%': 149, 'Масло сливочное 82%': 189, 'Яйца куриные, 10 шт': 109, 'Рис': 109, 'Гречка': 89, 'Булгур': 119, 'Перловка': 59, 'Манка': 69,
      'Мука пшеничная, 2 кг': 129, 'Макароны, ~450 г': 79, 'Сельдь, 200–250 г': 169, 'Хлеб бородинский': 59, 'Чай Richard чёрный листовой, 100 г': 219,
      'Горошек консервированный': 99, 'Кукуруза консервированная': 109, 'Фасоль консервированная': 119 };
    var k = { 'Пятёрочка': 1.12, 'Магнит': 1.07, 'Чижик': 1, 'Лента': 1.1, 'Ашан': 1.04, 'Ozon Fresh': 1.2 };
    return { at: new Date().toISOString(), basketN: B.length, demo: true, stores: STORES.map(function (name, si) {
      return { name: name, inName: { 'Пятёрочка': 'Пятёрочке', 'Магнит': 'Магните', 'Чижик': 'Чижике', 'Лента': 'Ленте', 'Ашан': 'Ашане', 'Ozon Fresh': 'Ozon Fresh' }[name], ok: true,
        items: B.map(function (it, i) {
          var p = Math.round((base[it.n] || 100) * k[name] * (1 + ((i * 7 + si * 3) % 5 - 2) / 40));
          if (name === 'Ашан' && (it.n === 'Булгур' || it.n.indexOf('Сельдь') === 0)) return { n: it.n, q: it.q, u: it.u, miss: true };
          var kg = it.u === 'кг';
          return { n: it.n, q: it.q, u: it.u, title: kg ? 'на развес, ' + p + ' ₽/кг' : 'пример товара', price: p, cnt: kg ? 1 : it.q, sum: kg ? p * it.q : p * it.q };
        }),
        halal: [{ n: 'Курица целая', title: 'охлаждённая, ~1,6 кг', price: Math.round(462 * k[name]), per: 'за ~1,6 кг' }, { n: 'Сосиски куриные', title: '400 г', price: Math.round(229 * k[name]) }]
      };
    }) };
  }

  /* ---------- события ---------- */
  function onClick(e) {
    var b = e.target.closest('[data-act]'); if (!b || !el.contains(b)) return;
    var a = b.getAttribute('data-act'), i = Number(b.getAttribute('data-i'));
    if (a === 'link') { e.preventDefault(); var tg = window.Telegram && window.Telegram.WebApp; if (tg && tg.openLink) tg.openLink(b.href); else window.open(b.href, '_blank'); return; }
    if (a === 'back') { if (page === 'home') D.back(); else { page = 'home'; render(); window.scrollTo(0, 0); } return; }
    if (a === 'store') { var s = b.getAttribute('data-s'); if (OFF[s]) delete OFF[s]; else OFF[s] = 1; setItem('gr_off', JSON.stringify(OFF)).catch(function () {}); render(); return; }
    if (a === 'edit') { page = 'edit'; render(); window.scrollTo(0, 0); return; }
    if (a === 'run') { run(); return; }
    if (a === 'result') { page = 'result'; cur = 0; render(); window.scrollTo(0, 0); return; }
    if (a === 'inc' || a === 'dec') {
      var it = B[i], st = it.u === 'кг' ? 0.5 : 1;
      it.q = Math.max(st, Math.round((it.q + (a === 'inc' ? st : -st)) * 10) / 10);
      saveBasket(); render(); return;
    }
    if (a === 'del') { B.splice(i, 1); saveBasket(); render(); return; }
    if (a === 'add') { addNew(); return; }
    if (a === 'pick') { cur = i; render(); return; }
    if (a === 'prev' || a === 'next') {
      var n = rank(LAST).length; cur = (cur + (a === 'next' ? 1 : -1) + n) % n; render(); return;
    }
  }
  function addNew() {
    var inp = document.getElementById('gr-new'); var v = (inp && inp.value || '').trim();
    if (!v) { inp && inp.focus(); return; }
    var kg = /картоф|лук|морков|капуст|помидор|огур|яблок|апельс|лимон|банан|свёкл|свекл|груш|мандарин/i.test(v);
    B.push({ g: kg ? 0 : 3, n: v.charAt(0).toUpperCase() + v.slice(1), q: 1, u: kg ? 'кг' : 'уп' });
    saveBasket(); render();
    var ni = document.getElementById('gr-new'); if (ni) ni.focus();
  }
  function onKey(e) { if (e.key === 'Enter' && e.target && e.target.id === 'gr-new') { e.preventDefault(); addNew(); } }

  /* ---------- оформление ---------- */
  var css = [
    '.gr-top{display:flex;align-items:center;gap:10px;margin:2px 0 12px}.gr-top .h{margin:0;flex:1}',
    '.gr-back{width:36px;height:36px;border-radius:50%;background:var(--sunk);display:inline-flex;align-items:center;justify-content:center;flex:none}.gr-back svg{width:18px;height:18px}',
    '.gr-addr{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--ink2)}.gr-addr svg{width:16px;height:16px;flex:none}',
    '.gr-stores{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}',
    '.gr-bsum{display:flex;justify-content:space-between;align-items:center;gap:10px}',
    '.gr-ed{height:34px;padding:0 14px;border-radius:12px;background:var(--sunk);font-size:14px;font-weight:500}',
    '.gr-bprev{font-size:13px;color:var(--ink2);margin-top:8px;line-height:1.5}.gr-sep{height:1px;background:var(--line);margin:12px 0}',
    '.gr-run{width:100%;height:56px;border-radius:18px;background:var(--ok);color:#fff;font-size:17px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:10px;transition:transform .08s}',
    '.gr-run:active{transform:scale(.98)}.gr-run:disabled{opacity:.4}.gr-run svg{width:20px;height:20px}',
    '.gr-runnote{font-size:12px;color:var(--ink3);text-align:center;margin-top:8px}',
    '.gr-last{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;text-align:left}.gr-lt{display:block;font-weight:500}.gr-ls{display:block;font-size:13px;color:var(--ink2)}',
    '.gr-chev{color:var(--ink3)}.gr-chev svg{width:20px;height:20px}',
    '.gr-grp{font-size:12px;font-weight:600;color:var(--ink3);text-transform:uppercase;letter-spacing:.04em;margin:14px 0 2px}.gr-grp:first-child{margin-top:0}',
    '.gr-it{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--line)}.gr-grp+.gr-it{border-top:0}',
    '.gr-n{flex:1;min-width:0}.gr-n b{display:block;font-weight:500;overflow-wrap:anywhere}',
    '.gr-step{display:flex;align-items:center;background:var(--sunk);border-radius:12px;height:34px;flex:none}.gr-step button{width:32px;height:34px;font-size:18px;color:var(--ink2)}',
    '.gr-step i{font-style:normal;min-width:56px;text-align:center;font-size:14px;font-weight:600}',
    '.gr-del{width:28px;height:28px;color:var(--ink3);display:inline-flex;align-items:center;justify-content:center;flex:none}.gr-del svg{width:16px;height:16px}',
    '.gr-add{display:flex;gap:8px;margin-top:12px}.gr-add .field{flex:1;height:44px}.gr-add .plus{width:44px;height:44px;flex:none}',
    '.gr-wait{text-align:center;padding:22px 16px}',
    '.gr-spin{width:44px;height:44px;border-radius:50%;border:4px solid var(--sunk);border-top-color:var(--ok);margin:4px auto 14px;animation:grspin 1s linear infinite}@keyframes grspin{to{transform:rotate(360deg)}}',
    '.gr-macico{width:56px;height:56px;border-radius:18px;background:var(--warn-soft);color:var(--warn);display:flex;align-items:center;justify-content:center;margin:2px auto 12px}.gr-macico svg{width:30px;height:30px}',
    '.gr-prog{display:grid;grid-template-columns:1fr auto;margin-top:6px;text-align:left}.gr-prog div{padding:9px 0;border-top:1px solid var(--line);font-size:14px}.gr-prog div:nth-child(-n+2){border-top:0}',
    '.gr-prog .ok{color:var(--ok);font-weight:500}.gr-prog .pend{color:var(--ink3)}.gr-prog .bad{color:var(--bad)}',
    '.gr-rank{margin-top:8px}.gr-rrow{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line);width:100%;text-align:left}.gr-rrow:first-child{border-top:0}',
    '.gr-rrow .p{flex:none;width:22px;height:22px;border-radius:50%;background:var(--sunk);font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:center}',
    '.gr-rrow.best .p{background:var(--ok);color:#fff}.gr-rrow .nm{flex:1;font-weight:500}.gr-rrow .miss{font-size:12px;color:var(--warn);margin-left:6px;font-weight:400}',
    '.gr-rrow.sel{background:var(--sunk);margin:0 -10px;padding:8px 10px;border-radius:12px;width:calc(100% + 20px);border-top-color:transparent}.gr-rrow.sel+.gr-rrow{border-top-color:transparent}',
    '.gr-shead{display:flex;align-items:center;justify-content:space-between;gap:8px}.gr-smid{flex:1;text-align:center}.gr-smid b{display:block;font-size:19px;font-weight:600}.gr-smid span{font-size:13px;color:var(--ink2)}',
    '.gr-stot{text-align:center;margin:8px 0 2px}.gr-stot .hero-num{font-size:38px;margin:0}',
    '.gr-badge{display:inline-block;font-size:12px;padding:3px 9px;border-radius:9px;background:var(--ok-soft);color:var(--ok);font-weight:500;margin-top:4px}.gr-badge.w{background:var(--warn-soft);color:var(--warn)}',
    '.gr-pr{display:flex;gap:10px;padding:10px 0;border-top:1px solid var(--line)}.gr-pr .l{flex:1;min-width:0}.gr-pr .l b{display:block;font-weight:500}',
    '.gr-pr .l>span{display:block;font-size:12px;color:var(--ink2);margin-top:1px;overflow-wrap:anywhere}.gr-pr a{color:inherit;text-decoration:none}',
    '.gr-pr .r{text-align:right;white-space:nowrap}.gr-pr .r b{display:block;font-weight:600}.gr-pr .r span{display:block;font-size:12px;color:var(--ink3)}',
    '.gr-pr.no .l b{color:var(--ink3);text-decoration:line-through}.gr-pr.no .r b{color:var(--warn);font-weight:500;font-size:13px}',
    '.gr-sale{color:var(--bad);font-size:11px;font-weight:600;margin-left:6px}',
    '.gr-htag{display:inline-block;font-size:11px;padding:1px 7px;border-radius:7px;background:var(--ok-soft);color:var(--ok);font-weight:500;margin-left:6px;vertical-align:1px}',
    '.gr-foot{font-size:12px;color:var(--ink3);text-align:center;margin:6px 0 0}.gr-fail{color:var(--ink2);text-align:center;padding:14px 0 4px}',
    /* дашборд «Другое» */
    '.dash{display:grid;gap:10px}.dtile{background:var(--card);border-radius:var(--r);padding:18px 16px;display:flex;align-items:center;gap:14px;text-align:left;width:100%;transition:transform .08s}.dtile:active{transform:scale(.985)}',
    '.dico{flex:none;width:52px;height:52px;border-radius:16px;display:flex;align-items:center;justify-content:center}.dico svg{width:28px;height:28px}',
    '.dico.a{background:var(--sys-soft);color:var(--sys)}.dico.g{background:var(--ok-soft);color:var(--ok)}',
    '.dt{flex:1;min-width:0}.dt b{display:block;font-size:18px;font-weight:600}.dt span{display:block;font-size:13px;color:var(--ink2);margin-top:2px}',
    '.dtile .gr-chev svg{width:20px;height:20px}'
  ].join('\n');
  function injectCss() { if (document.getElementById('gr-css')) return; var s = document.createElement('style'); s.id = 'gr-css'; s.textContent = css; document.head.appendChild(s); }

  window.GROC = {
    init: function (deps) {
      D = deps; injectCss();
      el = document.getElementById('groc-main');
      el.addEventListener('click', onClick);
      el.addEventListener('keydown', onKey);
      load().then(function () { render(); if (D.onLast) D.onLast(); });
    },
    open: function () { page = RUN && !RUN.end ? 'wait' : 'home'; render(); load().then(render); },
    summary: function () { var d = document.createElement('div'); d.innerHTML = lastLine(); return d.textContent; }
  };
})();
