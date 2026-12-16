/* Готовое демо для одного заведения.
   node tools/build.js zerno "Кофейня Зерно" "#0E3F3D" логотип.png --site=https://demo.example.ru
   Цвет, логотип и --site необязательны. --site запоминается: нужен для картинки превью в мессенджерах.
   Один раз перед первым запуском: npm install. Нужен установленный Chrome или Edge. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '..'), DIST = path.join(ROOT, 'dist'), LINKS = path.join(ROOT, 'links.local.json');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const html = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function stop(text) { console.error('Ошибка: ' + text); process.exit(1); }
function warn(text) { console.log('Внимание: ' + text); }

/* ---------- что просят собрать ---------- */
const flags = process.argv.slice(2).filter(a => a.startsWith('--')), args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const slug = args[0], name = (args[1] || '').trim(), rest = args.slice(2).filter(Boolean);
if (!slug || !name) stop('нужны имя папки и название.\nПример: node tools/build.js zerno "Кофейня Зерно" "#0E3F3D" логотип.png');
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) stop('имя папки пишется строчными латинскими буквами, цифрами и дефисом: ' + slug);
let color = null, logoFile = null, site;
rest.forEach(a => { // цвет можно пропустить и сразу дать логотип
  if (/^#?[0-9a-f]{6}$/i.test(a) && !fs.existsSync(a)) color = '#' + a.replace('#', '').toUpperCase();
  else if (a.startsWith('#')) stop('цвет нужен в виде #0E3F3D, получено ' + a);
  else if (!fs.existsSync(a)) stop('нет файла логотипа: ' + a);
  else if (!/\.(png|jpe?g|webp|svg)$/i.test(a)) stop('логотип нужен в PNG, JPG, WEBP или SVG');
  else logoFile = path.resolve(a);
});
flags.forEach(f => {
  const m = /^--site=(https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[\w./-]*)?)$/i.exec(f);
  if (!m) stop('непонятный параметр ' + f + '. Адрес сайта пишется так: --site=https://demo.example.ru');
  site = m[1].replace(/\/+$/, '');
});
if (name.length > 45) warn('название длиннее 45 знаков, на телефоне в шапке оно займёт больше двух строк.');

/* ---------- адрес: случайный, при повторном запуске прежний ---------- */
let links = { site: '', venues: {} };
if (fs.existsSync(LINKS)) { try { links = JSON.parse(fs.readFileSync(LINKS, 'utf8')); } catch (e) { stop('links.local.json испорчен. Почини его, иначе адреса заведений потеряются.'); } }
if (site !== undefined) links.site = site;
const old = Object.prototype.hasOwnProperty.call(links.venues, slug) ? links.venues[slug] : null;
const ABC = 'abcdefghijklmnopqrstuvwxyz0123456789';
const folder = old ? old.folder : slug + '-' + Array.from({ length: 10 }, () => ABC[crypto.randomInt(ABC.length)]).join('');
if (!new RegExp('^' + slug + '-[a-z0-9]{10}$').test(folder)) stop('в links.local.json неверный адрес для ' + slug);
if (old && old.logo && !logoFile) warn('в прошлый раз был логотип ' + old.logo + ', сейчас он не указан и пропадёт.');
if (old && old.color && !color && old.color !== '#0E3F3D') warn('в прошлый раз был цвет ' + old.color + ', сейчас он не указан, будет обычный.');
const OUT = path.join(DIST, folder), TMP = path.join(DIST, '.new-' + slug);

/* ---------- цвет ---------- */
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

(async () => {
  let esbuild, chromium;
  try { esbuild = require('esbuild'); chromium = require('playwright-core').chromium; } catch (e) { stop('не установлены инструменты сборки. Выполни один раз: npm install'); }
  const box = { VENUE: {} }; new Function('VENUE', read('venues/demo/brand.js'))(box.VENUE);
  const main = color || box.VENUE.brand.color, best = Math.max(contrast('#1F1A14', main), contrast('#F0DDBD', main));
  if (best < 4.5) warn('текст на цвете ' + main + ' плохо читается (контраст ' + best.toFixed(1) + ' при норме 4.5). Приложение само немного сдвинет оттенок.');

  fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
  const put = (f, data) => { fs.mkdirSync(path.dirname(path.join(TMP, f)), { recursive: true }); fs.writeFileSync(path.join(TMP, f), data); };
  const copy = f => put(f, fs.readFileSync(path.join(ROOT, f)));
  const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);
  const min = (code, loader) => esbuild.transformSync(code, { loader, minify: true, legalComments: 'none', sourcemap: false, charset: 'utf8' }).code;

  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' })).catch(() => stop('нужен Google Chrome или Microsoft Edge: в нём рисуется картинка превью.'));
  try {
    /* ---------- логотип: до 320 px, без метаданных ---------- */
    let logo = null;
    if (logoFile) {
      const ext = path.extname(logoFile).slice(1).toLowerCase(), mime = { svg: 'image/svg+xml', jpg: 'image/jpeg' }[ext] || 'image/' + ext, p = await browser.newPage();
      const url = await p.evaluate(src => new Promise(ok => {
        const i = new Image(); i.onerror = () => ok(null);
        i.onload = () => { const w = i.naturalWidth || 320, h = i.naturalHeight || 320, k = Math.min(320 / Math.max(w, h), src.startsWith('data:image/svg') ? 99 : 1), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/png')); };
        i.src = src;
      }), 'data:' + mime + ';base64,' + fs.readFileSync(logoFile).toString('base64'));
      await p.close(); if (!url) throw new Error('логотип не открывается как картинка');
      logo = Buffer.from(url.split(',')[1], 'base64'); put('logo.png', logo);
    }

    /* ---------- код: одним файлом, без комментариев ---------- */
    const order = [...read('index.html').matchAll(/<script src="([\w-]+\.js)"/g)].map(m => m[1]).filter(f => f !== 'venue.js');
    const own = { name, color: main }; if (logo) own.logo = '<img src="logo.png?' + hash(logo) + '" alt="">';
    const js = min(['window.VENUE = { id: ' + JSON.stringify(folder) + ' };'].concat(['brand', 'drinks', 'lessons', 'questions', 'course', 'team'].map(f => read('venues/demo/' + f + '.js')),
      ['Object.assign(VENUE.brand, ' + JSON.stringify(own) + ');'], order.map(read)).join('\n;\n'), 'js');
    const css = min(read('styles.css'), 'css'), jsName = 'app.' + hash(js) + '.js', cssName = 'app.' + hash(css) + '.css';
    put(jsName, js); put(cssName, css);
    fs.readdirSync(path.join(ROOT, 'fonts')).forEach(f => copy('fonts/' + f)); // вместе с лицензией шрифта

    /* ---------- страница ---------- */
    const title = 'Обучение сотрудников. ' + name, base = links.site ? links.site + '/' + folder + '/' : '';
    const write = og => {
      let h = read('index.html').replace(/<link rel="canonical"[\s\S]*?<meta name="twitter:card"[^>]*>\s*/, '').replace(/<!--[\s\S]*?-->\s*/g, '').replace(/<script src=[^>]*><\/script>\s*/g, '').replace(/<link rel="icon"[^>]*svg[^>]*>\s*/, '');
      const sub = (a, b) => { if (!h.includes(a)) throw new Error('в index.html нет ' + a); h = h.replace(a, () => b); };
      sub('<title>Обучение сотрудников кофейни</title>', '<title>' + html(title) + '</title>');
      sub('<meta name="robots" content="noindex">', '<meta name="robots" content="noindex, nofollow, noarchive">\n<meta name="referrer" content="no-referrer">\n<meta property="og:type" content="website">\n<meta property="og:locale" content="ru_RU">\n' + (base ? '<meta property="og:url" content="' + base + '">\n' : '') +
        '<meta property="og:title" content="' + html(title) + '">\n<meta property="og:description" content="Уроки, техкарты, проверка наставником и экзамен. Демо от aver.">\n<meta property="og:image" content="' + base + og + '">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">');
      sub('href="styles.css"', 'href="' + cssName + '"'); sub('content="#0E3F3D"', 'content="' + main + '"');
      sub('</body>', '<script src="' + jsName + '"></script>\n</body>');
      put('index.html', h);
    };
    write('og.jpg');

    /* ---------- превью и значки рисует сама собранная страница ---------- */
    const bad = [], c = await browser.newContext({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' }), p = await c.newPage();
    p.on('pageerror', e => bad.push(e.message));
    await p.goto(pathToFileURL(path.join(TMP, 'index.html')).href); await p.waitForFunction(() => window.App && document.querySelector('.roles'), null, { timeout: 10000 }).catch(() => { throw new Error('собранная страница не открылась: ' + bad.join('; ')); });
    const shade = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--brand').trim());
    if (shade.toLowerCase() !== main.toLowerCase()) console.log('Цвет в приложении: ' + shade.toUpperCase() + ' вместо ' + main);
    await p.evaluate(async name => {
      const d = VENUE.drinks.list, pick = [0, 1, 4, 3].map(i => d[i % d.length]);
      document.body.className = ''; document.body.innerHTML = '<div style="width:1200px;height:630px;background:var(--brand);color:var(--on-brand);display:grid;grid-template-columns:600px 600px;overflow:hidden"><div style="padding:56px 40px 52px 60px;display:flex;flex-direction:column;min-width:0"><span id="l" style="display:block;width:96px;height:96px"></span><h1 style="font-size:68px;line-height:1.08;margin-top:26px;max-height:300px"></h1><p style="font-size:28px;margin-top:20px;color:var(--on-brand-2)">Обучение новых сотрудников: уроки, техкарты и экзамен</p><p style="font-size:23px;margin-top:auto">Демо-версия от aver.</p></div><div style="display:grid;grid-template-columns:300px 300px">' + pick.map(x => '<canvas style="display:block;width:300px;height:315px;background:' + x.scene.color + '"></canvas>').join('') + '</div></div>';
      document.getElementById('l').innerHTML = App.logo(); document.querySelector('#l .logo').style.cssText = 'width:96px;height:96px';
      const h = document.querySelector('h1'); h.textContent = name; let s = 68; while ((h.scrollHeight > 235 || h.scrollWidth > h.clientWidth) && s > 30) h.style.fontSize = (s -= 2) + 'px';
      document.querySelectorAll('canvas').forEach((x, i) => drinkStill(x, pick[i], 300, 315)); await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
    }, name);
    await p.waitForTimeout(250); const og = await p.screenshot({ type: 'jpeg', quality: 86 }); put('og.jpg', og);
    write('og.jpg?' + hash(og)); // новая картинка: мессенджер не возьмёт старую из памяти
    for (const [f, size, k] of [['icon-32', 32, 0.78], ['icon-180', 180, 0.66], ['icon-192', 192, 0.66], ['icon-512', 512, 0.66], ['icon-mask', 512, 0.5]]) {
      await p.setViewportSize({ width: size, height: size });
      await p.evaluate(async ([s, k]) => { document.body.innerHTML = '<div style="width:' + s + 'px;height:' + s + 'px;background:var(--brand);color:var(--on-brand);display:grid;place-items:center;overflow:hidden">' + App.logo() + '</div>'; document.querySelector('.logo').style.cssText = 'width:' + s * k + 'px;height:' + s * k + 'px'; document.documentElement.style.overflow = 'hidden'; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); }, [size, k]);
      put('icons/' + f + '.png', await p.screenshot());
    }
    if (bad.length) throw new Error('ошибки в собранной странице: ' + bad.join('; '));

    const man = JSON.parse(read('manifest.webmanifest')); man.name = title; man.short_name = name; man.theme_color = main; man.start_url = './'; put('manifest.webmanifest', JSON.stringify(man));
    const files = ['./', 'index.html', jsName, cssName, 'manifest.webmanifest', 'fonts/geologica-cyrillic-wght-normal.woff2', 'fonts/geologica-latin-wght-normal.woff2', 'icons/icon-32.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'].concat(logo ? ['logo.png'] : []);
    const all = hash(files.slice(1).map(f => hash(fs.readFileSync(path.join(TMP, f)))).join());
    put('sw.js', min('self.BUILD = ' + JSON.stringify({ version: all, files }) + ';\n' + read('sw.js'), 'js'));
  } catch (e) { fs.rmSync(TMP, { recursive: true, force: true }); await browser.close(); stop(e.message); }
  await browser.close();

  /* ---------- на место: сначала адрес в список, потом папка ---------- */
  links.venues[slug] = { folder, name, color: main, logo: logoFile ? path.basename(logoFile) : '', built: new Date().toISOString().slice(0, 10) };
  fs.writeFileSync(LINKS, JSON.stringify(links, null, 2) + '\n');
  fs.rmSync(OUT, { recursive: true, force: true }); fs.renameSync(TMP, OUT);
  for (const f of ['index.html', '404.html', '.htaccess']) fs.copyFileSync(path.join(__dirname, 'site', f === '.htaccess' ? 'htaccess' : f), path.join(DIST, f));

  console.log((old ? 'Обновлено, адрес прежний: ' : 'Собрано: ') + 'dist/' + folder + '/');
  if (links.site) console.log('Ссылка после загрузки: ' + links.site + '/' + folder + '/');
  else warn('адрес сайта не задан, поэтому картинка превью в мессенджерах может не показаться. Добавь --site=https://адрес, он запомнится.');
})();
