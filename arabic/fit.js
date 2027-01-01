/* Физическая прокачка Мансура: тренировки по 10 минут, характеристики, план недели, замеры.
   Данные – в облачном хранилище Telegram (CloudStorage) этого бота: ключи fit_s (состояние),
   fit_l (журнал тренировок), fit_m (замеры). В демо-режиме – только в памяти.
   Подключается из index.html: FIT.init(deps), затем FIT.load(). */
(function () {
  'use strict';
  var D = null, ST = null, LOG = [], MEAS = [], BLOG = [], ready = false, loadErr = '', loadP = null, mem = {};
  var DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  var CYCLE = ['s', 'n', 'k'];
  var T = {
    s: { name: 'Сила', ar: 'قُوَّة', col: '#8f2f3f', short: 'С' },
    n: { name: 'Ноги', ar: 'رِجْل', col: '#2f4f8f', short: 'Н' },
    k: { name: 'Корпус', ar: 'ثَبَات', col: '#4f884c', short: 'К' }
  };
  var XP_FULL = 20, XP_MIN = 8, XP_EXTRA = 40, DECAY = 5;
  /* Отдых после подхода, сек. Тренировка идёт кругами: подход каждого упражнения по очереди,
     поэтому до следующего подхода на ту же мышцу проходит 2–3 минуты – больше 90 с, после которых
     дальнейший отдых уже не даёт заметного прироста мышц (Singer 2024, PMC11349676).
     Короткая пауза – только на переход между разными упражнениями (суперсеты/круги как способ
     сэкономить время без потерь: Iversen 2021). */
  var REST = { push: 30, dip: 30, row: 30, pull: 45, lunge: 30, bridge: 20, calf: 20, bug: 20, side: 20, bird: 20 };

  /* ---------- программа ---------- */
  var EX = {
    push: [
      { name: 'Отжимания', min: 8, max: 15, pose: 'push', cues: ['Тело – прямая линия от пяток до макушки, пресс и ягодицы напряжены.', 'Грудь почти касается пола, локти под углом около 45° к корпусу.', 'Вниз 2 секунды, вверх уверенно.'] },
      { name: 'Отжимания, ноги на диване', min: 8, max: 15, pose: 'push', cues: ['Носки на диване, ладони на полу чуть шире плеч.', 'Поясница не провисает: пресс и ягодицы напряжены.', 'Вниз 2 секунды, вверх уверенно.'],
        need: 'f', alt: { name: 'Отжимания, медленно вниз', cues: ['Ладони чуть шире плеч, тело – прямая линия.', 'Вниз 4 секунды на вдохе, вверх на выдохе.', 'Пресс и ягодицы напряжены, поясница не провисает.'] } },
      { name: 'Отжимания с паузой', min: 8, max: 12, pose: 'push', cues: ['Обычные отжимания, но внизу пауза 2 секунды.', 'В паузе грудь в сантиметре от пола, тело прямое.', 'Вверх без рывка.'] },
      { name: 'Узкие отжимания', min: 8, max: 12, pose: 'push', cues: ['Ладони под плечами, локти идут вдоль корпуса.', 'Тело – прямая линия.', 'Вниз 2 секунды, вверх уверенно.'] },
      { name: 'Отжимания «лучник»', min: 5, max: 10, side: 1, pose: 'push', cues: ['Ладони широко. Опускаться к одной руке, вторая выпрямляется в сторону.', 'Норма – на каждую сторону.', 'Тело прямое, без перекоса таза.'] }
    ],
    row: [
      { name: 'Тяга гантели в наклоне', min: 8, max: 15, side: 1, pose: 'row', cues: ['Колено и ладонь одной стороны на диване, спина ровная.', 'Тянуть гантель к поясу, локоть идёт назад вдоль корпуса.', 'Наверху сжать лопатку, вниз медленно. Норма – на каждую руку.'],
        need: 'fd', alt: { name: 'Тяга лёжа на животе', side: 0, pose: 'prone', cues: ['Лёжа на животе, лоб на сложенном полотенце, руки согнуты, ладони у плеч.', 'Ягодицы и пресс слегка напряжены, грудь остаётся на полу: поднимаются только локти и кисти – назад и вверх, лопатки сводятся. Пауза 1 секунда.', 'Вниз медленно. Поясница не прогибается.'] } },
      { name: 'Тяга с паузой наверху', min: 8, max: 12, side: 1, pose: 'row', cues: ['Как обычная тяга, но наверху пауза 2 секунды.', 'Плечо не поднимается к уху.', 'Норма – на каждую руку.'],
        need: 'fd', alt: { name: 'Тяга лёжа с паузой', side: 0, pose: 'prone', cues: ['Как тяга лёжа на животе, но наверху пауза 3 секунды.', 'Грудь на полу, лопатки сведены, плечи не поднимаются к ушам.', 'В паузе дышите, не задерживая дыхание. Поясница не прогибается.'] } },
      { name: 'Медленная тяга', min: 8, max: 12, side: 1, pose: 'row', cues: ['Вверх обычно, вниз 3 секунды.', 'Спина ровная, корпус не разворачивается.', 'Норма – на каждую руку.'],
        need: 'fd', alt: { name: 'Тяга лёжа: вверх и вперёд', side: 0, pose: 'prone', cues: ['Лёжа на животе, грудь на полу, ягодицы напряжены: тяга локтей назад, лопатки сведены.', 'Не касаясь пола руками, вытянуть их вперёд над полом, затем снова тяга – это один раз.', 'Медленно, без рывков. Поясница не прогибается.'] } }
    ],
    pull: [
      { name: 'Вис на турнике', min: 20, max: 45, sec: 1, pose: 'hang', cues: ['Хват сверху чуть шире плеч, руки прямые.', 'Плечи слегка опущены от ушей, ноги вместе.', 'Дышать ровно.'] },
      { name: 'Подъём лопаток в висе', min: 6, max: 12, pose: 'scap', cues: ['Руки остаются прямыми.', 'Тянуть плечи вниз, тело поднимается на пару сантиметров.', 'Пауза 1 секунда наверху, вниз плавно.'] },
      { name: 'Негативные подтягивания', min: 3, max: 6, pose: 'pull', cues: ['Со стула встать так, чтобы подбородок был над перекладиной.', 'Опускаться как можно медленнее, 3–5 секунд, до прямых рук.', 'Встать на стул и повторить.'] },
      { name: 'Подтягивания с резиной', min: 5, max: 10, pose: 'pull', cues: ['Петля на перекладине, колено или стопа в петле.', 'Подбородок над перекладиной, вниз до прямых рук.', 'Без раскачки.'] },
      { name: 'Подтягивания', min: 1, max: 10, pose: 'pull', cues: ['Из виса на прямых руках – подбородок над перекладиной.', 'Вниз до прямых рук, медленно.', 'Без раскачки и рывков ногами.'] }
    ],
    dip: [
      { name: 'Обратные отжимания от дивана', min: 8, max: 15, pose: 'dip', cues: ['Ладони на краю дивана за спиной, пальцы вперёд, ноги согнуты.', 'Опускаться, пока плечо не станет параллельно полу, локти назад.', 'Плечи не поднимаются к ушам, вверх уверенно.'],
        need: 'f', alt: { name: 'Узкие отжимания с колен', pose: 'push', cues: ['Опора на колени, ладони под плечами.', 'Локти идут вдоль корпуса, тело от колен до макушки прямое.', 'Вниз 2 секунды, вверх уверенно.'] } },
      { name: 'Обратные отжимания, ноги прямые', min: 8, max: 15, pose: 'dip', cues: ['Ноги выпрямлены, пятки на полу.', 'Опускаться до параллели плеча с полом, локти назад.', 'Вверх без рывка.'],
        need: 'f', alt: { name: 'Узкие отжимания', pose: 'push', cues: ['Ладони под плечами, локти идут вдоль корпуса.', 'Тело – прямая линия.', 'Вниз 2 секунды, вверх уверенно.'] } },
      { name: 'Обратные отжимания с паузой', min: 8, max: 12, pose: 'dip', cues: ['Ноги прямые, внизу пауза 2 секунды.', 'Локти назад, плечи опущены.', 'Вверх уверенно.'],
        need: 'f', alt: { name: 'Узкие отжимания с паузой', pose: 'push', cues: ['Узкие отжимания, внизу пауза 2 секунды – дышите, не задерживая дыхание.', 'Локти вдоль корпуса, тело прямое, таз не проваливается.', 'Вверх уверенно.'] } }
    ],
    lunge: [
      { name: 'Выпады назад', min: 8, max: 15, side: 1, pose: 'lunge', cues: ['Шаг назад, заднее колено почти касается пола.', 'Корпус прямой, переднее колено над стопой.', 'Норма – на каждую ногу.'] },
      { name: 'Болгарский присед', min: 8, max: 15, side: 1, pose: 'lunge', cues: ['Носок задней ноги на диване, передняя нога в большом шаге от него.', 'Опускаться вниз, пока бедро передней ноги не станет почти параллельно полу.', 'Норма – на каждую ногу.'],
        need: 'f', alt: { name: 'Выпады с паузой внизу', cues: ['Шаг назад, внизу пауза 2 секунды, заднее колено над полом. Дышите ровно.', 'Корпус прямой, переднее колено над стопой.', 'Норма – на каждую ногу.'] } },
      { name: 'Болгарский присед с гантелью', min: 6, max: 12, side: 1, pose: 'lunge', cues: ['Гантель у груди двумя руками.', 'Корпус прямой, опускаться медленно.', 'Норма – на каждую ногу.'],
        need: 'fd', alt: { name: 'Медленные выпады', cues: ['Шаг назад, вниз 4 секунды на вдохе, внизу пауза 2 секунды, вверх на выдохе.', 'Вверх без толчка задней ногой – работает передняя.', 'Норма – на каждую ногу.'] } }
    ],
    bridge: [
      { name: 'Ягодичный мост', min: 12, max: 20, pose: 'bridge', cues: ['Лёжа на спине, стопы на полу у ягодиц.', 'Поднять таз до прямой линии колени – плечи, сжать ягодицы.', 'Поясницу не прогибать, пауза 1 секунда наверху.'] },
      { name: 'Мост на одной ноге', min: 8, max: 15, side: 1, pose: 'bridge', cues: ['Одна стопа на полу, вторая нога выпрямлена.', 'Таз поднимается ровно, без перекоса.', 'Норма – на каждую ногу.'] },
      { name: 'Мост на одной ноге с паузой', min: 8, max: 12, side: 1, pose: 'bridge', cues: ['Как мост на одной ноге, но наверху пауза 3 секунды.', 'Ягодица сжата, поясница не прогибается.', 'Норма – на каждую ногу.'] }
    ],
    calf: [
      { name: 'Подъём на носок одной ноги', min: 10, max: 20, side: 1, pose: 'calf', cues: ['Стоя на одной ноге, рукой держаться за стену.', 'Подняться на носок как можно выше, пауза 1 секунда.', 'Вниз медленно. Норма – на каждую ногу.'] },
      { name: 'Подъём на носок с гантелью', min: 10, max: 20, side: 1, pose: 'calf', cues: ['Гантель в руке той же стороны, другой рукой держаться за стену.', 'Подъём как можно выше, вниз медленно.', 'Норма – на каждую ногу.'],
        need: 'd', alt: { name: 'Подъём на носок с паузой', cues: ['Стоя на одной ноге, рукой держаться за стену.', 'Наверху пауза 3 секунды, вниз 3 секунды. Дыхание не задерживать.', 'Норма – на каждую ногу.'] } }
    ],
    bug: [
      { name: 'Мёртвый жук', min: 8, max: 12, side: 1, pose: 'bug', cues: ['Поясница прижата к полу всё время – это главное.', 'Медленно опустить противоположные руку и ногу, выдох.', 'Если техника ломается – короткая пауза и добить норму.'] },
      { name: 'Мёртвый жук с прямыми ногами', min: 6, max: 12, side: 1, pose: 'bug', cues: ['Ноги прямые вверх, опускается одна нога и противоположная рука.', 'Поясница прижата к полу.', 'Медленно, на выдохе.'] },
      { name: '«Лодочка»', min: 15, max: 40, sec: 1, pose: 'bug', cues: ['Лёжа на спине, поднять плечи и прямые ноги над полом.', 'Поясница прижата к полу, руки вдоль тела или за головой.', 'Если поясница отрывается – согнуть колени.'] }
    ],
    side: [
      { name: 'Боковая планка', min: 20, max: 45, sec: 1, side: 1, pose: 'side', cues: ['Опора на предплечье, локоть под плечом.', 'Тело – прямая линия, таз не провисает.', 'Норма – на каждую сторону.'] },
      { name: 'Боковая планка с поднятой ногой', min: 15, max: 35, sec: 1, side: 1, pose: 'side', cues: ['Боковая планка, верхняя нога поднята.', 'Таз не опускается.', 'Норма – на каждую сторону.'] }
    ],
    bird: [
      { name: 'Птица-собака', min: 6, max: 12, side: 1, pose: 'bird', cues: ['На четвереньках, спина ровная.', 'Вытянуть противоположные руку и ногу, пауза 3 секунды.', 'Поясница не прогибается. Норма – на каждую сторону.'] }
    ]
  };
  /* Инвентарь: гантель (ST.db) и диван или стул (ST.sofa); по умолчанию есть. Если чего-то нет, ступень
     заменяется упражнением без него той же сложности – номер ступени и норма сохраняются. */
  function hasInv(need) { return (need.indexOf('d') < 0 || ST.db !== false) && (need.indexOf('f') < 0 || ST.sofa !== false); }
  function stp(id) {
    var s = EX[id][ST.ex[id].st];
    if (!s.need || hasInv(s.need)) return s;
    var o = {}; Object.keys(s).forEach(function (k) { o[k] = s[k]; }); Object.keys(s.alt).forEach(function (k) { o[k] = s.alt[k]; });
    return o;
  }
  function dayEx(t) { return t === 's' ? (ST.bar ? ['pull', 'push', 'row'] : ['push', 'row', 'dip']) : (t === 'n' ? ['lunge', 'calf', 'bridge'] : ['bug', 'side', 'bird']); }

  /* ---------- сцены: проверки и закрытые сцены ---------- */
  var TAG = { s2: { c: 'k' }, s16: { a: 'n' }, s19: { c: 'k' }, s23: { a: 'n' }, s29: { c: 'n' }, s30: { c: 'n' }, s31b: { b: 's' }, s35: { a: 's' }, s43: { nw: 'k' }, s43k: { nw: 'k' }, s44: { c: 's' }, s45: { d: 'k' }, s48: { a: 's', c: 'n' } };
  var GATE = {
    s35: { t: 's', need: 2, text: 'На чердак медресе ведёт только стена. Чтобы забраться по ней, Мансуру нужны крепкие руки.' },
    s43: { t: 'k', need: 2, text: 'Всю ночь у стены без сна и движения – на это нужна выдержка.' },
    s43k: { t: 'k', need: 2, text: 'Всю ночь у стены без сна и движения – на это нужна выдержка.' },
    s44: { t: 's', need: 3, text: 'Кирпичи старой кладки сидят намертво. Слабыми руками их не вынуть.' },
    s48: { t: 'n', need: 3, text: 'Сани уходят по снегу. На слабых ногах их не догнать.' }
  };

  /* ---------- даты ---------- */
  function today() { return D.today(); }
  function addDays(ymd, n) { var d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function diff(a, b) { return Math.round((new Date(a + 'T00:00:00Z') - new Date(b + 'T00:00:00Z')) / 864e5); }
  function dow(ymd) { return (new Date(ymd + 'T00:00:00Z').getUTCDay() + 6) % 7; } // 0 – понедельник
  function plural(n, a, b, c) { var x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : (x >= 2 && x <= 4 && (y < 12 || y > 14) ? b : c); }
  function esc(s) { return D.esc(s); }

  /* ---------- уровни ---------- */
  function thr(L) { return L <= 1 ? 0 : 10 * (L - 1) * (L + 2); } // 2 → 40, 3 → 100, 4 → 180, 5 → 280
  function lvl(xp) { var L = 1; while (xp >= thr(L + 1)) L++; return L; }
  function body() { return Math.floor((lvl(ST.xp.s) + lvl(ST.xp.n) + lvl(ST.xp.k)) / 3); }

  /* ---------- хранилище ---------- */
  function cloud() {
    var tg = window.Telegram && window.Telegram.WebApp;
    return (!D.demo && tg && tg.CloudStorage && tg.isVersionAtLeast && tg.isVersionAtLeast('6.9')) ? tg.CloudStorage : null;
  }
  function getItems(keys) {
    return new Promise(function (res, rej) {
      var c = cloud();
      if (!c) {
        if (D.demo) { var o = {}; keys.forEach(function (k) { o[k] = mem[k] || ''; }); res(o); return; }
        var l = {}; try { keys.forEach(function (k) { l[k] = localStorage.getItem('fit:' + k) || ''; }); } catch (e) {}
        res(l); return;
      }
      c.getItems(keys, function (err, vals) { if (err) rej(new Error('Не удалось прочитать данные тренировок из Telegram')); else res(vals || {}); });
    });
  }
  function setItem(k, v) {
    return new Promise(function (res, rej) {
      var c = cloud();
      if (!c) { if (D.demo) mem[k] = v; else { try { localStorage.setItem('fit:' + k, v); } catch (e) {} } res(); return; }
      c.setItem(k, v, function (err) { if (err) rej(new Error('Не удалось сохранить тренировку в Telegram')); else res(); });
    });
  }
  function packLog() { return LOG.slice(-150).map(function (x) { return x.d.replace(/-/g, '').slice(2) + x.t + (x.x ? '2' : x.f ? '1' : '0'); }).join(','); }
  function unpackLog(s) {
    return String(s || '').split(',').filter(Boolean).map(function (x) {
      return { d: '20' + x.slice(0, 2) + '-' + x.slice(2, 4) + '-' + x.slice(4, 6), t: x.charAt(6), f: x.charAt(7) !== '0', x: x.charAt(7) === '2' };
    }).filter(function (x) { return T[x.t]; });
  }
  function packMeas() { return MEAS.slice(-120).map(function (m) { return m.d.replace(/-/g, '').slice(2) + ':' + m.kg + ':' + m.cm; }).join(','); }
  function unpackMeas(s) {
    return String(s || '').split(',').filter(Boolean).map(function (x) {
      var p = x.split(':'); return { d: '20' + p[0].slice(0, 2) + '-' + p[0].slice(2, 4) + '-' + p[0].slice(4, 6), kg: Number(p[1]), cm: Number(p[2]) };
    }).filter(function (m) { return m.kg > 0 && m.cm > 0; });
  }
  function fresh() {
    var ex = {};
    Object.keys(EX).forEach(function (id) { ex[id] = { st: 0, n: EX[id][0].min, h: 0 }; });
    ex.push.n = 12; // отжиманий сейчас около 20: старт с запасом
    return { v: 1, start: today(), rest: 6, bar: false, xp: { s: 0, n: 0, k: 0 }, top: { s: 1, n: 1, k: 1 }, next: 's', dec: '', brk: '', ex: ex, rb: {} };
  }
  function saveState() { return setItem('fit_s', JSON.stringify(ST)); }
  function saveAll() { return Promise.all([saveState(), setItem('fit_l', packLog())]); }

  function load() {
    if (loadP) return loadP;
    loadP = getItems(['fit_s', 'fit_l', 'fit_m', 'fit_b']).then(function (v) {
      var s = null; try { s = v.fit_s ? JSON.parse(v.fit_s) : null; } catch (e) { s = null; }
      ST = s && s.v === 1 ? s : fresh();
      var f = fresh();
      Object.keys(f.ex).forEach(function (id) { if (!ST.ex[id]) ST.ex[id] = f.ex[id]; });
      ['rb', 'top'].forEach(function (k) { if (!ST[k]) ST[k] = f[k]; });
      if (!ST.br) ST.br = { lv: 0, at: '', no: '' };
      BLOG = String(v.fit_b || '').split(',').filter(Boolean).map(function (x) { return '20' + x.slice(0, 2) + '-' + x.slice(2, 4) + '-' + x.slice(4, 6); });
      LOG = unpackLog(v.fit_l); MEAS = unpackMeas(v.fit_m);
      // до 31.12.2026 истории не было: текущий день отдыха считаем действующим с этой недели, раньше – воскресенье
      var seed = s && s.v === 1 && !ST.rh, td = today();
      if (seed) ST.rh = ST.rest === 6 ? [[ST.start, 6]] : [[ST.start, 6], [addDays(td, -dow(td)), ST.rest]];
      if (decay() || seed) saveState().catch(function () {});
      ready = true; loadErr = '';
    }).catch(function (e) { loadErr = e.message; loadP = null; }).then(function () { if (D.rerender) D.rerender(); });
    return loadP;
  }

  /* Пропуск: после 2 дней без тренировок каждая характеристика теряет 5 опыта в день,
     не ниже начала уровня, на один меньше лучшего */
  function lastDate() { return LOG.length ? LOG[LOG.length - 1].d : ''; }
  function decay() {
    var last = lastDate(), td = today(); if (!last) return false;
    var from = addDays(last, 3), fromDec = ST.dec ? addDays(ST.dec, 1) : from;
    if (fromDec > from) from = fromDec;
    var until = addDays(td, -1), days = 0;
    if (from <= until) days = diff(until, from) + 1;
    if (!days) return false;
    Object.keys(T).forEach(function (t) {
      var floor = thr(Math.max(1, (ST.top[t] || 1) - 1));
      ST.xp[t] = Math.max(Math.min(ST.xp[t], floor), ST.xp[t] - DECAY * days);
    });
    ST.dec = until;
    return true;
  }

  /* ---------- план недели ---------- */
  function doneOn(d) { return LOG.filter(function (x) { return x.d === d && !x.x; })[0] || null; }
  // Дополнительная тренировка: одна в день, после основной, вид – на выбор. Очередь видов в плане не меняет
  function extraOn(d) { return LOG.filter(function (x) { return x.d === d && x.x; })[0] || null; }
  function extraOpen() { return !!doneOn(today()) && !extraOn(today()) && !nowGet(); }
  // ST.rh – история дня отдыха: [[с какой даты, день недели], …]; перенос не меняет прошедшие недели
  function restDow(d) {
    var r = ST.rh && ST.rh.length ? ST.rh[0][1] : ST.rest;
    (ST.rh || []).forEach(function (x) { if (x[0] <= d) r = x[1]; });
    return r;
  }
  function isRest(d) { return dow(d) === restDow(d); }
  function setRest(i) {
    var td = today(), was = ST.rh || [[ST.start, ST.rest]];
    ST.rh = was.filter(function (x) { return x[0] < td; });
    if (!ST.rh.length || ST.rh[ST.rh.length - 1][1] !== i) ST.rh.push([td, i]);
    ST.rh = ST.rh.slice(-20);
    ST.rest = i;
  }
  function todayPlan() {
    var td = today(), dn = doneOn(td);
    if (dn) return { t: dn.t, done: true };
    if (isRest(td)) return { t: 'r', done: false };
    return { t: ST.next, done: false };
  }
  function week() {
    var td = today(), mon = addDays(td, -dow(td)), out = [], cur = ST.next, tp = todayPlan();
    if (!tp.done && tp.t !== 'r') cur = CYCLE[(CYCLE.indexOf(cur) + 1) % 3];
    for (var i = 0; i < 7; i++) {
      var d = addDays(mon, i), dn = doneOn(d), c;
      if (d < td) c = dn ? { t: dn.t, done: true } : (isRest(d) ? { t: 'r' } : { t: '', miss: true });
      else if (d === td) c = tp;
      else if (isRest(d)) c = { t: 'r' };
      else { c = { t: cur }; cur = CYCLE[(CYCLE.indexOf(cur) + 1) % 3]; }
      c.day = DAYS[i]; c.cur = d === td; out.push(c);
    }
    return out;
  }
  function setsNow() { return diff(today(), ST.start) < 14 ? 2 : 3; }
  function minutes(t, sets) {
    var list = dayEx(t), sec = 0;
    list.forEach(function (id) {
      var e = ST.ex[id], s = stp(id);
      sec += sets * ((s.sec ? e.n : e.n * 3) * (s.side ? 2 : 1) + 15 + REST[id]);
    });
    return Math.max(3, Math.round((sec - REST[list[list.length - 1]]) / 60));
  }

  /* ---------- спрайт Мансура (меняется медленно: уровни 5, 10, 15, 20) ---------- */
  function spriteRows(art, L) {
    var s = art.spr.shakird, wide = L >= 15 ? 2 : (L >= 5 ? 1 : 0);
    return s.map(function (row, y) {
      var r = row;
      if (L >= 10 && y === 21) r = r.replace(/ä/g, 'å');
      if (L >= 20 && y === 15) r = r.replace(/à/g, 'D');
      if (!wide) return r;
      if (y >= 14 && y <= 29) { // шире плечи и корпус
        var a = r.split('');
        if (wide >= 1) { a.splice(14, 0, a[14]); a.splice(3, 0, a[3]); }
        if (wide >= 2) { a.splice(13, 0, a[13]); a.splice(4, 0, a[4]); }
        return a.join('');
      }
      var pad = new Array(wide + 1).join('.');
      return pad + r + pad;
    });
  }
  function drawSprite(cv, L) {
    D.art().then(function (art) {
      if (!art || !cv) return;
      var rows = spriteRows(art, L), h = rows.length, w = rows[0].length, k = 5;
      cv.width = w * k; cv.height = h * k; cv.style.width = (w * k) + 'px'; cv.style.height = (h * k) + 'px';
      var c = cv.getContext('2d');
      rows.forEach(function (row, y) { Array.from(row).forEach(function (ch, x) { if (ch === '.') return; c.fillStyle = art.pal[ch] || '#000'; c.fillRect(x * k, y * k, k, k); }); });
    });
  }

  /* ---------- позы упражнений: два кадра, голова из спрайта, тот же размер пикселя ---------- */
  var PC = { R: '#3a5a9a', D: '#283f6f', L: '#5167c1', F: '#22355e', K: '#d9a07a', k: '#b07650', B: '#6b3b1f', b: '#0c0604', W: '#7a4a2a', w: '#5a331c', G: '#3b3a47', M: '#6b6b6b', C: '#a3472f' };
  // операции: ['c', x1,y1,x2,y2,r,цвет[,тень]] – капсула; ['r', x,y,w,h,цвет] – прямоугольник; ['h', x,y,поворот] – голова
  var POSE = {
    push: { h: 30, f: [
      [['c', 5, 26, 24, 22, 2.4, 'D', 'F'], ['c', 4, 25, 6, 25, 2, 'B', 'b'], ['c', 24, 22, 42, 16, 3.4, 'R', 'D'], ['c', 41, 17, 42, 27, 1.9, 'R', 'D'], ['c', 42, 27, 44, 27, 1.5, 'K'], ['h', 43, 6, 2]],
      [['c', 5, 26, 24, 24.5, 2.4, 'D', 'F'], ['c', 4, 25, 6, 25, 2, 'B', 'b'], ['c', 24, 24.5, 42, 23, 3.4, 'R', 'D'], ['c', 41, 23, 36, 19.5, 1.9, 'R', 'D'], ['c', 36, 19.5, 41, 27, 1.9, 'R', 'D'], ['c', 41, 27, 43, 27, 1.5, 'K'], ['h', 43, 13, 2]]
    ] },
    row: { h: 32, f: [
      [['r', 22, 20, 30, 4, 'C'], ['r', 23, 24, 3, 6, 'W'], ['r', 48, 24, 3, 6, 'W'], ['c', 16, 14, 12, 29, 2.3, 'D', 'F'], ['c', 11, 29, 9, 29, 2, 'B', 'b'], ['c', 18, 14, 22, 19, 2.3, 'D', 'F'], ['c', 22, 18.5, 30, 18.5, 2, 'D', 'F'], ['c', 16, 13, 36, 12, 3.4, 'R', 'D'], ['c', 36, 13, 38, 19, 1.9, 'R', 'D'], ['c', 38, 19, 38, 19, 1.5, 'K'], ['c', 33, 14, 33, 23, 1.9, 'L', 'R'], ['c', 33, 23.5, 33, 24, 1.5, 'K'], ['r', 30, 24, 7, 2, 'G'], ['r', 29, 23, 2, 4, 'G'], ['r', 36, 23, 2, 4, 'G'], ['h', 38, 3, 2]],
      [['r', 22, 20, 30, 4, 'C'], ['r', 23, 24, 3, 6, 'W'], ['r', 48, 24, 3, 6, 'W'], ['c', 16, 14, 12, 29, 2.3, 'D', 'F'], ['c', 11, 29, 9, 29, 2, 'B', 'b'], ['c', 18, 14, 22, 19, 2.3, 'D', 'F'], ['c', 22, 18.5, 30, 18.5, 2, 'D', 'F'], ['c', 16, 13, 36, 12, 3.4, 'R', 'D'], ['c', 36, 13, 38, 19, 1.9, 'R', 'D'], ['c', 38, 19, 38, 19, 1.5, 'K'], ['c', 33, 13, 27, 9, 1.9, 'L', 'R'], ['c', 27, 9, 30, 15, 1.9, 'L', 'R'], ['c', 30, 15.5, 30, 16, 1.5, 'K'], ['r', 27, 16, 7, 2, 'G'], ['r', 26, 15, 2, 4, 'G'], ['r', 33, 15, 2, 4, 'G'], ['h', 38, 3, 2]]
    ] },
    hang: { h: 58, floor: false, f: [
      [['r', 8, 2, 48, 2, 'M'], ['c', 24, 21, 21, 4, 1.9, 'R', 'D'], ['c', 40, 21, 43, 4, 1.9, 'R', 'D'], ['c', 21, 3.5, 21, 3.5, 1.6, 'K'], ['c', 43, 3.5, 43, 3.5, 1.6, 'K'], ['r', 25, 19, 14, 15, 'R'], ['r', 25, 32, 14, 2, 'D'], ['r', 31, 26, 2, 8, 'D'], ['c', 28, 34, 28, 40, 2, 'D', 'F'], ['c', 36, 34, 36, 40, 2, 'D', 'F'], ['c', 28, 41, 28, 42, 2, 'B', 'b'], ['c', 36, 41, 36, 42, 2, 'B', 'b'], ['r', 25, 27, 14, 1, 'L'], ['h', 27, 6, 0]],
      [['r', 8, 2, 48, 2, 'M'], ['c', 24, 21, 21, 4, 1.9, 'R', 'D'], ['c', 40, 21, 43, 4, 1.9, 'R', 'D'], ['c', 21, 3.5, 21, 3.5, 1.6, 'K'], ['c', 43, 3.5, 43, 3.5, 1.6, 'K'], ['r', 25, 19, 14, 15, 'R'], ['r', 25, 32, 14, 2, 'D'], ['r', 31, 26, 2, 8, 'D'], ['c', 28, 34, 28, 40, 2, 'D', 'F'], ['c', 36, 34, 36, 40, 2, 'D', 'F'], ['c', 28, 41, 28, 42, 2, 'B', 'b'], ['c', 36, 41, 36, 42, 2, 'B', 'b'], ['r', 25, 27, 14, 1, 'L'], ['h', 27, 6, 0]]
    ] },
    scap: { h: 58, floor: false, f: null },
    pull: { h: 58, floor: false, f: null },
    dip: { h: 36, f: [
      [['r', 2, 24, 17, 4, 'C'], ['r', 3, 28, 3, 5, 'W'], ['r', 15, 28, 3, 5, 'W'], ['c', 21, 15, 16, 23, 1.8, 'F', 'F'], ['c', 28, 26, 53, 31, 2.3, 'D', 'F'], ['c', 54, 30, 56, 30, 1.8, 'B', 'b'], ['r', 20, 14, 11, 12, 'R'], ['r', 20, 24, 11, 2, 'D'], ['r', 20, 20, 11, 1, 'L'], ['c', 22, 15, 17, 23, 1.8, 'R', 'D'], ['c', 17, 24, 16, 24, 1.4, 'K'], ['h', 20, 0, 0]],
      [['r', 2, 24, 17, 4, 'C'], ['r', 3, 28, 3, 5, 'W'], ['r', 15, 28, 3, 5, 'W'], ['c', 21, 20, 13, 19, 1.8, 'F', 'F'], ['c', 13, 19, 16, 23, 1.8, 'F', 'F'], ['c', 28, 31, 53, 31.5, 2.3, 'D', 'F'], ['c', 54, 30.5, 56, 30.5, 1.8, 'B', 'b'], ['r', 20, 19, 11, 12, 'R'], ['r', 20, 29, 11, 2, 'D'], ['r', 20, 25, 11, 1, 'L'], ['c', 22, 20, 14, 18, 1.8, 'R', 'D'], ['c', 14, 18, 17, 23, 1.8, 'R', 'D'], ['c', 17, 24, 16, 24, 1.4, 'K'], ['h', 20, 5, 0]]
    ] },
    lunge: { h: 36, f: [
      [['c', 30, 26, 30, 32, 2, 'D', 'F'], ['c', 34, 26, 34, 32, 2, 'D', 'F'], ['c', 29, 33, 31, 33, 1.8, 'B', 'b'], ['c', 33, 33, 35, 33, 1.8, 'B', 'b'], ['r', 27, 14, 10, 13, 'R'], ['r', 27, 25, 10, 2, 'D'], ['c', 27, 15, 26, 24, 1.8, 'R', 'D'], ['c', 37, 15, 38, 24, 1.8, 'R', 'D'], ['c', 26, 25, 26, 25, 1.5, 'K'], ['c', 38, 25, 38, 25, 1.5, 'K'], ['r', 27, 21, 10, 1, 'L'], ['h', 27, 1, 0]],
      [['c', 30, 27, 23, 31, 2, 'F', 'F'], ['c', 23, 31, 16, 31, 2, 'F', 'F'], ['c', 14, 31, 15, 30, 1.6, 'b', 'b'], ['c', 34, 27, 41, 27, 2.2, 'D', 'F'], ['c', 41, 27, 41, 32, 2, 'D', 'F'], ['c', 41, 33, 43, 33, 1.8, 'B', 'b'], ['r', 27, 18, 10, 11, 'R'], ['r', 27, 27, 10, 2, 'D'], ['c', 27, 19, 26, 26, 1.8, 'R', 'D'], ['c', 37, 19, 38, 26, 1.8, 'R', 'D'], ['c', 26, 27, 26, 27, 1.5, 'K'], ['c', 38, 27, 38, 27, 1.5, 'K'], ['r', 27, 24, 10, 1, 'L'], ['h', 27, 5, 0]]
    ] },
    bridge: { h: 30, f: [
      [['h', 1, 19, 1], ['c', 15, 25, 34, 26, 3.4, 'R', 'D'], ['c', 17, 28, 30, 28, 1.6, 'R', 'D'], ['c', 31, 28, 32, 28, 1.4, 'K'], ['c', 34, 25, 42, 18, 2.4, 'D', 'F'], ['c', 42, 18, 46, 26, 2.2, 'D', 'F'], ['c', 46, 27, 49, 27, 1.8, 'B', 'b']],
      [['h', 1, 19, 1], ['c', 15, 25, 33, 18, 3.4, 'R', 'D'], ['c', 17, 28, 30, 28, 1.6, 'R', 'D'], ['c', 31, 28, 32, 28, 1.4, 'K'], ['c', 33, 18, 43, 16, 2.4, 'D', 'F'], ['c', 43, 16, 46, 26, 2.2, 'D', 'F'], ['c', 46, 27, 49, 27, 1.8, 'B', 'b']]
    ] },
    calf: { h: 36, f: [
      [['r', 52, 0, 6, 36, 'W'], ['c', 30, 26, 30, 32, 2, 'D', 'F'], ['c', 34, 26, 34, 32, 2, 'D', 'F'], ['c', 29, 33, 31, 33, 1.8, 'B', 'b'], ['c', 33, 33, 35, 33, 1.8, 'B', 'b'], ['r', 27, 14, 10, 13, 'R'], ['r', 27, 25, 10, 2, 'D'], ['c', 27, 15, 26, 24, 1.8, 'R', 'D'], ['c', 37, 15, 50, 12, 1.8, 'R', 'D'], ['c', 26, 25, 26, 25, 1.5, 'K'], ['c', 51, 12, 51, 12, 1.5, 'K'], ['r', 27, 21, 10, 1, 'L'], ['h', 27, 1, 0]],
      [['r', 52, 0, 6, 36, 'W'], ['c', 30, 23, 30, 30, 2, 'D', 'F'], ['c', 34, 23, 34, 30, 2, 'D', 'F'], ['c', 30, 32, 30, 33, 1.5, 'B', 'b'], ['c', 34, 32, 34, 33, 1.5, 'B', 'b'], ['r', 27, 11, 10, 13, 'R'], ['r', 27, 22, 10, 2, 'D'], ['c', 27, 12, 26, 21, 1.8, 'R', 'D'], ['c', 37, 12, 50, 11, 1.8, 'R', 'D'], ['c', 26, 22, 26, 22, 1.5, 'K'], ['c', 51, 11, 51, 11, 1.5, 'K'], ['r', 27, 18, 10, 1, 'L'], ['h', 27, -2, 0]]
    ] },
    bug: { h: 30, f: [
      [['c', 36, 25, 37.5, 15, 2.4, 'F', 'F'], ['c', 37.5, 15, 49, 15, 2.1, 'F', 'F'], ['c', 49.5, 13.5, 51.5, 13.5, 2, 'b', 'b'], ['c', 37, 25, 38.5, 15, 2.4, 'D', 'F'], ['c', 38.5, 15, 50, 15, 2.1, 'D', 'F'], ['c', 50.5, 13.5, 52.5, 13.5, 2, 'B', 'b'], ['r', 15, 24, 25, 8, 'R'], ['r', 15, 30, 25, 2, 'D'], ['r', 15, 24, 25, 1, 'L'], ['c', 21.5, 24, 21.5, 13.5, 2, 'D', 'F'], ['c', 21.5, 12.5, 21.5, 11.5, 1.6, 'k'], ['c', 19, 24, 19, 13.5, 2, 'R', 'D'], ['c', 19, 12.5, 19, 11.5, 1.6, 'K'], ['h', 1, 22, 1]],
      [['c', 36, 25, 37.5, 15, 2.4, 'F', 'F'], ['c', 37.5, 15, 49, 15, 2.1, 'F', 'F'], ['c', 49.5, 13.5, 51.5, 13.5, 2, 'b', 'b'], ['c', 38, 29.5, 57, 30, 2.2, 'D', 'F'], ['c', 57.5, 28.5, 60.5, 28.5, 2, 'B', 'b'], ['r', 15, 24, 25, 8, 'R'], ['r', 15, 30, 25, 2, 'D'], ['r', 15, 24, 25, 1, 'L'], ['c', 21.5, 24, 21.5, 13.5, 2, 'D', 'F'], ['c', 21.5, 12.5, 21.5, 11.5, 1.6, 'k'], ['c', 17, 24, 8, 16, 2, 'R', 'D'], ['c', 7, 15, 6, 14, 1.6, 'K'], ['h', 1, 22, 1]]
    ] },
    side: { h: 34, f: [
      [['c', 6, 30, 26, 25, 2.4, 'D', 'F'], ['c', 4, 30, 6, 30, 2, 'B', 'b'], ['c', 26, 25, 40, 20, 3.4, 'R', 'D'], ['c', 40, 21, 41, 30, 1.9, 'R', 'D'], ['c', 41, 30, 48, 30, 1.6, 'R', 'D'], ['c', 49, 30, 50, 30, 1.4, 'K'], ['c', 36, 21, 30, 24, 1.8, 'L', 'R'], ['c', 29, 24, 29, 24, 1.4, 'K'], ['h', 37, 6, 0]],
      [['c', 6, 30, 26, 25, 2.4, 'D', 'F'], ['c', 4, 30, 6, 30, 2, 'B', 'b'], ['c', 26, 25, 40, 20, 3.4, 'R', 'D'], ['c', 40, 21, 41, 30, 1.9, 'R', 'D'], ['c', 41, 30, 48, 30, 1.6, 'R', 'D'], ['c', 49, 30, 50, 30, 1.4, 'K'], ['c', 37, 20, 37, 8, 1.8, 'L', 'R'], ['c', 37, 7, 37, 6, 1.4, 'K'], ['h', 39, 7, 0]]
    ] },
    prone: { h: 30, f: [
      [['c', 5, 27, 24, 27, 2.4, 'D', 'F'], ['c', 4, 26, 5, 27, 2, 'B', 'b'], ['c', 24, 26.5, 40, 25, 3.4, 'R', 'D'], ['c', 39, 25, 44, 27.5, 1.9, 'R', 'D'], ['c', 44, 27.5, 46, 27.5, 1.5, 'K'], ['h', 41, 15, 2]],
      [['c', 5, 27, 24, 27, 2.4, 'D', 'F'], ['c', 4, 26, 5, 27, 2, 'B', 'b'], ['c', 24, 26.5, 40, 25, 3.4, 'R', 'D'], ['h', 41, 15, 2], ['c', 38, 23.5, 31, 20.5, 1.9, 'L', 'R'], ['c', 31, 20.5, 35, 23, 1.9, 'L', 'R'], ['c', 35, 23.5, 35, 24, 1.5, 'K']]
    ] },
    bird: { h: 30, f: [
      [['c', 20, 16, 20, 26, 2.3, 'F', 'F'], ['c', 20, 26, 11, 26, 2, 'F', 'F'], ['c', 38, 17, 38, 26, 1.8, 'F', 'F'], ['c', 22, 16, 22, 26, 2.3, 'D', 'F'], ['c', 22, 26, 12, 26, 2, 'D', 'F'], ['c', 10, 26, 11, 25, 1.6, 'B', 'b'], ['c', 20, 15, 38, 15, 3.4, 'R', 'D'], ['c', 37, 17, 37, 26, 1.8, 'R', 'D'], ['c', 37, 26.5, 38, 26.5, 1.4, 'K'], ['h', 40, 8, 2]],
      [['c', 20, 15, 4, 13, 2.2, 'F', 'F'], ['c', 3, 13, 2, 12, 1.8, 'b', 'b'], ['c', 22, 16, 22, 26, 2.3, 'D', 'F'], ['c', 22, 26, 12, 26, 2, 'D', 'F'], ['c', 10, 26, 11, 25, 1.6, 'B', 'b'], ['c', 20, 15, 38, 15, 3.4, 'R', 'D'], ['c', 37, 17, 37, 26, 1.8, 'R', 'D'], ['c', 37, 26.5, 38, 26.5, 1.4, 'K'], ['h', 40, 8, 2], ['c', 38, 14, 57, 7, 1.8, 'L', 'R'], ['c', 58, 6.5, 59, 6, 1.4, 'K']]
    ] }
  };
  // Подтягивания: вис и подбородок над перекладиной; лопатки – подъём на 2 пикселя
  (function () {
    POSE.hang.f = POSE.hang.f.map(function (ops) { return ops.map(function (o) { var n = o.slice(); if (o[0] === 'c') { n[2] += 12; n[4] += 12; } else n[2] += 12; return n; }); });
    var hang = POSE.hang.f[0];
    function shift(ops, dy, bent) {
      return ops.map(function (o) {
        if (o[0] === 'r' && o[5] === 'M') return o; // перекладина
        if (o[0] === 'c' && o[6] === 'K' && o[2] < 18) return o; // кисти на перекладине
        if (o[0] === 'c' && o[5] === 1.9 && o[2] === 33) { // руки
          if (!bent) return ['c', o[1], o[2] + dy, o[3], o[4], o[5], o[6], o[7]];
          var hx = o[3], sx = o[1], ex = sx < 32 ? sx - 6 : sx + 6;
          return [['c', sx, o[2] + dy, ex, o[2] + dy + 3, 1.9, 'R', 'D'], ['c', ex, o[2] + dy + 3, hx, o[4], 1.9, 'R', 'D']];
        }
        var n = o.slice();
        if (o[0] === 'c') { n[2] += dy; n[4] += dy; } else if (o[0] === 'r' || o[0] === 'h') n[2] += dy;
        return n;
      }).reduce(function (a, o) { return Array.isArray(o[0]) ? a.concat(o) : a.concat([o]); }, []);
    }
    POSE.scap.f = [hang, shift(hang, -2, false)];
    POSE.pull.f = [hang, shift(hang, -16, true)];
  })();

  function drawPose(cv, name, fr) {
    return D.art().then(function (art) {
      var P = POSE[name]; if (!P || !cv || !art) return;
      var W = 64, H = P.h, g = new Array(W * H).fill(null), pal = art.pal;
      function set(x, y, c) { if (x >= 0 && y >= 0 && x < W && y < H) g[y * W + x] = c; }
      function cap(x1, y1, x2, y2, r, fill, shade) {
        var dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1, len = Math.sqrt(L2) || 1;
        for (var y = Math.floor(Math.min(y1, y2) - r - 1); y <= Math.max(y1, y2) + r + 1; y++) for (var x = Math.floor(Math.min(x1, x2) - r - 1); x <= Math.max(x1, x2) + r + 1; x++) {
          var t = Math.max(0, Math.min(1, ((x + .5 - x1) * dx + (y + .5 - y1) * dy) / L2));
          var px = x1 + t * dx - x - .5, py = y1 + t * dy - y - .5;
          if (px * px + py * py <= r * r) set(x, y, (shade && (dx * py - dy * px) / len > r * .35) ? PC[shade] : PC[fill]);
        }
      }
      var s = art.spr.shakird;
      P.f[fr].forEach(function (o) {
        if (o[0] === 'c') cap(o[1], o[2], o[3], o[4], o[5], o[6], o[7]);
        else if (o[0] === 'r') { for (var y = o[2]; y < o[2] + o[4]; y++) for (var x = o[1]; x < o[1] + o[3]; x++) set(x, y, PC[o[5]]); }
        else if (o[0] === 'h') { // голова: строки 0–13, столбцы 4–13 спрайта; 0 – прямо, 1 – макушка влево, 2 – макушка вправо
          for (var r = 0; r <= 13; r++) for (var c = 4; c <= 13; c++) {
            var ch = s[r][c]; if (ch === '.') continue;
            var X, Y;
            if (o[3] === 0) { X = o[1] + c - 4; Y = o[2] + r; }
            else if (o[3] === 1) { X = o[1] + r; Y = o[2] + (13 - c); }
            else { X = o[1] + (13 - r); Y = o[2] + (c - 4); }
            set(X, Y, pal[ch]);
          }
        }
      });
      var out = g.slice();
      for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) if (!g[y * W + x]) {
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (q) { var X = x + q[0], Y = y + q[1]; return X >= 0 && Y >= 0 && X < W && Y < H && g[Y * W + X]; })) out[y * W + x] = '#131a28';
      }
      var floor = P.floor !== false;
      cv.width = W; cv.height = H + (floor ? 3 : 0);
      var c2 = cv.getContext('2d');
      c2.clearRect(0, 0, cv.width, cv.height);
      if (floor) { c2.fillStyle = '#2C5DA8'; c2.fillRect(2, H, W - 4, 2); c2.fillStyle = '#1b3d78'; c2.fillRect(2, H + 2, W - 4, 1); }
      out.forEach(function (v, i) { if (v) { c2.fillStyle = v; c2.fillRect(i % W, Math.floor(i / W), 1, 1); } });
      cv.style.width = (W * 5) + 'px'; cv.style.height = (cv.height * 5) + 'px';
    });
  }
  var animT = 0;
  function animate(cv, name) {
    clearInterval(animT);
    var fr = 0, frames = [];
    // оба кадра рисуются в отдельные холсты, затем по очереди копируются
    var a = document.createElement('canvas'), b = document.createElement('canvas');
    Promise.all([drawPose(a, name, 0), drawPose(b, name, 1)]).then(function () {
      frames = [a, b];
      function show() {
        if (!document.body.contains(cv)) { clearInterval(animT); return; }
        var f = frames[fr]; cv.width = f.width; cv.height = f.height; cv.style.width = f.style.width; cv.style.height = f.style.height;
        cv.getContext('2d').drawImage(f, 0, 0); fr = 1 - fr;
      }
      show(); animT = setInterval(show, 900);
    });
  }

  /* ---------- CSS ---------- */
  var css = '' +
    '.fit .ch{background:var(--px-bg);color:var(--px-ink);padding:12px}' +
    '.fit .ch-top{display:flex;gap:12px;align-items:stretch}' +
    '.fit .ch-por{flex:none;width:112px;background:#3b2112;display:flex;align-items:flex-end;justify-content:center;padding:22px 0 0;position:relative;overflow:hidden}' +
    '.fit .ch-por canvas{image-rendering:pixelated;max-width:104px;height:auto}' +
    '.fit .ch-por .lv{position:absolute;left:5px;top:4px;font-family:Tiny5,Onest,sans-serif;font-size:13px;color:#E8C060}' +
    '.fit .ch-st{flex:1;display:flex;flex-direction:column;gap:9px;justify-content:center;min-width:0}' +
    '.fit .ch-s .t{display:flex;justify-content:space-between;align-items:baseline;font-family:Tiny5,Onest,sans-serif;font-size:15px;gap:4px}' +
    '.fit .ch-s .t small{font-family:Onest,sans-serif;font-size:11px;opacity:.65;white-space:nowrap}' +
    '.fit .ar2{font-family:"Noto Naskh Arabic",serif;font-size:14px;opacity:.75;margin-left:4px}' +
    '.pbar{height:10px;background:var(--px-btn-lo);margin-top:3px;display:flex;gap:2px;padding:2px}' +
    '.pbar i{flex:1;background:var(--px-btn)}.pbar i.on{background:var(--c)}' +
    '.fit .wk2{display:flex;gap:4px;margin-top:12px}' +
    '.fit .wd{flex:1;text-align:center;font-family:Tiny5,Onest,sans-serif;font-size:12px}' +
    '.fit .wd span{display:block;opacity:.7;margin-bottom:3px}' +
    '.fit .wd b{display:flex;height:28px;align-items:center;justify-content:center;font-weight:400;font-size:13px}' +
    '.fit .wd.cur span{opacity:1;color:var(--px-acc)}.fit .wd.cur b{outline:3px solid var(--px-acc);outline-offset:1px}' +
    '.fit .ch-meas{display:flex;justify-content:space-between;margin-top:10px;font-size:12px;opacity:.85;gap:6px}' +
    '.fit .tip2,.flock .tip2,.ftr .tip2{font-size:12px;opacity:.75;margin-top:8px}' +
    '.fit .ceil{font-size:12px;margin-top:8px;color:var(--px-acc)}' +
    '.fbtn{display:block;width:calc(100% - 6px);margin:14px 3px 3px;border:0;border-radius:0;background:#2C5DA8;color:#fff;font-family:Tiny5,Onest,sans-serif;font-size:17px;padding:11px 12px 14px;text-align:center;' +
      'box-shadow:0 -3px 0 0 var(--px-line),0 3px 0 0 var(--px-line),-3px 0 0 0 var(--px-line),3px 0 0 0 var(--px-line),inset 0 -4px 0 0 rgba(0,0,0,.3)}' +
    '.fbtn small{display:block;font-family:Onest,sans-serif;font-size:11px;opacity:.85;margin-top:2px}' +
    '.fbtn.alt{background:var(--px-btn);color:var(--px-ink);box-shadow:0 -3px 0 0 var(--px-line),0 3px 0 0 var(--px-line),-3px 0 0 0 var(--px-line),3px 0 0 0 var(--px-line),inset 0 -4px 0 0 var(--px-btn-lo)}' +
    '.fbtn:active{transform:translateY(2px)}.fbtn:disabled{opacity:.5}' +
    '.flink{display:block;margin:10px auto 0;background:none;border:0;color:var(--ink2);font-size:13px;text-decoration:underline;text-underline-offset:3px}' +
    '.ftr{background:var(--px-bg);color:var(--px-ink);padding:12px;margin:3px}' +
    '.ftr .sub{font-size:12px;opacity:.7}' +
    '.ftr h3{font-family:Tiny5,Onest,sans-serif;font-weight:400;font-size:20px;color:var(--px-acc);margin:4px 0 2px}' +
    '.ftr .steps{display:flex;gap:4px;margin:12px 0}' +
    '.ftr .steps i{flex:1;height:8px;background:var(--px-btn-lo)}.ftr .steps i.on{background:var(--px-acc)}.ftr .steps i.cur{background:#E8C060}' +
    '.ftr .pose{background:#e3d3b0;min-height:150px;display:flex;align-items:center;justify-content:center;margin:3px;padding:8px 0}' +
    '.ftr .pose canvas{image-rendering:pixelated;max-width:100%;height:auto}' +
    '.ftr .ex{font-family:Tiny5,Onest,sans-serif;font-size:22px;margin:14px 3px 2px}' +
    '.ftr .cue{font-size:13px;line-height:1.45;margin:6px 3px;padding-left:18px}.ftr .cue li{margin-bottom:3px}' +
    '.ftr .set{display:flex;justify-content:space-between;align-items:center;margin:14px 3px 0;font-family:Tiny5,Onest,sans-serif;font-size:16px}' +
    '.ftr .set b{font-family:Onest,sans-serif;font-weight:600;font-size:30px;color:var(--px-acc)}.ftr .set b small{font-family:Tiny5,Onest,sans-serif;font-weight:400;font-size:14px;color:var(--px-ink)}' +
    '.ftr .note{font-size:12px;opacity:.7;margin:2px 3px 0}' +
    '.ftr .row3{display:flex;gap:6px;margin:8px 3px 0}' +
    '.ftr .tbig{display:block;width:calc(100% - 6px);margin:10px 3px 0;min-height:84px;border:0;border-radius:0;background:#2C5DA8;color:#fff;font-family:Tiny5,Onest,sans-serif;font-size:26px}' +
    '.ftr .tbig:active,.ftr .row3 button:active{transform:translateY(2px)}' +
    '.ftr .row3.tc button{min-height:68px;font-size:20px}' +
    '.fbtn.big{font-size:24px;padding:24px 12px 26px;margin-top:18px}' +
    '.ftr .timer.rest{font-size:72px;margin:22px 0 4px}.ftr .timer.end{color:#4f884c}' +
    '.ftr .nx{text-align:center;font-size:14px;margin:6px 3px 0}.ftr .nx b{display:block;font-family:Tiny5,Onest,sans-serif;font-weight:400;font-size:18px;color:var(--px-acc);margin-top:4px}' +
    '.ftr .row3 button{flex:1;text-align:center;padding:10px 0;border:0;border-radius:0;background:var(--px-btn);color:var(--px-ink);font-family:Tiny5,Onest,sans-serif;font-size:14px;box-shadow:inset 0 -3px 0 var(--px-btn-lo)}' +
    '.ftr .row3 button.on{background:#4f884c;color:#fff;box-shadow:none}.ftr .row3 button.go{background:#2C5DA8;color:#fff;box-shadow:none}' +
    '.ftr .timer{font-family:Tiny5,Onest,sans-serif;font-size:56px;text-align:center;margin:14px 0 0;color:var(--px-acc);cursor:pointer;user-select:none}' +
    '.ftr .tbig.run{background:#7A3FB8}.ftr .timer.run:not(.rest){color:#7A3FB8}html[data-theme="dark"] .ftr .timer.run:not(.rest){color:#B48AF0}' +
    '.ftr .sds{display:flex;gap:6px;margin:14px 3px 0}.ftr .sds span{flex:1;text-align:center;padding:9px 0;background:var(--px-btn-lo);font-family:Tiny5,Onest,sans-serif;font-size:15px}' +
    '.ftr .sds .cur{background:#E8C060;color:#3b2112}.ftr .sds .ok{background:#4f884c;color:#fff}' +
    '.ftr .tlab{font-size:12px;opacity:.7;text-align:center}.ftr .tbig:disabled{opacity:.35}' +
    '.ftr .mrow{display:flex;justify-content:space-between;align-items:center;margin-top:12px;font-family:Tiny5,Onest,sans-serif;font-size:16px}' +
    '.ftr .stp2{display:flex;align-items:center}.ftr .stp2 button{width:40px;height:40px;border:0;border-radius:0;background:var(--px-btn);color:var(--px-ink);font-size:20px;box-shadow:inset 0 -3px 0 var(--px-btn-lo)}' +
    '.ftr .stp2 input{width:80px;text-align:center;font-family:Tiny5,Onest,sans-serif;font-size:22px;border:0;background:transparent;color:var(--px-ink)}' +
    '.ftr .mh{font-family:Tiny5,Onest,sans-serif;font-size:14px;margin:16px 0 6px}' +
    '.ftr canvas.chart{image-rendering:pixelated;width:100%;aspect-ratio:160/56}' +
    '.ftr .mleg{display:flex;justify-content:space-between;font-size:12px;margin-top:6px;gap:8px}' +
    '.ftr .chips{display:flex;gap:4px;margin-top:8px}.ftr .chips button{flex:1;padding:9px 0;border:0;border-radius:0;background:var(--px-btn);color:var(--px-ink);font-family:Tiny5,Onest,sans-serif;font-size:13px;box-shadow:inset 0 -3px 0 var(--px-btn-lo)}' +
    '.ftr .chips button.on{background:var(--px-acc);color:#fff;box-shadow:none}' +
    '.flock{background:var(--px-bg);color:var(--px-ink);padding:14px;margin:12px 3px 3px}' +
    '.flock .t{font-family:Tiny5,Onest,sans-serif;font-size:18px;color:#ae394a}' +
    '.flock .need{display:flex;justify-content:space-between;font-family:Tiny5,Onest,sans-serif;font-size:15px;margin-top:8px}' +
    '.fdone{font-family:Tiny5,Onest,sans-serif;font-size:22px;color:var(--px-acc);text-align:center;margin:18px 0 4px}' +
    '.fbr{margin:16px 3px 0;padding:10px;background:var(--px-bg);color:var(--px-ink);box-shadow:0 -3px 0 0 var(--px-line),0 3px 0 0 var(--px-line),-3px 0 0 0 var(--px-line),3px 0 0 0 var(--px-line)}' +
    '.fbr .t{display:flex;justify-content:space-between;align-items:baseline;font-family:Tiny5,Onest,sans-serif;font-size:16px}.fbr .t small{font-family:Onest,sans-serif;font-size:12px;opacity:.7}' +
    '.fbr .fbtn{margin:12px 0 0;width:100%}.fbr .fdone{font-size:17px;margin:12px 0 2px}.fbr .q{font-size:13px;margin-top:10px}' +
    '.fbr .row3{display:flex;gap:6px;margin-top:8px}.fbr .row3 button{flex:1;padding:12px 0;border:0;border-radius:0;background:var(--px-btn);color:var(--px-ink);font-family:Tiny5,Onest,sans-serif;font-size:15px;box-shadow:inset 0 -3px 0 var(--px-btn-lo)}.fbr .row3 button.go{background:#2C5DA8;color:#fff;box-shadow:none}' +
    '.fgain{display:flex;justify-content:center;align-items:baseline;gap:14px;font-family:Tiny5,Onest,sans-serif;font-size:32px;line-height:1.1;margin:14px 0 10px}.fgain b{font-weight:400;font-size:64px}' +
    '.fgain.s{color:#8f2f3f}.fgain.n{color:#2f4f8f}.fgain.k{color:#3f7a3c}' +
    'html[data-theme="dark"] .fgain.s{color:#F08C9C}html[data-theme="dark"] .fgain.n{color:#8FB4FF}html[data-theme="dark"] .fgain.k{color:#8FD48A}';
  function injectCss() { if (document.getElementById('fit-css')) return; var s = document.createElement('style'); s.id = 'fit-css'; s.textContent = css; document.head.appendChild(s); }

  /* ---------- карточка «Мансур» ---------- */
  function bar(n, of, col) { var h = '<div class="pbar" style="--c:' + col + '">'; for (var i = 0; i < of; i++) h += '<i class="' + (i < n ? 'on' : '') + '"></i>'; return h + '</div>'; }
  function statHtml(t) {
    var xp = ST.xp[t], L = lvl(xp), a = thr(L), b = thr(L + 1);
    return '<div class="ch-s"><div class="t"><span>' + T[t].name + ' ' + L + '<span class="ar2">' + T[t].ar + '</span></span><small>' + (xp - a) + ' / ' + (b - a) + '</small></div>' +
      bar(Math.floor((xp - a) / (b - a) * 10), 10, T[t].col) + '</div>';
  }
  function weekHtml() {
    return '<div class="wk2">' + week().map(function (c) {
      var st, txt;
      if (c.t === 'r') { st = 'background:var(--px-btn-lo);color:var(--px-ink);opacity:.7'; txt = '–'; }
      else if (c.miss) { st = 'background:var(--px-btn);opacity:.45'; txt = ''; }
      else if (c.done) { st = 'background:' + T[c.t].col + ';color:#fff'; txt = '✓'; }
      else { st = 'background:var(--px-btn);color:' + T[c.t].col + ';box-shadow:inset 0 0 0 2px ' + T[c.t].col; txt = T[c.t].short; }
      return '<div class="wd' + (c.cur ? ' cur' : '') + '"><span>' + c.day + '</span><b style="' + st + '">' + txt + '</b></div>';
    }).join('') + '</div>';
  }
  function measDue() { var m = MEAS[MEAS.length - 1]; return !m || diff(today(), m.d) >= 7; }
  function fmt1(x) { return String(x).replace('.', ','); }
  function ceilings() {
    var out = [];
    if (!ST.bar && atCeil('row')) out.push('Тяга упёрлась в потолок. Пора купить турник и отметить его в настройках.');
    else if (atCeil('row') && hasInv('fd')) out.push('Тяга упёрлась в потолок: для роста нужна гантель тяжелее.');
    if (atCeil('lunge') && hasInv('fd')) out.push('Присед с гантелью упёрся в потолок: нужна гантель тяжелее.');
    return out;
  }
  function atCeil(id) { var e = ST.ex[id], st = EX[id]; return e.st === st.length - 1 && e.n >= st[e.st].max; }
  function card() {
    injectCss();
    if (loadErr) return '<div class="card fit"><h2 class="h">Мансур</h2><div class="empty">' + esc(loadErr) + '</div><button class="ghost" id="fit-retry">Повторить</button></div>';
    if (!ready) return '<div class="card fit"><h2 class="h">Мансур</h2><div class="empty">Загрузка…</div></div>';
    var L = body(), tp = todayPlan(), m = MEAS[MEAS.length - 1], due = measDue();
    var h = '<div class="card fit"><h2 class="h">Мансур</h2><div class="ch pxf">' +
      '<div class="ch-top"><div class="ch-por"><span class="lv">Тело ' + L + '</span><canvas id="fit-spr"></canvas></div><div class="ch-st">' +
      statHtml('s') + statHtml('n') + statHtml('k') + '</div></div>' + weekHtml() +
      '<div class="ch-meas"><span>Вес ' + (m ? fmt1(m.kg) + ' кг' : '–') + '</span><span>Талия ' + (m ? fmt1(m.cm) + ' см' : '–') + '</span>' +
      (due ? '' : '<span>Замер через ' + (7 - diff(today(), m.d)) + ' ' + plural(7 - diff(today(), m.d), 'день', 'дня', 'дней') + '</span>') + '</div>' +
      (due ? '<button class="fbtn alt" id="fit-meas" style="margin-top:12px">Замер недели</button>' : '') +
      ceilings().map(function (t) { return '<div class="ceil">' + esc(t) + '</div>'; }).join('') +
      '</div>';
    var sets = setsNow(), now = nowGet();
    var doneHtml = tp.done ? '<div class="fdone" style="font-size:17px">Сегодня: ' + T[tp.t].name + ' – выполнено</div>' : '', ex = extraOn(today());
    if (now) h += doneHtml + '<button class="fbtn" id="fit-go">Продолжить' + (now.x ? ' дополнительную' : '') + ': ' + T[now.t].name + '<small>упражнение ' + (now.i + 1) + ' из ' + now.l.length + ' · подход ' + now.k + ' из ' + now.sets + '</small></button>' +
      '<button class="flink" id="fit-over">Начать заново</button>';
    else if (tp.done) h += doneHtml + (ex ? '<div class="fdone" style="font-size:17px;margin-top:6px">Дополнительная: ' + T[ex.t].name + ' – выполнено</div>' :
      '<button class="fbtn" id="fit-extra">Пройти дополнительную тренировку<small>+' + XP_EXTRA + '</small></button>');
    else if (tp.t === 'r') h += '<div class="fdone" style="font-size:17px">Сегодня отдых</div><button class="flink" id="fit-anyway">Всё равно потренироваться</button>';
    else {
      var n = dayEx(tp.t).length;
      h += '<button class="fbtn" id="fit-go">Сегодня: ' + T[tp.t].name + '<small>' + minutes(tp.t, sets) + ' ' + plural(minutes(tp.t, sets), 'минута', 'минуты', 'минут') + ' · ' + n + ' ' + plural(n, 'упражнение', 'упражнения', 'упражнений') + '</small></button>' +
        '<button class="flink" id="fit-min">Только минимум – по одному подходу</button>' +
        '<button class="fbtn alt" disabled>Пройти дополнительную тренировку<small>+' + XP_EXTRA + ' · откроется после основной</small></button>';
    }
    h += brCard() + '<button class="flink" id="fit-set">Настройки</button></div>';
    return h;
  }
  function bind() {
    if (document.getElementById('fit-retry')) document.getElementById('fit-retry').onclick = function () { loadErr = ''; load(); };
    if (!ready) return;
    var cv = document.getElementById('fit-spr'); if (cv) drawSprite(cv, body());
    var tp = todayPlan();
    function on(id, f) { var b = document.getElementById(id); if (b) b.onclick = f; }
    on('fit-go', function () { var now = nowGet(); if (now) session(now.t, now.m, now, now.x); else session(tp.t, false); });
    on('fit-extra', extraPick);
    on('fit-over', function () { nowDel(); if (D.rerender) D.rerender(); });
    on('fit-min', function () { session(tp.t, true); });
    on('fit-anyway', function () { session(ST.next, false); });
    on('fit-meas', measOpen);
    on('fit-set', settings);
    on('br-go', brSession);
    on('br-up', function () { ST.br.lv = Math.min(BL.length - 1, ST.br.lv + 1); ST.br.at = today(); ST.br.no = ''; saveState().catch(function (e) { D.toast(e.message, true); }); if (D.rerender) D.rerender(); });
    on('br-no', function () { ST.br.no = today(); saveState().catch(function (e) { D.toast(e.message, true); }); if (D.rerender) D.rerender(); });
  }
  function quest() {
    if (!ready) return null;
    var tp = todayPlan();
    if (tp.t === 'r' && !tp.done) return { t: 'Тренировка тела', n: 'отдых', ok: true };
    return { t: 'Тренировка тела', n: tp.done ? '1 / 1' : '0 / 1', ok: tp.done };
  }

  /* ---------- стороны ----------
     Удержание на каждую сторону (боковая планка): «Сделал первую сторону» сразу запускает таймер второй,
     «Завершил подход» заканчивает. Какая сторона идёт, видно на экране. */
  function sideShow(sd) {
    Array.prototype.forEach.call(document.querySelectorAll('#fit-sds span'), function (x, j) { x.className = j < sd ? 'ok' : (j === sd ? 'cur' : ''); });
    document.getElementById('fit-done').textContent = sd ? 'Завершил подход' : 'Сделал первую сторону';
  }

  /* ---------- тренировка ---------- */
  // Место остановки: тип, номер подхода, оценки, конец отдыха. Хранится до завершения тренировки, в тот же день
  // (и ещё 3 часа, если занятие перешло через полночь)
  var NOW_KEY = 'fit:now', nowMem = null;
  function nowSet(o) { o.d = today(); o.at = Date.now(); nowMem = o; try { localStorage.setItem(NOW_KEY, JSON.stringify(o)); } catch (e) {} }
  function nowDel() { nowMem = null; try { localStorage.removeItem(NOW_KEY); } catch (e) {} }
  function nowGet() {
    var o = nowMem;
    if (!o) { try { o = JSON.parse(localStorage.getItem(NOW_KEY) || 'null'); } catch (e) { o = null; } }
    if (!o || !T[o.t] || !Array.isArray(o.l) || !o.l.every(function (id) { return EX[id]; }) || !(o.i < o.l.length) || !(o.k <= o.sets) || (o.x ? extraOn(o.x) : doneOn(today()))) return null;
    return o.d === today() || Date.now() - o.at < 3 * 36e5 ? o : null;
  }
  var tm = { left: 0, run: false, id: 0, total: 0, lab: '', end: 0, done: null };
  var actx = null;
  function audioUnlock() {
    try { var A = window.AudioContext || window.webkitAudioContext; if (!A) return; if (!actx) actx = new A(); if (actx.state === 'suspended') actx.resume(); } catch (e) { actx = null; }
  }
  function beep() {
    try {
      if (!actx) return;
      [0, 0.28].forEach(function (d) {
        var o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + d;
        o.type = 'sine'; o.frequency.value = 880; o.connect(g); g.connect(actx.destination);
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
        o.start(t0); o.stop(t0 + 0.22);
      });
    } catch (e) {}
  }
  function timerSet(sec, lab, done) { clearInterval(tm.id); tm = { left: sec, total: sec, run: false, id: 0, lab: lab, end: 0, done: done || null }; timerShow(); }
  function timerShow() {
    var el = document.getElementById('fit-t'); if (!el) { clearInterval(tm.id); return; }
    var m = Math.floor(tm.left / 60), s = tm.left % 60;
    el.textContent = m + ':' + (s < 10 ? '0' : '') + s;
    el.classList.toggle('end', tm.left === 0);
    // пока идёт отсчёт, цифры и кнопка «Запустить» фиолетовые
    var on = tm.run && tm.left > 0, go = document.getElementById('fit-ts');
    el.classList.toggle('run', on); if (go) go.classList.toggle('run', on);
    var lab = document.getElementById('fit-tl'); if (lab) lab.textContent = tm.lab;
  }
  function timerStart() {
    if (tm.run || tm.left <= 0) return;
    audioUnlock();
    tm.run = true; tm.end = Date.now() + tm.left * 1000; timerShow();
    var tick = function () {
      if (!document.getElementById('fit-t')) { clearInterval(tm.id); tm.run = false; return; }
      var left = Math.max(0, Math.ceil((tm.end - Date.now()) / 1000));
      if (left !== tm.left) { tm.left = left; timerShow(); }
      if (left === 0) { clearInterval(tm.id); tm.run = false; D.haptic('success'); beep(); if (tm.done) tm.done(); }
    };
    tm.id = setInterval(tick, 250);
  }
  function timerPause() { if (!tm.run) return; clearInterval(tm.id); tm.run = false; tm.left = Math.max(0, Math.ceil((tm.end - Date.now()) / 1000)); timerShow(); }
  function timerRestart() { clearInterval(tm.id); tm.run = false; tm.left = tm.total; timerShow(); }
  function timerToggle() { if (tm.run) timerPause(); else timerStart(); }

  function extraPick() {
    if (!extraOpen()) return;
    var sets = setsNow();
    D.open('Дополнительная тренировка'); D.prog(0);
    D.body('<div class="ftr pxf">' + CYCLE.map(function (t) {
      var m = minutes(t, sets);
      return '<button class="fbtn big" data-x="' + t + '" style="background:' + T[t].col + '">' + T[t].name + '<small>' + m + ' ' + plural(m, 'минута', 'минуты', 'минут') + ' · ' +
        dayEx(t).map(function (id) { return esc(stp(id).name); }).join(', ') + '</small></button>';
    }).join('') + '</div>');
    Array.prototype.forEach.call(document.querySelectorAll('.ftr [data-x]'), function (b) {
      b.onclick = function () { D.haptic('tap'); session(b.getAttribute('data-x'), false, null, today()); };
    });
  }
  // extra – день дополнительной тренировки (к нему она и относится, даже если закончена после 2:00), у основной пусто
  function session(t, minimum, from, extra) {
    var td = today();
    // перерыв дольше недели: нормы ниже на 10% (один раз за перерыв)
    var last = lastDate();
    if (last && diff(td, last) > 7 && ST.brk !== last) {
      Object.keys(ST.ex).forEach(function (id) { var e = ST.ex[id], s = EX[id][e.st]; e.n = Math.max(s.min, Math.round(e.n * 0.9)); });
      ST.brk = last;
    }
    // круговая схема: k-й подход каждого упражнения по очереди, затем следующий круг
    var list = dayEx(t), sets = minimum ? 1 : setsNow(), i = 0, k = 1, sd = 0, feel = {};
    if (from) { list = from.l; sets = from.sets; i = from.i; k = from.k; sd = from.sd ? 1 : 0; feel = from.feel || {}; }
    // начатая тренировка запоминается после первого «Сделал»
    function place(end) { if (i || k > 1 || sd) nowSet({ t: t, m: minimum, l: list, sets: sets, i: i, k: k, sd: sd, feel: feel, end: end || 0, x: extra || '' }); }
    var total = list.length * sets;
    D.open(T[t].name);
    function stepsHtml(pos) { var h = ''; for (var j = 0; j < total; j++) h += '<i class="' + (j < pos ? 'on' : (j === pos ? 'cur' : '')) + '"></i>'; return h; }
    function render() {
      place();
      var id = list[i], e = ST.ex[id], s = stp(id);
      var pos = (k - 1) * list.length + i;
      D.prog(pos / total);
      var unit = s.sec ? 'сек' : '', lastSet = k === sets;
      var f = feel[id] == null ? 1 : feel[id];
      var h = '<div class="ftr pxf"><div class="sub">' + T[t].name + ' · упражнение ' + (i + 1) + ' из ' + list.length + '</div><h3>' + esc(s.name) + '</h3>' +
        '<div class="steps">' + stepsHtml(pos) + '</div><div class="pose pxf"><canvas id="fit-pose"></canvas></div>' +
        '<div class="ex">Подход ' + k + ' из ' + sets + '</div><ul class="cue">' + s.cues.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' +
        '<div class="set"><span>Норма подхода</span><b>' + e.n + (unit || s.side ? ' <small>' + (unit ? 'сек' : '') + (s.side ? (unit ? ' ' : '') + 'на сторону' : '') + '</small>' : '') + '</b></div>' +
        '<div class="note">ступень ' + (e.st + 1) + ' из ' + EX[id].length + '</div>' +
        (s.sec && s.side ? '<div class="sds" id="fit-sds"><span>Левая сторона</span><span>Правая сторона</span></div>' : '') +
        (s.sec ? '<div class="timer" id="fit-t">0:00</div>' +
        '<button class="tbig" id="fit-ts">Запустить</button>' +
        '<div class="row3 tc"><button id="fit-tp">Пауза</button><button id="fit-tr">Рестарт</button></div>' : '') +
        (lastSet && !minimum ? '<div class="note" style="margin-top:14px">Как далось?</div><div class="row3" id="fit-feel">' +
          ['Легко', 'Норм', 'Тяжело'].map(function (x, q) { return '<button data-q="' + q + '" class="' + (q === f ? 'on' : '') + '">' + x + '</button>'; }).join('') + '</div>' : '') +
        '<button class="fbtn big" id="fit-done">Сделал</button></div>';
      D.body(h);
      animate(document.getElementById('fit-pose'), s.pose);
      clearInterval(tm.id);
      if (s.sec) {
        timerSet(e.n, '');
        if (s.side) sideShow(sd);
        document.getElementById('fit-ts').onclick = timerStart;
        document.getElementById('fit-tp').onclick = timerPause;
        document.getElementById('fit-tr').onclick = timerRestart;
        document.getElementById('fit-t').onclick = timerToggle;
      }
      var fb = document.getElementById('fit-feel');
      if (fb) Array.prototype.forEach.call(fb.querySelectorAll('button'), function (b) {
        b.onclick = function () { feel[id] = Number(b.getAttribute('data-q')); place(); Array.prototype.forEach.call(fb.querySelectorAll('button'), function (x) { x.classList.toggle('on', x === b); }); };
      });
      document.getElementById('fit-done').onclick = function () {
        D.haptic('tap');
        audioUnlock();
        if (s.sec && s.side && !sd) {
          sd = 1; place(); sideShow(1); timerSet(e.n, ''); timerStart();
          // двойное касание не должно завершить и вторую сторону
          var btn = this; btn.disabled = true; setTimeout(function () { btn.disabled = false; }, 700);
          return;
        }
        sd = 0;
        var restSec = REST[id];
        if (i < list.length - 1) i++;
        else if (k < sets) { i = 0; k++; }
        else {
          // нормы растут по итогам всей тренировки: прерванную можно продолжить или начать заново без двойного роста
          if (!minimum) list.forEach(function (x) { progress(x, feel[x] == null ? 1 : feel[x]); });
          nowDel();
          finish(t, minimum, extra); return;
        }
        rest(restSec);
      };
    }
    function rest(sec) {
      var id = list[i], e = ST.ex[id], s = stp(id), pos = (k - 1) * list.length + i;
      D.prog(pos / total);
      var norm = e.n + (s.sec ? ' сек' : '') + (s.side ? ' на сторону' : '');
      D.body('<div class="ftr pxf"><div class="sub">' + T[t].name + '</div><h3>Отдых</h3>' +
        '<div class="steps">' + stepsHtml(pos) + '</div>' +
        '<div class="timer rest" id="fit-t">0:00</div><div class="tlab" id="fit-tl"></div>' +
        '<div class="nx">Дальше, подход ' + k + ' из ' + sets + '<b>' + esc(s.name) + '</b>' + esc(norm) + '</div>' +
        '<div class="pose pxf" style="margin-top:14px"><canvas id="fit-pose"></canvas></div>' +
        '<button class="fbtn big" id="fit-next">К подходу</button></div>');
      animate(document.getElementById('fit-pose'), s.pose);
      timerSet(sec, '', function () { var l = document.getElementById('fit-tl'); if (l) l.textContent = 'Пора к подходу'; });
      place(Date.now() + sec * 1000);
      timerStart();
      document.getElementById('fit-next').onclick = function () { D.haptic('tap'); clearInterval(tm.id); tm.run = false; render(); };
    }
    var left = from && from.end ? Math.ceil((from.end - Date.now()) / 1000) : 0;
    if (left > 0) rest(left); else render();
  }
  function progress(id, f) {
    var e = ST.ex[id], steps = EX[id], s = steps[e.st];
    e.n += (s.sec ? [5, 3, 0] : [2, 1, 0])[f];
    e.h = f === 2 ? (e.h || 0) + 1 : 0;
    if (e.h >= 4) { e.n = Math.max(s.min, Math.round(e.n * 0.8)); e.h = 0; } // разгрузка после четырёх «Тяжело» подряд
    if (e.n > s.max) {
      if (e.st < steps.length - 1) { e.st++; e.n = steps[e.st].min; e.h = 0; }
      else e.n = s.max;
    }
  }
  function finish(t, minimum, extra) {
    var td = extra || today(), last = lastDate(), before = lvl(ST.xp[t]);
    var gap = last ? diff(td, last) : 0;
    var gain = extra ? XP_EXTRA : minimum ? XP_MIN : XP_FULL;
    if (!extra && last && gap >= 3 && !doneOn(td)) gain = Math.round(gain * 1.5);
    var first = extra ? !extraOn(td) : !doneOn(td);
    if (first) {
      ST.xp[t] += gain;
      ST.top[t] = Math.max(ST.top[t] || 1, lvl(ST.xp[t]));
      LOG.push({ d: td, t: t, f: !minimum, x: !!extra });
      if (!extra && t === ST.next) ST.next = CYCLE[(CYCLE.indexOf(t) + 1) % 3];
      ST.dec = '';
    }
    D.prog(1);
    var after = lvl(ST.xp[t]);
    D.body('<div class="ftr pxf"><div class="fdone">' + (extra ? 'Дополнительная тренировка' : 'Тренировка') + ' выполнена</div>' +
      (first ? '<div class="fgain ' + t + '"><span>' + T[t].name + '</span><b>+' + gain + '</b></div>' +
        (after > before ? '<div class="fdone" style="font-size:17px">' + T[t].name + ': уровень ' + after + '</div>' : '') : '<div class="tlab">Сегодня опыт уже начислен</div>') +
      '<div class="tlab" id="fit-sv" style="margin-top:10px">Сохраняю…</div><button class="fbtn" id="fit-close">Закрыть</button></div>');
    document.getElementById('fit-close').onclick = function () { D.close(); };
    saveAll().then(function () {
      var sv = document.getElementById('fit-sv'); if (sv) sv.textContent = 'Сохранено';
      if (first && !extra) D.habitDone('Тренировка', td);
    }).catch(function (e) { var sv = document.getElementById('fit-sv'); if (sv) sv.textContent = e.message; D.toast(e.message, true); });
    D.haptic('success');
  }

  /* ---------- замер ---------- */
  function measOpen() {
    var m = MEAS[MEAS.length - 1], kg = m ? m.kg : 82, cm = m ? m.cm : 86;
    D.open('Замер недели'); D.prog(0);
    D.body('<div class="ftr pxf"><div class="tip2" style="margin-top:0">Утром, натощак, до еды. Талия – на уровне пупка, на спокойном выдохе, лента без натяжения.</div>' +
      '<div class="mrow"><span>Вес, кг</span><div class="stp2"><button data-f="kg" data-d="-0.1">–</button><input id="fit-kg" inputmode="decimal" value="' + fmt1(kg) + '"><button data-f="kg" data-d="0.1">+</button></div></div>' +
      '<div class="mrow"><span>Талия, см</span><div class="stp2"><button data-f="cm" data-d="-0.5">–</button><input id="fit-cm" inputmode="decimal" value="' + fmt1(cm) + '"><button data-f="cm" data-d="0.5">+</button></div></div>' +
      '<button class="fbtn" id="fit-msave">Записать</button>' + chartHtml() + '</div>');
    drawChart();
    Array.prototype.forEach.call(document.querySelectorAll('.stp2 button'), function (b) {
      b.onclick = function () {
        var inp = document.getElementById('fit-' + b.getAttribute('data-f'));
        var v = Number(String(inp.value).replace(',', '.')) || 0;
        v = Math.round((v + Number(b.getAttribute('data-d'))) * 10) / 10;
        inp.value = fmt1(v);
      };
    });
    document.getElementById('fit-msave').onclick = function () {
      var kgv = Number(String(document.getElementById('fit-kg').value).replace(',', '.'));
      var cmv = Number(String(document.getElementById('fit-cm').value).replace(',', '.'));
      if (!(kgv >= 30 && kgv <= 250) || !(cmv >= 40 && cmv <= 200)) { D.toast('Проверьте вес и талию', true); return; }
      var td = today();
      MEAS = MEAS.filter(function (x) { return x.d !== td; });
      MEAS.push({ d: td, kg: Math.round(kgv * 10) / 10, cm: Math.round(cmv * 10) / 10 });
      this.disabled = true;
      setItem('fit_m', packMeas()).then(function () { D.toast('Замер записан'); D.close(); })
        .catch(function (e) { D.toast(e.message, true); var b = document.getElementById('fit-msave'); if (b) b.disabled = false; });
    };
  }
  function chartHtml() {
    if (MEAS.length < 2) return '';
    var a = MEAS.slice(-6), f = a[0], l = a[a.length - 1];
    return '<div class="mh">Последние ' + a.length + ' ' + plural(a.length, 'замер', 'замера', 'замеров') + '</div><canvas class="chart" id="fit-ch" width="160" height="56"></canvas>' +
      '<div class="mleg"><span style="color:#2C5DA8">■ талия ' + fmt1(f.cm) + ' → ' + fmt1(l.cm) + '</span><span style="color:#ae394a">■ вес ' + fmt1(f.kg) + ' → ' + fmt1(l.kg) + '</span></div>';
  }
  function drawChart() {
    var cv = document.getElementById('fit-ch'); if (!cv) return;
    var a = MEAS.slice(-6), c = cv.getContext('2d'), n = a.length, stepX = 144 / Math.max(1, n - 1);
    c.clearRect(0, 0, 160, 56);
    c.fillStyle = 'rgba(128,110,80,.25)'; for (var i = 0; i < n; i++) c.fillRect(8 + Math.round(i * stepX), 4, 1, 48);
    function line(vals, col) {
      var mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals); if (mx - mn < 1) { mx += .5; mn -= .5; }
      var pts = vals.map(function (v, i) { return [8 + i * stepX, 50 - (v - mn) / (mx - mn) * 44]; });
      c.fillStyle = col;
      for (var q = 0; q < pts.length - 1; q++) { var p = pts[q], r = pts[q + 1]; for (var t = 0; t <= 1; t += .02) c.fillRect(Math.round(p[0] + (r[0] - p[0]) * t), Math.round(p[1] + (r[1] - p[1]) * t), 1, 2); }
      pts.forEach(function (p) { c.fillRect(Math.round(p[0]) - 2, Math.round(p[1]) - 2, 4, 4); });
    }
    line(a.map(function (m) { return m.cm; }), '#2C5DA8');
    line(a.map(function (m) { return m.kg; }), '#ae394a');
  }

  /* ---------- настройки ---------- */
  function settings() {
    D.open('Настройки тренировок'); D.prog(0);
    function draw() {
      D.body('<div class="ftr pxf"><div class="mh" style="margin-top:0">День отдыха</div><div class="chips" id="fit-rest">' +
        DAYS.map(function (d, i) { return '<button data-i="' + i + '" class="' + (i === ST.rest ? 'on' : '') + '">' + d + '</button>'; }).join('') + '</div>' +
        '<div class="mh">Турник</div><div class="chips" id="fit-bar"><button data-v="0" class="' + (!ST.bar ? 'on' : '') + '">Нет</button><button data-v="1" class="' + (ST.bar ? 'on' : '') + '">Есть</button></div>' +
        '<div class="tip2">С турником в дни «Сила» добавляются подтягивания: вис, подъём лопаток, негативы, с резиной, полные.</div>' +
        '<div class="mh">Гантель</div><div class="chips" id="fit-db"><button data-v="0" class="' + (ST.db === false ? 'on' : '') + '">Нет</button><button data-v="1" class="' + (ST.db !== false ? 'on' : '') + '">Есть</button></div>' +
        '<div class="mh">Диван или стул</div><div class="chips" id="fit-sofa"><button data-v="0" class="' + (ST.sofa === false ? 'on' : '') + '">Нет</button><button data-v="1" class="' + (ST.sofa !== false ? 'on' : '') + '">Есть</button></div>' +
        '<div class="tip2">Без них упражнения заменяются на такие же по сложности, норма и ступень сохраняются.</div>' +
        '<button class="fbtn" id="fit-sclose">Готово</button></div>');
      Array.prototype.forEach.call(document.querySelectorAll('#fit-rest button'), function (b) { b.onclick = function () { setRest(Number(b.getAttribute('data-i'))); draw(); }; });
      Array.prototype.forEach.call(document.querySelectorAll('#fit-bar button'), function (b) { b.onclick = function () { ST.bar = b.getAttribute('data-v') === '1'; draw(); }; });
      Array.prototype.forEach.call(document.querySelectorAll('#fit-db button'), function (b) { b.onclick = function () { ST.db = b.getAttribute('data-v') === '1'; draw(); }; });
      Array.prototype.forEach.call(document.querySelectorAll('#fit-sofa button'), function (b) { b.onclick = function () { ST.sofa = b.getAttribute('data-v') === '1'; draw(); }; });
      document.getElementById('fit-sclose').onclick = function () {
        saveState().then(function () { D.close(); if (D.rerender) D.rerender(); }).catch(function (e) { D.toast(e.message, true); });
      };
    }
    draw();
  }

  /* ---------- сцены ---------- */
  function tagOf(scene, choice) { return TAG[scene] && TAG[scene][choice] || ''; }
  function liveBonus(scene, choice) { var t = tagOf(scene, choice); return t && ready ? Math.floor(lvl(ST.xp[t]) / 2) : 0; }
  function keepBonus(scene, choice, b) {
    if (!ready || !tagOf(scene, choice)) return;
    ST.rb[scene] = b; saveState().catch(function () {});
  }
  function pastBonus(scene, choice) { return ready && tagOf(scene, choice) && ST.rb[scene] ? ST.rb[scene] : 0; }
  function gate(scene) {
    var g = GATE[scene]; if (!g || !ready) return null;
    var L = lvl(ST.xp[g.t]); if (L >= g.need) return null;
    var a = thr(L), b = thr(L + 1), xp = ST.xp[g.t], left = thr(g.need) - xp, n = Math.ceil(left / XP_FULL);
    return { html: '<div class="flock pxf"><div class="t">Сцена закрыта</div><div style="font-size:13px;margin-top:6px">' + esc(g.text) + '</div>' +
      '<div class="need"><span>' + T[g.t].name + ' ' + g.need + '</span><span style="color:#ae394a">сейчас ' + L + ' · ' + (xp - a) + '/' + (b - a) + '</span></div>' +
      bar(Math.floor((xp - a) / (b - a) * 10), 10, T[g.t].col) +
      '<div class="tip2">Примерно ' + n + ' ' + plural(n, 'тренировка', 'тренировки', 'тренировок') + ' «' + T[g.t].name + '».</div></div>' };
  }
  function tname(scene, choice) { var t = tagOf(scene, choice); return t ? T[t].name : ''; }

  /* ---------- «Дыхание и голос»: упражнения для языка и мягкого нёба (миофункциональная терапия) ----------
     Протокол: 5 упражнений по 20 раз (щека – по 10 на сторону), 3 раза в день, 3 месяца.
     Старт – 2 круга по 12 (~10 мин); через 2 недели и 10 занятий – вопрос «Увеличить?»:
     2×20 (~16 мин), затем 3×20 (~25 мин, полная доза). */
  var BL = [{ r: 2, n: 12, min: 10 }, { r: 2, n: 20, min: 16 }, { r: 3, n: 20, min: 25 }];
  var BR_REST = 30, BR_HOLD = 5, BR_REL = 3, BR_WEEKS = 12;
  function brWeek() { return BLOG.length ? Math.floor(diff(today(), BLOG[0]) / 7) + 1 : 1; }
  /* mouth – положение рта, первой строкой подсказок. Язык, нёбо, щека: Siripajana 2024 (J Prosthodont Res 68:540, табл. 1):
     slightly open / open / widely open. Соломинка и мычание: Meerschman 2018 (Гентский ун-т, табл. 5.3–5.4). */
  function cueHtml(x) {
    return '<ul class="cue"><li><b>' + esc(x.mouth) + '</b></li>' + x.cues.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>';
  }
  function brEx() {
    var silent = brWeek() >= 5;
    return [
      { name: 'Язык по нёбу', mouth: 'Рот приоткрыт.', cues: ['Кончик языка прижат к нёбу сразу за верхними зубами.', 'Ведите его назад по нёбу, не отрывая, и верните.'] },
      { name: 'Язык присоской', mouth: 'Рот приоткрыт.', cues: ['Присосите весь язык к нёбу и прижмите.', 'Отпустите – это один раз.'] },
      { name: 'Корень языка вниз', mouth: 'Рот открыт, но не широко.', cues: ['Кончик языка упирается в нижние передние зубы.', 'Корень языка прижимайте ко дну рта.'] },
      // мягкое нёбо (протокол: «А» отрывисто, с 3–5 недели – подъём без звука по 5 с); проверка – в зеркале и с зажатым носом
      silent ? { name: 'Язычок вверх без звука', hold: 1, mouth: 'Рот широко открыт, как у врача.', cues: ['Кончик языка у нижних зубов.', 'Без звука поднимите язычок в глубине рта, как в начале зевка: в горле станет просторно, в зеркале язычок уйдёт вверх.', 'Держите, пока идёт отсчёт, затем расслабьте.'] }
             : { name: '«А» как у врача', mouth: 'Рот широко открыт, как когда врач смотрит горло.', cues: ['Кончик языка у нижних зубов.', 'Коротко и резко: «А!» – пауза – «А!». Один звук – один раз.', 'Проверка: в зеркале язычок в глубине рта подпрыгивает вверх. Или зажмите нос – «А» звучит так же, как без зажима.'] },
      { name: 'Щека на палец', side: 1, mouth: 'Рот открыт, но не широко.', cues: ['Указательный палец за щекой.', 'Щекой давите на палец.'] }
    ];
  }
  /* Голос: звук через соломинку и мычание (упражнения с полузакрытым ртом).
     У мужчин качество голоса лучшее после 5–7 минут соломинки, после 10 – хуже (Tetik-Hacıtahiroğlu 2023). */
  var VOICE = [
    { name: 'Соломинка в воде', sec: 120, mouth: 'Рот закрыт: губы плотно вокруг соломинки, зубы не сжаты.', cues: ['Соломинка в стакане воды на 2–5 см.', 'Тяните в неё ровный звук «у» на удобной высоте, пузыри идут ровно.', 'Шея и плечи расслаблены.'] },
    { name: 'Соломинка: вверх и вниз', sec: 120, mouth: 'Рот закрыт: губы плотно вокруг соломинки, зубы не сжаты.', cues: ['Соломинка остаётся в воде, пузыри идут всё время.', 'Тяните «у» и плавно скользите от низкой ноты к высокой и обратно, как сирена.', 'На краях – без натуги.'] },
    { name: 'Мычание', sec: 60, mouth: 'Рот закрыт: губы сомкнуты мягко, зубы не сжаты.', cues: ['Мычите «м-м-м» на удобной низкой ноте.', 'Вибрация – на губах и в носу, горло свободно.', 'Затем «ммма», «мммо», «ммму»: на гласной рот открывается.'] }
  ];
  function brNorm(x, n) { return x.side ? Math.round(n / 2) : n; }
  function brAsk() {
    var lv = ST.br.lv, from = ST.br.at || BLOG[0];
    if (lv >= BL.length - 1 || !from || diff(today(), from) < 14) return false;
    if (BLOG.filter(function (d) { return d >= from; }).length < 10) return false;
    return !ST.br.no || diff(today(), ST.br.no) >= 14;
  }
  function brCard() {
    var lv = BL[ST.br.lv], wk = brWeek(), done = BLOG.indexOf(today()) >= 0;
    var h = '<div class="fbr pxf"><div class="t">Дыхание и голос<small>' + (wk <= BR_WEEKS ? 'неделя ' + wk + ' из ' + BR_WEEKS : 'курс пройден') + '</small></div>';
    if (done) h += '<div class="fdone">Сегодня выполнено</div>';
    else h += '<button class="fbtn alt" id="br-go">Начать<small>' + (lv.min + 5) + ' минут · ' + lv.r + ' ' + plural(lv.r, 'круг', 'круга', 'кругов') + ' и голос</small></button>';
    if (brAsk()) {
      var nx = BL[ST.br.lv + 1];
      h += '<div class="q">Получается? Увеличить до ' + (nx.min + 5) + ' минут: ' + nx.r + ' ' + plural(nx.r, 'круг', 'круга', 'кругов') + ' по ' + nx.n + '.</div>' +
        '<div class="row3"><button class="go" id="br-up">Увеличить</button><button id="br-no">Пока нет</button></div>';
    }
    return h + '</div>';
  }
  function brSession() {
    var ex = brEx(), lv = BL[ST.br.lv], R = lv.r, total = ex.length * R + VOICE.length, i = 0, r = 1, v = -1, hold = { id: 0 };
    D.open('Дыхание и голос');
    function stopHold() { clearInterval(hold.id); hold.id = 0; }
    function stepsHtml(pos) { var h = ''; for (var j = 0; j < total; j++) h += '<i class="' + (j < pos ? 'on' : (j === pos ? 'cur' : '')) + '"></i>'; return h; }
    function render() {
      stopHold(); clearInterval(tm.id);
      var x = ex[i], pos = (r - 1) * ex.length + i, n = brNorm(x, lv.n);
      D.prog(pos / total);
      D.body('<div class="ftr pxf"><div class="sub">Дыхание · круг ' + r + ' из ' + R + '</div><h3>' + esc(x.name) + '</h3>' +
        '<div class="steps">' + stepsHtml(pos) + '</div>' +
        cueHtml(x) +
        '<div class="set"><span>Норма</span><b>' + n + ' <small>' + (x.hold ? 'раз по ' + BR_HOLD + ' сек' : (x.side ? 'на сторону' : 'раз')) + '</small></b></div>' +
        (x.hold ? '<div class="timer" id="br-t">0:0' + BR_HOLD + '</div><div class="nx" id="br-l">0 из ' + n + '<b>&nbsp;</b></div>' +
          '<button class="tbig" id="br-ts">Запустить</button><div class="row3 tc"><button id="br-tr">Рестарт</button></div>' : '') +
        '<button class="fbtn big' + (x.hold ? ' alt' : '') + '" id="br-done">' + (x.hold ? 'Завершил подход' : 'Сделал') + '</button></div>');
      if (x.hold) holdBind(n);
      document.getElementById('br-done').onclick = function () {
        D.haptic('tap'); audioUnlock(); stopHold();
        if (i < ex.length - 1) { i++; render(); return; }
        if (r < R) { i = 0; r++; rest(); return; }
        v = 0; voice();
      };
    }
    function voice() {
      stopHold(); clearInterval(tm.id);
      var x = VOICE[v], pos = ex.length * R + v;
      D.prog(pos / total);
      D.body('<div class="ftr pxf"><div class="sub">Голос · упражнение ' + (v + 1) + ' из ' + VOICE.length + '</div><h3>' + esc(x.name) + '</h3>' +
        '<div class="steps">' + stepsHtml(pos) + '</div>' +
        cueHtml(x) +
        '<div class="timer" id="fit-t">0:00</div><div class="tlab" id="fit-tl"></div>' +
        '<button class="tbig" id="fit-ts">Запустить</button><div class="row3 tc"><button id="fit-tp">Пауза</button><button id="fit-tr">Рестарт</button></div>' +
        '<button class="fbtn big" id="br-done">Сделал</button></div>');
      timerSet(x.sec, '');
      document.getElementById('fit-ts').onclick = timerStart;
      document.getElementById('fit-tp').onclick = timerPause;
      document.getElementById('fit-tr').onclick = timerRestart;
      document.getElementById('fit-t').onclick = timerToggle;
      document.getElementById('br-done').onclick = function () {
        D.haptic('tap'); clearInterval(tm.id); tm.run = false;
        // таймер следующего голосового упражнения стартует сразу
        if (v < VOICE.length - 1) {
          v++; voice(); timerStart();
          var btn = document.getElementById('br-done'); btn.disabled = true; setTimeout(function () { btn.disabled = false; }, 700); // двойное касание
          return;
        }
        brFinish();
      };
    }
    // удержание: держать 5 с, расслабить 3 с, и так n раз; счёт ведёт таймер
    function holdBind(n) {
      var st = { k: 0, ph: 'h', end: 0, left: BR_HOLD * 1000, run: false };
      var t = document.getElementById('br-t'), l = document.getElementById('br-l'), b = document.getElementById('br-ts');
      function show() {
        var sec = Math.max(0, Math.ceil(st.left / 1000));
        t.textContent = '0:' + (sec < 10 ? '0' : '') + sec;
        document.getElementById('br-done').classList.toggle('alt', st.k < n);
        t.classList.toggle('run', st.run); b.classList.toggle('run', st.run);
        b.disabled = st.k >= n;
        b.textContent = st.run ? 'Пауза' : (st.k >= n ? 'Запустить' : st.k || st.ph === 'r' || st.left < BR_HOLD * 1000 ? 'Продолжить' : 'Запустить');
        l.innerHTML = st.k + ' из ' + n + '<b>' + (st.k >= n ? 'Готово' : (st.run || st.k || st.ph === 'r' ? (st.ph === 'h' ? 'Держать' : 'Расслабить') : '&nbsp;')) + '</b>';
      }
      function tick() {
        if (!document.getElementById('br-t')) { stopHold(); return; }
        st.left = st.end - Date.now();
        if (st.left <= 0) {
          if (st.ph === 'h') {
            st.k++;
            if (st.k >= n) { stopHold(); st.run = false; st.left = 0; show(); D.haptic('success'); beep(); return; }
            st.ph = 'r'; st.left = BR_REL * 1000;
          } else { st.ph = 'h'; st.left = BR_HOLD * 1000; }
          st.end = Date.now() + st.left; D.haptic('tap');
        }
        show();
      }
      function start() { if (st.run || st.k >= n) return; audioUnlock(); st.run = true; st.end = Date.now() + st.left; hold.id = setInterval(tick, 200); show(); }
      function pause() { if (!st.run) return; stopHold(); st.run = false; st.left = Math.max(0, st.end - Date.now()); show(); }
      b.onclick = function () { if (st.run) pause(); else start(); };
      t.onclick = b.onclick;
      document.getElementById('br-tr').onclick = function () { stopHold(); st = { k: 0, ph: 'h', end: 0, left: BR_HOLD * 1000, run: false }; show(); };
      show();
    }
    function rest() {
      var pos = (r - 1) * ex.length;
      D.prog(pos / total);
      D.body('<div class="ftr pxf"><div class="sub">Дыхание и голос</div><h3>Отдых</h3><div class="steps">' + stepsHtml(pos) + '</div>' +
        '<div class="timer rest" id="fit-t">0:00</div><div class="tlab" id="fit-tl"></div>' +
        '<div class="nx">Дальше<b>Круг ' + r + ' из ' + R + '</b></div>' +
        '<button class="fbtn big" id="br-next">К кругу</button></div>');
      timerSet(BR_REST, '', function () { var e = document.getElementById('fit-tl'); if (e) e.textContent = 'Пора'; });
      timerStart();
      document.getElementById('br-next').onclick = function () { D.haptic('tap'); clearInterval(tm.id); tm.run = false; render(); };
    }
    render();
  }
  function brFinish() {
    var td = today(), first = BLOG.indexOf(td) < 0;
    if (first) { BLOG.push(td); if (!ST.br.at) ST.br.at = td; }
    D.prog(1);
    D.body('<div class="ftr pxf"><div class="fdone">Дыхание и голос – выполнено</div>' +
      '<div class="tlab" id="fit-sv" style="margin-top:10px">Сохраняю…</div><button class="fbtn" id="fit-close">Закрыть</button></div>');
    document.getElementById('fit-close').onclick = function () { D.close(); };
    var pack = BLOG.slice(-200).map(function (d) { return d.replace(/-/g, '').slice(2); }).join(',');
    Promise.all([setItem('fit_b', pack), saveState()]).then(function () {
      var sv = document.getElementById('fit-sv'); if (sv) sv.textContent = 'Сохранено';
      if (first) D.habitDone('Дыхание и голос', td);
    }).catch(function (e) { var sv = document.getElementById('fit-sv'); if (sv) sv.textContent = e.message; D.toast(e.message, true); });
    D.haptic('success');
  }

  window.FIT = {
    init: function (deps) { D = deps; injectCss(); },
    _pose: drawPose, load: load, card: card, bind: bind, quest: quest,
    gate: gate, liveBonus: liveBonus, keepBonus: keepBonus, pastBonus: pastBonus, tname: tname,
    ready: function () { return ready; },
    restOn: function (d) { return ready && d >= ST.start && isRest(d); }
  };
})();
