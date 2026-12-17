/* Готовые картинки напитков и посуды в папку art: node tools/art.js
   Рисует их сам движок engine.js. Запускать, если поменялись напитки или посуда.
   Один раз перед первым запуском: npm install. Нужен установленный Chrome или Edge. */
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright-core');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'art');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' })), p = await b.newPage();
  await p.setContent('<canvas></canvas>');
  await p.evaluate(() => { window.VENUE = {}; });
  for (const f of ['venues/demo/drinks.js', 'engine.js']) await p.addScriptTag({ content: fs.readFileSync(path.join(ROOT, f), 'utf8') });
  const list = await p.evaluate(() => {
    const D = VENUE.drinks, find = id => D.list.find(d => d.id === id), out = {};
    function shoot(name, drink, tune, opt, high) {
      const c = document.createElement('canvas'), e = new Trainer.Engine(c, D, drink), S = 2600;
      let fit = 6, n = 0, box, s;
      do { // подгоняем масштаб под нужную высоту картинки
        e.resize(S, S, 1, 0, { x: S / 2, ground: S * 0.66, bottom: 1e9, fit });
        s = e.stateAt(drink.steps.length, 1, drink.size); s.steam = 0; s.mark.a = 0; tune(s); e.draw(s, opt);
        const a = c.getContext('2d').getImageData(0, 0, S, S).data; let x0 = S, y0 = S, x1 = 0, y1 = 0;
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (a[(y * S + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        box = [x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3]; if (Math.abs(box[3] - high) > 4) fit *= high / box[3];
      } while (++n < 4);
      const r = document.createElement('canvas'); r.width = box[2]; r.height = box[3]; r.getContext('2d').drawImage(c, -box[0], -box[1]);
      out[name] = { w: box[2], h: box[3], url: r.toDataURL('image/webp', 0.9) };
    }
    D.list.forEach(d => shoot(d.id, d, () => {}, { bare: true }, d.id === 'cappuccino' ? 760 : d.id === 'matcha' ? 640 : 900));
    const empty = s => { ['coffee', 'milk', 'foam', 'water', 'ice', 'iceK', 'crema', 'blob', 'pull'].forEach(k => { s.cup[k] = 0; }); s.straw.lift = 1; };
    const view = (s, pitch) => { s.cam.pitch = pitch; s.cam.cut = 1; s.cam.x = 0; s.cam.zoom = 1; };
    shoot('jug', find('cappuccino'), s => { view(s, 24); s.jug = Object.assign(s.jug, { x: -31, y: 78, z: 0, yaw: 0, tilt: 0, milk: 190, foam: 0 }); }, { only: 'jug' }, 640);
    shoot('head', find('cappuccino'), s => { view(s, 20); s.head.lift = 0; }, { only: 'head' }, 420);
    shoot('bowl', find('matcha'), s => { view(s, 34); empty(s); }, { only: 'cup' }, 520);
    shoot('glass', find('ice'), s => { view(s, 17); empty(s); }, { only: 'cup' }, 700);
    shoot('whisk', find('matcha'), s => { view(s, 13); s.whisk = { lift: 0, time: 0, power: 0 }; }, { only: 'whisk' }, 560);
    return out;
  });
  fs.mkdirSync(OUT, { recursive: true });
  for (const k in list) { const d = Buffer.from(list[k].url.split(',')[1], 'base64'); fs.writeFileSync(path.join(OUT, k + '.webp'), d); console.log(k.padEnd(12), list[k].w + 'x' + list[k].h, Math.round(d.length / 1024) + ' КБ'); }
  await b.close();
})();
