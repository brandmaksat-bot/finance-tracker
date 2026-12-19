// Проверка: отдают ли сайты магазинов страницы раннеру GitHub (без входа, один запрос на страницу).
const { chromium } = require('playwright');
const U = {
  'Пятёрочка': 'https://5ka.ru/',
  'Лента': 'https://lenta.com/search/?searchText=%D0%BC%D0%BE%D0%BB%D0%BE%D0%BA%D0%BE',
  'Чижик': 'https://chizhik.club/catalog/',
  'Ozon Fresh': 'https://www.ozon.ru/search/?text=%D0%BC%D0%BE%D0%BB%D0%BE%D0%BA%D0%BE',
  'Магнит': 'https://magnit.ru/search?term=%D0%BC%D0%BE%D0%BB%D0%BE%D0%BA%D0%BE',
  'Ашан': 'https://www.auchan.ru/search/?q=%D0%BC%D0%BE%D0%BB%D0%BE%D0%BA%D0%BE',
};
(async () => {
  const px = process.env.PROXY;
  const b = await chromium.launch(px ? { proxy: { server: px } } : {});
  const ctx = await b.newContext({ locale: 'ru-RU', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
  for (const [n, u] of Object.entries(U)) {
    const p = await ctx.newPage();
    let st = '-', title = '', rub = 0, snip = '';
    try {
      const r = await p.goto(u, { timeout: 45000, waitUntil: 'domcontentloaded' });
      st = r ? r.status() : '-';
      await p.waitForTimeout(10000);
      title = await p.title();
      const t = await p.evaluate(() => document.body ? document.body.innerText : '');
      rub = (t.match(/₽/g) || []).length;
      snip = t.replace(/\s+/g, ' ').replace(/\d{1,3}(\.\d{1,3}){3}/g, 'x.x.x.x').slice(0, 220);
    } catch (e) { st = 'ERR ' + e.message.split('\n')[0]; }
    console.log(`\n### ${n}\nстатус: ${st}\nзаголовок: ${title}\nзнаков ₽ на странице: ${rub}\nначало текста: ${snip}`);
    await p.close();
  }
  await b.close();
})();
