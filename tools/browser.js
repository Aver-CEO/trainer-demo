// npm run browser [-- dist/<folder>]
'use strict';
const { chromium } = require('playwright-core');
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(process.argv[2] || '.');
const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', webmanifest: 'application/manifest+json', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2' };
const server = http.createServer((req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname.replace(/^\/trainer\//, '') || 'index.html';
  const ext = name.split('.').pop();
  if (!/^[\w./-]+$/.test(name) || name.includes('..') || !Object.hasOwn(types, ext)) return res.writeHead(404).end();
  fs.readFile(path.join(root, name), (err, data) => {
    if (err) return res.writeHead(404).end();
    res.setHeader('Content-Type', types[ext]);
    res.end(data);
  });
});

async function check(browser, width) {
  const ctx = await browser.newContext({ viewport: { width, height: width === 375 ? 812 : width === 768 ? 1024 : 900 } });
  const p = await ctx.newPage(), errors = [];
  p.setDefaultTimeout(15000);
  p.on('pageerror', e => { console.error(p.url(), e.message); errors.push(e.message); });
  const url = 'http://127.0.0.1:' + server.address().port + '/trainer/';
  const shot = name => p.screenshot({ animations: 'disabled', path: (process.argv[2] ? 'screenshots/build/' : 'screenshots/') + width + '-' + name + '.png' });
  let pages = 0;
  async function visit(route, expected = route) {
    await p.evaluate(r => new Promise(resolve => {
      if (location.hash === '#/' + r) return resolve();
      window.addEventListener('hashchange', () => resolve(), { once: true });
      App.go('/' + r);
    }), route);
    await p.waitForFunction(r => location.hash === '#/' + r && document.querySelector('main h1')?.textContent, expected);
    await p.evaluate(() => document.fonts.ready);
    const state = await p.evaluate(() => [location.hash, document.documentElement.scrollWidth, document.querySelector('main h1')?.textContent]);
    assert.equal(state[0], '#/' + expected);
    assert.ok(state[2] && state[1] <= width + 1, JSON.stringify(state));
    pages++;
  }
  await p.goto(url);
  if (process.argv[2] && fs.existsSync(path.join(root, 'logo.png'))) {
    await p.waitForFunction(() => document.querySelector('.venue img')?.naturalWidth > 0);
  }
  await p.waitForSelector('.roles');
  await shot('start');
  await p.click('[data-role=learner]');
  await visit('learn');
  await shot('learn');
  for (const bad of ['lesson/%FF/1', 'quiz/constructor', 'unknown', 'practice/__proto__']) await visit(bad, 'learn');
  await visit('drink/constructor/card', 'drinks');
  await visit('lesson/first/1.5');
  await visit('quiz/first');
  // Complete a real lesson via the controls, restoring the first answer on reload.
  for (let i = 0; i < 8; i++) {
    const q = await p.evaluate(() => {
      const t = Store.data.me.tests.first, q = Logic.Q[t.ids[t.i]];
      return { ...q, layout: Logic.layout(q, t.seed) };
    });
    if (i === 0 || q.options?.includes('Если гость попросит')) await shot('quiz');
    if (q.type === 'order') {
      assert.ok(await p.isDisabled('#answer'));
      const order = q.layout;
      for (let j = 0; j < order.length; j++) {
        const k = order.indexOf(j);
        for (let n = k; n > j; n--) await p.click('[data-n="' + n + '"] [data-move="-1"]');
        order.splice(j, 0, order.splice(k, 1)[0]);
      }
    } else if (q.type === 'match') {
      for (let n = 0; n < q.pairs.length; n++) await p.click('#mr' + n);
    } else {
      for (const n of q.right || [q.bad]) await p.click('.opt input[value="' + n + '"]');
    }
    if (!i) await p.reload();
    await p.click('#answer');
    await p.click('#next');
  }
  assert.equal(await p.evaluate(() => Store.data.me.tests.first.score), 8);
  await shot('result');
  await visit('me');
  await p.fill('#name', 'Макс');
  await p.reload();
  assert.equal(await p.inputValue('#name'), 'Макс');
  const demo = async id => {
    await p.evaluate(id => { const x = Demo.set(id); App.go(x.to); }, id);
    await p.waitForFunction(() => document.querySelector('main h1'));
  };
  await demo('mentor');
  await visit('team');
  await shot('team');
  const team = await p.evaluate(() => Logic.team().map(m => m.id));
  for (const id of team) await visit('team/' + id);
  await visit('check/me/show-cappuccino');
  assert.ok(await p.isDisabled('#send'));
  await p.locator('#check input[value="1"]').evaluateAll(nodes => nodes.forEach(n => n.click()));
  await p.click('#send');
  await p.reload();
  assert.equal(await p.evaluate(() => Store.data.me.practice['show-cappuccino'].status), 'passed');
  for (const r of ['topics', 'materials', 'venue']) await visit(r);
  await p.fill('#vname', 'Кофе & Чай');
  await p.reload();
  assert.equal(await p.inputValue('#vname'), 'Кофе & Чай');
  const { lessons, drinks, topics } = await p.evaluate(() => ({
    lessons: VENUE.lessons.flatMap(l => l.screens.map((_, i) => l.id + '/' + (i + 1))),
    drinks: VENUE.drinks.list.map(d => d.id), topics: VENUE.course.topics.map(t => t.id)
  }));
  for (const t of topics) await visit('materials/questions/' + t);
  for (const l of lessons) await visit('materials/lesson/' + l);
  for (const d of drinks) for (const tab of ['card', 'how']) await visit('materials/drink/' + d + '/' + tab);
  await demo('first');
  await visit('learn');
  await demo('before');
  await visit('exam');
  await p.click('[data-act=examstart]');
  await visit('exam/run');
  await shot('exam');
  await p.reload();
  assert.equal(await p.evaluate(() => Store.data.me.exam.run.ids.length), 20);
  // Expire only the saved copy so the live timer cannot race the reload.
  await p.evaluate(() => {
    const key = 'trainer:' + VENUE.id;
    const saved = JSON.parse(localStorage.getItem(key));
    saved.me.exam.run.start -= 1201000;
    saved.me.exam.run.end -= 1201000;
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await p.reload();
  await p.waitForURL('**/result/1');
  assert.equal(await p.evaluate(() => Store.data.me.exam.attempts[0].late), true);
  await demo('passed');
  await visit('learn');
  await p.reload();
  assert.equal(await p.evaluate(() => Logic.percent(Store.data.me)), 100);
  await visit('exam/result/1');
  await p.click('[href="#/review/exam/1"]');
  await p.waitForSelector('#answer');
  assert.equal(await p.evaluate(() => Store.data.me.tests.exam.ids.length), 4);
  for (const r of ['exam/result/2', 'review', 'review/all', 'practice/show-ice', 'practice/show-cappuccino', 'drinks']) await visit(r);
  await p.fill('#find', 'латте');
  assert.equal(await p.locator('.band:visible').count(), 3);
  await p.fill('#find', 'xxx');
  await p.click('[data-act=clear]');
  for (const l of lessons) {
    await visit('lesson/' + l);
    await visit('read/' + l);
  }
  for (const d of drinks) {
    await visit('lesson/' + d + '/1');
    await visit('lesson/' + d + '/2');
    await visit('drink/' + d + '/card');
    await shot(d + '-card');
    await visit('drink/' + d + '/how');
    await p.click('[data-do=parts]');
    for (const size of await p.locator('[data-size]').all()) await size.click();
    for (const step of await p.locator('[data-step]').all()) await step.click();
    await p.click('[data-do=whole]');
    const frame = () => p.evaluate(() => document.querySelector('canvas').toDataURL());
    const first = await frame();
    await p.waitForTimeout(500);
    assert.ok(first.length > 1000 && first !== await frame(), 'canvas ' + d);
    await shot(d);
  }
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await ctx.setOffline(true);
  await p.goto(url + '?offline=1#/drinks');
  await p.waitForSelector('#find');
  await visit('drink/latte/how');
  assert.ok(await p.evaluate(async () => (await fetch('icons/icon-mask.png')).ok));
  assert.ok(await p.evaluate(async () => (await fetch('missing.js').catch(() => null)) === null));
  await ctx.close();
  assert.deepEqual(errors, []);
  console.log(width, pages, 'PASS');
}

server.listen(0, '127.0.0.1', async () => {
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }));
    await Promise.all([375, 768, 1280, 1440].map(w => check(browser, w)));
  } catch (e) { console.error(e); process.exitCode = 1; }
  finally { if (browser) await browser.close(); server.close(); }
});
