/* Каркас: адреса экранов, меню, цвет кофейни, посуда, общие кусочки разметки.
   Экраны лежат в screens-learner.js, screens-test.js и screens-lead.js. */
(function () {
  'use strict';
  var V = window.VENUE, S = window.Store, L = window.Logic, root = document.documentElement;
  var main = document.getElementById('main'), nav = document.getElementById('nav');
  var routes = [], stack = [], scrolls = {}, cleanup = [], route = null, timer = 0;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- цвет: текст на любом фоне читается ---------- */
  var INK = '#24140C', CREAM = '#FBE9CB', AMBER = '#F4A63C', PAGE = '#F4E1C1', SCENE = '#C9702F';
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); }
  function hex(a) { return '#' + a.map(function (v) { return Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0'); }).join(''); }
  function lum(h) { var c = rgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function mix(a, b, t) { var x = rgb(a), y = rgb(b); return hex(x.map(function (v, i) { return v + (y[i] - v) * t; })); }
  function inkOn(bg) { return contrast(INK, bg) >= contrast(CREAM, bg) ? INK : CREAM; }
  function toward(color, goal, bg, min) { for (var t = 0; t <= 1; t += 0.05) { var c = mix(color, goal, t); if (contrast(c, bg) >= min) return c; } return goal; }
  function brand() {
    var b = S.data.brand;
    return { name: b.name || V.brand.name, color: b.color || V.brand.color, logo: b.logo || null };
  }
  function paint(scene) { // цвет кофейни заменяет эспрессо, сцены напитков свои
    var b = brand(), c = b.color, on = inkOn(c), s, v;
    if (lum(c) > 0.86) c = mix(c, '#F3DFB8', 0.5); // чисто белого фона в приложении нет
    if (contrast(on, c) < 4.5) c = toward(c, on === INK ? '#FFF3DC' : '#14100B', on, 4.5);
    s = scene === 'brand' ? c : scene || SCENE;
    v = {
      brand: c, 'on-brand': on, 'on-brand-2': toward(on === CREAM ? '#CFAE86' : '#6B4A35', on, c, 4.5),
      tile: toward(mix(c, on, 0.09), c, on, 4.5), // плитки на цвете кофейни
      edge: contrast(c, scene === 'brand' ? PAGE : s) < 1.7 || contrast(c, PAGE) < 1.7 ? on : c, // светлой кнопке нужен контур
      'nav-on': contrast(AMBER, c) >= 4.5 ? AMBER : on, 'ok-line': contrast(AMBER, c) < 1.7 ? on : 'transparent', 'bad-line': contrast('#A93A26', c) < 1.4 ? on : 'transparent',
      s: s, 's-ink': scene === 'brand' ? on : inkOn(s)
    };
    Object.keys(v).forEach(function (k) { root.style.setProperty('--' + k, v[k]); });
    document.querySelector('meta[name=theme-color]').content = s;
  }
  function logo(cls) {
    var b = brand();
    return '<span class="logo ' + (cls || '') + '">' + (b.logo ? '<img src="' + esc(b.logo) + '" alt="">' : V.brand.logo) + '</span>';
  }

  /* ---------- адреса ---------- */
  function on(pattern, role, view) { routes.push({ re: new RegExp('^' + pattern.replace(/\/:(\w+)\?/g, '(?:/([^/]+))?').replace(/:(\w+)/g, '([^/]+)') + '/?$'), role: role, view: view }); }
  function here() { return location.hash.replace(/^#/, '') || '/'; }
  function go(to, replace) { if (here() === to) return render(); if (replace) location.replace('#' + to); else location.hash = to; }
  function back(parent) { // на шаг назад, если пришли из приложения, иначе к родителю
    if (stack.length > 1) history.back(); else go(parent, true);
  }
  function homeOf(role) { return role === 'lead' ? '/team' : '/learn'; }
  function before() { return stack.length > 1 ? stack[stack.length - 2] : ''; }

  var MENU = {
    learner: [['learn', 'Учёба'], ['drinks', 'Напитки'], ['exam', 'Экзамен'], ['me', 'Я']],
    lead: [['team', 'Команда'], ['topics', 'Темы'], ['materials', 'Материалы'], ['venue', 'Кофейня']]
  };
  var OWNER = { lesson: 'learn', quiz: 'learn', review: 'learn', practice: 'learn', read: 'learn', drink: 'drinks', check: 'team' };
  function menu() {
    var items = MENU[S.data.role], p = here().split('/')[1], cur = OWNER[p] || p, wait;
    nav.hidden = !items; document.body.classList.toggle('with-nav', !!items);
    if (!items) return;
    wait = S.data.role === 'lead' ? L.team().reduce(function (n, m) { return n + Object.keys(m.p.practice).filter(function (k) { return m.p.practice[k].status === 'ready'; }).length; }, 0) : 0;
    var name = brand().name;
    nav.innerHTML = '<a class="nav-brand' + (name.length > 18 ? ' long' : '') + '" href="#' + homeOf(S.data.role) + '">' + ((brand().logo || V.brand.customLogo) ? logo() : '') + '<span>' + esc(name) + '</span></a>' + items.map(function (i) {
      var n = i[0] === 'team' && wait && cur !== 'team' ? '<em>' + wait + '<span class="sr"> ждут проверки</span></em>' : '';
      return '<a class="nav-item" href="#/' + i[0] + '"' + (cur === i[0] ? ' aria-current="page"' : '') + '><span>' + i[1] + '</span>' + n + '</a>';
    }).join('') + '<p class="nav-note">' + (S.data.role === 'lead' ? L.plural(L.team().length, 'сотрудник', 'сотрудника', 'сотрудников') : L.doneCount(S.data.me) + ' из ' + L.steps.length + ' шагов') + '</p>';
  }

  function render(keep) {
    var path = here(), role = S.data.role, hit = null, r, i, y = window.scrollY, fid = document.activeElement && document.activeElement.id, h;
    cleanup.splice(0).forEach(function (f) { f(); }); clearInterval(timer);
    if (!role && path !== '/start') return go('/start', true);
    r = S.data.me.exam.run; // время экзамена могло выйти, пока приложение было закрыто
    if (r && Date.now() >= r.end) { L.examFinish(S.data.me); S.save(); if (role === 'learner' && path.indexOf('/exam') === 0) return go('/exam/result/' + S.data.me.exam.attempts.length, true); }
    try { decodeURIComponent(path); } catch (e) { return go(homeOf(role), true); }
    for (i = 0; i < routes.length && !hit; i++) { r = routes[i]; if (r.re.test(path)) hit = { r: r, a: r.re.exec(path).slice(1).map(function (x) { return x ? decodeURIComponent(x) : undefined; }) }; }
    if (!hit || (hit.r.role && hit.r.role !== role)) return go(role ? homeOf(role) : '/start', true);
    route = path; menu();
    main.className = ''; r = hit.r.view.apply(null, hit.a);
    if (r === false) return; // экран сам перешёл дальше
    paint(r.scene); document.body.classList.toggle('dark', !!r.dark);
    main.innerHTML = r.html + (S.works ? '' : '<p class="note warn">Браузер не даёт сохранять данные. Пока вкладка открыта, всё работает, но после закрытия прогресс пропадёт.</p>');
    main.className = (r.cls || '') + (keep === true ? '' : ' arrive');
    document.title = (r.title ? r.title + '. ' : '') + brand().name;
    if (r.after) r.after(main);
    if (keep === true) { window.scrollTo(0, y); h = fid && document.getElementById(fid); if (h) h.focus({ preventScroll: true }); }
    else { window.scrollTo(0, scrolls[path] && stack.back ? scrolls[path] : 0); h = main.querySelector('h1'); if (h && started) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
    started = true;
  }
  var started = false;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('scroll', function () { if (route) scrolls[route] = window.scrollY; }, { passive: true });
  window.addEventListener('hashchange', function () {
    var p = here();
    stack.back = stack.length > 1 && stack[stack.length - 2] === p;
    if (stack.back) stack.pop(); else if (pending) stack[Math.max(0, stack.length - 1)] = p; else stack.push(p);
    pending = false; render();
  });
  var pending = false, replace0 = go;
  go = function (to, rep) { if (rep && here() !== to) pending = true; replace0(to, rep); };

  /* ---------- общая разметка ---------- */
  // размеры готовых картинок из папки art, их рисует tools/art.js
  var ART = { cappuccino: [765, 760], latte: [656, 901], americano: [790, 899], ice: [433, 901], matcha: [600, 641], jug: [653, 640], head: [868, 419], bowl: [502, 519], glass: [411, 701], whisk: [226, 560] };
  function img(id) { return '<img class="a-' + id + '" src="art/' + id + '.webp" width="' + ART[id][0] + '" height="' + ART[id][1] + '" alt="">'; }
  function set(ids) { return '<div class="set ' + (ids.length === 1 ? 'one' : ids.length === 4 ? 'four' : 'five') + '" aria-hidden="true">' + ids.map(img).join('') + '</div>'; }
  var FOUR = ['americano', 'latte', 'ice', 'cappuccino'], FIVE = ['americano', 'latte', 'ice', 'matcha', 'cappuccino'];
  function h1(text, extra) { var n = text.length, w = Math.max.apply(null, text.split(/[\s-]/).map(function (x) { return x.length; })); return '<h1' + (n > 34 || w > 14 ? ' class="longer"' : n > 22 || w > 11 ? ' class="long"' : '') + '>' + esc(text) + (extra || '') + '</h1>'; }
  function backTo(parent, label) { return '<button type="button" class="link" data-back="' + parent + '">' + (label || 'Назад') + '</button>'; }
  function kick(text, parent, label, extra) { return '<div class="kick"><p>' + esc(text) + '</p>' + (extra || '') + (parent ? backTo(parent, label) : '') + '</div>'; }
  function venue() { return '<p class="venue">' + ((brand().logo || V.brand.customLogo) ? logo() : '') + '<span>' + esc(brand().name) + '</span></p>'; }
  function top(title, text, o) { // тёмный верх обычной страницы
    o = o || {}; return '<header class="top' + (o.lap ? ' lap' : '') + '">' + (o.kick || venue()) + h1(title, o.extra) + (text ? '<p>' + text + '</p>' : '') + '</header>';
  }
  function split(o) { // разворот: слева предмет на своём цвете, справа страница
    return '<div class="split ' + (o.cls || '') + '"><div class="split-l">' + (o.kick || '') + h1(o.title) + '<div class="pic" aria-hidden="true">' + o.pic.map(img).join('') + '</div><div class="counter"></div></div><div class="split-r">' + o.html + '</div></div>';
  }
  var DAYS = ['#24140C', '#E3A046', '#7F9B4A', '#8E3B28', '#0E4A47'];
  function marks(p) { // 14 делений цветами дней
    return '<span class="marks" role="img" aria-label="Пройдено ' + L.doneCount(p) + ' из ' + L.steps.length + '">' + L.steps.map(function (s) { return '<i' + (L.done(p, s) ? ' class="on"' : '') + ' style="--d:' + DAYS[s.day - 1] + '"></i>'; }).join('') + '</span>';
  }
  function dayTitle(n) { return L.inDay(n).some(function (s) { return s.type === 'exam'; }) ? 'Экзамен' : L.days[n - 1].title; }
  function refHref(ref) {
    var a = ref.split(':');
    if (S.data.role === 'lead') return a[0] === 'step' ? '/materials/drink/' + a[1] + '/how/' + a[2] : a[0] === 'card' ? '/materials/drink/' + a[1] + '/card' : '/materials/lesson/' + a[1] + '/' + a[2];
    return a[0] === 'step' ? '/drink/' + a[1] + '/how/' + a[2] : a[0] === 'card' ? '/drink/' + a[1] + '/card' : '/read/' + a[1] + '/' + a[2];
  }
  function foot() { return '<p class="foot">В демо данные хранятся на этом устройстве и никуда не отправляются. <a href="' + V.brand.demoUrl + '" target="_blank" rel="noopener">' + V.brand.demo + '</a></p>'; }
  function ago(ts) { if (!ts) return 'ещё не заходил'; var n = L.today() - L.dayOf(ts); return n <= 0 ? 'сегодня' : n === 1 ? 'вчера' : L.plural(n, 'день', 'дня', 'дней') + ' назад'; }
  function ask(o) { // окно с вопросом: { title, text, yes, no }, ответ в then
    return new Promise(function (ok) {
      var d = document.createElement('dialog'), done = false;
      d.className = 'ask'; d.innerHTML = '<h2>' + esc(o.title) + '</h2><p>' + esc(o.text) + '</p><div class="row"><button type="button" class="btn" value="">' + esc(o.no) + '</button><button type="button" class="btn ' + (o.danger ? 'danger' : 'main') + '" value="1">' + esc(o.yes) + '</button></div>';
      function end(v) { if (done) return; done = true; d.close(); d.remove(); ok(v); }
      d.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) end(!!b.value); });
      d.addEventListener('cancel', function (e) { e.preventDefault(); end(null); });
      document.body.appendChild(d); d.showModal(); cleanup.push(function () { end(null); });
    });
  }

  var acts = {};
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-back]'), a;
    if (b) return back(b.getAttribute('data-back'));
    a = e.target.closest('[data-act]');
    if (a && !a.disabled && acts[a.getAttribute('data-act')]) acts[a.getAttribute('data-act')](a, e);
  });
  function setRole(role) { S.data.role = role; S.save(); stack.length = 0; go(homeOf(role)); }

  window.App = {
    on: on, go: function (a, b) { go(a, b); }, render: render, acts: acts, esc: esc, foot: foot, ago: ago, ask: ask, logo: logo, brand: brand, paint: paint, menu: menu,
    img: img, set: set, FOUR: FOUR, FIVE: FIVE, h1: h1, kick: kick, backTo: backTo, venue: venue, top: top, split: split, marks: marks, DAYS: DAYS, dayTitle: dayTitle,
    refHref: refHref, inkOn: inkOn, contrast: contrast, before: before, setRole: setRole, homeOf: homeOf, onLeave: function (f) { cleanup.push(f); },
    every: function (ms, f) { clearInterval(timer); timer = setInterval(f, ms); }, stack: stack,
    start: function () {
      S.onChange(function () { render(true); });
      if (!location.hash) { try { history.replaceState(null, '', '#' + (S.data.role ? homeOf(S.data.role) : '/start')); } catch (e) { pending = true; location.replace('#/start'); } }
      stack.push(here()); render();
      // установка на телефон: только по https, на file:// service worker не нужен
      if (window.isSecureContext && /^https?:$/.test(location.protocol) && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js?venue=' + encodeURIComponent(V.id)).catch(function () {});
    }
  };
})();
