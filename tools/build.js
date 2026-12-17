/* Готовое демо для одного заведения.
   node tools/build.js zerno "Кофейня Зерно" "#5B2333" логотип.png --site=https://demo.example.ru
   Цвет, логотип и --site необязательны. --site запоминается: нужен для картинки превью в мессенджерах.
   Один раз перед первым запуском: npm install. Нужен установленный Chrome или Edge. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { pathToFileURL } = require('url'), { cover } = require('./cover.js');
const ROOT = path.join(__dirname, '..'), DIST = path.join(ROOT, 'dist'), LINKS = path.join(ROOT, 'links.local.json');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const html = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function stop(text) { console.error('Ошибка: ' + text); process.exit(1); }
function warn(text) { console.log('Внимание: ' + text); }

/* ---------- что просят собрать ---------- */
const flags = process.argv.slice(2).filter(a => a.startsWith('--')), args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const slug = args[0], name = (args[1] || '').trim(), rest = args.slice(2).filter(Boolean);
if (!slug || !name) stop('нужны имя папки и название.\nПример: node tools/build.js zerno "Кофейня Зерно" "#5B2333" логотип.png');
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) stop('имя папки пишется строчными латинскими буквами, цифрами и дефисом: ' + slug);
const venue = fs.existsSync(path.join(ROOT, 'venues', slug)) ? slug : 'demo';
require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'validate.js'), venue], { stdio: 'inherit' });
let color = null, logoFile = null, site;
rest.forEach(a => { // цвет можно пропустить и сразу дать логотип
  if (/^#?[0-9a-f]{6}$/i.test(a) && !fs.existsSync(a)) color = '#' + a.replace('#', '').toUpperCase();
  else if (a.startsWith('#')) stop('цвет нужен в виде #5B2333, получено ' + a);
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
if (!links || !links.venues || typeof links.venues !== 'object' || Array.isArray(links.venues) ||
    typeof links.site !== 'string' || (links.site && !/^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[\w./-]*)?$/i.test(links.site))) stop('Неверная структура links.local.json');
if (site !== undefined) links.site = site;
const old = Object.prototype.hasOwnProperty.call(links.venues, slug) ? links.venues[slug] : null;
const ABC = 'abcdefghijklmnopqrstuvwxyz0123456789';
const folder = old ? old.folder : slug + '-' + Array.from({ length: 10 }, () => ABC[crypto.randomInt(ABC.length)]).join('');
if (!new RegExp('^' + slug + '-[a-z0-9]{10}$').test(folder)) stop('в links.local.json неверный адрес для ' + slug);
if (old && old.logo && !logoFile) warn('в прошлый раз был логотип ' + old.logo + ', сейчас он не указан и пропадёт.');
if (old && old.color && !color && old.color !== '#24140C') warn('в прошлый раз был цвет ' + old.color + ', сейчас он не указан, будет обычный.');
const OUT = path.join(DIST, folder), TMP = path.join(DIST, '.new-' + slug);

/* ---------- цвет ---------- */
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

(async () => {
  let esbuild, chromium;
  try { esbuild = require('esbuild'); chromium = require('playwright-core').chromium; } catch (e) { stop('не установлены инструменты сборки. Выполни один раз: npm install'); }
  const box = { VENUE: {} }; new Function('VENUE', read('venues/' + venue + '/brand.js'))(box.VENUE);
  const main = color || box.VENUE.brand.color, best = Math.max(contrast('#24140C', main), contrast('#FBE9CB', main));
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
    const own = { name, color: main, customLogo: !!logo }; if (logo) own.logo = '<img src="logo.png?' + hash(logo) + '" alt="">';
    const js = min(['window.VENUE = { id: ' + JSON.stringify(folder) + ' };'].concat(['brand', 'drinks', 'lessons', 'questions', 'course', 'team'].map(f => read('venues/' + venue + '/' + f + '.js')),
      ['Object.assign(VENUE.brand, ' + JSON.stringify(own) + ');'], order.map(read)).join('\n;\n'), 'js');
    const css = min(read('styles.css'), 'css'), jsName = 'app.' + hash(js) + '.js', cssName = 'app.' + hash(css) + '.css';
    put(jsName, js); put(cssName, css);
    fs.readdirSync(path.join(ROOT, 'fonts')).forEach(f => copy('fonts/' + f)); // вместе с лицензиями шрифтов
    const art = fs.readdirSync(path.join(ROOT, 'art')).map(f => 'art/' + f); art.forEach(copy);

    /* ---------- страница ---------- */
    const title = 'Обучение сотрудников. ' + name, base = links.site ? links.site + '/' + folder + '/' : '';
    const write = og => {
      let h = read('index.html').replace(/<link rel="canonical"[\s\S]*?<meta name="twitter:card"[^>]*>\s*/, '').replace(/<!--[\s\S]*?-->\s*/g, '').replace(/<script src=[^>]*><\/script>\s*/g, '').replace(/<link rel="icon"[^>]*svg[^>]*>\s*/, '');
      const sub = (a, b) => { if (!h.includes(a)) throw new Error('в index.html нет ' + a); h = h.replace(a, () => b); };
      sub('<title>Обучение сотрудников кофейни</title>', '<title>' + html(title) + '</title>');
      sub('<meta name="robots" content="noindex">', '<meta name="robots" content="noindex, nofollow, noarchive">\n<meta name="referrer" content="no-referrer">\n<meta property="og:type" content="website">\n<meta property="og:locale" content="ru_RU">\n' + (base ? '<meta property="og:url" content="' + base + '">\n' : '') +
        '<meta property="og:title" content="' + html(title) + '">\n<meta property="og:description" content="Уроки, техкарты, проверка наставником и экзамен. Демо от aver.">\n<meta property="og:image" content="' + base + og + '">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">');
      sub('href="styles.css"', 'href="' + cssName + '"');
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
    const og = await cover(p, name, put);
    write('og.jpg?' + hash(og)); // новая картинка: мессенджер не возьмёт старую из памяти
    if (bad.length) throw new Error('ошибки в собранной странице: ' + bad.join('; '));

    const man = JSON.parse(read('manifest.webmanifest')); man.name = title; man.short_name = name; man.start_url = './'; put('manifest.webmanifest', JSON.stringify(man));
    const files = ['./', 'index.html', jsName, cssName, 'manifest.webmanifest', 'fonts/golos-cyrillic.woff2', 'fonts/golos-latin.woff2', 'fonts/golos-latin-ext.woff2', 'fonts/yeseva-latin-ext.woff2', 'fonts/yeseva-cyrillic.woff2', 'fonts/yeseva-latin.woff2', 'icons/icon-32.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-mask.png'].concat(art, logo ? ['logo.png'] : []);
    const all = hash(read('sw.js') + files.slice(1).map(f => hash(fs.readFileSync(path.join(TMP, f)))).join());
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
