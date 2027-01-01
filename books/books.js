/* «Моя библиотека»: книжная полка из фотографий книг. Подключается из index.html: BK.init(deps), затем BK.open().
   Картинки своих 105 книг – файлы books/NNc.webp (обложка), NNs.webp (корешок), shelf.webp и shelf2.webp (корешки лентой: книги 1–80 и с 81).
   Фон – лес за окном (forest.webp) и нарисованный снег, свет камина – холст поверх книг, треск дров – fire.mp3.
   Данные – CloudStorage Telegram: bk_s – порядок, обложкой вперёд, статусы, номера своих книг с правками (m);
   bk_m_<id> – описание добавленной книги или правка своей; bk_d_<снимок>_s0…, _c0… – куски картинок
   (JPEG base64, не больше 4000 знаков в ключе). У каждого снимка свой номер: старый удаляется после записи нового.
   Снимки в полном размере (gs, gc в описании – номера) – на сервере, действия bookPut, bookGet, bookDel, с копией в IndexedDB
   телефона; в CloudStorage от них только мелкие заставки. Сервер без этих действий – снимки целиком в CloudStorage, как раньше */
(function () {
  'use strict';
  var D = null, ready = false, loading = null, err = '', mem = {}, els = {}, query = '', DIR = 'books/', SW = 3715, SW2 = 1243, SH = 420, PART = 4000;
  // номер, название, автор, высота относительно самой высокой, ширина/высота обложки, ширина/высота корешка, место в ленте, ширина в ленте, цвет
  var OWN = [
    [1,"Невидимки","Чак Паланик",0.88,0.642,0.12,0,50,"#b06e53"],
    [2,"1984","Джордж Оруэлл",0.97,0.652,0.093,52,39,"#262520"],
    [3,"Шантарам. Том 2","Грегори Дэвид Робертс",0.9,0.642,0.099,93,42,"#7c673b"],
    [4,"Стрелок","Стивен Кинг",0.94,0.647,0.122,137,51,"#847171"],
    [5,"Заводной апельсин","Энтони Бёрджесс",0.88,0.641,0.099,190,42,"#8a6c54"],
    [6,"Слушай песню ветра. Пинбол 1973","Харуки Мураками",0.93,0.643,0.06,234,25,"#86817d"],
    [7,"Шантарам. Том 1","Грегори Дэвид Робертс",0.9,0.641,0.126,261,53,"#705c3c"],
    [8,"О происхождении видов","Чарлз Дарвин",0.88,0.64,0.081,316,34,"#694b19"],
    [9,"Дэнс, дэнс, дэнс","Харуки Мураками",0.93,0.639,0.122,352,51,"#beb9b6"],
    [10,"Извлечение троих","Стивен Кинг",0.94,0.645,0.124,405,52,"#757274"],
    [11,"Грозовой перевал","Эмили Бронте",0.88,0.635,0.174,459,73,"#898467"],
    [12,"Фундаментальные законы человеческой глупости","Карло Чиполла",0.86,0.757,0.077,534,32,"#b49d6c"],
    [13,"Мемуары гейши","Артур Голден",0.88,0.638,0.152,568,64,"#c3957a"],
    [14,"Возлюби ближнего своего","Эрих Мария Ремарк",0.88,0.631,0.126,634,53,"#c17b50"],
    [15,"Жизнь и удивительные приключения Робинзона Крузо","Даниель Дефо",0.96,0.631,0.068,689,28,"#816647"],
    [16,"Убийство командора. Книга 1. Возникновение замысла","Харуки Мураками",0.93,0.637,0.091,719,38,"#aea9a6"],
    [17,"Мы","Евгений Замятин",0.96,0.647,0.05,759,21,"#1f1e1d"],
    [18,"Скотный двор","Джордж Оруэлл",0.97,0.634,0.083,782,35,"#403c37"],
    [19,"Скорбь Сатаны","Мария Корелли",0.97,0.632,0.139,819,58,"#656d90"],
    [20,"Убийства по алфавиту","Агата Кристи",0.9,0.689,0.073,879,31,"#505053"],
    [21,"Мир, полный демонов","Карл Саган",0.92,0.692,0.191,912,80,"#242130"],
    [22,"Мусульмане в советском Петрограде – Ленинграде (1917–1991)","Ренат Беккин",1.0,0.662,0.02,994,8,"#7d6753"],
    [23,"Этнографические записки о нижегородских татарах. Портрет глазами современников","",1.0,0.676,0.047,1004,20,"#4c6232"],
    [24,"Очерки по истории Казанского ханства","Михаил Худяков",0.96,0.652,0.08,1026,34,"#654c43"],
    [25,"Бесы","Фёдор Достоевский",0.95,0.627,0.158,1062,66,"#6d4a2f"],
    [26,"Тайные учения от каббалы до масонского символизма","Мэнли П. Холл",0.94,0.679,0.153,1130,64,"#c2bb9d"],
    [27,"Дюна","Фрэнк Герберт",0.88,0.634,0.166,1196,70,"#846b3f"],
    [28,"Атлант расправил плечи","Айн Рэнд",0.97,0.643,0.218,1268,92,"#0a5474"],
    [29,"Политический ислам: в поисках «земного рая»","В. С. Полосин",0.97,0.738,0.078,1362,33,"#20211d"],
    [30,"На 100 лет вперёд","Роман Кржнарик",0.96,0.669,0.096,1397,40,"#9b968f"],
    [31,"Вий","Николай Гоголь",0.87,0.623,0.072,1439,30,"#554c33"],
    [32,"Великий Гэтсби","Фрэнсис Скотт Фицджеральд",0.88,0.633,0.103,1471,43,"#7e7e7e"],
    [33,"Дары волхвов","О. Генри",0.88,0.636,0.143,1516,60,"#81643f"],
    [34,"На Западном фронте без перемен","Эрих Мария Ремарк",0.88,0.647,0.071,1578,30,"#a46d36"],
    [35,"Возвращение в дивный новый мир","Олдос Хаксли",0.88,0.642,0.05,1610,21,"#9b6933"],
    [36,"О дивный новый мир","Олдос Хаксли",0.88,0.63,0.088,1633,37,"#b68e5d"],
    [37,"Зов Ктулху","Говард Филлипс Лавкрафт",0.88,0.632,0.083,1672,35,"#242720"],
    [38,"Чёрный монах","Антон Чехов",0.88,0.623,0.128,1709,54,"#917d6a"],
    [39,"Финансист","Теодор Драйзер",0.88,0.64,0.156,1765,65,"#936f52"],
    [40,"Культурный код","Клотер Рапай",0.92,0.699,0.096,1832,40,"#38322d"],
    [41,"Один день Ивана Денисовича. Рассказы","Александр Солженицын",0.95,0.641,0.098,1874,41,"#c2795c"],
    [42,"Ибн Араби","Ризаетдин Фахретдин",1.0,0.675,0.059,1917,25,"#968f79"],
    [43,"Рухуль-Байан. Рассказы и назидания","Исмаиль Хаккы Бурсави",1.0,0.699,0.077,1944,33,"#434a47"],
    [44,"Обломов","Иван Гончаров",0.92,0.631,0.16,1979,67,"#934439"],
    [45,"Тихий Дон. Том I","Михаил Шолохов",0.88,0.639,0.177,2048,74,"#8d714f"],
    [46,"Наедине с собой. Максимы","Марк Аврелий",0.86,0.677,0.054,2124,23,"#d04d58"],
    [47,"Запутанная жизнь","Мерлин Шелдрейк",0.95,0.642,0.138,2149,58,"#887623"],
    [48,"Мифология казанских татар","Каюм Насыри, Яков Коблов",0.9,0.7,0.048,2209,20,"#346663"],
    [49,"Пропаганда","Эдвард Бернейс",0.88,0.644,0.079,2231,33,"#cf925f"],
    [50,"Бусидо. Кодекс самурая","",0.88,0.693,0.124,2266,52,"#47444f"],
    [51,"Яды. Полная история: от мышьяка до «Новичка»","Кирилл Привалов",0.97,0.671,0.117,2320,49,"#433d32"],
    [52,"Феномены мозга","Владимир Бехтерев",0.88,0.646,0.142,2371,60,"#717468"],
    [53,"Послемрак","Харуки Мураками",0.93,0.644,0.07,2433,29,"#b0a9a4"],
    [54,"Бесцветный Цкуру Тадзаки и годы его странствий","Харуки Мураками",0.93,0.644,0.077,2464,33,"#aca4a4"],
    [55,"Самый богатый человек в Вавилоне","Джордж Клейсон",0.88,0.637,0.078,2499,33,"#9c9073"],
    [56,"Рассказ Служанки","Маргарет Этвуд",0.95,0.63,0.094,2534,40,"#cb5f40"],
    [57,"Государь","Никколо Макиавелли",0.95,0.632,0.061,2576,26,"#49423e"],
    [58,"Искусство войны. Книга пяти колец","Сунь-цзы, Миямото Мусаси",0.95,0.633,0.092,2604,38,"#635c55"],
    [59,"Аул","Асия Арсланова",1.0,0.683,0.099,2644,42,"#a45644"],
    [60,"Политика","Аристотель",0.87,0.641,0.081,2688,34,"#6c4d17"],
    [61,"Наука побеждать","Александр Суворов",0.88,0.642,0.143,2724,60,"#9d7f48"],
    [62,"Прощай, оружие!","Эрнест Хемингуэй",0.88,0.638,0.1,2786,42,"#a88051"],
    [63,"Странник по звёздам","Джек Лондон",0.88,0.643,0.143,2830,60,"#9c887f"],
    [64,"Преступление и наказание","Фёдор Достоевский",0.96,0.632,0.145,2892,61,"#4f4942"],
    [65,"Охота на овец","Харуки Мураками",0.93,0.632,0.084,2955,35,"#b6aca5"],
    [66,"Норвежский лес","Харуки Мураками",0.93,0.637,0.079,2992,33,"#b4aaa3"],
    [67,"1Q84. Книга 1. Апрель – июнь","Харуки Мураками",0.93,0.637,0.124,3027,52,"#bfb6ad"],
    [68,"1Q84. Книга 2. Июль – сентябрь","Харуки Мураками",0.93,0.645,0.11,3081,46,"#bfb4ae"],
    [69,"1Q84. Книга 3. Октябрь – декабрь","Харуки Мураками",0.93,0.636,0.107,3129,45,"#bbb1a6"],
    [70,"Мужчины без женщин","Харуки Мураками",0.93,0.638,0.1,3176,42,"#b7aea7"],
    [71,"Вкус. Наука о самом малоизученном человеческом чувстве","Боб Холмс",0.97,0.677,0.1,3220,42,"#655843"],
    [72,"Судьба человека. Донские рассказы","Михаил Шолохов",0.88,0.643,0.163,3264,69,"#957b50"],
    [73,"Пикник на обочине","Аркадий и Борис Стругацкие",0.88,0.639,0.108,3335,46,"#97805b"],
    [74,"Эпоха татарских князей в Мещере (XV–XVII века)","Максум Акчурин, Мулланур Ишеев, Александр Абдиев",1.0,0.744,0.114,3383,48,"#5a4638"],
    [75,"Парфюмер. История одного убийцы","Патрик Зюскинд",0.87,0.632,0.062,3433,26,"#807968"],
    [76,"Гарбзадеги","Джалал Але-Ахмад",0.92,0.712,0.093,3461,39,"#756857"],
    [77,"Алты авыл","Кадир Акъегет",0.98,0.722,0.067,3502,28,"#79665a"],
    [78,"Бойцовский клуб","Чак Паланик",0.88,0.617,0.102,3532,43,"#4f6f75"],
    [79,"Все приключения Шерлока Холмса","Артур Конан Дойл",1.0,0.73,0.268,3577,112,"#7f6953"],
    [80,"Мифические существа татар","Ринара Нагаева, Дарина Ерохина",1.0,0.811,0.052,3691,22,"#4d4d3c"],
    [81,"Человек, который смеётся","Виктор Гюго",0.88,0.656,0.142,0,60,"#9e7459"],
    [82,"Братья Карамазовы","Фёдор Достоевский",0.95,0.625,0.168,62,71,"#423930"],
    [83,"Прогулки одинокого мечтателя","Жан-Жак Руссо",0.87,0.637,0.082,135,34,"#997744"],
    [84,"Параллельные миры","Митио Каку",0.92,0.694,0.177,171,74,"#504a35"],
    [85,"Диалоги","Платон",0.87,0.634,0.087,247,36,"#9f8157"],
    [86,"Письма к Луцилию","Сенека",0.86,0.638,0.108,285,46,"#b4682d"],
    [87,"Тихий Дон. Том II","Михаил Шолохов",0.88,0.63,0.186,333,78,"#866945"],
    [88,"Фауст","Иоганн Вольфганг Гёте",0.95,0.634,0.107,413,45,"#433c37"],
    [89,"Беседы","Эпиктет",0.88,0.631,0.164,460,69,"#8f7a69"],
    [90,"Государство и революция","Владимир Ленин",0.92,0.642,0.11,531,46,"#798197"],
    [91,"Игры, в которые играют люди. Люди, которые играют в игры","Эрик Берн",0.97,0.78,0.139,579,58,"#694331"],
    [92,"Зөләйха","Гаяз Исхакый",0.97,0.659,0.048,639,20,"#874e3b"],
    [93,"Аутогенная тренировка","В. С. Лобзин, М. М. Решетников",0.97,0.695,0.037,661,16,"#c9b3a5"],
    [94,"Психотерапия, гипноз и внушение в современной медицине","П. И. Буль",0.95,0.676,0.07,679,29,"#c0b5a2"],
    [95,"Клуб самоубийц","Роберт Льюис Стивенсон",0.95,0.632,0.07,710,29,"#796657"],
    [96,"НЛП: полный курс","Майкл Холл, Боб Боденхамер",0.97,0.767,0.116,741,49,"#625a54"],
    [97,"Эмоциональный интеллект","Дэниел Гоулман",0.97,0.669,0.186,792,78,"#ada2a8"],
    [98,"Достаточно ли мы умны, чтобы судить об уме животных?","Франс де Вааль",0.92,0.702,0.139,872,58,"#326155"],
    [99,"Ике йөз елдан соң инкыйраз","Гаяз Исхакый",1.0,0.657,0.12,932,50,"#bba69b"],
    [100,"Участие народов Северного Кавказа в Русско-турецкой войне (1877–1878 гг.)","З. М. Амирова",0.97,0.692,0.07,984,29,"#a5a0b2"],
    [101,"Паттерны гипнотических техник Милтона Эриксона","Р. Бэндлер, Д. Гриндер",0.97,0.656,0.07,1015,29,"#564a45"],
    [102,"Так говорил Заратустра","Фридрих Ницше",0.93,0.623,0.055,1046,23,"#a3794e"],
    [103,"Физика невозможного","Митио Каку",0.92,0.703,0.152,1071,64,"#cf5a07"],
    [104,"Восстание в пустыне","Лоуренс Аравийский",0.88,0.626,0.143,1137,60,"#c48a4a"],
    [105,"Капитал","Карл Маркс",0.87,0.626,0.099,1199,42,"#af865a"]
  ];
  var ORDER = [7, 3, 25, 18, 19, 31, 20, 4, 10, 17, 11, 14, 34, 32, 33, 38, 13, 5, 1, 27, 36, 35, 9, 6, 16, 8, 28, 2, 37, 21, 15, 24, 22, 23, 29, 30, 12, 26,
    53, 54, 65, 66, 67, 68, 69, 70, 39, 45, 72, 62, 63, 73, 49, 55, 52, 61, 78, 75, 64, 44, 41, 56, 79, 51, 47, 71, 40, 60, 57, 58, 50, 46, 76, 59, 48, 80, 77, 74, 42, 43,
    81, 87, 89, 104, 90, 83, 85, 105, 86, 103, 84, 98, 82, 88, 95, 102, 91, 97, 96, 101, 94, 93, 92, 99, 100];
  var FACE = [31, 27, 9, 15, 24];
  var BOOKS = {}, ST = null;
  OWN.forEach(function (b) { BOOKS[b[0]] = { id: b[0], t: b[1], a: b[2], h: b[3], c: b[4], s: b[5], x: b[6], w: b[7], col: b[8] }; });
  var STAT = ['Хочу прочитать', 'Читаю', 'Прочитано', 'Не понравилось'], SHELF = ['Прочитанное', 'Хочу прочитать', 'Не понравилось'];
  function def() { return { o: ORDER.slice(), f: FACE.slice(), p: {}, m: [] }; }
  ST = def();

  function $(id) { return document.getElementById(id); }
  function el(cls, tag) { var e = document.createElement(tag || 'div'); if (cls) e.className = cls; return e; }
  function ic(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + p + '"/></svg>'; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function words(n) { var a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? 'книга' : a > 1 && a < 5 && (b < 12 || b > 14) ? 'книги' : 'книг'); }
  // Состояние, пока человек его не менял: книги 81–105 сняты как «хочу прочитать», остальные прочитаны. Хранится только отличие
  function stat0(id) { return id > 80 && id < 106 ? 0 : 2; }
  function stat(id) { var v = ST.p[id]; return v === 0 || v === 1 || v === 2 || v === 3 ? v : stat0(id); }
  function setStat(id, v) { if (v === stat0(id)) delete ST.p[id]; else ST.p[id] = v; }
  function isFace(b) { return ST.f.indexOf(b.id) >= 0 && !!coverUrl(b); }
  function coverUrl(b) { return b.ci || (own(b) ? DIR + pad(b.id) + 'c.webp' : ''); }
  function spineUrl(b) { return b.si || (own(b) ? DIR + pad(b.id) + 's.webp' : ''); }
  function own(b) { return typeof b.id === 'number'; }
  function strip(b) { return b.id > 80 ? { u: DIR + 'shelf2.webp', w: SW2 } : { u: DIR + 'shelf.webp', w: SW }; }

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
    var base = typeof id === 'number' ? BOOKS[id] : null, pid = /^[0-9a-z]{1,24}$/;
    if (!m || typeof m.t !== 'string' || !(m.s > 0.005 && m.s < 1.5) || !(m.ns >= (base ? 0 : 1) && m.ns < 20) || !(m.nc >= 0 && m.nc <= 30)) return null;
    return { id: id, t: m.t, a: String(m.a || ''), h: base ? base.h : 0.93, c: m.c > 0.2 && m.c < 2 ? m.c : 0.65, s: m.s, col: /^#[0-9a-f]{6}$/.test(m.col) ? m.col : '#6b5a45',
      g: m.g === 1 ? 1 : 0, ns: m.ns, nc: m.nc, ps: pid.test(m.ps) ? m.ps : String(id), pc: pid.test(m.pc) ? m.pc : String(id), gs: pid.test(m.gs) ? m.gs : '', gc: pid.test(m.gc) ? m.gc : '', x: base ? base.x : undefined, w: base ? base.w : undefined };
  }
  function normal(v) {
    var s = def(), seen = {}, o;
    try { o = JSON.parse(v || 'null'); } catch (e) { o = null; }
    if (o && Array.isArray(o.o)) {
      s.o = o.o.filter(function (i) { var ok = (typeof i === 'number' && BOOKS[i]) || /^u[0-9a-z]+$/.test(i); if (!ok || seen[i]) return false; seen[i] = 1; return true; });
      ORDER.forEach(function (i) { if (!seen[i]) s.o.push(i); });
      s.f = Array.isArray(o.f) ? o.f : [];
      s.p = o.p && typeof o.p === 'object' ? o.p : {};
      s.m = Array.isArray(o.m) ? o.m.filter(function (i) { return typeof i === 'number' && BOOKS[i]; }) : [];
    }
    return s;
  }
  var B64 = /^[A-Za-z0-9+\/=]+$/;
  // Куски картинки читаются по 8 ключей, несколько запросов сразу
  function parts(ks) {
    var a = []; for (var i = 0; i < ks.length; i += 8) a.push(getItems(ks.slice(i, i + 8)));
    return Promise.all(a).then(function (r) { var d = Object.assign.apply(null, [{}].concat(r)); return ks.map(function (k) { return d[k] || ''; }).join(''); });
  }
  // Обложка добавленной книги: читается один раз, при ошибке – заново в следующий раз
  function coverLoader(id, b) {
    var p = null, pc = b.pc, nc = b.nc;
    return function () {
      if (!p) p = nc ? parts(dkeys(pc, 'c', nc)).then(function (v) { if (!B64.test(v)) return; v = 'data:image/jpeg;base64,' + v; [b, BOOKS[id]].forEach(function (x) { if (x && x.pc === pc && !x.ci) x.ci = v; }); }, function () { p = null; }) : Promise.resolve();
      return p;
    };
  }
  /* ---------- снимки в полном размере ---------- */
  // Копия на телефоне. Недоступна – всё работает, только снимки каждый раз идут с сервера
  var local = {
    db: null,
    open: function () {
      if (!local.db) local.db = new Promise(function (ok, no) {
        var q = window.indexedDB.open('bk', 1); q.onupgradeneeded = function () { q.result.createObjectStore('pics'); }; q.onsuccess = function () { ok(q.result); }; q.onerror = q.onblocked = no; setTimeout(no, 1500);
      });
      return local.db;
    },
    run: function (mode, f) {
      if (D.demo) return Promise.resolve();
      return local.open().then(function (db) { return new Promise(function (ok, no) { var t = db.transaction('pics', mode); f(t.objectStore('pics')); t.oncomplete = ok; t.onerror = t.onabort = no; }); }).catch(function () {});
    },
    get: function (ks) { var o = {}; if (!ks.length) return Promise.resolve(o); return local.run('readonly', function (st) { ks.forEach(function (k) { var q = st.get(k); q.onsuccess = function () { if (B64.test(q.result)) o[k] = q.result; }; }); }).then(function () { return o; }); },
    put: function (o) { return local.run('readwrite', function (st) { Object.keys(o).forEach(function (k) { st.put(o[k], k); }); }); },
    del: function (ks) { return ks.length ? local.run('readwrite', function (st) { ks.forEach(function (k) { st.delete(k); }); }) : Promise.resolve(); }
  };
  function blobUrl(b64) { var t = atob(b64), a = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return URL.createObjectURL(new Blob([a], { type: 'image/jpeg' })); }
  function bigOf(b) { return (b.gs ? [b.gs + 's'] : []).concat(b.gc ? [b.gc + 'c'] : []); }
  function bigKeys(bs) { return bs.reduce(function (a, b) { return a.concat(bigOf(b)); }, []); }
  function dropBig(ks) { if (!ks.length) return; local.del(ks); D.api('bookDel', { ids: ks }).catch(function () {}); }
  // Чего нет на телефоне (новый телефон, очищенная память) – по четыре снимка с сервера; до этого видна заставка
  function sharpen(bs, have) {
    var q = bigKeys(bs).filter(function (k) { return !have[k]; }); if (!q.length || !D.api) return;
    (function next() {
      var ks = q.splice(0, 4); if (!ks.length) return;
      D.api('bookGet', { ids: ks }, 60000).then(function (d) {
        var got = {}; ks.forEach(function (k) { if (d.pics && B64.test(d.pics[k])) got[k] = d.pics[k]; }); local.put(got);
        bs.forEach(function (b0) {
          var b = BOOKS[b0.id]; if (!b) return;
          if (got[b.gs + 's']) swap(b, 's', blobUrl(got[b.gs + 's'])); if (got[b.gc + 'c']) swap(b, 'c', blobUrl(got[b.gc + 'c']));
        });
        arrange(); next();
      }).catch(function () {});
    })();
  }
  // Новый снимок встаёт и в уже открытую книгу: меняется тот же Image
  function swap(b, kind, u) {
    b[kind + 'i'] = u; var k = b.id + kind, o = IM[k]; if (!o) return;
    var m = new Image(); m.onload = function () { if (IM[k] !== o || b[kind + 'i'] !== u) return; o.u = u; o.bm = o.w = o.dp = null; o.dt = 0; o.m.src = u; o.p = m.decode ? o.m.decode().catch(function () {}) : Promise.resolve(); view.draw(); }; m.src = u;
  }
  function restCovers(ids) {
    var q = ids.slice(); (function next() { var i = q.shift(); if (i === undefined) return; var b = BOOKS[i]; if (!b || !b.cl || b.ci) { if (b) pic(b, 'c'); next(); return; } b.cl().then(function () { pic(b, 'c'); next(); }); })();
  }
  function load() {
    if (ready) return Promise.resolve();
    if (loading) return loading;
    loading = getItems(['bk_s']).then(function (v) {
      var s = normal(v.bk_s), users = s.o.filter(function (i) { return typeof i === 'string'; }).concat(s.m);
      return getItems(users.map(function (i) { return 'bk_m_' + i; })).then(function (m) {
        var bs = users.map(function (i) { return readMeta(i, m['bk_m_' + i]); }).filter(Boolean);
        return local.get(bigKeys(bs)).then(function (have) {
          var chain = Promise.resolve();
          bs.forEach(function (b) {
            var i = b.id; b.cl = coverLoader(i, b); if (have[b.gs + 's']) b.si = blobUrl(have[b.gs + 's']); if (have[b.gc + 'c']) b.ci = blobUrl(have[b.gc + 'c']);
            chain = chain.then(function () { return Promise.all([b.si ? '' : parts(dkeys(b.ps, 's', b.ns)), !b.ci && s.f.indexOf(i) >= 0 ? b.cl() : 0]); }).then(function (d) {
              if (b.si) { BOOKS[i] = b; return; }
              if (B64.test(d[0])) b.si = 'data:image/jpeg;base64,' + d[0]; else if (b.ns) return;
              BOOKS[i] = b;
            });
          });
          return chain.then(function () { sharpen(bs, have); });
        }).then(function () {
          ST = s; ready = true; err = ''; reasons(ST.o.filter(function (i) { return stat(i) === 3; })).catch(function () {}); restCovers(users);
        });
      });
    }).catch(function (e) { err = e.message; }).then(function () { loading = null; });
    return loading;
  }
  // Причины «Не понравилось»: по ключу bk_r_<id> на книгу. Нет записи в WHY – ещё не прочитано из хранилища
  var WHY = {}, DRAFT = {};
  function reasons(ids) {
    ids = ids.filter(function (i) { return WHY[i] === undefined; });
    return getItems(ids.map(function (i) { return 'bk_r_' + i; })).then(function (v) { ids.forEach(function (i) { if (WHY[i] === undefined) WHY[i] = String(v['bk_r_' + i] || ''); }); });
  }
  // Пока полка не прочитана, не пишем: иначе исходный порядок затёр бы сохранённый
  function save() {
    if (!ready) return Promise.reject(new Error('Полка ещё не загружена'));
    return setItem('bk_s', JSON.stringify(ST));
  }
  function saveQuiet() { save().catch(function (e) { D.toast(e.message, true); }); }
  function list() { return ST.o.filter(function (i) { return BOOKS[i]; }); }
  // Плашка 1 – хочу прочитать и то, что читается сейчас (с закладкой), с неё раздел открывается; 0 – прочитанное, 2 – не понравилось
  var TAB = 1, TABS = [1, 0, 2];   // TABS – порядок плашек слева направо
  function tabOf(id) { return [1, 1, 0, 2][stat(id)]; }
  function shelf(t) { return list().filter(function (i) { return tabOf(i) === (t === undefined ? TAB : t); }); }
  function setTab(t) { swipe.drop(); TAB = t; zoom.reset(); window.scrollTo(0, 0); arrange(); prep(); }

  /* ---------- снимки для открытой книги ---------- */
  // Один Image на снимок: грузится заранее и сам же вставляется в книгу, поэтому пустой обложки при открытии не бывает
  var IM = {};
  function pic(b, kind) {
    var u = kind === 'c' ? coverUrl(b) : spineUrl(b), k = b.id + kind; if (!u) return null;
    if (!IM[k] || IM[k].u !== u) {
      var m = new Image(), o = IM[k] = { u: u, m: m }; m.alt = ''; m.draggable = false;
      o.p = new Promise(function (ok) { m.onload = ok; m.onerror = function () { if (IM[k] === o) delete IM[k]; ok(); }; }); m.src = u;
    }
    return IM[k];
  }
  // Распаковка начинается с касания; нажатие, пришедшее следом, её не повторяет
  function decoded(b) {
    if (b.cl && b.nc && !b.ci) return b.cl().then(function () { return unpacked(b); });
    return unpacked(b);
  }
  function unpacked(b) {
    return Promise.all(['c', 's'].map(function (k) {
      var o = pic(b, k); if (!o) return 0;
      if (o.dp && (!o.dt || Date.now() - o.dt < 1500)) return o.dp;
      o.dt = 0; o.dp = o.p.then(function () { return o.m.decode ? o.m.decode().catch(function () {}) : 0; }).then(function () { o.dt = Date.now(); });
      return o.dp;
    }));
  }
  // Пока человек смотрит на полку, подгружаем снимки всех книг: сначала открытой полки, сверху вниз, по шесть сразу.
  // Без этого обложка скачивалась бы только после нажатия и книга открывалась бы с задержкой
  var fetched = false;
  function fetchAll() {
    if (fetched) return; fetched = true;
    var q = shelf().concat(list()).filter(function (x, i, a) { return a.indexOf(x) === i; }), jobs = [];
    q.forEach(function (i) { jobs.push([i, 'c'], [i, 's']); });
    function next() { var j = jobs.shift(); if (!j) return; var o = BOOKS[j[0]] && pic(BOOKS[j[0]], j[1]); if (o) o.p.then(next); else next(); }
    for (var n = 0; n < 6; n++) next();
  }

  /* ---------- раскладка ---------- */
  // Строка набирается, пока помещается; ряд ставится по центру доски
  function layout(ids, width, H) {
    var rows = [], cur = null, G = 1.5;
    ids.forEach(function (id) {
      var b = BOOKS[id], h = Math.round(H * b.h), f = isFace(b), w = Math.max(6, Math.round(h * (f ? b.c : b.s)));
      if (!cur || cur.w + w > width) { cur = { w: 0, it: [] }; rows.push(cur); }
      cur.it.push({ id: id, x: Math.round(cur.w * 2) / 2, w: w, h: h, f: f }); cur.w += w + G;
    });
    rows.forEach(function (r) { var d = Math.round((width - r.w) / 2); r.it.forEach(function (i) { i.x += d; }); });
    return rows;
  }
  function paint(e, b, it) {
    var z = it.z || 1; e.style.width = it.w * z + 'px'; e.style.height = it.h * z + 'px';
    e.classList.toggle('face', it.f); e.classList.toggle('now', stat(b.id) === 1);
    if (it.f) { e.style.backgroundImage = 'url("' + coverUrl(b) + '")'; e.style.backgroundSize = '100% 100%'; e.style.backgroundPosition = '0 0'; }
    else if (!b.si && z > 1) { e.style.backgroundImage = 'url("' + spineUrl(b) + '")'; e.style.backgroundSize = '100% 100%'; e.style.backgroundPosition = '0 0'; }
    else if (!b.si) {
      var k = it.w * z / b.w, sh = strip(b);
      e.style.backgroundImage = 'url("' + sh.u + '")'; e.style.backgroundSize = (sh.w * k) + 'px ' + it.h * z + 'px'; e.style.backgroundPosition = (-b.x * k) + 'px 0';
    } else { e.style.backgroundImage = 'url("' + b.si + '")'; e.style.backgroundSize = '100% 100%'; e.style.backgroundPosition = '0 0'; }
    e.style.backgroundColor = b.col;
  }
  var rowsNow = [], Z = 1, ZMAX = 4, P = { side: 14, top: 26, gap: 46, board: 14 };
  function geom() {
    var w = $('view-bk').clientWidth || 390, H = Math.round(Math.min(168, Math.max(132, w * 0.4)));
    return { w: w, H: H, step: H + P.gap + P.board };
  }
  // Обычная полка – элементы страницы. Увеличенная рисуется на холсте размером с экран, каждый кадр заново из полных
  // снимков: она чёткая и во время жеста. Элементы под ней остаются невидимыми и принимают нажатия
  var hNow = 0, view = { on: false, draw: function () {} };
  function shot0(b, face) { // готовая картинка книги; пока не готова – null
    var o = pic(b, face ? 'c' : 's'); if (!o) return null;
    if (o.bm) return o.bm;
    if (!o.w) o.w = o.p.then(function () { return window.createImageBitmap ? createImageBitmap(o.m) : o.m.decode ? o.m.decode().then(function () { return o.m; }) : o.m; }).then(function (x) { o.bm = x; }).catch(function () { o.bm = o.m.naturalWidth ? o.m : null; });
    return null;
  }
  // Раскодировать снимки полки заранее, по одному: иначе первый зум замер бы на раскодировании
  function prep() {
    var q = shelf();
    (function next() { var i = q.shift(), b = BOOKS[i]; if (i === undefined) return; if (!b) { next(); return; } var f = isFace(b); shot0(b, f); var o = pic(b, f ? 'c' : 's'); (o && o.w || Promise.resolve()).then(function () { setTimeout(next, 12); }); })();
  }
  function bindView(win, pan) {
    var cv = el('lib-view2', 'canvas'), g = cv.getContext('2d'), fc = document.createElement('canvas'), fg = fc.getContext('2d'), pos = {}, W = 0, H = 0, k = Math.min(3, window.devicePixelRatio || 1), last = 0, off = 0, slow = 0, atlas = {};
    [1, 81].forEach(function (id) { var u = strip({ id: id }).u; (atlas[u] = new Image()).src = u; }); cv.style.display = 'none'; win.appendChild(cv);
    view.start = function () {
      clearTimeout(off); if (view.on) { pan.classList.add('view'); return; }
      // телефон не успевает – со следующего жеста точек меньше, но не ниже двойной плотности
      if (slow > 8 && k > 2) { k = Math.max(2, k - 0.5); W = 0; } slow = 0;
      view.on = true; pos = {}; cv.style.display = 'block'; view.film(glow && glow.t || 3); view.draw();
      // страница прячет свои книги, только когда холст уже показан
      requestAnimationFrame(function () { requestAnimationFrame(function () { if (view.on) pan.classList.add('view'); }); });
    };
    view.stop = function (now) {
      if (!view.on) return; pan.classList.remove('view'); clearTimeout(off);
      var f = function () { view.on = false; cv.style.display = 'none'; }; if (now) f(); else off = setTimeout(f, 80);
    };
    view.film = function (t) {
      var w = Math.ceil(win.clientWidth / 4), h = Math.ceil(win.clientHeight / 4); if (!w || !glow) return;
      if (fc.width !== w || fc.height !== h) { fc.width = w; fc.height = h; }
      fg.setTransform(0.25, 0, 0, 0.25, 0, 0); fg.clearRect(0, 0, w * 4, h * 4);
      glow.film(fg, w * 4, h * 4, { x: -50, y: window.innerHeight * 0.8, r: Math.max(geom().w * 1.9, window.innerHeight * 0.95) }, t);
    };
    view.draw = function () {
      if (!view.on) return;
      var q = win.getBoundingClientRect(), p = pan.getBoundingClientRect(), G = geom(), z = V.z, now = performance.now(), gap = now - last, dt = Math.min(60, gap); last = now; if (zoom.busy() && gap > 24 && gap < 200) slow++;
      if (W !== q.width || H !== q.height) { W = q.width; H = q.height; cv.width = Math.round(W * k); cv.height = Math.round(H * k); }
      var X = p.left - q.left + V.x, Y = p.top - q.top + parseFloat(pan.style.paddingTop || 0) + V.y, m = still ? 1 : 1 - Math.exp(-dt / 70);
      g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'medium';
      var n = Math.round((hNow - 20 - P.top) / G.step);
      for (var i = 0; i < n; i++) {
        var y = Y + (P.top + G.H + i * G.step) * z; if (y > H || y + P.board * z < 0) continue;
        g.fillStyle = '#7E5535'; g.fillRect(X, y, G.w * z, 12 * z + 1); g.fillStyle = '#A9794F'; g.fillRect(X, y, G.w * z, 2 * z); g.fillStyle = '#5A3A24'; g.fillRect(X, y + 12 * z, G.w * z, 2 * z);
      }
      rowsNow.forEach(function (r) { r.it.forEach(function (it) {
        var b = BOOKS[it.id], e = els[it.id], c = pos[it.id] || (pos[it.id] = { x: it.x, y: it.y }); if (!b || !e) return;
        c.x += (it.x - c.x) * m; c.y += (it.y - c.y) * m;
        var x = X + c.x * z, y = Y + c.y * z, w = it.w * z, h = it.h * z; if (x > W || x + w < 0 || y > H || y + h < 0 || e.classList.contains('gone')) return;
        g.globalAlpha = e.classList.contains('dim') ? 0.16 : 1;
        var im = shot0(b, it.f), at = !im && !it.f && !b.si && atlas[strip(b).u];
        if (im) g.drawImage(im, x, y, w, h);
        else if (at && at.naturalWidth) g.drawImage(at, b.x, 0, b.w, at.naturalHeight, x, y, w, h);
        else { g.fillStyle = b.col; g.fillRect(x, y, w, h); }
        if (stat(b.id) === 1) { // закладка: у корешка виден только кончик сверху, чтобы не закрывать буквы, на обложке свисает от верхнего края справа – как в books.css
          var a = it.f ? x + w - 10.5 * z : x + w / 2, u = it.f ? y : y - 9 * z, d = (it.f ? 4.5 : 4) * z, v = (it.f ? 26 : 9) * z;
          g.fillStyle = '#C4573F'; g.beginPath(); g.moveTo(a - d, u); g.lineTo(a + d, u); g.lineTo(a + d, u + v); if (it.f) g.lineTo(a, u + v * 0.78); g.lineTo(a - d, u + v); g.fill();
        }
      }); });
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop'; g.drawImage(fc, 0, 0, fc.width * 4, fc.height * 4); g.globalCompositeOperation = 'source-over';
    };
  }
  function boards(rows, g) { return Math.max(rows.length + 1, Math.ceil(((window.innerHeight || 800) - 90) / g.step)); }
  function found(b, q) { return !q || (b.t + ' ' + b.a).toLowerCase().replace(/ё/g, 'е').indexOf(q) >= 0; }
  function asked() { return query.trim().toLowerCase().replace(/ё/g, 'е'); }
  function mark(t) { SHELF.forEach(function (x, i) { var e = $('lib-t' + i); e.classList.toggle('on', i === t); e.setAttribute('aria-pressed', String(i === t)); }); }
  var EMPTY = ['Здесь появятся прочитанные книги', 'Пока пусто. Добавьте книгу кнопкой «плюс» или откройте прочитанную и отметьте «Хочу прочитать»', 'Пока пусто. Откройте книгу на другой полке и отметьте «Не понравилось»'];
  function arrange() {
    var box = $('lib-ly'); if (!box) return;
    var g = geom(), ids = shelf(), q = asked(), first = null;
    rowsNow = layout(ids, g.w - P.side * 2, g.H);
    var n = boards(rowsNow, g);
    hNow = P.top + n * g.step + 20;
    // полка заходит под шапку, чтобы увеличенные книги уезжали под неё, а не обрезались
    var pn = $('lib-pan'), top = err ? 0 : document.querySelector('.lib-top').offsetHeight; pn.style.marginTop = -top + 'px'; pn.style.paddingTop = top + 'px';
    box.style.height = hNow + 'px'; box.style.width = g.w + 'px'; $('lib-sh').style.width = g.w + 'px'; $('lib-sh').style.height = hNow + 'px';
    for (var i = box.querySelectorAll('.lib-board').length; i < n; i++) box.appendChild(el('lib-board'));
    Array.prototype.forEach.call(box.querySelectorAll('.lib-board'), function (e, i) { if (i >= n) e.remove(); else e.style.top = (P.top + g.H + i * g.step) + 'px'; });
    Object.keys(els).forEach(function (id) { if (ids.map(String).indexOf(id) < 0) { els[id].remove(); delete els[id]; } });
    rowsNow.forEach(function (r, ri) {
      r.it.forEach(function (it) {
        var b = BOOKS[it.id], e = els[it.id];
        if (!e) {
          e = els[it.id] = el('lib-b', 'button'); e.setAttribute('data-id', it.id);
          box.appendChild(e);
        }
        paint(e, b, it); e.setAttribute('aria-label', b.t + (b.a ? ', ' + b.a : ''));
        it.y = P.top + ri * g.step + g.H - it.h; it.x += P.side;
        e.style.transform = 'translate(' + it.x + 'px,' + it.y + 'px)';
        var hit = found(b, q);
        e.classList.toggle('dim', !hit); if (glow) glow.dirty = true; if (q && hit && !first) first = e;
      });
    });
    if (glow) glow.dirty = true; zoom.check(); view.draw();
    var all = list(), now = all.filter(function (i) { return stat(i) === 1; }).length;
    $('lib-n').textContent = words(all.length) + (now ? ', читаю ' + now : '');
    mark(TAB); SHELF.forEach(function (x, t) { $('lib-t' + t).lastChild.textContent = shelf(t).length; });
    $('lib-empty').hidden = !!ids.length; $('lib-empty').textContent = EMPTY[TAB];
    return first;
  }

  function open() {
    var v = $('lib-main');
    if (!v.firstChild) {
      v.innerHTML = '<div class="lib-win" id="lib-win"></div><div class="lib-top"><div class="lib-bar"><button class="lib-i" id="lib-back" aria-label="Назад">' + ic('M15 6l-6 6 6 6') + '</button>' +
        '<div><h2 class="lib-h">Моя библиотека</h2><div class="lib-n num" id="lib-n"></div></div>' +
        '<button class="lib-i" id="lib-find" aria-label="Найти книгу">' + ic('M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M16 16l4 4') + '</button>' +
        '<button class="lib-i" id="lib-snd">' + ic('M12 3c1 3.500 5 5.500 5 10.500a5 5 0 0 1-10 0c0-2 1-3.500 2-4.500c.3 1.500 1 2.300 2 2.500c-.5-3 0-6 1-8.500') + '</button>' +
        '<button class="lib-i main" id="lib-add" aria-label="Добавить книгу">' + ic('M12 5v14M5 12h14') + '</button></div>' +
        '<input class="lib-q" id="lib-q" type="search" placeholder="Название или автор" autocomplete="off" enterkeyhint="search" hidden>' +
        '<div class="lib-tabs">' + TABS.map(function (t) { return '<button id="lib-t' + t + '">' + SHELF[t] + '<span class="num"></span></button>'; }).join('') + '</div></div>' +
        '<div id="lib-err"></div><div class="lib-pan" id="lib-pan"><div class="lib-sh" id="lib-sh"><div class="lib-ly" id="lib-ly"></div><div class="lib-empty" id="lib-empty" hidden></div></div></div>';
      $('lib-back').addEventListener('click', function () { D.exit(); });
      $('lib-find').addEventListener('click', function () {
        var q = $('lib-q'), on = q.hidden; q.hidden = !on; $('lib-find').classList.toggle('on', on);
        if (on) q.focus(); else { q.value = query = ''; arrange(); }
      });
      $('lib-q').addEventListener('input', function () {
        query = this.value; var e = arrange();
        // нашлось под другой плашкой – переходим туда, не нашлось нигде – остаёмся
        if (!e && query.trim()) { var was = TAB; TABS.forEach(function (t) { if (!e && t !== was) { TAB = t; e = arrange(); } }); if (!e) { TAB = was; arrange(); } }
        toBook(e);
      });
      SHELF.forEach(function (x, t) { $('lib-t' + t).addEventListener('click', function () { if (t !== TAB) { D.haptic('tap'); setTab(t); } }); });
      $('lib-q').addEventListener('keydown', function (e) { if (e.key === 'Enter') this.blur(); });
      $('lib-add').addEventListener('click', function () { if (ready) addStart(); else D.toast('Полка ещё загружается', true); });
      $('lib-snd').addEventListener('click', function () { fire.set(!fire.on); });
      bindShelf($('lib-sh')); bindView($('lib-win'), $('lib-pan')); bindZoom($('lib-pan'), $('lib-sh')); bindSwipe($('lib-pan'), $('lib-sh'));
      window.addEventListener('resize', function () { if (!$('view-bk').hidden) arrange(); });
    }
    arrange(); showErr(); living(); fire.play();
    return load().then(function () { arrange(); showErr(); fetchAll(); setTimeout(prep, 400); });
  }
  function topH() { return document.querySelector('.lib-top').offsetHeight; } // высота шапки полки
  function toBook(e) {
    if (!e) return;
    var r = e.getBoundingClientRect(), top = topH(), h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    if (Z > 1) { zoom.by($('lib-pan').clientWidth / 2 - r.left - r.width / 2, top + 10 - r.top); return; }
    if (r.top < top || r.bottom > h - 30) window.scrollBy({ top: r.top - top - 10, behavior: 'smooth' });
  }
  function showErr() {
    var b = $('lib-err'); b.className = err ? 'lib-err' : ''; b.textContent = err;
    if (err) { var r = el('', 'button'); r.textContent = 'Повторить'; r.addEventListener('click', open); b.appendChild(r); }
  }

  /* ---------- окно, снег и камин ---------- */
  // flying – книга возвращается на полку: свет не перерисовываем, чтобы не сбивать полёт
  var glow = null, flying = false, still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function soft(r, col) {
    var c = el('', 'canvas'), g, x; c.width = c.height = r * 2; g = c.getContext('2d'); x = g.createRadialGradient(r, r, 0, r, r, r);
    x.addColorStop(0, col); x.addColorStop(0.35, col); x.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = x; g.fillRect(0, 0, r * 2, r * 2); return c;
  }
  // Снег в три слоя глубины: дальний – мелкий и медленный, ближний – крупный, размытый и редкий
  function snow(host, dense) {
    var cv = el('', 'canvas'), g = cv.getContext('2d'), fl = [], w = 0, h = 0, k = Math.min(2, window.devicePixelRatio || 1), spr = soft(16, 'rgba(240,246,255,1)');
    host.appendChild(cv);
    function size() {
      var W = host.clientWidth, H = host.clientHeight; if (W === w && H === h) return; w = W; h = H; cv.width = w * k; cv.height = h * k; fl = [];
      [[0.00042, 0.8, 1.5, 11, 0.55], [0.00016, 1.6, 2.6, 19, 0.75], [0.00003, 4, 8, 34, 0.28]].forEach(function (L) {
        for (var i = 0, n = Math.max(3, Math.round(w * h * L[0] * dense)); i < n; i++) { var u = Math.random(); fl.push({ x: Math.random() * w, y: Math.random() * h, r: L[1] + u * (L[2] - L[1]), v: L[3] * (0.75 + u * 0.5), a: L[4] * (0.6 + Math.random() * 0.4), p: Math.random() * 6.3, f: 0.25 + Math.random() * 0.4, s: 3 + L[3] * 0.35 }); }
      });
    }
    return function (t, dt) {
      size(); if (!w) return;
      g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
      fl.forEach(function (o) {
        o.y += o.v * dt; o.x += 2.2 * dt; if (o.y > h + 9) { o.y = -9; o.x = Math.random() * w; } if (o.x > w + 12) o.x = -12;
        g.globalAlpha = o.a; g.drawImage(spr, o.x + Math.sin(t * o.f + o.p) * o.s - o.r, o.y - o.r, o.r * 2, o.r * 2);
      });
      g.globalAlpha = 1;
    };
  }
  // Пламя: сумма медленных и быстрых колебаний, от 0 до 1; n – сдвиг, чтобы пятна света жили порознь
  function flame(t, n) { var v = 0.5 + 0.2 * Math.sin(t * 1.7 + n) + 0.15 * Math.sin(t * 4.3 + n * 2.1) + 0.1 * Math.sin(t * 9.1 + n * 3.7) + 0.09 * Math.sin(t * 15.7 + n * 5.3); return Math.max(0, Math.min(1, v)); }
  // Свет камина: холст поверх книг, обрезанный по книгам и доскам. Камин за левым нижним краем экрана
  function light(host, shapes, fireAt, dim) {
    var cv = el('lib-glow', 'canvas'), g = cv.getContext('2d'), w = 0, h = 0, q = 1, path = null, o = { dirty: true }; host.appendChild(cv);
    // просветы от огня: x, y, радиус, сила
    function spots(f, a, b, c) {
      var R = f.r;
      return [[f.x + a * 30, f.y - a * 24, R * (0.8 + a * 0.5), 0.55 + a * 0.4], [f.x + R * 0.1, f.y - R * 0.08, R * (0.42 + b * 0.36), 0.2 + b * 0.7],
        [f.x + R * (0.24 + b * 0.12), f.y - R * (0.22 + c * 0.16), R * 0.36, b * 0.75], [f.x + R * (0.42 + c * 0.1), f.y - R * (0.04 + b * 0.2), R * 0.3, c * 0.7]];
    }
    // Тот же свет для прямоугольника на экране – фоном CSS. Летящая книга садится уже освещённой, как полка вокруг
    o.shade = function (q) {
      var h0 = host.getBoundingClientRect(), k = h0.width / w || 1, f = fireAt(w, h), t = o.t || 3, a = flame(t, 0), L = spots(f, a, flame(t, 2.4), flame(t, 4.9)), x = (q.left + q.width / 2 - h0.left) / k, A = [], B = [];
      function at(y, p) { var d = Math.hypot(x - p[0], y - p[1]) / p[2]; return p[3] * (d < 0.45 ? 1 - d / 0.45 * 0.58 : d < 1 ? 0.42 * (1 - d) / 0.55 : 0); }
      for (var i = 0; i <= 4; i++) {
        var y = (q.top + q.height * i / 4 - h0.top) / k; A.push('rgba(8,12,36,' + L.reduce(function (v, p) { return v * (1 - at(y, p)); }, 0.6).toFixed(3) + ')');
        B.push('rgba(236,116,30,' + at(y, [f.x, f.y, f.r * (0.8 + a * 0.3), 0.13 + a * 0.12]).toFixed(3) + ')');
      }
      return 'linear-gradient(' + B.join() + '),linear-gradient(' + A.join() + ')';
    };
    o.draw = function (t) {
      var D2 = dim ? dim() : [host.clientWidth, host.clientHeight], W = D2[0], H = D2[1]; if (!W || !host.clientWidth) return;
      // размер холста от зума не зависит: иначе при каждой смене он очищался бы и свет мигал
      if (W !== w || H !== h) { w = W; h = H; q = Math.min(1.5, Math.sqrt(6e5 / (w * h))); cv.width = Math.round(w * q); cv.height = Math.round(h * q); o.dirty = true; }
      if (o.dirty) { path = new Path2D(); shapes(function (x, y, a, b) { path.rect(x, y, a, b); }); o.dirty = false; }
      g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h); g.save(); g.clip(path); o.film(g, w, h, fireAt(w, h), t); g.restore(); o.t = t;
    };
    // Сумерки – тёмная полупрозрачная плёнка, огонь протирает в ней просветы. Обычное наложение: mix-blend-mode
    // в Safari пропадает при перестановке и зуме, и холст закрывает книги сплошной заливкой
    o.film = function (g, w, h, f, t) {
      var a = flame(t, 0);
      function spot(x, y, r, rgb, a) { var l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); l.addColorStop(0.45, 'rgba(' + rgb + ',' + a * 0.42 + ')'); l.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = l; g.fillRect(0, 0, w, h); }
      g.fillStyle = 'rgba(8,12,36,.6)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out';
      spots(f, a, flame(t, 2.4), flame(t, 4.9)).forEach(function (p) { spot(p[0], p[1], p[2], '0,0,0', p[3]); });
      g.globalCompositeOperation = 'source-over'; spot(f.x, f.y, f.r * (0.8 + a * 0.3), '236,116,30', 0.13 + a * 0.12);
    };
    return o;
  }
  // Один цикл на экран: 30 кадров в секунду, останавливается, когда хост скрыт
  function run(host, draws) {
    var last = 0, t0 = 0;
    host._run = (host._run || 0) + 1; var my = host._run;
    function step(now) {
      if (my !== host._run || !host.isConnected || !host.clientWidth) return;
      if (!t0) t0 = last = now;
      if (now - last >= 31 || now === t0) { var dt = Math.min(0.1, (now - last) / 1000); last = now; if (!(ov && ov.classList.contains('show'))) draws.forEach(function (d) { d(still ? 1 : (now - t0) / 1000 + 3, still ? 0 : dt); }); }
      if (!still) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var living = function () {
    var win = $('lib-win'), sh = $('lib-sh');
    if (!glow) {
      win.insertBefore(el('lib-view'), win.firstChild); win._snow = snow(win, 1); win.appendChild(el('lib-frame')); win.appendChild(win.querySelector('.lib-view2'));
      glow = light(sh, function (add) {
        var g = geom(), n = sh.querySelectorAll('.lib-board').length;
        rowsNow.forEach(function (r) { r.it.forEach(function (i) { var c = els[i.id] && els[i.id].classList; if (c && !c.contains('dim') && !c.contains('gone')) add(i.x, i.y, i.w, i.h); }); });
        for (var i = 0; i < n; i++) add(0, P.top + g.H + i * g.step, g.w, P.board);
      }, function () {
        // место огня закреплено на экране; k – растяжение полки во время зума
        var r = sh.getBoundingClientRect(), w = geom().w, k = r.width / w || 1, H = window.innerHeight;
        return { x: ($('lib-pan').getBoundingClientRect().left - 50 - r.left) / k, y: (H * 0.8 - r.top) / k, r: Math.max(w * 1.9, H * 0.95) / k };
      }, function () { return [geom().w, hNow]; });
    }
    run(win, [function (t, dt) { if (!zoom.busy() && !swipe.busy()) win._snow(t, dt); }, function (t) { if (view.on) { glow.t = t; view.film(t); if (!zoom.busy()) view.draw(); } else if (!flying && !swipe.busy()) glow.draw(t); }]);
  };
  // Треск дров. Web Audio, чтобы звук слушался беззвучного режима iPhone и не прерывал музыку
  var fire = { on: true, ctx: null, gain: null, src: null, buf: null };
  try { fire.on = localStorage.getItem('bk_snd') !== '0'; } catch (e) {}
  fire.mark = function () { var b = $('lib-snd'); if (!b) return; b.classList.toggle('off', !fire.on); b.setAttribute('aria-pressed', String(fire.on)); b.setAttribute('aria-label', fire.on ? 'Выключить треск камина' : 'Включить треск камина'); };
  fire.set = function (v) { fire.on = v; try { localStorage.setItem('bk_snd', v ? '1' : '0'); } catch (e) {} D.haptic('tap'); if (v) fire.play(); else fire.stop(); fire.mark(); };
  fire.stop = function () { if (fire.ctx && fire.gain) { fire.gain.gain.cancelScheduledValues(0); fire.gain.gain.setTargetAtTime(0, fire.ctx.currentTime, 0.12); var c = fire.ctx; clearTimeout(fire.t); fire.t = setTimeout(function () { c.suspend(); }, 600); } };
  fire.play = function () {
    fire.mark(); var A = window.AudioContext || window.webkitAudioContext; if (!fire.on || !A) return;
    clearTimeout(fire.t);
    if (!fire.ctx) { fire.ctx = new A(); fire.gain = fire.ctx.createGain(); fire.gain.gain.value = 0; fire.gain.connect(fire.ctx.destination); }
    var c = fire.ctx; c.resume().catch(function () {});
    var up = function () { fire.gain.gain.cancelScheduledValues(0); fire.gain.gain.setTargetAtTime(0.55, c.currentTime, 0.7); };
    if (fire.src) { up(); return; }
    if (fire.wait) return;
    fire.wait = fetch(DIR + 'fire.mp3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (d) { return new Promise(function (ok, no) { c.decodeAudioData(d, ok, no); }); }).then(function (b) {
      // конец записи плавно переходит в начало, чтобы повтор не щёлкал
      var n = b.length, f = Math.min(b.sampleRate, n >> 2), a = b.getChannelData(0), o = c.createBuffer(1, n - f, b.sampleRate), x = o.getChannelData(0), i;
      for (i = 0; i < n - f; i++) x[i] = i < f ? a[i] * Math.sqrt(i / f) + a[n - f + i] * Math.sqrt(1 - i / f) : a[i];
      fire.src = c.createBufferSource(); fire.src.buffer = o; fire.src.loop = true; fire.src.connect(fire.gain); fire.src.start();
      if (fire.on && here()) up();
    }).catch(function () { fire.wait = null; });
  };
  function here() { var v = $('view-bk'); return !!v && !v.hidden && !document.hidden; }
  // Без нажатия браузер звук не пускает (раздел открыт ссылкой): включаем при первом касании
  document.addEventListener('pointerdown', function () { if (fire.on && here() && (!fire.ctx || fire.ctx.state !== 'running')) fire.play(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) fire.stop(); else if (here()) { fire.play(); living(); } });
  function leave() { fire.stop(); swipe.drop(); zoom.reset(); TAB = 1; }

  function gone(e, v) { if (e) { e.classList.toggle('gone', v); view.draw(); if (glow) glow.dirty = true; } }

  /* ---------- перестановка: долгое нажатие поднимает книгу ---------- */
  function bindShelf(box) {
    var id = null, timer = 0, sx = 0, sy = 0, dx = 0, dy = 0, px = 0, py = 0, ghost = null, raf = 0, justDragged = 0, pid = null, want = 0;
    function clear() { clearTimeout(timer); timer = 0; }
    function lift() {
      timer = 0; if (!ready) return;
      var e = els[id], r = e.getBoundingClientRect();
      ghost = e.cloneNode(true); ghost.classList.add('lift'); ghost.style.transform = 'none';
      rowsNow.forEach(function (q) { q.it.forEach(function (i) { if (String(i.id) === String(id)) paint(ghost, BOOKS[id], { w: i.w, h: i.h, f: i.f, z: Z }); }); });
      dx = sx - r.left; dy = sy - r.top; document.body.appendChild(ghost); gone(e, true);
      D.haptic('tap'); move(); tick();
    }
    function move() { ghost.style.left = (px - dx) + 'px'; ghost.style.top = (py - dy - 10) + 'px'; }
    // Место вставки: ближайший ряд по высоте, затем первая книга, центр которой правее пальца
    function place() {
      var r = box.getBoundingClientRect(), g = geom(), mx = (px - dx + ghost.offsetWidth / 2 - r.left) / Z, my = (py - r.top) / Z;
      var ri = Math.max(0, Math.min(rowsNow.length - 1, Math.floor((my - P.top) / g.step))), row = rowsNow[ri]; if (!row) return;
      var rest = ST.o.filter(function (i) { return String(i) !== String(id); }), items = row.it.filter(function (i) { return String(i.id) !== String(id); });
      var before = null, i;
      for (i = 0; i < items.length; i++) if (mx < items[i].x + items[i].w / 2) { before = items[i].id; break; }
      var at = before !== null ? rest.indexOf(before) : items.length ? rest.indexOf(items[items.length - 1].id) + 1 : ST.o.map(String).indexOf(String(id));
      if (my > P.top + rowsNow.length * g.step) at = rest.length;
      var real = BOOKS[id].id, next = rest.slice(); next.splice(at, 0, real);
      if (next.join() !== ST.o.join()) { ST.o = next; arrange(); gone(els[id], true); }
    }
    function tick() {
      if (!ghost) return;
      var h = window.innerHeight, e = topH() + 30, v = py < e ? -(e - py) / 9 : py > h - 90 ? (py - h + 90) / 7 : 0;
      var w = $('lib-pan').clientWidth, x = px - $('lib-pan').getBoundingClientRect().left, u = x < 36 ? -(36 - x) / 5 : x > w - 36 ? (x - w + 36) / 5 : 0;
      if (Z > 1) { if (u || v) zoom.by(-u, -v); } else if (v) window.scrollBy(0, v);
      place(); view.draw(); raf = requestAnimationFrame(tick);
    }
    function drop() {
      clear(); if (!ghost) return;
      cancelAnimationFrame(raf); ghost.remove(); ghost = null; if (els[id]) gone(els[id], false);
      justDragged = Date.now(); D.haptic('tap'); saveQuiet();
    }
    box.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('.lib-b'); if (!b || ghost || !e.isPrimary) return;
      id = b.getAttribute('data-id'); pid = e.pointerId; sx = px = e.clientX; sy = py = e.clientY; clear(); timer = setTimeout(lift, 380); decoded(BOOKS[id]);
    });
    window.addEventListener('pointermove', function (e) {
      if (e.pointerId !== pid) return;
      px = e.clientX; py = e.clientY;
      if (ghost) move(); else if (timer && Math.abs(px - sx) + Math.abs(py - sy) > 10) clear();
    });
    window.addEventListener('pointerup', function (e) { if (e.pointerId === pid) drop(); });
    window.addEventListener('pointercancel', function (e) { if (e.pointerId === pid) drop(); });
    box.addEventListener('touchmove', function (e) { if (ghost && e.cancelable) e.preventDefault(); }, { passive: false });
    // второй палец – зум, а не перенос
    box.addEventListener('touchstart', function (e) { if (e.touches.length > 1) { clear(); if (!ghost) justDragged = Date.now(); } }, { passive: true });
    box._drag = function () { return !!ghost; };
    box._moved = function () { justDragged = Date.now(); };
    box.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.lib-b'); if (!b || Date.now() - justDragged < 400) return;
      // открываем, когда снимки готовы; до этого книга остаётся на полке как была
      var k = b.getAttribute('data-id'), my = ++want, bk = BOOKS[k], go = function () { b.classList.remove('wait'); if (my !== want || ov || !here() || !els[k]) return; want++; viewer(BOOKS[k], true); };
      setTimeout(function () { if (my === want) b.classList.add('wait'); }, 120);
      Promise.race([decoded(bk), new Promise(function (ok) { setTimeout(ok, 5000); })]).then(go);
    });
  }

  /* ---------- зум полки ---------- */
  // Увеличенную полку целиком двигает этот код: два пальца – масштаб, один – сдвиг с инерцией. Прокрутка страницы при
  // этом стоит, поэтому движению не с чем спорить. V – сдвиг от обычного места и масштаб; Z – масштаб
  // после остановки. Раскладка не меняется вовсе
  var V = { x: 0, y: 0, z: 1 }, zoom = { reset: function () {}, by: function () {}, check: function () {}, busy: function () { return false; } };
  function bindZoom(pan, box) {
    var g = null, raf = 0, anim = 0, trail = [], still0 = still;
    function top0() { return pan.getBoundingClientRect().top + parseFloat(pan.style.paddingTop || 0); } // место верха полки на экране без сдвига
    function put() { raf = 0; box.style.transform = V.x || V.y || V.z !== 1 ? 'translate(' + V.x + 'px,' + V.y + 'px) scale(' + V.z + ')' : ''; view.draw(); }
    function soon() { if (!raf) raf = requestAnimationFrame(put); }
    // допустимый сдвиг: края полки не отходят от краёв экрана, по высоте – как у обычной прокрутки
    function room(z) {
      var w = pan.clientWidth, sy = window.scrollY, H = window.innerHeight, doc = Math.max(H, document.documentElement.scrollHeight), t = top0(), below = Math.max(0, doc - sy - t - hNow);
      return { x0: Math.min(0, w - w * z), x1: 0, y0: Math.min(sy, H - hNow * z - below - t), y1: sy };
    }
    function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function rub(v, a, b) { return v < a ? a - (a - v) * 0.3 : v > b ? b + (v - b) * 0.3 : v; } // за краем тянется туже
    function stop() { cancelAnimationFrame(anim); anim = 0; }
    function commit() {
      stop(); cancelAnimationFrame(raf); raf = 0;
      if (V.z === 1) {
        // обычный размер: сдвиг превращается в прокрутку страницы, картинка не меняется
        var y = window.scrollY - V.y; V.x = V.y = 0; Z = 1; box.style.transform = ''; if (Math.abs(y - window.scrollY) > 0.5) window.scrollTo(0, Math.max(0, y));
        if (glow) glow.draw(glow.t || 3); view.stop();
      } else { Z = V.z; put(); }
      pan.classList.toggle('free', Z > 1);
    }
    function glide(to, ms) {
      stop(); var a = { x: V.x, y: V.y, z: V.z }, t0 = 0;
      if (still0 || (Math.abs(a.x - to.x) < 0.5 && Math.abs(a.y - to.y) < 0.5 && Math.abs(a.z - to.z) < 0.002)) { V = to; commit(); return; }
      anim = requestAnimationFrame(function f(now) {
        if (!t0) t0 = now; var k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
        V = { x: a.x + (to.x - a.x) * e, y: a.y + (to.y - a.y) * e, z: a.z + (to.z - a.z) * e }; put();
        if (k < 1) anim = requestAnimationFrame(f); else { V = to; commit(); }
      });
    }
    // пальцы отпущены: масштаб в пределы, точка под пальцами остаётся на месте, лишнее плавно возвращается
    function settle(fx, fy, mx, my) {
      var z = lim(V.z, 1, ZMAX); if (z < 1.08) z = 1;
      var x = V.x, y = V.y; if (z !== V.z && fx !== undefined) { x = mx - fx * z - pan.getBoundingClientRect().left; y = my - fy * z - top0(); }
      var m = room(z); glide({ x: lim(x, m.x0, m.x1), y: lim(y, m.y0, m.y1), z: z }, 260);
    }
    function fling(vx, vy) {
      var last = 0, m = room(V.z);
      anim = requestAnimationFrame(function f(now) {
        var dt = last ? Math.min(40, now - last) : 16; last = now; var d = Math.exp(-dt / 325);
        V.x += vx * dt; V.y += vy * dt; vx *= d; vy *= d;
        if (V.x < m.x0 || V.x > m.x1) vx *= 0.6; if (V.y < m.y0 || V.y > m.y1) vy *= 0.6;
        put(); if (Math.hypot(vx, vy) > 0.03) anim = requestAnimationFrame(f); else settle();
      });
    }
    function begin(t) {
      stop(); trail = [];
      if (t.length > 1) {
        var mx = (t[0].clientX + t[1].clientX) / 2, my = (t[0].clientY + t[1].clientY) / 2, L = pan.getBoundingClientRect().left;
        g = { two: true, d: Math.max(40, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)), z: V.z, mx: mx, my: my, fx: (mx - L - V.x) / V.z, fy: (my - top0() - V.y) / V.z };
      } else g = { px: t[0].clientX, py: t[0].clientY, x: V.x, y: V.y, on: !!(g && g.two), id: t[0].identifier };
    }
    pan.addEventListener('touchstart', function (e) {
      if (box._drag()) return;
      if (e.touches.length > 1) { if (e.cancelable) e.preventDefault(); if (!rowsNow.length) return; begin(e.touches); view.start(); }
      else if (Z > 1 || V.z !== 1) { var run = !!anim; begin(e.touches); g.on = run; if (run && e.cancelable) e.preventDefault(); } // касание останавливает полку, а не открывает книгу
    }, { passive: false });
    pan.addEventListener('touchmove', function (e) {
      if (!g || box._drag()) return;
      if (e.cancelable) e.preventDefault();
      var t = e.touches, m;
      if (g.two) {
        if (t.length < 2) return;
        g.mx = (t[0].clientX + t[1].clientX) / 2; g.my = (t[0].clientY + t[1].clientY) / 2;
        var z = g.z * Math.max(20, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)) / g.d;
        z = z < 1 ? Math.pow(z, 0.3) : z > ZMAX ? ZMAX * Math.pow(z / ZMAX, 0.3) : z; m = room(z);
        V = { z: z, x: rub(g.mx - g.fx * z - pan.getBoundingClientRect().left, m.x0, Math.max(m.x1, (pan.clientWidth * (1 - z)) / 2)), y: rub(g.my - g.fy * z - top0(), m.y0, m.y1) };
      } else {
        var dx = t[0].clientX - g.px, dy = t[0].clientY - g.py;
        if (!g.on) { if (Math.hypot(dx, dy) < 8) return; g.on = true; g.px += dx; g.py += dy; dx = dy = 0; }
        m = room(V.z); V.x = rub(g.x + dx, m.x0, m.x1); V.y = rub(g.y + dy, m.y0, m.y1);
        trail.push([e.timeStamp, t[0].clientX, t[0].clientY]); if (trail.length > 6) trail.shift();
      }
      soon();
    }, { passive: false });
    function end(e) {
      if (!g) return; if (box._drag()) { g = null; return; }
      if (e.touches.length > 1) { begin(e.touches); return; }
      if (g.two) {
        box._moved();
        if (e.touches.length) { var q = g; begin(e.touches); g.f = q; return; } // один палец остался – продолжаем сдвигом
        var p = g; g = null; settle(p.fx, p.fy, p.mx, p.my); return;
      }
      var o = g, n = trail.length, a = trail[0], b = trail[n - 1]; g = null;
      if (o.on) box._moved();
      if (V.z < 1.08 || V.z > ZMAX) { o.f ? settle(o.f.fx, o.f.fy, o.f.mx, o.f.my) : settle(); return; }
      if (o.on && n > 1 && e.timeStamp - b[0] < 60 && b[0] > a[0]) { var vx = (b[1] - a[1]) / (b[0] - a[0]), vy = (b[2] - a[2]) / (b[0] - a[0]); if (Math.hypot(vx, vy) > 0.15 && V.z === lim(V.z, 1, ZMAX)) { fling(vx, vy); return; } }
      if (o.on || V.z !== Z) settle();
    }
    pan.addEventListener('touchend', end); pan.addEventListener('touchcancel', end);
    // собственный зум страницы в Safari здесь не нужен
    pan.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    zoom = {
      busy: function () { return !!g || !!anim; },
      reset: function () { stop(); g = null; V = { x: 0, y: 0, z: 1 }; Z = 1; put(); if (view.stop) view.stop(true); pan.classList.remove('free'); },
      by: function (dx, dy) { var m = room(V.z); V.x = lim(V.x + dx, m.x0, m.x1); V.y = lim(V.y + dy, m.y0, m.y1); put(); },
      check: function () { if (Z > 1 && !g && !anim) this.by(0, 0); }
    };
  }

  /* ---------- взмах: соседняя полка ---------- */
  // Полка едет за пальцем, рядом с ней – соседняя по порядку плашек. Соседняя собрана отдельным слоем (.lib-peek) и стоит
  // так, будто страница прокручена к началу; после доезда настоящая полка перестраивается под ней и слой убирается
  var swipe = { busy: function () { return false; }, drop: function () {} };
  function bindSwipe(pan, box) {
    var g = null, peek = null, timer = 0, land = null, EASE = 'transform .26s cubic-bezier(.2,.7,.2,1)';
    function next(d) { return TABS[TABS.indexOf(TAB) + d]; }
    function build(t, d) {
      var G = geom(), ids = shelf(t), rows = layout(ids, G.w - P.side * 2, G.H), n = boards(rows, G), h = P.top + n * G.step + 20, q = asked(), lit = [], e = el('lib-peek');
      e.style.width = G.w + 'px'; e.style.height = h + 'px'; e.style.top = (parseFloat(pan.style.paddingTop || 0) + window.scrollY) + 'px'; e.style.transform = 'translateX(' + d * G.w + 'px)';
      for (var i = 0; i < n; i++) { var b = el('lib-board'); b.style.top = (P.top + G.H + i * G.step) + 'px'; e.appendChild(b); lit.push([0, P.top + G.H + i * G.step, G.w, P.board]); }
      rows.forEach(function (r, ri) { r.it.forEach(function (it) {
        var c = el('lib-b'), x = it.x + P.side, y = P.top + ri * G.step + G.H - it.h, hit = found(BOOKS[it.id], q);
        paint(c, BOOKS[it.id], it); c.style.transform = 'translate(' + x + 'px,' + y + 'px)'; c.classList.toggle('dim', !hit); e.appendChild(c); if (hit) lit.push([x, y, it.w, it.h]);
      }); });
      if (!ids.length) { var m = el('lib-empty'); m.textContent = EMPTY[t]; e.appendChild(m); }
      pan.appendChild(e);
      var y0 = pan.getBoundingClientRect().top + parseFloat(e.style.top), H = window.innerHeight;
      light(e, function (add) { lit.forEach(function (a) { add(a[0], a[1], a[2], a[3]); }); }, function () { return { x: -50, y: H * 0.8 - y0, r: Math.max(G.w * 1.9, H * 0.95) }; }, function () { return [G.w, h]; }).draw(glow && glow.t || 3);
      return { e: e, t: t, d: d };
    }
    function put(x, ease) {
      var w = geom().w; box.style.transition = ease ? EASE : 'none'; box.style.transform = x ? 'translateX(' + x + 'px)' : '';
      if (peek) { peek.e.style.transition = ease ? EASE : 'none'; peek.e.style.transform = 'translateX(' + (x + peek.d * w) + 'px)'; }
    }
    // всё сразу в покое: соседняя убрана, полка на месте
    function drop() {
      clearTimeout(timer); land = null; g = null; if (!peek && !box.style.transition) return;
      if (peek) { peek.e.remove(); peek = null; } box.style.transition = ''; box.style.transform = ''; mark(TAB);
    }
    function release(go) {
      var w = geom().w, p = peek, x = go ? -p.d * w : 0;
      if (go) { D.haptic('tap'); mark(p.t); }
      land = function () {
        clearTimeout(timer); land = null;
        if (!go) { drop(); return; }
        // настоящая полка встаёт под соседнюю в том же кадре, соседняя уходит через два кадра
        peek = null; box.style.transition = ''; setTab(p.t); p.e.style.transition = 'none'; p.e.style.transform = ''; p.e.style.top = (pan.style.paddingTop || 0);
        if (glow) glow.draw(glow.t || 3); requestAnimationFrame(function () { requestAnimationFrame(function () { p.e.remove(); }); });
      };
      if (still) { land(); return; }
      put(x, true); timer = setTimeout(function () { if (land) land(); }, 280);
    }
    pan.addEventListener('touchstart', function (e) {
      if (land) land();                                                     // новый взмах раньше, чем доехала полка
      if (e.touches.length > 1 || Z > 1 || V.z !== 1 || zoom.busy() || !ready || box._drag()) { if (g) drop(); return; }
      g = { x: e.touches[0].clientX, y: e.touches[0].clientY, on: false, tr: [] };
    }, { passive: true });
    pan.addEventListener('touchmove', function (e) {
      if (!g || e.touches.length > 1) return;
      if (box._drag()) { drop(); return; }                                  // книгу переставляют
      var t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
      if (!g.on) {
        if (Math.hypot(dx, dy) < 10) return;
        if (!e.cancelable || Math.abs(dx) < Math.abs(dy) * 1.2) { g = null; return; }   // это прокрутка
        g.on = true; g.x = t.clientX; dx = 0;
      }
      if (e.cancelable) e.preventDefault();
      var d = dx < 0 ? 1 : -1, n = next(d), w = geom().w;
      if (dx && (!peek || peek.d !== d)) { if (peek) peek.e.remove(); peek = n === undefined ? null : build(n, d); }
      g.dx = Math.max(-w, Math.min(w, dx)); g.tr.push([e.timeStamp, t.clientX]); if (g.tr.length > 5) g.tr.shift();
      put(peek ? g.dx : g.dx * 0.25);                                       // за крайней полкой тянется туго
    }, { passive: false });
    function end(e) {
      if (!g) return; if (!g.on) { g = null; return; }
      var o = g, a = o.tr[0], b = o.tr[o.tr.length - 1]; g = null; box._moved();
      var v = a && b[0] > a[0] && e.timeStamp - b[0] < 80 ? (b[1] - a[1]) / (b[0] - a[0]) : 0, dx = o.dx || 0, s = dx < 0 ? -1 : 1;
      // хватает трети ширины или короткого быстрого взмаха; движение назад перед отпусканием – отмена
      release(!!peek && e.type === 'touchend' && v * s > -0.15 && (Math.abs(dx) > geom().w * 0.33 || (Math.abs(dx) > 20 && v * s > 0.25)));
    }
    pan.addEventListener('touchend', end); pan.addEventListener('touchcancel', end);
    swipe = { busy: function () { return !!(g && g.on) || !!land; }, drop: drop };
  }

  /* ---------- окно ---------- */
  var ov = null, onBack = null;
  function overlay(cls, back) {
    // окно сменяет окно без проявления: иначе между ними мелькнёт полка
    var next = !!ov; if (ov) ov.remove();
    ov = el('lib-ov ' + (cls || '') + (next ? ' show' : '')); ov._next = next; onBack = back || shut; document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    var x = el('lib-x', 'button'); x.innerHTML = ic('M6 6l12 12M18 6L6 18'); x.setAttribute('aria-label', 'Закрыть'); x.addEventListener('click', function () { onBack(); }); ov.appendChild(x);
    var o = ov; requestAnimationFrame(function () { requestAnimationFrame(function () { o.classList.add('show'); }); });
    return ov;
  }
  function shut() {
    if (!ov) return;
    var o = ov; ov = null; onBack = null; o.classList.remove('show'); if (!o._home) o.classList.add('bye'); o.style.pointerEvents = 'none';
    // прокрутку возвращаем после ухода окна: переключение overflow посреди полёта даёт рывок
    var done = function () { o.remove(); if (!ov) document.body.style.overflow = ''; };
    if (o._home) o._done = done; else setTimeout(done, 280);
  }
  // «Назад» Telegram: true – закрыли своё окно, раздел остаётся
  function back() { if (!ov) return false; onBack(); return true; }

  /* ---------- книга в объёме ---------- */
  function box3d(stage, b, H) {
    var W = Math.round(H * b.c), T = Math.max(5, Math.round(H * b.s)), k = el('lib-bk'), I = 2;
    k.style.width = W + 'px'; k.style.height = H + 'px'; k.style.margin = (-H / 2) + 'px 0 0 ' + (-W / 2) + 'px';
    function face(cls, w, h, tr, im) {
      var f = el(cls, 'i'); f.style.cssText = 'width:' + w + 'px;height:' + h + 'px;left:' + ((W - w) / 2) + 'px;top:' + ((H - h) / 2) + 'px;transform:' + tr;
      if (im) f.appendChild(im.m); k.appendChild(f); return f;
    }
    var fr = face('fr', W, H, 'translateZ(' + T / 2 + 'px)', pic(b, 'c')); fr.style.backgroundColor = b.col; if (!coverUrl(b)) fr.textContent = b.t;
    face('bc', W, H, 'rotateY(180deg) translateZ(' + T / 2 + 'px)').style.backgroundColor = b.col;
    face('sp', T, H, 'rotateY(-90deg) translateZ(' + W / 2 + 'px)', pic(b, 's')).style.backgroundColor = b.col;
    face('pg', T, H - I * 2, 'rotateY(90deg) translateZ(' + (W / 2 - I) + 'px)');
    face('pt', W - I * 2, T, 'rotateX(90deg) translateZ(' + (H / 2 - I) + 'px)');
    face('pt', W - I * 2, T, 'rotateX(-90deg) translateZ(' + (H / 2 - I) + 'px)');
    k._sd = [k.querySelector('.fr'), k.querySelector('.sp')].map(function (f) { return f.appendChild(el('lib-sd')); });
    stage.appendChild(k); return k;
  }
  function pose(k, p) { k.style.transform = 'translate3d(' + p.x + 'px,' + p.y + 'px,0) scaleZ(' + (p.z || 1) + ') scale(' + p.s + ') rotateX(' + p.rx + 'deg) rotateY(' + p.ry + 'deg)'; }
  // from – книга есть на полке: вылетает со своего места и туда же возвращается
  function stage3d(o, b, from) {
    var st = el('lib-3d'); o.insertBefore(st, o.querySelector('.lib-card'));
    var r = st.getBoundingClientRect(), H = Math.min(r.height - 96, (r.width - 90) / Math.max(b.c, 0.6), 420), k = box3d(st, b, Math.max(140, H)), hh = Math.max(140, H);
    var rest = { x: 0, y: 14, s: 1, rx: -4, ry: 30 }, cur = Object.assign({}, rest);
    // на весь экран просвет над книгой и под ней одинаковый: меряем её видимые края в повёрнутой позе
    if (document.documentElement.classList.contains('fs')) for (var n = 0; n < 2; n++) {
      pose(k, rest); var t = 1e9, d = -1e9; Array.prototype.forEach.call(k.children, function (f) { var q = f.getBoundingClientRect(); t = Math.min(t, q.top); d = Math.max(d, q.bottom); });
      rest.y += (r.top + r.bottom - t - d) / 2; cur.y = rest.y;
    }
    function shade(v) { var e = els[b.id]; if (v && e && glow) k._sd.forEach(function (d) { d.style.background = glow.shade(e.getBoundingClientRect()); }); k._sd.forEach(function (d) { d.style.opacity = v; }); }
    // Поза, в которой книга совпадает с собой на полке. По глубине она сплющена: иначе перспектива показывает бок
    function origin() {
      var e = from && els[b.id]; if (!e) return null;
      var q = e.getBoundingClientRect();
      return { x: q.left + q.width / 2 - (r.left + r.width / 2), y: q.top + q.height / 2 - (r.top + r.height / 2), s: q.height / hh, z: 0.01, rx: 0, ry: e.classList.contains('face') ? 0 : 90 };
    }
    if (o._next) { pose(k, rest); gone(from && els[b.id], true); }
    else {
      pose(k, origin() || { x: 0, y: 40, s: 0.8, rx: 0, ry: 60 }); if (from) shade(1);
      // книга на полке гаснет только после того, как открытая уже нарисована поверх неё
      requestAnimationFrame(function () { requestAnimationFrame(function () { if (from) gone(els[b.id], true); k.classList.add('go'); pose(k, rest); shade(0); }); });
    }
    var on = null, vy = 0, lx = 0, ly = 0, raf = 0;
    st.addEventListener('pointerdown', function (e) { if (on !== null) return; on = e.pointerId; lx = e.clientX; ly = e.clientY; vy = 0; cancelAnimationFrame(raf); k.classList.remove('go'); try { st.setPointerCapture(on); } catch (x) {} });
    st.addEventListener('pointermove', function (e) {
      if (e.pointerId !== on) return;
      vy = (e.clientX - lx) * 0.55; cur.ry += vy; cur.rx = Math.max(-28, Math.min(28, cur.rx - (e.clientY - ly) * 0.25)); lx = e.clientX; ly = e.clientY; pose(k, cur);
    });
    function end(e) { if (e.pointerId !== on) return; on = null; (function spin() { if (on !== null || Math.abs(vy) < 0.05) return; vy *= 0.94; cur.ry += vy; pose(k, cur); raf = requestAnimationFrame(spin); })(); }
    st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
    return { home: function () {
      cancelAnimationFrame(raf); var h = origin(), e = els[b.id]; if (!h) return;
      gone(e, true); o._home = true; flying = true; h.ry += Math.round((cur.ry - h.ry) / 360) * 360;
      k.classList.add('go', 'home'); pose(k, h); shade(1);
      var landed = false, land = function (x) {
        if (landed || (x && (x.target !== k || x.propertyName !== 'transform'))) return; landed = true; flying = false;
        // сначала под книгой появляется она же на полке, и только через два кадра убирается летевшая
        gone(e, false); if (glow && !view.on) glow.draw(glow.t || 3);
        requestAnimationFrame(function () { requestAnimationFrame(function () { o._done(); }); });
      };
      k.addEventListener('transitionend', land); setTimeout(land, 420);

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
    c.appendChild(seg(stat(b.id), function (i) { if (!ready) return; setStat(b.id, i); D.haptic('tap'); arrange(); saveQuiet(); whyShow(); if (tabOf(b.id) !== TAB) D.toast('Теперь на полке «' + SHELF[tabOf(b.id)] + '»'); }));
    // причина видна только у непонравившейся книги; нажатие открывает ввод
    var wb = el('lib-why', 'button'), base = 0;
    var whyShow = function () {
      var w = WHY[b.id], on = stat(b.id) === 3; wb.hidden = !on; wb.className = 'lib-why' + (w ? ' has' : ''); wb.textContent = w || 'Указать причину';
      wb.setAttribute('aria-label', w ? 'Изменить причину: ' + w : 'Указать причину');
      if (on && w === undefined && ready) reasons([b.id]).then(function () { if (ov === o && WHY[b.id]) whyShow(); }).catch(function () {});
      // карточка растёт поверх сцены, а книга остаётся на месте
      if (base) c.style.marginTop = (base - c.offsetHeight) + 'px';
    };
    wb.addEventListener('click', function () {
      if (!ready) return;
      // сразу по нажатию, без ожидания: иначе iPhone не поднимет клавиатуру
      if (WHY[b.id] !== undefined) { whyForm(b, from); return; }
      reasons([b.id]).then(function () { if (ov === o) whyForm(b, from); }).catch(function (e) { D.toast(e.message, true); });
    });
    whyShow(); c.appendChild(wb);
    var row = el('lib-row');
    if (coverUrl(b)) {
      var fb = btn('soft', '', function () {
        if (!ready) return;
        var i = ST.f.indexOf(b.id); if (i < 0) ST.f.push(b.id); else ST.f.splice(i, 1);
        name(); D.haptic('tap'); arrange(); saveQuiet();
      }), name = function () { fb.textContent = isFace(b) ? 'Поставить корешком' : 'Поставить обложкой'; };
      name(); row.appendChild(fb);
    }
    // значки справа вверху: переснять, исправить название и автора
    var tools = el('lib-tools');
    [['Переснять книгу', 'M4 8h3l1.500-2.500h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1M12 10a3.500 3.500 0 1 0 0 7a3.500 3.500 0 1 0 0-7', function () { shot('cover', {}, b); }],
      ['Изменить название и автора', 'M4 20l1-4.500L16.500 4a1.800 1.800 0 0 1 2.500 0l1 1a1.800 1.800 0 0 1 0 2.500L8.500 19zM14.500 6l3.500 3.500', function () { form(b); }]].forEach(function (x) {
      var i = el('lib-tl', 'button'); i.innerHTML = ic(x[1]); i.setAttribute('aria-label', x[0]); i.title = x[0];
      i.addEventListener('click', function () { if (ready) x[2](); else D.toast('Полка ещё загружается', true); }); tools.appendChild(i);
    });
    o.appendChild(tools);
    if (!own(b)) {
      var sure = false, rm = btn('soft', 'Убрать', function () {
        if (!sure) { sure = true; rm.textContent = 'Точно убрать?'; return; }
        var was = ST.o.slice(); ST.o = ST.o.filter(function (i) { return i !== b.id; });
        save().then(function () {
          delete ST.p[b.id]; ST.f = ST.f.filter(function (i) { return i !== b.id; }); delete BOOKS[b.id]; arrange(); shut();
          return delItems(['bk_m_' + b.id, 'bk_r_' + b.id].concat(dkeys(b.ps, 's', b.ns), dkeys(b.pc, 'c', b.nc)));
        }).then(function () { if (!BOOKS[b.id]) dropBig(bigOf(b)); }).catch(function (e) { ST.o = was; D.toast(e.message, true); });
      });
      row.appendChild(rm);
    }
    if (row.firstChild) c.appendChild(row);
    o.appendChild(c); s3 = stage3d(o, b, from);
    var st = o.querySelector('.lib-3d'); st.style.flex = '0 0 ' + st.offsetHeight + 'px'; base = c.offsetHeight;
  }
  // Карточка стоит вверху экрана, чтобы клавиатура не закрывала поле и кнопку
  function whyForm(b, from) {
    var o = overlay('view', function () { DRAFT[b.id] = t.value; viewer(b, from); }), c = el('lib-card top'), h = el('', 'h3'), p = el('', 'p'), t = el('f', 'textarea');
    h.textContent = 'Почему не понравилось'; p.textContent = b.t; t.maxLength = 2000; t.placeholder = 'Причина'; t.setAttribute('aria-label', 'Причина');
    t.value = DRAFT[b.id] === undefined ? WHY[b.id] : DRAFT[b.id];
    var go = btn('lib-go', 'Сохранить', function () {
      var v = t.value.trim(); go.disabled = true;
      (v ? setItem('bk_r_' + b.id, v) : delItems(['bk_r_' + b.id])).then(function () {
        WHY[b.id] = v; delete DRAFT[b.id]; D.haptic('success'); if (ov === o) viewer(b, from);
      }).catch(function (e) { go.disabled = false; D.toast(e.message, true); });
    });
    [h, p, t, go].forEach(function (x) { c.appendChild(x); }); o.appendChild(c); t.focus({ preventScroll: true });
  }

  /* ---------- новая книга: снимок, углы, выравнивание ---------- */
  function addStart() { shot('cover', {}); }
  // cam – сразу камера, иначе выбор из галереи и файлов. Готовая картинка (не снимок камеры) приходит с пометкой ready
  function pick(cam, cb) {
    var i = el('', 'input'); i.type = 'file'; i.accept = 'image/*'; if (cam) i.setAttribute('capture', 'environment'); i.style.display = 'none'; document.body.appendChild(i);
    i.addEventListener('change', function () {
      var f = i.files && i.files[0]; i.remove(); if (!f) return;
      var u = URL.createObjectURL(f), im = new Image();
      im.onload = function () {
        var k = Math.min(1, 3200 / Math.max(im.naturalWidth, im.naturalHeight)), c = el('', 'canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        c._ready = !cam && Math.max(im.naturalWidth, im.naturalHeight) < 2200;
        URL.revokeObjectURL(u); cb(c);
      };
      im.onerror = function () { URL.revokeObjectURL(u); D.toast('Не удалось открыть картинку', true); };
      im.src = u;
    });
    i.click();
  }
  // Сколько знаков можно отдать обложке. В Telegram у бота 1024 ключа на человека: обычно хватает на чёткий снимок (до 20 ключей),
  // а когда занято больше 700 ключей, новые снимки снова сжимаются сильнее, чтобы место не кончилось
  var COVER = 80000;
  function measure() {
    var c = cloud(); COVER = 80000; if (!c || !c.getKeys) return;
    try { c.getKeys(function (e, k) { if (!e && k && k.length > 700) COVER = 24000; }); } catch (e) {}
  }
  // iPhone на выбор картинки всегда показывает своё меню «Медиатека / Снять фото / Выбрать файл», убрать из него камеру
  // нельзя (WKFileUploadPanel). Поэтому там одна кнопка: своя «Сфотографировать» повторяла бы пункт меню
  var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  // Экран снимка: сначала предложение снять, потом четыре угла поверх фото
  // old – книга, которую переснимают: любой из двух снимков можно оставить прежним
  function shot(kind, nb, old) {
    if (kind === 'cover') measure();
    var spine = kind === 'spine', o = overlay(''), cap = el('lib-cap'); o.appendChild(cap);
    cap.textContent = spine ? 'Теперь корешок, если он есть' : 'Сначала обложка';
    var next = function () { if (!spine) shot('spine', nb, old); else if (old) reshoot(old, nb); else form(null, nb); };
    var area = el('lib-crop'), two = el('lib-two'); o.appendChild(area); o.appendChild(two);
    var hint = el('', 'p'); hint.style.cssText = 'position:absolute;left:32px;right:32px;top:50%;transform:translateY(-50%);margin:0;text-align:center;font-size:16px;line-height:1.5;color:#D9D3BD';
    hint.textContent = spine ? 'Снимите книгу корешком к себе, целиком в кадре, или выберите картинку из галереи.' + (nb.ci && !old ? ' Книга тонкая – нажмите «Без корешка»: он будет основного цвета обложки.' : '')
      : 'Снимите лицевую сторону книги или выберите картинку обложки из галереи.'; area.appendChild(hint);
    var from = function (cam) { return function () { pick(cam, function (c) { if (ov === o) crop(c, cam); }); }; };
    if (IOS) two.appendChild(btn('y one', 'Добавить фото', from(false)));
    else { two.appendChild(btn('', 'Из галереи', from(false))); two.appendChild(btn('y', 'Сфотографировать', from(true))); }
    if (old) two.appendChild(btn('w', spine ? 'Оставить старый' : 'Оставить старую', next));
    else if (!spine) two.appendChild(btn('w', 'Без обложки', next)); else if (nb.ci) two.appendChild(btn('w', 'Без корешка', next));
    function crop(src, cam) {
      area.innerHTML = ''; two.innerHTML = ''; cap.textContent = 'Поставьте точки на углы ' + (spine ? 'корешка' : 'обложки');
      // кнопки ставятся до замера: они забирают часть высоты, иначе снимок ложится поверх них
      two.appendChild(btn('', cam ? 'Переснять' : IOS ? 'Другое фото' : 'Другая картинка', from(cam)));
      two.appendChild(btn('y', 'Готово', function () {
        var r = warp(src, q, 840); if (!r) { D.toast('Углы пересеклись, поправьте точки', true); return; }
        var pic = pack(r, spine ? 200000 : 600000);
        if (spine) { nb.s = +(r.width / r.height).toFixed(3); nb.si = pic; nb.col = mean(r); nb.g = 0; }
        else { nb.c = +(r.width / r.height).toFixed(3); nb.ci = pic; if (!old || old.g) { nb.s = old ? old.s : 0.07; nb.col = main(r); } }
        next();
      }));
      var R = area.getBoundingClientRect(), k = Math.min((R.width - 24) / src.width, (R.height - 32) / src.height), w = src.width * k, h = src.height * k, x0 = (R.width - w) / 2, y0 = (R.height - h) / 2;
      src.style.cssText = 'left:' + x0 + 'px;top:' + y0 + 'px;width:' + w + 'px;height:' + h + 'px'; area.appendChild(src);
      var fw = spine ? 0.13 : 0.32, q = [[0.5 - fw, 0.14], [0.5 + fw, 0.14], [0.5 + fw, 0.86], [0.5 - fw, 0.86]].map(function (p) { return [p[0] * src.width, p[1] * src.height]; });
      // готовая картинка обложки или корешка обычно уже обрезана: точки сразу по её углам
      var ar = src.width / src.height; if (src._ready && (spine ? ar < 0.4 : ar > 0.45 && ar < 1.1)) q = [[0, 0], [src.width, 0], [src.width, src.height], [0, src.height]];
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
    }
  }
  function len(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  // Выпрямление четырёхугольника: проективное преобразование из прямоугольника w×h в точки q
  function warp(src, q, h) {
    var s = 0; for (var i = 0; i < 4; i++) { var a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4]; if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0) s++; }
    if (s !== 4) return null;
    var hh = (len(q[0], q[3]) + len(q[1], q[2])) / 2, ww = (len(q[0], q[1]) + len(q[3], q[2])) / 2, w; h = Math.round(Math.min(h, Math.max(320, hh))); w = Math.round(h * ww / hh);   // мельче снимка – можно, крупнее – нет смысла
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
  // Основной цвет обложки: самая частая группа близких цветов, а не среднее – оно у пёстрой обложки грязно-серое
  function main(c) {
    var t = el('', 'canvas'), g = t.getContext('2d'), H = {}, best = null, N = 72, i, k; t.width = t.height = N; g.drawImage(c, 0, 0, N, N);
    var d = g.getImageData(0, 0, N, N).data;
    for (i = 0; i < d.length; i += 4) { k = (d[i] >> 5) + ',' + (d[i + 1] >> 5) + ',' + (d[i + 2] >> 5); var q = H[k] || (H[k] = [0, 0, 0, 0]); q[0]++; q[1] += d[i]; q[2] += d[i + 1]; q[3] += d[i + 2]; }
    // соседние группы считаются вместе: ровный фон с тенью попадает в две-три
    Object.keys(H).forEach(function (k) {
      var p = k.split(',').map(Number), s = 0; for (var x = -1; x < 2; x++) for (var y = -1; y < 2; y++) for (var z = -1; z < 2; z++) { var o = H[(p[0] + x) + ',' + (p[1] + y) + ',' + (p[2] + z)]; if (o) s += o[0]; }
      s += H[k][0]; if (!best || s > best.s) best = { s: s, q: H[k] };
    });
    return '#' + [1, 2, 3].map(function (i) { return ('0' + Math.round(best.q[i] / best.q[0]).toString(16)).slice(-2); }).join('');
  }
  // Средний цвет снимка
  function mean(c) {
    var t = el('', 'canvas'), g = t.getContext('2d'), p = [0, 0, 0]; t.width = t.height = 32; g.drawImage(c, 0, 0, c.width, c.height, 0, 0, 32, 32);
    var d = g.getImageData(0, 0, 32, 32).data; for (var i = 0; i < d.length; i++) if ((i & 3) !== 3) p[i & 3] += d[i];
    return '#' + p.map(function (v) { return ('0' + Math.round(v / 1024).toString(16)).slice(-2); }).join('');
  }
  // JPEG, который влезает в отведённое число знаков: сначала снижаем качество, потом размер
  function pack(c, max) {
    // начинаем с размера, который в принципе может влезть: около 12 точек на знак
    for (var k = Math.min(1, Math.sqrt(max * 12 / (c.width * c.height))), lo = k * 0.2; k > lo; k *= 0.82) {
      var t = el('', 'canvas'); t.width = Math.max(1, Math.round(c.width * k)); t.height = Math.round(c.height * k); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
      for (var q = 0.86; q > 0.5; q -= 0.12) { var u = t.toDataURL('image/jpeg', q); if (u.length - 23 <= max) return u; }
    }
    return u;
  }
  // Корешок для книги, у которой есть только обложка: цвет обложки, автор и название снизу вверх, как на соседних книгах
  function drawSpine(b, t, a) {
    var H = 560, w = Math.max(40, Math.round(H * b.s)), c = el('', 'canvas'), g = c.getContext('2d'), n = parseInt(b.col.slice(1), 16), R = n >> 16, G = n >> 8 & 255, B = n & 255;
    var ink = R * 0.3 + G * 0.59 + B * 0.11 > 140 ? '#1E1914' : '#FBF4E4', fam = getComputedStyle(document.body).fontFamily;
    c.width = w * 1.5; c.height = H * 1.5; g.scale(1.5, 1.5); g.fillStyle = b.col; g.fillRect(0, 0, w, H); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    // надпись в отрезке корешка y0..y1: одна или две строки самым крупным кеглем, который помещается
    function put(text, y0, y1, weight, max) {
      if (!text) return; var L = y1 - y0, ws = text.split(/\s+/), best = null;
      for (var k = 1; k <= ws.length; k++) {
        var ls = k === ws.length ? [text] : [ws.slice(0, k).join(' '), ws.slice(k).join(' ')], z = Math.min(max, w * (ls.length > 1 ? 0.36 : 0.62));
        g.font = weight + ' 100px ' + fam; ls.forEach(function (x) { z = Math.min(z, L / g.measureText(x).width * 100); }); if (!best || z > best.z) best = { z: z, ls: ls };
      }
      while (best.z < 11 && best.ls[0].length > 8) { best.ls = [text = text.slice(0, -2).trim()]; g.font = weight + ' 100px ' + fam; best.z = Math.min(w * 0.62, L / g.measureText(text + '…').width * 100); if (best.z >= 11) best.ls = [text + '…']; }
      g.save(); g.translate(w / 2, (y0 + y1) / 2); g.rotate(-Math.PI / 2); g.font = weight + ' ' + best.z + 'px ' + fam;
      best.ls.forEach(function (x, i) { g.fillText(x, 0, (i - (best.ls.length - 1) / 2) * best.z * 1.15 + best.z * 0.04); }); g.restore();
    }
    if (a) { put(a, 26, 206, 500, 30); g.globalAlpha = 0.6; g.fillRect(w * 0.18, 220, w * 0.64, 2); g.globalAlpha = 1; put(t, 236, H - 26, 700, 44); } else put(t, 26, H - 26, 700, 44);
    return pack(c, 200000);
  }
  function form(b, nb) {
    var edit = !!b, x = b || nb, o = overlay('view'), c = el('lib-card'), t = el('f', 'input'), a = el('f', 'input'), st = edit ? stat(b.id) : [2, 0, 3][TAB];
    if (!edit) { x.c = x.c || 0.65; x.t = ''; x.a = ''; }
    t.placeholder = 'Название'; a.placeholder = 'Автор'; t.maxLength = 160; a.maxLength = 80; t.value = x.t; a.value = x.a; t.setAttribute('aria-label', 'Название'); a.setAttribute('aria-label', 'Автор');
    var h = el('', 'h3'); h.textContent = edit ? 'Описание книги' : 'Новая книга'; c.appendChild(h); c.appendChild(t); c.appendChild(a);
    c.appendChild(seg(st, function (i) { st = i; }));
    var go = btn('lib-go', edit ? 'Сохранить' : 'Поставить на полку', function () {
      var tt = t.value.trim(); if (!tt) { D.toast('Напишите название', true); t.focus(); return; }
      var was = go.textContent; go.disabled = true; go.textContent = 'Сохраняю';
      (edit ? change(b, tt, a.value.trim()) : create(nb, tt, a.value.trim())).then(function (id) {
        setStat(id, st);
        return save().then(function () { shut(); D.haptic('success'); if (!edit) TAB = tabOf(id); arrange(); if (!edit) setTimeout(function () { toBook(els[id]); }, 60); });
      }).catch(function (e) { go.disabled = false; go.textContent = was; D.toast(e.message, true); });
    });
    c.appendChild(go); o.appendChild(c); stage3d(o, x, null);
  }
  function meta(b) { return JSON.stringify({ t: b.t, a: b.a, s: b.s, c: b.c, col: b.col, ns: b.ns || 0, nc: b.nc || 0, ps: b.ps, pc: b.pc, g: b.g ? 1 : 0, gs: b.gs || undefined, gc: b.gc || undefined }); }
  function cut(u) { return u ? u.slice(u.indexOf(',') + 1).match(new RegExp('.{1,' + PART + '}', 'g')) : []; }
  // Запись книги с новыми полями и снимками. Порядок: новые снимки, описание, список правок, затем удаление старых снимков –
  // оборванное сохранение оставляет книгу прежней
  // Сначала полный размер на сервер, в облако Telegram – заставка на 1–2 ключа. Сервер таких действий не знает – целиком в облако
  function shrink(u, max) {
    return new Promise(function (ok, no) { var m = new Image(); m.onload = function () { var c = el('', 'canvas'); c.width = m.naturalWidth; c.height = m.naturalHeight; c.getContext('2d').drawImage(m, 0, 0); ok(pack(c, max)); }; m.onerror = function () { no(new Error('Не удалось обработать снимок')); }; m.src = u; });
  }
  function commit(b, ch) {
    var pid = Date.now().toString(36), put = {}, big = {};
    if (ch.si) put[pid + 's'] = ch.si.slice(ch.si.indexOf(',') + 1); if (ch.ci) put[pid + 'c'] = ch.ci.slice(ch.ci.indexOf(',') + 1);
    var ids = Object.keys(put); if (!ids.length) return record(b, ch, ch, pid, big);
    return (D.demo || !D.api ? Promise.resolve(false) : D.api('bookPut', { pics: put }, 90000).then(function () { return true; }, function (e) { if (/Неизвестное действие/.test(e.message)) return false; throw e; })).then(function (up) {
      if (up) { if (ch.si) big.gs = pid; if (ch.ci) big.gc = pid; }
      return Promise.all([ch.si && shrink(ch.si, up ? PART : 20000), ch.ci && shrink(ch.ci, up ? PART * 2 : COVER)]).then(function (q) {
        var low = Object.assign({}, ch); if (q[0]) low.si = q[0]; if (q[1]) low.ci = q[1];
        return record(b, ch, low, pid, big);
      }).then(function (id) { if (up) { local.put(put); dropBig((ch.si && b.gs ? [b.gs + 's'] : []).concat(ch.ci && b.gc ? [b.gc + 'c'] : [])); } return id; }, function (e) { if (up) dropBig(ids); throw e; });
    });
  }
  // ch – что показывать сейчас, low – что записать в облако
  function record(b, now, ch, pid, big) {
    var n = Object.assign({}, b, now), ks = [], vs = [], old = [], chain = Promise.resolve();
    if (ch.si) n.gs = big.gs || ''; if (ch.ci) n.gc = big.gc || '';
    if (ch.si) { var s = cut(ch.si); if (b.ns) old = old.concat(dkeys(b.ps, 's', b.ns)); n.ns = s.length; n.ps = pid; ks = ks.concat(dkeys(pid, 's', s.length)); vs = vs.concat(s); }
    if (ch.ci) { var c = cut(ch.ci); if (b.nc) old = old.concat(dkeys(b.pc, 'c', b.nc)); n.nc = c.length; n.pc = pid; ks = ks.concat(dkeys(pid, 'c', c.length)); vs = vs.concat(c); }
    ks.forEach(function (k, i) { chain = chain.then(function () { return setItem(k, vs[i]); }); });
    return chain.then(function () { return setItem('bk_m_' + n.id, meta(n)); }).then(function () {
      if (!own(n) || ST.m.indexOf(n.id) >= 0) return;
      ST.m.push(n.id); return save().catch(function (e) { ST.m.pop(); throw e; });
    }).then(function () { BOOKS[n.id] = n; delItems(old); return n.id; }, function (e) { return delItems(ks).then(function () { throw e; }); });
  }
  // нарисованный корешок (g) при новом названии перерисовывается
  function change(b, t, a) { return commit(b, b.g && (t !== b.t || a !== b.a) ? { t: t, a: a, si: drawSpine(b, t, a) } : { t: t, a: a }); }
  function create(nb, t, a) {
    if (nb.id && BOOKS[nb.id]) return change(BOOKS[nb.id], t, a);
    var id = 'u' + Date.now().toString(36);
    var ch = { t: t, a: a, si: nb.si || drawSpine(nb, t, a), g: nb.si ? 0 : 1 }; if (nb.ci) ch.ci = nb.ci;
    return commit({ id: id, h: 0.93, c: nb.c, s: nb.s, col: nb.col }, ch)
      .then(function () { nb.id = id; ST.o.push(id); return id; });
  }
  function reshoot(b, nb) {
    var done = function () { viewer(BOOKS[b.id], !!els[b.id]); };
    if (!nb.si && !nb.ci) { done(); return; }
    D.toast('Сохраняю снимки');
    // у книги с нарисованным корешком он перекрашивается под новую обложку
    if (b.g && nb.ci && !nb.si) nb.si = drawSpine(Object.assign({}, b, nb), b.t, b.a);
    commit(b, nb).then(function () { arrange(); D.haptic('success'); D.toast('Книга обновлена'); done(); }).catch(function (e) { D.toast(e.message, true); done(); });
  }

  /* ---------- карточка меню «Доп» ---------- */
  // Книги, которые помещаются на карточку
  function menuRow(w) {
    var row = layout(shelf(0), 4000, 100)[0], tot = 0, n = 0; if (!row) return { it: [], x: 0 };
    while (n < row.it.length && tot + row.it[n].w < w - 28) { tot += row.it[n].w + 1; n++; }
    return { it: row.it.slice(0, n), x: (w - tot) / 2 - row.it[0].x };
  }
  // Картинки карточки грузятся и распаковываются при запуске приложения, а не при открытии «Доп»
  var kept = {};
  function warm() {
    var u = {}; u[DIR + 'forest.webp'] = 1;
    menuRow(480).it.forEach(function (it) { var b = BOOKS[it.id]; u[it.f ? coverUrl(b) : b.si || strip(b).u] = 1; });
    Object.keys(u).forEach(function (k) { if (kept[k]) return; var m = kept[k] = new Image(); m.src = k; if (m.decode) m.decode().catch(function () { delete kept[k]; }); });
  }
  function menu(art, sub) {
    var w = art.clientWidth || 358, R = menuRow(w), x = R.x, now = list().filter(function (i) { return stat(i) === 1; });
    sub.textContent = now.length ? 'Читаю: ' + BOOKS[now[0]].t : words(list().length) + ' на полке';
    // та же полка – не перерисовываем: пересборка мигала бы
    var key = w + '|' + R.it.map(function (it) { var b = BOOKS[it.id]; return [it.id, it.f, it.w, it.h, stat(it.id), b.col, (it.f ? b.ci : b.si) || ''].join(); }).join('|');
    if (art._key === key) { run(art, art._draw); return; }
    var books = []; art._key = key; art.innerHTML = ''; art.appendChild(el('lib-view')); var fall = snow(art, 1.5);
    R.it.forEach(function (it) { var e = el('lib-b', 'span'); paint(e, BOOKS[it.id], it); books.push([it.x + x, 110 - it.h, it.w, it.h]); e.style.transform = 'translate(' + (it.x + x) + 'px,' + (110 - it.h) + 'px)'; art.appendChild(e); });
    var bd = el('lib-board'); bd.style.top = '110px'; art.appendChild(bd);
    var lg = light(art, function (add) { books.forEach(function (q) { add(q[0], q[1], q[2], q[3]); }); add(0, 110, w, P.board); }, function (w) { return { x: -30, y: 120, r: w * 1.25 }; });
    art._draw = [fall, lg.draw]; fall(3, 0); lg.draw(3);   // свет и снег – в том же кадре, что и книги
    run(art, art._draw);
  }
  window.BK = { init: function (deps) { D = deps; }, load: load, open: open, leave: leave, back: back, menu: menu, warm: warm };
})();
