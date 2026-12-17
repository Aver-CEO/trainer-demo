/* Картинка превью и значки. Подключает tools/build.js, для общего демо запуск отдельно: node tools/cover.js
   Рисует сама страница приложения, поэтому шрифты, цвета и напитки всегда те же. */
'use strict';
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const ICONS = [['icon-32', 32, 0.8], ['icon-180', 180, 0.7], ['icon-192', 192, 0.7], ['icon-512', 512, 0.7], ['icon-mask', 512, 0.52]];
const ready = p => p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });

async function cover(p, name, put) {
  await p.setViewportSize({ width: 1200, height: 630 });
  await p.evaluate(name => {
    document.body.className = ''; document.documentElement.style.overflow = 'hidden';
    const at = { americano: [254, 0, 144, 2], latte: [287, 196, 42, 1], ice: [204, 578, 0, 1], cappuccino: [318, 376, 152, 3] };
    document.body.innerHTML = '<div style="position:relative;width:1200px;height:630px;background:#C9702F;color:#24140C;overflow:hidden">' +
      '<div style="position:absolute;left:0;right:0;bottom:0;height:128px;background:#7A3517"></div>' +
      '<div style="position:absolute;right:18px;bottom:62px;width:780px;height:444px;scale:.8;transform-origin:100% 100%">' + App.FOUR.map(i => App.img(i).replace('<img', '<img style="position:absolute;width:' + at[i][0] + 'px;left:' + at[i][1] + 'px;top:' + at[i][2] + 'px;z-index:' + at[i][3] + '"')).join('') + '</div>' +
      '<div style="position:absolute;left:60px;top:54px;width:510px;z-index:5">' + (name ? '<span id="l" style="display:grid;place-items:center;width:92px;height:92px;border-radius:8px;background:var(--brand);color:var(--on-brand);margin-bottom:24px">' + App.logo() + '</span>' : '') +
      '<h1 style="font-size:70px;line-height:1.05"></h1><p style="font-size:27px;line-height:1.35;margin-top:22px;max-width:15em">' + (name ? 'Обучение новых сотрудников: уроки, техкарты и экзамен' : 'Уроки, техкарты, проверка наставником и экзамен') + '</p></div>' +
      '<p style="position:absolute;left:60px;bottom:42px;font-size:24px;color:#FBE9CB">Демо-версия от aver.</p></div>';
    const l = document.querySelector('#l .logo'); if (l) l.style.cssText = 'width:68px;height:68px';
    const h = document.querySelector('h1'); h.textContent = name || 'Обучение новых сотрудников кофейни';
    let s = 70; while ((h.scrollHeight > (name ? 190 : 310) || h.scrollWidth > h.clientWidth) && s > 30) h.style.fontSize = (s -= 2) + 'px';
  }, name);
  await ready(p); await p.waitForTimeout(250);
  const og = await p.screenshot({ type: 'jpeg', quality: 86 }); put('og.jpg', og);
  for (const [f, size, k] of ICONS) {
    await p.setViewportSize({ width: size, height: size });
    await p.evaluate(([s, k]) => { document.body.innerHTML = '<div style="width:' + s + 'px;height:' + s + 'px;background:var(--brand);color:var(--on-brand);display:grid;place-items:center;overflow:hidden">' + App.logo() + '</div>'; document.querySelector('.logo').style.cssText = 'width:' + s * k + 'px;height:' + s * k + 'px'; }, [size, k]);
    await ready(p); put('icons/' + f + '.png', await p.screenshot());
  }
  return og;
}
module.exports = { cover };

if (require.main === module) (async () => {
  const { chromium } = require('playwright-core'), ROOT = path.join(__dirname, '..');
  const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' })), p = await b.newPage();
  await p.goto(pathToFileURL(path.join(ROOT, 'index.html')).href); await p.waitForSelector('.roles');
  await cover(p, '', (f, data) => fs.writeFileSync(path.join(ROOT, f), data));
  await b.close(); console.log('Готово: og.jpg и icons');
})();
