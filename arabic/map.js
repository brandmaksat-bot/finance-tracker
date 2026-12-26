/* Живая карта слободы. Город нарисован заранее (map_day.webp, map_mask.png – генератор city.py),
   здесь – свет по времени суток, люди, повозки, трамвай, лодки, дым, вода.
   MAP.mount(узел, { places: [{id, name, show, seen}], cur }) – вставить карту; MAP.setHour(ч) – время вручную, null – по часам телефона. */
window.MAP = (function () {
  'use strict';
  var CITY = {"w":1920,"h":1660,"k":[4.0,0.898794046299167,0.4383711467890774,0.7,0.714142842854285,235.0,660.0],"pl":{"bulgar":[378.1,715.2],"bazaar":[555.6,634.7],"shakir_shop":[618.7,798.8],"printing":[856.0,717.8],"medrese":[1014.0,605.9],"teahouse":[566.7,986.0],"mosque":[932.2,820.7],"bakery":[850.5,1058.0],"bai_house":[1139.1,1120.8],"police":[743.6,1255.8],"bulak":[1124.7,493.3],"kaban":[1418.6,959.9],"village":[1730.6,660.3]},"lamps":[[1143.4,445.0,1143.4,456.4],[1095.8,498.0,1095.8,509.4],[675.6,660.1,675.6,671.6],[731.7,740.7,731.7,752.1],[787.9,821.2,787.9,832.6],[851.0,911.8,851.0,923.2],[914.1,1002.4,914.1,1013.8],[977.2,1093.0,977.2,1104.4],[1043.9,1188.6,1043.9,1200.0],[293.9,733.1,293.9,744.6],[387.4,701.2,387.4,712.6],[480.9,669.3,480.9,680.7],[574.3,637.4,574.3,648.8],[840.4,546.6,840.4,558.0],[948.2,509.7,948.2,521.2],[1115.2,541.2,1115.2,552.6],[1185.4,641.9,1185.4,653.3],[1255.5,742.5,1255.5,754.0],[1339.7,863.3,1339.7,874.7],[1420.3,979.1,1420.3,990.5],[568.0,834.0,568.0,845.4],[1037.7,816.9,1037.7,828.3],[557.0,982.9,557.0,994.3],[880.2,871.9,880.2,883.3],[832.4,1212.2,832.4,1223.6],[1213.9,1082.6,1213.9,1094.0],[975.8,664.2,975.8,675.6],[830.3,1055.9,830.3,1067.3]],"smoke":[[338.5,662.7,1,704],[363.7,654.1,1,695],[392.4,644.2,1,685],[361.9,558.3,1,590],[389.2,594.2,1,623],[458.1,723.5,1,744],[887.5,491.3,1,523],[995.6,465.0,1,493],[898.3,373.5,1,408],[619.3,759.4,1,781],[652.5,738.9,1,770],[712.3,734.4,1,756],[553.6,682.4,1,714],[599.8,666.8,1,697],[557.6,719.6,1,747],[675.5,677.8,1,702],[867.1,660.2,2,692],[911.9,662.3,1,685],[737.6,614.4,1,644],[785.9,597.4,1,626],[825.3,593.9,1,615],[860.3,572.4,1,601],[756.7,645.7,1,675],[971.5,560.1,1,597],[1000.3,550.3,1,587],[1032.6,539.3,1,576],[928.9,544.7,1,573],[988.4,521.9,1,550],[1029.9,512.3,1,534],[563.0,945.7,1,969],[608.9,932.5,1,954],[449.2,879.0,1,904],[466.2,916.3,1,936],[491.6,949.7,1,969],[582.2,862.6,1,894],[600.8,907.4,1,928],[792.7,869.0,1,898],[736.3,775.3,1,805],[651.5,844.5,1,875],[667.9,870.8,1,900],[836.2,762.4,1,782],[885.6,728.4,1,758],[932.4,728.4,1,750],[1077.3,774.3,1,795],[1174.9,731.7,1,766],[1118.6,647.1,1,677],[1031.7,712.4,1,741],[1144.6,681.8,1,702],[1168.5,713.0,1,733],[857.1,1003.1,2,1037],[662.2,1079.7,1,1108],[545.8,1007.7,1,1038],[559.2,1052.3,1,1074],[580.0,1082.0,1,1103],[787.3,1040.2,1,1064],[725.4,949.3,1,978],[783.6,927.5,1,955],[740.6,980.9,1,1009],[758.9,1009.9,1,1038],[866.2,937.5,1,966],[878.9,977.0,1,998],[994.1,975.9,1,997],[1035.0,954.5,1,978],[980.8,857.5,1,886],[942.8,913.3,1,942],[1089.2,903.0,1,932],[1180.8,893.7,1,928],[1225.6,887.4,1,917],[1131.7,848.7,1,875],[1238.2,807.3,1,839],[1259.6,849.4,1,871],[1101.0,1072.3,1,1108],[1144.1,1057.6,1,1094],[1194.1,1065.1,1,1086],[1019.5,1021.1,1,1043],[1055.7,1001.6,1,1032],[1035.1,1047.6,1,1076],[723.7,1221.1,1,1244],[687.7,1130.2,1,1159],[748.8,1119.0,1,1142],[768.1,1138.5,1,1170],[786.9,1164.8,1,1193],[886.6,1163.2,1,1196],[927.4,1150.9,1,1176],[985.2,1133.2,1,1162],[816.4,1084.4,1,1115],[925.4,1050.2,1,1074],[858.7,1140.6,1,1171],[957.6,1078.1,1,1099],[974.8,1113.7,1,1133],[1274.0,1034.5,1,1064],[1265.2,933.7,1,963],[1299.0,918.2,1,950],[1327.1,953.3,1,976],[1347.3,975.8,1,1004],[1277.9,1086.3,3,1173],[845.6,1345.0,1,1366],[887.9,1319.1,1,1348],[839.4,1237.2,1,1267],[967.8,1304.2,1,1325],[1017.3,1277.2,1,1307],[915.5,1219.5,1,1240],[922.9,1252.9,1,1275],[1045.0,1213.3,1,1234],[1300.0,1085.5,1,1108],[1355.0,1059.6,1,1090],[1314.1,1118.4,1,1140],[209.7,730.3,1,762],[256.0,723.6,1,744],[133.6,647.1,1,670],[183.9,625.1,1,649],[206.6,655.1,1,683],[298.8,875.3,1,896],[255.6,817.5,1,846],[440.0,995.3,1,1017],[336.9,914.9,1,939],[352.6,955.1,1,976],[370.1,985.6,1,1007],[420.1,964.9,1,987],[483.1,1146.8,1,1170],[524.8,1122.4,1,1151],[477.0,1035.7,1,1059],[520.0,1102.1,1,1124],[518.3,1187.7,1,1211],[586.6,1208.3,1,1230],[665.6,1393.1,1,1424],[707.8,1390.0,1,1412],[1139.4,302.6,1,331],[1157.6,337.6,1,365],[1182.6,362.9,1,392],[1194.4,328.8,1,349],[1216.1,357.7,1,379],[1300.3,519.3,1,544],[1249.3,439.9,1,470],[1263.6,491.1,1,510],[1293.9,465.1,1,494],[1365.2,616.7,1,641],[1332.0,589.7,1,612],[1363.0,572.0,1,594],[1631.2,604.4,1,624],[1678.1,582.2,1,602],[1746.1,577.6,1,597],[1684.2,654.8,1,674],[1743.1,662.8,1,682],[1806.4,613.1,1,632],[1741.0,685.3,1,705],[1809.1,674.5,1,694]]}, SPR = {"cab00":[0,0,27,18,-12,-13],"cab01":[27,0,27,18,-12,-13],"cab02":[54,0,27,18,-12,-13],"cab10":[81,0,27,16,-15,-12],"cab11":[108,0,27,16,-15,-12],"cab12":[135,0,27,17,-15,-12],"cab20":[162,0,16,23,-8,-17],"cab21":[178,0,16,23,-8,-17],"cab22":[194,0,16,23,-8,-17],"cab30":[210,0,16,23,-8,-15],"cab31":[226,0,16,22,-8,-15],"cab32":[242,0,16,23,-8,-15],"water00":[258,0,27,18,-12,-13],"water01":[285,0,27,18,-12,-13],"water02":[312,0,27,18,-12,-13],"water10":[339,0,28,15,-15,-11],"water11":[367,0,28,15,-15,-11],"water12":[395,0,28,16,-15,-11],"water20":[423,0,16,24,-8,-17],"water21":[439,0,16,24,-8,-17],"water22":[455,0,16,24,-8,-17],"water30":[471,0,16,22,-8,-14],"water31":[487,0,16,21,-8,-14],"water32":[0,24,16,22,-8,-14],"hay00":[16,24,29,18,-14,-13],"hay01":[45,24,29,18,-14,-13],"hay02":[74,24,29,18,-14,-13],"hay10":[103,24,29,17,-15,-13],"hay11":[132,24,29,17,-15,-13],"hay12":[161,24,29,18,-15,-13],"hay20":[190,24,18,24,-8,-17],"hay21":[208,24,18,24,-8,-17],"hay22":[226,24,18,24,-8,-17],"hay30":[244,24,18,23,-10,-15],"hay31":[262,24,18,22,-10,-15],"hay32":[280,24,18,23,-10,-15],"goods00":[298,24,27,18,-12,-13],"goods01":[325,24,27,18,-12,-13],"goods02":[352,24,27,18,-12,-13],"goods10":[379,24,27,14,-15,-10],"goods11":[406,24,27,14,-15,-10],"goods12":[433,24,27,15,-15,-10],"goods20":[460,24,16,24,-8,-17],"goods21":[476,24,16,24,-8,-17],"goods22":[492,24,16,24,-8,-17],"goods30":[0,48,16,21,-8,-13],"goods31":[16,48,16,20,-8,-13],"goods32":[32,48,16,21,-8,-13],"scab00":[48,48,27,18,-12,-13],"scab01":[75,48,27,18,-12,-13],"scab02":[102,48,27,18,-12,-13],"scab10":[129,48,27,15,-15,-11],"scab11":[156,48,27,15,-15,-11],"scab12":[183,48,27,16,-15,-11],"scab20":[210,48,16,24,-8,-17],"scab21":[226,48,16,24,-8,-17],"scab22":[242,48,16,24,-8,-17],"scab30":[258,48,16,21,-8,-13],"scab31":[274,48,16,20,-8,-13],"scab32":[290,48,16,21,-8,-13],"swater00":[306,48,27,18,-12,-13],"swater01":[333,48,27,18,-12,-13],"swater02":[360,48,27,18,-12,-13],"swater10":[387,48,28,15,-15,-11],"swater11":[415,48,28,15,-15,-11],"swater12":[443,48,28,16,-15,-11],"swater20":[471,48,16,25,-8,-17],"swater21":[487,48,16,25,-8,-17],"swater22":[0,73,16,25,-8,-17],"swater30":[16,73,16,22,-8,-14],"swater31":[32,73,16,21,-8,-14],"swater32":[48,73,16,22,-8,-14],"shay00":[64,73,29,18,-14,-13],"shay01":[93,73,29,18,-14,-13],"shay02":[122,73,29,18,-14,-13],"shay10":[151,73,29,17,-15,-13],"shay11":[180,73,29,17,-15,-13],"shay12":[209,73,29,18,-15,-13],"shay20":[238,73,18,25,-8,-17],"shay21":[256,73,18,25,-8,-17],"shay22":[274,73,18,25,-8,-17],"shay30":[292,73,18,23,-10,-15],"shay31":[310,73,18,22,-10,-15],"shay32":[328,73,18,23,-10,-15],"sgoods00":[346,73,27,18,-12,-13],"sgoods01":[373,73,27,18,-12,-13],"sgoods02":[400,73,27,18,-12,-13],"sgoods10":[427,73,27,14,-15,-10],"sgoods11":[454,73,27,14,-15,-10],"sgoods12":[481,73,27,15,-15,-10],"sgoods20":[0,98,16,25,-8,-17],"sgoods21":[16,98,16,25,-8,-17],"sgoods22":[32,98,16,25,-8,-17],"sgoods30":[48,98,16,21,-8,-13],"sgoods31":[64,98,16,20,-8,-13],"sgoods32":[80,98,16,21,-8,-13],"tram00":[96,98,34,23,-17,-16],"boat00":[130,98,18,10,-9,-7],"tram10":[148,98,34,26,-17,-19],"boat10":[182,98,18,11,-9,-7],"tram20":[200,98,22,30,-11,-20],"boat20":[222,98,14,13,-7,-7],"tram30":[236,98,22,32,-11,-22],"boat30":[258,98,14,13,-7,-7]};
  var W = CITY.w, H = CITY.h, PX = CITY.k[0], CS = CITY.k[1], SN = CITY.k[2], SPY = CITY.k[3], OX = CITY.k[5], OY = CITY.k[6];
  function X(u, v) { return (u * CS + v * SN) * PX + OX; }
  function Y(u, v) { return (v * CS - u * SN) * SPY * PX + OY; }
  var V = '?v=2', DIR = 'arabic/', season = 1; // 1 осень, 2 предзимье, 3 лёд на Булаке, 4 лёд на Кабане, 5 глубокий снег
  var img = {}, dep = null, winI = null, winT = null, wat = [], spr = null, ready = false, loading = null, fixed = null;
  var lit = null, half = null, litKey = '', tint = [1, 1, 1], dark = 0;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)');

  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function load() {
    if (loading) return loading;
    var S = season, sx = S > 1 ? S : '';
    function pic(n, f) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { img[n] = i; ok(); }; i.onerror = function () { no(new Error('Карта не загрузилась')); }; i.src = DIR + f + V; }); }
    loading = Promise.all([pic('day' + S, 'map_day' + sx + '.webp'), pic('mask' + S, 'map_mask' + sx + '.png'), spr || pic('spr', 'map_sprites.png')]).then(function () {
      if (S !== season) return load();                 // пока грузилось, сцена ушла вперёд
      img.day = img['day' + S]; img.mask = img['mask' + S]; delete img['day' + S]; delete img['mask' + S]; wat = []; litKey = '';
      // маска: R – глубина (насколько ниже стоит предмет), G – порог окна, B – вода; читаем полосами, чтобы не держать лишнюю память
      dep = new Uint8Array(W * H); var wi = [], wt = [], B = 200, c = cv(W, B), g = c.getContext('2d', { willReadFrequently: true });
      for (var y = 0; y < H; y += B) {
        g.clearRect(0, 0, W, B); g.drawImage(img.mask, 0, -y);
        var d = g.getImageData(0, 0, W, B).data, n = W * Math.min(B, H - y), o = y * W;
        for (var i = 0, p = 0; i < n; i++, p += 4) {
          dep[o + i] = d[p];
          if (d[p + 1] > 0) { wi.push(o + i); wt.push(d[p + 1]); }
          if (d[p + 2] > 200 && (i * 7919 + y * 31) % 211 === 0) wat.push(o + i);
        }
      }
      winI = new Uint32Array(wi); winT = new Uint8Array(wt); img.mask = null;
      if (!spr) { var s = cv(img.spr.width, img.spr.height), sg = s.getContext('2d', { willReadFrequently: true }); sg.drawImage(img.spr, 0, 0);
      spr = { w: s.width, d: sg.getImageData(0, 0, s.width, s.height).data, half: s.width / 2 }; img.spr = null; }
      ready = true;
    }).catch(function (e) { if (S === season) loading = null; throw e; });
    return loading;
  }

  /* ---------- время суток ---------- */
  // [час, свет r g b, темнота 0–1, доля горящих окон]
  var KEY = [[0, .25, .31, .52, 1, .05], [4.5, .25, .31, .52, 1, .04], [5.5, .32, .36, .55, .9, .2], [6.5, .62, .56, .62, .5, .35], [7.5, .95, .82, .72, .1, .12], [9, 1, .97, .93, 0, 0],
    [12, 1.03, 1.02, 1, 0, 0], [15, 1, .97, .9, 0, 0], [16.5, 1, .84, .66, .08, .05], [17.5, .84, .62, .55, .4, .3], [18.4, .48, .43, .56, .8, .55], [19.3, .29, .34, .54, 1, .7], [21, .27, .32, .53, 1, .6], [22.5, .25, .31, .52, 1, .28], [24, .25, .31, .52, 1, .05]];
  // зимой светает позже, а темнеет раньше: солнечное время сдвинуто, распорядок людей – нет
  var WINT = [[0, 0], [5.5, 4.6], [8.6, 7.5], [11, 10.5], [13.5, 13.8], [16.2, 17.5], [17.1, 18.4], [18, 19.3], [20, 20.4], [24, 24]];
  function sunny(h) { if (season < 2) return h; for (var i = 1; i < WINT.length; i++) if (h <= WINT[i][0]) { var a = WINT[i - 1], b = WINT[i]; return a[1] + (b[1] - a[1]) * (h - a[0]) / (b[0] - a[0]); } return h; }
  function hour() { if (fixed !== null) return fixed; var d = new Date(); return d.getHours() + d.getMinutes() / 60; }
  function at(h) { for (var i = 1; i < KEY.length; i++) if (h <= KEY[i][0]) { var a = KEY[i - 1], b = KEY[i], t = (h - a[0]) / (b[0] - a[0]); return a.map(function (x, j) { return x + (b[j] - x) * t; }); } return KEY[0]; }
  function css(c) { return 'rgb(' + c.map(function (x) { return Math.round(Math.min(1, x) * 255); }).join(',') + ')'; }
  function relight() {
    var h = hour(), key = String(Math.floor(h * 12)); if (key === litKey) return; litKey = key;
    var k = at(sunny(h)), g, i; tint = [k[1], k[2], k[3]]; dark = k[4]; var share = k[5] * 233; if (season > 1) { // закат на снегу розово-сиреневый: в рыжем снег похож на песок
      if (tint[2] < tint[0]) { tint[2] += (tint[0] - tint[2]) * .75; tint[1] += (tint[0] - tint[1]) * .12; }
      tint = tint.map(function (x) { return x * (dark > .5 ? .86 : 1); });
    }
    if (!lit) { lit = cv(W, H); half = cv(W / 2, H / 2); }
    g = lit.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.drawImage(img.day, 0, 0);
    if (key && (tint[0] < .995 || tint[1] < .995 || tint[2] < .995)) { g.globalCompositeOperation = 'multiply'; g.fillStyle = css(tint); g.fillRect(0, 0, W, H); }
    if (dark > .3) {
      // фонари освещают то, что рядом: пятно света умножается на дневную картинку
      var R = 62, t = cv(R * 2, R * 2), tg = t.getContext('2d'), tb = CITY.lamps.map(function (l) { return [l[2], l[3], 1]; });
      if (h > (season > 1 ? 15.8 : 17) && h < 22.2) tb.push([CITY.pl.teahouse[0], CITY.pl.teahouse[1] + 6, 1.1]);
      if (h < 8 || h > (season > 1 ? 15.8 : 17)) tb.push([CITY.pl.bakery[0], CITY.pl.bakery[1] + 5, 1]);
      if (h > (season > 1 ? 15.8 : 17) && h < 21) tb.push([CITY.pl.printing[0], CITY.pl.printing[1] + 5, .8]);
      tb.forEach(function (l) {
        tg.globalCompositeOperation = 'source-over'; tg.fillStyle = '#000'; tg.fillRect(0, 0, R * 2, R * 2);
        tg.save(); tg.translate(R, R); tg.scale(1, .72); var q = tg.createRadialGradient(0, 0, 0, 0, 0, R); q.addColorStop(0, 'rgba(255,196,110,.95)'); q.addColorStop(.35, 'rgba(255,170,80,.42)'); q.addColorStop(1, 'rgba(255,150,60,0)'); tg.fillStyle = q; tg.fillRect(-R, -R * 1.4, R * 2, R * 2.8); tg.restore();
        tg.globalCompositeOperation = 'multiply'; tg.drawImage(img.day, Math.round(l[0]) - R, Math.round(l[1]) - R, R * 2, R * 2, 0, 0, R * 2, R * 2);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, l[2] * dark); g.drawImage(t, Math.round(l[0]) - R, Math.round(l[1]) - R); g.globalAlpha = 1;
      });
    }
    // окна: у каждого свой порог, к ночи гаснут одно за другим
    if (k[5] > .01 || dark > .3) {
      var w = cv(W, H), wg = w.getContext('2d'), B = 200, im = wg.createImageData(W, B), y = 0, any = false, EV = season > 1 ? 15.6 : 16.8, n = winI.length;
      for (i = 0; i < n; i++) {
        while (winI[i] >= (y + B) * W) { wg.putImageData(im, 0, y); im.data.fill(0); y += B; }
        var T = winT[i], on = T < 235 ? T <= share : T >= 251 ? dark > .3 : T >= 249 || T === 237 ? h < 8 || h > EV : T === 238 ? h > EV && h < 22.2 : T === 236 ? h > EV && h < 21 : false;
        if (!on) continue;
        var p = (winI[i] - y * W) * 4, z = (T * 53) % 40; im.data[p] = 255; im.data[p + 1] = 178 + z; im.data[p + 2] = 84 + z; im.data[p + 3] = 255; any = true;
      }
      wg.putImageData(im, 0, y);
      if (any) {
        var s = cv(W / 8, H / 8), sg = s.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(w, 0, 0, s.width, s.height);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, .35 + dark); g.drawImage(w, 0, 0);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55 * dark; g.imageSmoothingEnabled = true; g.drawImage(s, 0, 0, W, H); g.globalAlpha = 1;
        s.width = 0;
      }
      w.width = 0;
    }
    g.globalCompositeOperation = 'source-over';
    g = half.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(lit, 0, 0, W / 2, H / 2);
  }

  /* ---------- улицы и жители ---------- */
  var EW = [40, 92, 146, 200, 252], NS = [0, 50, 104, 158, 208], node = [], adj = [];
  function nd(u, v) { node.push([u, v]); adj.push([]); return node.length - 1; }
  function ln(a, b) { adj[a].push(b); adj[b].push(a); }
  (function () {
    var g = EW.map(function (v) { return NS.map(function (u) { return nd(u, v); }); });
    g.forEach(function (r, i) { r.forEach(function (a, j) { if (j) ln(a, r[j - 1]); if (i) ln(a, g[i - 1][j]); }); ln(r[0], nd(-26, EW[i])); });
    NS.forEach(function (u, j) { if (j !== 2) ln(g[0][j], nd(u, -8)); ln(g[4][j], nd(u, 292)); });
    var b = nd(246, 40), c = nd(246, 124), d = nd(322, 150), e = nd(350, 176); ln(g[0][4], b); ln(b, c); ln(c, d); ln(d, e); ln(b, nd(330, 40));
  })();
  var S0 = 20111;
  function rnd() { S0 = (S0 * 16807) % 2147483647; return S0 / 2147483647; }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }
  // силуэты: h – головной убор, f – лицо, c – одежда, l – обувь, d – платье, p – ноша
  var SHAPE = {
    man: [['.hh.', '.ff.', 'cccc', 'cccc', '.cc.', '.cc.', '.ll.', '.l..'], ['.hh.', '.ff.', 'cccc', 'cccc', '.cc.', '.cc.', 'l..l', 'l..l']],
    woman: [['.hh.', '.hf.', 'hhhh', '.hh.', '.cc.', 'cccc', 'cccc', '.l..'], ['.hh.', '.hf.', 'hhhh', '.hh.', '.cc.', 'cccc', 'cccc', '..l.']],
    kid: [['.h.', '.f.', 'ccc', '.c.', '.l.'], ['.h.', '.f.', 'ccc', '.c.', 'l.l']],
    load: [['.hh..', '.ffpp', 'cccpp', 'ccc..', '.cc..', '.cc..', '.ll..', '.l...'], ['.hh..', '.ffpp', 'cccpp', 'ccc..', '.cc..', '.cc..', 'l..l.', 'l..l.']],
    dog: [['....h', 'cccch', 'cccc.', 'l..l.'], ['....h', 'cccch', 'cccc.', '.ll..']],
    hen: [['.h', 'cc'], ['..', 'ch']]
  };
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function dress(t) {
    var o = { f: '#dcae8c', l: '#2a211c', p: '#cdb88c' };
    if (t === 'man' || t === 'load') { o.h = pick(['#1f1c1c', '#1f1c1c', '#3a2b22', '#2f4a3a', '#5a2430', '#e8e2d4']); o.c = pick(['#2b2f38', '#33302c', '#3d3a44', '#26333c', '#4a3a2c', '#5a4a38', '#3a4638', '#6a5a48']); }
    else if (t === 'woman') { o.h = pick(['#efe8da', '#efe8da', '#d9c2a0', '#b04a40', '#5a7a8a', '#d8a850', '#7a8a5a']); o.c = pick(['#7a3a44', '#3f5a70', '#5f6a44', '#8a6a3a', '#5a4668', '#a8603c']); }
    else if (t === 'kid') { o.h = pick(['#2a2422', '#5a2430', '#2f4a3a']); o.c = pick(['#b8a888', '#6a7a8a', '#8a5a40', '#c8b890']); }
    else if (t === 'dog') { o.c = o.h = pick(['#4a3a2c', '#8a6a48', '#2c2826', '#b8a888']); o.l = o.c; }
    else { o.c = pick(['#efe8da', '#a8582e', '#5a4636']); o.h = '#c03a2a'; }
    var r = {}; for (var k in o) r[k] = rgb(o[k]); return r;
  }
  var ppl = [], cars = [], stay = [];
  function walker(t, i) {
    var a = Math.floor(rnd() * node.length), b = pick(adj[a]), s = rnd() < .5 ? -1 : 1, q = rnd() < .5 ? -1 : 1;
    return { t: t, c: dress(t), a: a, b: b, s: rnd(), o: [s * (2.3 + rnd() * 1.3), q * (2.3 + rnd() * 1.3)], v: (t === 'kid' ? 2.6 : t === 'dog' ? 3 : 1.3 + rnd() * .7), r: rnd(), ph: rnd() * 9, wait: 0, lamp: rnd() < .45, i: i };
  }
  for (var i = 0; i < 270; i++) ppl.push(walker(i % 23 === 7 ? 'dog' : i % 9 === 4 ? 'kid' : i % 7 === 3 ? 'load' : i % 5 < 2 ? 'woman' : 'man', i));
  // порядок = кто остаётся на улице, когда людей меньше: ночью – только мужчины
  ppl.sort(function (a, b) { function k(p) { return (p.t === 'man' ? 0 : p.t === 'load' ? 1 : p.t === 'woman' ? 1.3 : p.t === 'dog' ? .6 : 1.8) + p.r * 1.6; } return k(a) - k(b); });
  ['cab', 'water', 'goods', 'cab', 'hay', 'cab', 'goods', 'water', 'cab', 'hay'].forEach(function (t, i) { var w = walker('man', i); w.t = t; w.o = [pick([-1.9, 1.9]), pick([-1.9, 1.9])]; w.v = t === 'cab' ? 4.6 : 2.1 + rnd() * .5; cars.push(w); });
  // стоят на месте: базар, двор медресе, чайная, причал, куры
  function stand(t, u, v, from, to) { stay.push({ t: t, c: dress(t), u: u, v: v, ph: rnd() * 9, from: from, to: to }); }
  for (i = 0; i < 46; i++) { var row = Math.floor(rnd() * 4); stand(pick(['man', 'man', 'woman', 'load']), 58 + rnd() * 37, [6.6, 14.2, 23.4, 32][row] + rnd() * 1.4, 7.5 + rnd(), 15.5 + rnd() * 1.6); }
  for (i = 0; i < 9; i++) stand('man', 172 + rnd() * 26, 71 + rnd() * 9, 8 + rnd(), 17 + rnd());
  for (i = 0; i < 5; i++) stand('man', 17 + i * 2.6, 144.2, 9 + rnd(), 20 + rnd() * 2);
  for (i = 0; i < 6; i++) stand('man', 122 + rnd() * 18, 131 + rnd() * 6, 11.5, 13.5); for (i = 0; i < 5; i++) stand('man', 122 + rnd() * 18, 131 + rnd() * 6, 17, 19.5);
  stand('man', 228, 225.6, 6, 18); stand('woman', 224, 201.6, 8, 15); stand('man', 32.5, 249, 0, 24); stand('man', 188, 88.6, 0, 24);
  [[174, 78], [60, 95], [326, 170], [340, 156], [20, 200], [130, 203], [252, 90]].forEach(function (p) { for (var j = 0; j < 5; j++) stand('hen', p[0] + rnd() * 5, p[1] + rnd() * 3, 6.5, 17.5); });
  // мальчишки катаются по льду Булака, с третьего вида карты – на Кабане тоже
  for (i = 0; i < 13; i++) { var kb = i > 7; stand('kid', kb ? 226 + rnd() * 16 : 224 + rnd() * 5, kb ? 212 + rnd() * 26 : 62 + rnd() * 48, 8.5 + rnd(), 15.5 + rnd() * 2); stay[stay.length - 1].ice = kb ? 4 : 3; }
  var birds = []; for (i = 0; i < 16; i++) birds.push({ r: 20 + rnd() * 26, a: rnd() * 1.2, h: rnd() * 14, p: rnd() * 6 });
  // трамвай Екатерининской линии: из города через мост к заводу Крестовниковых и обратно, ходил с 6:00 до 21:30
  var TR = [[470, 38], [106, 38], [104, 41], [104, 290]], trL = [0]; for (i = 1; i < TR.length; i++) trL.push(trL[i - 1] + Math.hypot(TR[i][0] - TR[i - 1][0], TR[i][1] - TR[i - 1][1]));
  var tram = { s: 190, d: 1, w: 0 }, boats = [{ a: 0, r: .62, v: .035 }, { a: 2.6, r: .36, v: -.05 }];

  var flakes = null;
  function snowfall(m, t) { // в глубокий снег он ещё и падает: хлопья в координатах экрана, три глубины
    if (!flakes) { flakes = []; for (var i = 0; i < 150; i++) flakes.push([rnd(), rnd(), 1 + Math.floor(rnd() * 3), rnd() * 6]); }
    var g = m.g, s = m.dpr, n = Math.min(150, Math.round(m.vw * m.vh / 700)); g.setTransform(s, 0, 0, s, 0, 0); g.fillStyle = dark > .5 ? '#c4d2ea' : '#fff';
    for (var i2 = 0; i2 < n; i2++) { var f = flakes[i2], q = f[2]; g.globalAlpha = .35 + q * .17; g.fillRect(((f[0] * m.vw + t * q * 5 + Math.sin(t * .8 + f[3]) * 6 - m.x * m.z * q * .12) % m.vw + m.vw) % m.vw, ((f[1] * m.vh + t * (9 + q * 9) - m.y * m.z * q * .12) % m.vh + m.vh) % m.vh, q * .6 + .5, q * .6 + .5); }
    g.globalAlpha = 1;
  }
  function crowd(h) { // доля людей на улице
    var K = [[0, .05], [4, .05], [6, .22], [8, .75], [10, 1], [16, 1], [18, .62], [20, .34], [22, .13], [24, .05]];
    for (var i = 1; i < K.length; i++) if (h <= K[i][0]) return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * (h - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); return .05;
  }
  function step(w, dt) {
    if (w.wait > 0) { w.wait -= dt; return; }
    var A = node[w.a], B = node[w.b], l = Math.hypot(B[0] - A[0], B[1] - A[1]); w.s += w.v * dt / l; w.ph += dt * w.v * 2.2;
    if (w.s >= 1) { var o = adj[w.b].filter(function (n) { return n !== w.a; }), n = o.length ? pick(o) : w.a; w.a = w.b; w.b = n; w.s = 0; if (rnd() < .25) w.wait = 1 + rnd() * 4; }
  }
  function move(dt) {
    ppl.forEach(function (w) { step(w, dt); }); cars.forEach(function (w) { step(w, dt); });
    boats.forEach(function (b) { b.a += b.v * dt; });
    var h = hour(), T = trL[3];
    if (tram.w > 0) tram.w -= dt; else { tram.s += tram.d * 8 * dt; if (tram.s > T) { tram.s = T; tram.d = -1; tram.w = 8; } if (tram.s < 0) { tram.s = 0; tram.d = 1; tram.w = h >= 6 && h < 21.5 ? 14 : 5; } }
  }
  function heading(du, dv) { return Math.abs(du) > Math.abs(dv) ? (du > 0 ? 0 : 1) : (dv < 0 ? 2 : 3); }

  /* ---------- отрисовка движущегося ---------- */
  var puffs = {};
  function puff(c) { if (puffs[c]) return puffs[c]; var p = cv(32, 32), g = p.getContext('2d'), q = g.createRadialGradient(16, 16, 0, 16, 16, 16), k = rgb(c).join(','); q.addColorStop(0, 'rgba(' + k + ',1)'); q.addColorStop(.45, 'rgba(' + k + ',.62)'); q.addColorStop(1, 'rgba(' + k + ',0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); return puffs[c] = p; }
  var AW = 512, AH = 320, atlas = null, ag, aim, ad;
  function draw(m, t) {
    var g = m.g, z = m.z, s = z * m.dpr, x0 = m.x, y0 = m.y, vw = m.vw / z, vh = m.vh / z, h = hour(), day = 1 - dark, i;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    var big = z >= .75; g.imageSmoothingEnabled = !(big && Math.abs(s - Math.round(s)) < .01); g.imageSmoothingQuality = 'high';
    if (big) g.drawImage(lit, x0, y0, vw, vh, 0, 0, m.cv.width, m.cv.height); else g.drawImage(half, x0 / 2, y0 / 2, vw / 2, vh / 2, 0, 0, m.cv.width, m.cv.height);
    g.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
    function vis(x, y, r) { return x > x0 - r && x < x0 + vw + r && y > y0 - r && y < y0 + vh + r; }
    // вода: блики
    for (i = 0; i < wat.length; i++) {
      var wx = wat[i] % W, wy = (wat[i] / W) | 0; if (!vis(wx, wy, 6)) continue;
      var q = Math.sin(t * (.7 + (i % 7) * .13) + i * 1.7); if (q < .55) continue;
      g.globalAlpha = (q - .55) * (dark > .5 ? .55 : 1.1); g.fillStyle = dark > .5 ? '#b8cbe8' : '#e4f2f6'; g.fillRect(wx + Math.sin(t * .4 + i) * 3, wy, 2 + i % 4, 1);
    }
    g.globalAlpha = 1;
    // список фигур
    var L = [], N = Math.round(ppl.length * crowd(h)), glow = [];
    for (i = 0; i < N; i++) { var w = ppl[i], A = node[w.a], B = node[w.b], u = A[0] + (B[0] - A[0]) * w.s + w.o[0], v = A[1] + (B[1] - A[1]) * w.s + w.o[1], x = X(u, v), y = Y(u, v); if (vis(x, y, 14)) { L.push({ x: x, y: y, w: w, f: w.wait > 0 ? 0 : Math.floor(w.ph * 1.6) % 2, fl: X(B[0], B[1]) < X(A[0], A[1]) }); if (dark > .6 && w.lamp && w.t !== 'dog') glow.push([x, y - 3, 17, .55]); } }
    stay.forEach(function (w, j) { if (h < w.from || h > w.to || (w.ice ? season < w.ice : 0) || (w.t === 'hen' && season > 4) || (season > 1 && w.v === 225.6)) return; if (w.ice) { var sa = t * .5 + w.ph, su = w.u + Math.sin(sa) * (w.ice > 3 ? 7 : 2), sv = w.v + Math.sin(sa * .7 + 1) * 6, sx = X(su, sv), sy = Y(su, sv); if (vis(sx, sy, 12)) L.push({ x: sx, y: sy, w: w, f: Math.sin(sa * 6) > 0 ? 1 : 0, fl: Math.cos(sa) < 0 }); return; } var x = X(w.u, w.v), y = Y(w.u, w.v); if (vis(x, y, 12)) L.push({ x: x + Math.round(Math.sin(t * .25 + w.ph) * (w.t === 'hen' ? 4 : 1.4)), y: y, w: w, f: w.t === 'hen' ? (Math.sin(t * 3 + w.ph) > .4 ? 1 : 0) : 0, fl: j % 2 }); });
    var nc = Math.max(2, Math.round(cars.length * Math.min(1, crowd(h) * 1.2)));
    for (i = 0; i < nc; i++) {
      var c = cars[i], a = node[c.a], b = node[c.b], cu = a[0] + (b[0] - a[0]) * c.s + c.o[0], cv_ = a[1] + (b[1] - a[1]) * c.s + c.o[1], hd = heading(b[0] - a[0], b[1] - a[1]), cx = X(cu, cv_), cy = Y(cu, cv_);
      if (!vis(cx, cy, 40)) continue; L.push({ x: cx, y: cy, k: (season > 3 ? 's' : '') + c.t + hd + (c.wait > 0 ? 1 : [0, 1, 2, 1][Math.floor(c.ph * .8) % 4]) }); if (dark > .5) glow.push([cx, cy - 6, 26, .6]);
    }
    if ((h >= 6 && h < 21.6) || tram.s > 5) {
      for (i = 1; i < 3 && tram.s > trL[i]; i++); var tq = (tram.s - trL[i - 1]) / (trL[i] - trL[i - 1]), P = TR[i - 1], Q = TR[i], tu = P[0] + (Q[0] - P[0]) * tq, tv = P[1] + (Q[1] - P[1]) * tq, tx = X(tu, tv), ty = Y(tu, tv);
      if (vis(tx, ty, 50)) { L.push({ x: tx, y: ty, k: 'tram' + heading((Q[0] - P[0]) * tram.d, (Q[1] - P[1]) * tram.d) + '0', fy: 8 }); if (dark > .3) glow.push([tx, ty - 6, 58, .8]); }
    }
    if (season < 2 && h > 7 && h < 18) boats.forEach(function (b) { var u = 271 + Math.cos(b.a) * 50 * b.r, v = 232 + Math.sin(b.a) * 68 * b.r, du = -Math.sin(b.a) * 50 * b.v, dv = Math.cos(b.a) * 68 * b.v, x = X(u, v), y = Y(u, v); if (vis(x, y, 24)) L.push({ x: x, y: y, k: 'boat' + heading(du, dv) + '0' }); });
    L.sort(function (a, b) { return a.y - b.y; });
    // тени и свет под ногами
    g.fillStyle = '#1a1712'; g.globalAlpha = .26 * (.4 + .6 * day);
    L.forEach(function (e) { if (e.w && e.w.t !== 'hen' && Y(0, 0)) g.fillRect(Math.round(e.x) - 1, Math.round(e.y) - 1, e.w.t === 'kid' ? 4 : 6, 2); }); g.globalAlpha = 1;
    if (glow.length) { g.globalCompositeOperation = 'lighter'; glow.forEach(function (q) { var x = q[0], y = q[1], r = q[2], G = g.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, 'rgba(255,184,96,' + .34 * q[3] * dark + ')'); G.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = G; g.fillRect(x - r, y - r, r * 2, r * 2); }); g.globalCompositeOperation = 'source-over'; }
    // фигуры собираются в один лист с учётом глубины: дом или дерево впереди закрывает прохожего
    if (!atlas) { atlas = cv(AW, AH); ag = atlas.getContext('2d', { willReadFrequently: true }); aim = ag.createImageData(AW, AH); ad = aim.data; }
    ad.fill(0); var px = 0, py = 0, rh = 0, put = [], T0 = Math.min(1, tint[0] + dark * .3), T1 = Math.min(1, tint[1] + dark * .22), T2 = Math.min(1, tint[2] + dark * .12);
    L.forEach(function (e) {
      var ex = Math.round(e.x), ey = Math.round(e.y), w, h_, ax, ay, sh, S;
      if (e.k) { S = SPR[e.k]; if (!S) return; w = S[2]; h_ = S[3]; ax = S[4]; ay = S[5]; } else { sh = SHAPE[e.w.t][e.f]; w = sh[0].length; h_ = sh.length; ax = -(w >> 1); ay = -h_; }
      if (px + w > AW) { px = 0; py += rh + 1; rh = 0; } if (py + h_ > AH) return;
      var base = ey + (e.k ? 5 : 1);
      for (var j = 0; j < h_; j++) {
        var my = ey + ay + j; if (my < 0 || my >= H) continue;
        for (var i = 0; i < w; i++) {
          var mx = ex + ax + i; if (mx < 0 || mx >= W) continue;
          var r, G, b, o = ((py + j) * AW + px + i) * 4, lum = false;
          if (e.k) { var sp = ((S[1] + j) * spr.w + S[0] + i) * 4, al = spr.d[sp + spr.half * 4]; if (al < 64) continue; r = spr.d[sp]; G = spr.d[sp + 1]; b = spr.d[sp + 2]; lum = al < 200 && dark > .3; }
          else { var ch = sh[j].charAt(e.fl ? w - 1 - i : i); if (ch === '.') continue; var C = e.w.c[ch]; r = C[0]; G = C[1]; b = C[2]; if (j > 2 && (e.fl ? i === 0 : i === w - 1)) { r *= .78; G *= .78; b *= .78; } }
          if (dep[my * W + mx] * 2 + my > base + 3) continue;
          if (lum) { ad[o] = 255; ad[o + 1] = 206; ad[o + 2] = 120; } else { ad[o] = r * T0; ad[o + 1] = G * T1; ad[o + 2] = b * T2; }
          ad[o + 3] = 255;
        }
      }
      put.push([px, py, w, h_, ex + ax, ey + ay]); px += w + 1; rh = Math.max(rh, h_);
    });
    ag.putImageData(aim, 0, 0); g.imageSmoothingEnabled = !big;
    put.forEach(function (p) { g.drawImage(atlas, p[0], p[1], p[2], p[3], p[4], p[5], p[2], p[3]); });
    if (dark > .6) L.forEach(function (e) { if (e.w && e.w.lamp && e.w.t !== 'dog') { g.fillStyle = '#ffdf9a'; g.fillRect(Math.round(e.x) + 2, Math.round(e.y) - 4, 2, 2); } });
    // дым из труб
    g.imageSmoothingEnabled = true;
    var many = h > 5 && h < 9.5 || h > 16 && h < 21 ? .75 : h > 9 && h < 17 ? .4 : .14;
    CITY.smoke.forEach(function (c, n) {
      var big_ = c[2]; if (big_ === 1 && (n * 37 % 100) / 100 > many) return; if (big_ === 3 && (h < 5.5 || h > 21)) return; if (!vis(c[0] + 20, c[1] - 20, 70 * big_)) return;
      var K = 10 + big_ * 3, pf = puff(big_ === 3 ? (dark > .5 ? '#4c505e' : '#8d8a88') : dark > .5 ? '#7d86a0' : '#eceae4'), R = 30 * (1 + (big_ - 1) * .6);
      for (var j = 0; j < K; j++) {
        var f = (t * (.11 + (n % 5) * .012) + j / K + n * .37) % 1, sz = (2 + f * 6) * (1 + (big_ - 1) * .45), x = c[0] + f * f * R * .9 + Math.sin(f * 7 + n) * 2.2, y = c[1] - f * R;
        g.globalAlpha = (1 - f) * Math.min(1, f * 8) * (big_ === 3 ? .5 : .4); g.drawImage(pf, x - sz, y - sz, sz * 2, sz * 2);
      }
    });
    g.globalAlpha = 1;
    // голуби над базаром и мечетью
    if (h > 7 && h < 17.5) {
      var fc = t * .035, fx = X(105 + Math.cos(fc * 2) * 48, 78 + Math.sin(fc * 3) * 52), fy = Y(105, 78) + Math.sin(fc * 3) * 150;
      birds.forEach(function (b) { var a = t * .55 + b.a, x = fx + Math.cos(a) * b.r * 1.7, y = fy + Math.sin(a) * b.r * .8, up = Math.sin(t * 13 + b.p) > 0; if (!vis(x, y, 70)) return; g.fillStyle = 'rgba(20,18,14,.22)'; g.fillRect(x + 22, y, 3, 1); g.fillStyle = '#f1efe9'; y -= 46 + b.h; g.fillRect(x, y, 3, 1); g.fillStyle = '#c4c6cc'; g.fillRect(x + 1, up ? y - 2 : y + 1, 1, 2); });
    }
    // тени облаков днём, туман над водой на рассвете
    if (day > .85) { g.fillStyle = '#1d2a3a'; for (i = 0; i < 3; i++) { var qx = ((t * 9 + i * 900) % (W + 900)) - 450, qy = 260 + i * 470 + Math.sin(i * 9) * 80; if (!vis(qx, qy, 340)) continue; var G = g.createRadialGradient(0, 0, 40, 0, 0, 300); G.addColorStop(0, 'rgba(24,32,48,.24)'); G.addColorStop(1, 'rgba(24,32,48,0)'); g.save(); g.translate(qx, qy); g.scale(1, .5); g.fillStyle = G; g.fillRect(-300, -300, 600, 600); g.restore(); } }
    if (h > 4.8 && h < 8.2) { var fa = Math.min(1, (h - 4.8) * 1.5, (8.2 - h) * 1.5) * .3; for (i = 0; i < 7; i++) { var mx_ = X(271, 232) + Math.sin(t * .05 + i * 2.1) * 170, my_ = Y(271, 232) + Math.cos(t * .04 + i * 1.3) * 90; if (!vis(mx_, my_, 150)) continue; var M = g.createRadialGradient(0, 0, 0, 0, 0, 140); M.addColorStop(0, 'rgba(226,230,236,' + fa + ')'); M.addColorStop(1, 'rgba(226,230,236,0)'); g.save(); g.translate(mx_, my_); g.scale(1, .4); g.fillStyle = M; g.fillRect(-140, -140, 280, 280); g.restore(); } }
    if (season > 4) snowfall(m, t);
  }

  /* ---------- окно карты: крупный план, общий вид, палец ---------- */
  var mem = null, M = null;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mount(vp, o) {
    if (M) { if (M.full) M.full(false); M.dead = true; }
    var by = {}; o.places.forEach(function (p) { by[p.id] = p; });
    var f = CITY.pl[o.focus] || CITY.pl.medrese, cur = CITY.pl[o.cur] ? o.cur : '';
    vp.innerHTML = '<canvas aria-hidden="true"></canvas><div class="mp-l"></div><div class="mp-w">Карта загружается…</div><div class="pxmap-bt"><button type="button" class="alt full" id="ar-map-full">На весь экран</button><button type="button" class="alt" id="ar-map-all">Общий вид</button><button type="button" id="ar-map-go" hidden>' + (cur ? 'К сцене' : 'В центр') + '</button></div>';
    var c = vp.querySelector('canvas'), box = vp.querySelector('.mp-l'), wait = vp.querySelector('.mp-w'), all = vp.querySelector('#ar-map-all'), go = vp.querySelector('#ar-map-go'), fb = vp.querySelector('#ar-map-full'), hole = null;
    var m = M = { cv: c, g: c.getContext('2d', { alpha: false }), dpr: Math.min(3, window.devicePixelRatio || 1), vw: 0, vh: 0, z: 1, x: 0, y: 0, dead: false }, labs = [], anim = 0, dirty = true;
    o.places.forEach(function (p) { var q = CITY.pl[p.id]; if (!q || !p.show) return; var e = document.createElement('span'); e.className = 'lb' + (p.id === cur ? ' cur' : p.seen ? ' seen' : ''); e.textContent = p.name; box.appendChild(e); labs.push({ e: e, x: q[0], y: q[1] + 5, cur: p.id === cur, w: 0 }); });
    if (cur) { var pu = document.createElement('i'); pu.className = 'mp-p'; box.appendChild(pu); labs.push({ e: pu, x: f[0], y: f[1] - 2, pulse: true }); }
    function size() {
      var w = vp.clientWidth, h = vp.clientHeight; if (!w || !h || (w === m.vw && h === m.vh)) return;
      var mx = m.x + m.vw / 2 / m.z, my = m.y + m.vh / 2 / m.z, was = m.vw, ov = was && all.hidden;
      m.dpr = Math.min(hole ? 2 : 3, window.devicePixelRatio || 1);   // на весь экран точек вшестеро больше – берегём плавность
      m.vw = w; m.vh = h; c.width = Math.round(w * m.dpr); c.height = Math.round(h * m.dpr); m.min = Math.max(w / W, h / H); labs.forEach(function (l) { l.w = l.e.offsetWidth; });
      if (was) look(mx, my, ov ? m.min : m.z); else clamp();   // смена размера не сдвигает то, на что смотрят
      dirty = true;
    }
    function clamp() { m.z = Math.max(m.min, Math.min(3, m.z)); m.x = Math.max(0, Math.min(W - m.vw / m.z, m.x)); m.y = Math.max(0, Math.min(H - m.vh / m.z, m.y)); }
    function look(x, y, z) { m.z = z; m.x = x - m.vw / 2 / z; m.y = y - m.vh / 2 / z; clamp(); }
    m.look = function (x, y, z) { look(x, y, z || m.z); dirty = true; };
    function homeAt() { return [f[0], f[1] - 14, 1.5]; }
    function place() {
      var ov = m.z < .6; clamp();
      labs.forEach(function (l) {
        var x = (l.x - m.x) * m.z, y = (l.y - m.y) * m.z, on = l.cur || l.pulse || !ov || hole; l.e.style.display = on ? '' : 'none'; if (!on) return;
        if (l.cur && ov) x = Math.max(l.w / 2 + 4, Math.min(m.vw - l.w / 2 - 4, x));
        l.e.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0) translateX(-50%)';
      });
      var h = homeAt(); all.hidden = m.z <= m.min * 1.03; go.hidden = !ov && Math.abs(m.x + m.vw / 2 / m.z - Math.max(m.vw / 3, Math.min(W - m.vw / 3, h[0]))) + Math.abs(m.y + m.vh / 2 / m.z - Math.max(m.vh / 3, Math.min(H - m.vh / 3, h[1]))) < 40 && Math.abs(m.z - 1.5) < .1;
      mem = { cur: cur, x: m.x + m.vw / 2 / m.z, y: m.y + m.vh / 2 / m.z, z: m.z, ov: all.hidden }; dirty = false;
    }
    function fly(x, y, z) {
      var a = [m.x + m.vw / 2 / m.z, m.y + m.vh / 2 / m.z, m.z], t0 = 0, id = ++anim; if (still && still.matches) { look(x, y, z); dirty = true; return; }
      (function f_(t) { if (id !== anim || m.dead) return; if (!t0) t0 = t; var k = Math.min(1, (t - t0) / 420), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, zz = Math.exp(Math.log(a[2]) + (Math.log(z) - Math.log(a[2])) * e), r = a[2] === z ? e : (1 / a[2] - 1 / zz) / (1 / a[2] - 1 / z); look(a[0] + (x - a[0]) * r, a[1] + (y - a[1]) * r, k < 1 ? zz : z); dirty = true; if (k < 1) requestAnimationFrame(f_); })(performance.now());
    }
    size(); if (mem && mem.cur === cur) { if (mem.ov) look(W * .508, H / 2, m.min); else look(mem.x, mem.y, mem.z); } else look.apply(null, homeAt()); place();
    // Весь экран: сама карта переезжает в body, на её месте остаётся пустое окошко той же высоты
    m.full = function (on) {
      if (!!hole === !!on) return false;
      if (on) { hole = document.createElement('div'); hole.className = vp.className; hole.style.height = vp.offsetHeight + 'px'; vp.parentNode.insertBefore(hole, vp); document.body.appendChild(vp); }
      else { if (hole.parentNode) hole.parentNode.replaceChild(vp, hole); else vp.remove(); hole = null; }
      vp.classList.toggle('mp-full', !!on); document.documentElement.classList.toggle('mp-lock', !!on);
      fb.textContent = on ? 'Свернуть карту' : 'На весь экран'; anim++; size(); place(); if (ready) draw(m, performance.now() / 1000 % 5000);
      if (document.contains(fb)) fb.focus({ preventScroll: true });
      return true;
    };
    fb.onclick = function () { m.full(!hole); };
    all.onclick = function () { fly(W * .508, H / 2, m.min); }; go.onclick = function () { fly.apply(null, homeAt()); };
    // Telegram сворачивает приложение вертикальным свайпом – на время касания карты свайп выключаем
    var tg = window.Telegram && Telegram.WebApp, swOff = false, pt = {}, n = 0, st = null, last = null, vx = 0, vy = 0, moved = false;
    function start() { var k = Object.keys(pt); n = k.length; if (!n) return; var a = pt[k[0]], b = pt[k[1]] || a; st = { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), x: m.x, y: m.y, z: m.z }; }
    function loc(e) { var r = vp.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    vp.onpointerdown = function (e) {
      if (e.target.closest('.pxmap-bt,.mp-w')) return; anim++; if (!n) moved = false; pt[e.pointerId] = loc(e); start(); last = { x: pt[e.pointerId].x, y: pt[e.pointerId].y, t: performance.now() }; vx = vy = 0; if (n > 1) moved = true;
      try { vp.setPointerCapture(e.pointerId); } catch (er) {} vp.classList.add('drag');
      if (tg && tg.disableVerticalSwipes && tg.isVerticalSwipesEnabled) { tg.disableVerticalSwipes(); swOff = true; }
    };
    vp.onpointermove = function (e) {
      if (!pt[e.pointerId]) return; e.preventDefault(); var p = pt[e.pointerId] = loc(e), k = Object.keys(pt), a = pt[k[0]], b = pt[k[1]] || a, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      if (Math.abs(cx - st.cx) + Math.abs(cy - st.cy) > 6) moved = true; if (!moved) return;
      var z = n > 1 && st.d > 10 ? Math.max(m.min, Math.min(3, st.z * Math.hypot(a.x - b.x, a.y - b.y) / st.d)) : st.z;
      m.x = st.x + st.cx / st.z - cx / z; m.y = st.y + st.cy / st.z - cy / z; m.z = z; clamp(); dirty = true;
      var t = performance.now(), dt = Math.max(1, t - last.t); vx = .8 * (p.x - last.x) / dt + .2 * vx; vy = .8 * (p.y - last.y) / dt + .2 * vy; last = { x: p.x, y: p.y, t: t };
    };
    vp.onpointerup = vp.onpointercancel = function (e) {
      if (!pt[e.pointerId]) return; var p = pt[e.pointerId]; delete pt[e.pointerId]; start(); if (n) return; vp.classList.remove('drag');
      if (swOff) { tg.enableVerticalSwipes(); swOff = false; }
      if (!moved) { if (e.type === 'pointerup' && m.z < .6) fly(m.x + p.x / m.z, m.y + p.y / m.z, 1.5); return; }
      if (performance.now() - last.t > 80) return; var t0 = performance.now(), id = ++anim;
      (function s() { if (id !== anim || m.dead) return; var t = performance.now(), dt = t - t0; t0 = t; m.x -= vx * dt / m.z; m.y -= vy * dt / m.z; vx *= Math.pow(.994, dt); vy *= Math.pow(.994, dt); clamp(); dirty = true; if (Math.abs(vx) + Math.abs(vy) > .02) requestAnimationFrame(s); })();
    };
    vp.onwheel = function (e) { if (!e.ctrlKey) return; e.preventDefault(); var p = loc(e), z = Math.max(m.min, Math.min(3, m.z * Math.exp(-e.deltaY * .01))); m.x += p.x / m.z - p.x / z; m.y += p.y / m.z - p.y / z; m.z = z; clamp(); dirty = true; };
    load().then(function () {
      if (m.dead) return; relight(); wait.remove(); vp.classList.add('on');
      var seen = true, prev = 0, acc = 0, clock = performance.now() / 1000 % 5000; size();
      if (window.IntersectionObserver) { var io = new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; }); io.observe(vp); }
      (function loop(t) {
        if (m.dead || !document.contains(vp)) { m.dead = true; if (io) io.disconnect(); return; }
        requestAnimationFrame(loop); if (!seen || document.hidden || document.body.classList.contains('ar-on')) { prev = t; return; }
        size(); if (!m.vw) return; var dt = Math.min(.1, (t - prev) / 1000 || 0), calm = still && still.matches; prev = t; acc += dt;
        if (dirty) place(); else if (calm ? acc < 30 : acc < .031) return;   // спокойные кадры – до 30 в секунду
        if (!calm) { move(Math.min(acc, .1)); clock += acc; } acc = 0; if (!ready) return; relight(); draw(m, clock);
      })(performance.now());
    }).catch(function () { if (m.dead) return; wait.textContent = 'Карта не загрузилась. Нажмите, чтобы повторить.'; wait.onclick = function () { mount(vp, o); }; });
  }
  /* ---------- карточка «Занятия» в «Доп»: камера сама медленно идёт над слободой ---------- */
  // круг: базар – медресе – мост через Булак – набережная – мечеть – Екатерининская – базар
  var WAY = [['bazaar', 0, -34], ['medrese', -70, -20], ['bulak', -40, -20], ['bulak', 60, 170], ['mosque', 20, -30], ['bakery', 70, -60], ['shakir_shop', 30, -20]].map(function (w) { var p = CITY.pl[w[0]]; return [p[0] + w[1], p[1] + w[2]]; }), way = null;
  function along(s) { // сглаженный замкнутый путь (Катмулл – Ром), s – доля отрезков
    var n = WAY.length, i = Math.floor(s), t = s - i, P = function (k) { return WAY[((i + k) % n + n) % n]; }, a = P(-1), b = P(0), c = P(1), d = P(2);
    return [0, 1].map(function (j) { return .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); });
  }
  function card(box) {
    if (box.mapOn) return; box.mapOn = true;
    var c = document.createElement('canvas'), m = { cv: c, g: c.getContext('2d', { alpha: false }), dpr: Math.min(3, window.devicePixelRatio || 1), vw: 0, vh: 0, z: 1, x: 0, y: 0 };
    c.setAttribute('aria-hidden', 'true');
    load().then(function () {
      box.appendChild(c); var seen = true, prev = 0, acc = 1, last = 0, clock = performance.now() / 1000 % 5000, h0 = hour(), was = season;
      if (way === null) way = h0 > 7.5 && h0 < 16 ? 0 : 1.6;   // днём первым показываем базар, вечером – мост и трамвай
      if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; }).observe(box);
      (function loop(t) {
        if (!document.contains(box)) return; requestAnimationFrame(loop);
        if (!seen || document.hidden) { prev = t; return; }
        var w = box.clientWidth, h = box.clientHeight, calm = still && still.matches; if (!w || !h) { prev = t; return; }
        if (w !== m.vw || h !== m.vh) { m.vw = w; m.vh = h; c.width = Math.round(w * m.dpr); c.height = Math.round(h * m.dpr); acc = 99; }
        acc += Math.min(.1, (t - prev) / 1000 || 0); prev = t; if (acc < (calm ? 30 : .031)) return;
        var dt = Math.min(acc, .1), p = along(way), q = along(way + .01); acc = 0;
        if (!calm) { move(dt); clock += dt; way = (way + 11 * dt * .01 / Math.max(.2, Math.hypot(q[0] - p[0], q[1] - p[1]))) % WAY.length; }
        m.x = Math.round((p[0] - w / 2) * m.dpr) / m.dpr; m.y = Math.round((p[1] - h / 2) * m.dpr) / m.dpr;
        if (season !== was) { was = season; load().catch(function () {}); } if (!ready) return; relight(); draw(m, clock); if (!last) { last = 1; box.classList.add('on'); }
      })(performance.now());
    }).catch(function () { box.mapOn = false; box.classList.add('dpc-study'); });
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && M && !M.dead) M.full(false); });
  return { back: function () { return !!(M && !M.dead && M.full(false)); }, card: card, mount: mount, setHour: function (h) { fixed = h; litKey = ''; }, setSeason: function (n) { n = Math.max(1, Math.min(5, n | 0)); if (n !== season) { season = n; loading = null; ready = false; litKey = ''; } }, view: function () { return M; } };
})();
