/* Каркас: адреса экранов, меню, цвет кофейни, тема, общие кусочки разметки.
   Экраны лежат в screens-learner.js, screens-test.js и screens-lead.js. */
(function () {
  'use strict';
  var V = window.VENUE, S = window.Store, L = window.Logic, root = document.documentElement;
  var main = document.getElementById('main'), nav = document.getElementById('nav');
  var routes = [], stack = [], scrolls = {}, cleanup = [], route = null, timer = 0;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- цвет: текст на любом фоне читается ---------- */
  var INK = '#1F1A14', CREAM = '#F0DDBD', AMBER = '#F6B765';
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
  function dark() { var t = S.data.theme; return t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches); }
  function paint() {
    var b = brand(), d = dark(), bg = d ? '#0B2523' : CREAM, card = d ? '#12322F' : '#F8EBD3', c = b.color, on = inkOn(c), v;
    if (lum(c) > 0.86) c = mix(c, '#F3DFB8', 0.5); // чисто белого фона в приложении нет
    if (contrast(on, c) < 4.5) { c = toward(c, on === INK ? '#FFF3DC' : '#14100B', on, 4.5); }
    if (d && contrast(c, bg) < 1.25) c = mix(c, CREAM, 0.1);
    if (contrast(on, c) < 4.5) on = inkOn(c);
    v = {
      bg: bg, card: card, ink: d ? CREAM : INK, muted: d ? '#A9C9C2' : '#665642', line: d ? '#2C504B' : '#D9BF93',
      brand: c, 'on-brand': on, 'on-brand-2': toward(on === CREAM ? '#A9C9C2' : '#665642', on, c, 4.5),
      // ссылки и отметки цветом кофейни прямо на фоне
      mark: toward(c, d ? '#FFF3DC' : '#14100B', card, 4.5), amber: AMBER, 'on-amber': INK,
      // главная кнопка на фоне кофейни: янтарная, а если фон сам светлый, тёмная
      act: contrast(AMBER, c) >= 1.7 ? AMBER : INK, 'on-act': contrast(AMBER, c) >= 1.7 ? INK : CREAM,
      ok: d ? '#1D6A62' : '#0E3F3D', bad: '#B4432F', 'bad-text': d ? '#F2A18F' : '#9A3322', 'ok-text': d ? '#8FD0C3' : '#0E3F3D'
    };
    Object.keys(v).forEach(function (k) { root.style.setProperty('--' + k, v[k]); });
    root.setAttribute('data-theme', d ? 'dark' : 'light'); root.style.colorScheme = d ? 'dark' : 'light';
    document.querySelector('meta[name=theme-color]').content = c;
  }
  function logo(cls) {
    var b = brand();
    return '<span class="logo ' + (cls || '') + '">' + (b.logo ? '<img src="' + esc(b.logo) + '" alt="">' : V.brand.logo) + '</span>';
  }

  /* ---------- адреса ---------- */
  function on(pattern, role, view) { routes.push({ re: new RegExp('^' + pattern.replace(/:(\w+)\?/g, '?([^/]*)').replace(/:(\w+)/g, '([^/]+)') + '/?$'), role: role, view: view }); }
  function here() { return location.hash.replace(/^#/, '') || '/'; }
  function go(to, replace) { if (here() === to) return render(); if (replace) location.replace('#' + to); else location.hash = to; }
  function back(parent) { // на шаг назад, если пришли из приложения, иначе к родителю
    if (stack.length > 1) history.back(); else go(parent, true);
  }
  function homeOf(role) { return role === 'lead' ? '/team' : '/learn'; }
  function before() { return stack.length > 1 ? stack[stack.length - 2] : ''; }

  var ICONS = { // свои знаки для меню, заливка одним цветом
    learn: '<path d="M4 5h7v4H4zM8 11h7v4H8zM12 17h8v4h-8z"/>',
    drinks: '<path d="M4 8h13l-1.4 9a3 3 0 0 1-3 2.6H8.4a3 3 0 0 1-3-2.6z"/><path d="M17 10h1.2a2.6 2.6 0 0 1 0 5.2H16.6" fill="none" stroke="currentColor" stroke-width="1.8"/>',
    exam: '<path d="M5 3h14v18H5zM8 7v2h8V7zm0 4v2h8v-2zm0 4v2h5v-2z" fill-rule="evenodd"/>',
    me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3.4-7 8-7s8 2 8 7z"/>',
    team: '<circle cx="8.5" cy="8.5" r="3.5"/><path d="M2 20c0-4.6 2.6-6.4 6.5-6.4S15 15.4 15 20z"/><circle cx="17" cy="9.5" r="2.7"/><path d="M16.6 14c3.4 0 5.4 1.6 5.4 5.4h-5.2c0-2.2-.6-4-1.8-5.2z"/>',
    topics: '<path d="M4 12h4v8H4zM10 4h4v16h-4zM16 8h4v12h-4z"/>',
    materials: '<path d="M4 4h16v4H4zM4 10h16v4H4zM4 16h10v4H4z"/>',
    venue: '<path d="M4 4h16l1.5 6H2.500zM4 12h16v8h-5v-5h-4v5H4z"/>'
  };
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
    nav.innerHTML = '<a class="nav-brand" href="#' + homeOf(S.data.role) + '">' + logo() + '<span>' + esc(brand().name) + '</span></a>' + items.map(function (i) {
      var n = i[0] === 'team' && wait ? '<em>' + wait + '<span class="sr"> ждут проверки</span></em>' : '';
      return '<a class="nav-item" href="#/' + i[0] + '"' + (cur === i[0] ? ' aria-current="page"' : '') + '><svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">' + ICONS[i[0]] + '</svg><span>' + i[1] + '</span>' + n + '</a>';
    }).join('');
  }

  function render(keep) {
    var path = here(), role = S.data.role, hit = null, r, i, y = window.scrollY, fid = document.activeElement && document.activeElement.id, h;
    cleanup.splice(0).forEach(function (f) { f(); }); clearInterval(timer);
    if (!role && path !== '/start') return go('/start', true);
    r = S.data.me.exam.run; // время экзамена могло выйти, пока приложение было закрыто
    if (r && Date.now() >= r.end) { L.examFinish(S.data.me); S.save(); if (role === 'learner' && path.indexOf('/exam') === 0) return go('/exam/result/' + S.data.me.exam.attempts.length, true); }
    for (i = 0; i < routes.length && !hit; i++) { r = routes[i]; if (r.re.test(path)) hit = { r: r, a: r.re.exec(path).slice(1).map(function (x) { return x ? decodeURIComponent(x) : undefined; }) }; }
    if (!hit || (hit.r.role && hit.r.role !== role)) return go(role ? homeOf(role) : '/start', true);
    route = path; paint(); menu();
    main.className = ''; r = hit.r.view.apply(null, hit.a);
    if (r === false) return; // экран сам перешёл дальше
    main.innerHTML = r.html + (S.works ? '' : '<p class="note warn">Браузер не даёт сохранять данные. Пока вкладка открыта, всё работает, но после закрытия прогресс пропадёт.</p>');
    main.className = r.cls || '';
    document.title = (r.title ? r.title + '. ' : '') + brand().name;
    if (r.after) r.after(main);
    main.querySelectorAll('canvas[data-still]').forEach(still);
    if (keep === true) { window.scrollTo(0, y); h = fid && document.getElementById(fid); if (h) h.focus({ preventScroll: true }); }
    else { window.scrollTo(0, scrolls[path] && stack.back ? scrolls[path] : 0); h = main.querySelector('h1'); if (h && started) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
    started = true;
  }
  var started = false;
  function still(c) { // готовый напиток на карточке
    var d = L.drinks[c.getAttribute('data-still')], w = c.parentNode.clientWidth, h = c.parentNode.clientHeight, z = c.getAttribute('data-zoom');
    if (d && w && h) window.drinkStill(c, d, w, h, { zoom: z ? +z : 1, y: +(c.getAttribute('data-y') || 0) });
  }
  var resizeT = 0;
  window.addEventListener('resize', function () { clearTimeout(resizeT); resizeT = setTimeout(function () { main.querySelectorAll('canvas[data-still]').forEach(still); }, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (started) main.querySelectorAll('canvas[data-still]').forEach(still); });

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
  function bar(text, parent, label, extra) { // узкая шапка вложенного экрана
    return '<header class="bar"><button type="button" class="bar-back" data-back="' + parent + '"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M12.500 4L6.500 10l6 6" fill="none" stroke="currentColor" stroke-width="2.200"/></svg><span>' + (label || 'Назад') + '</span></button><p>' + esc(text) + '</p>' + (extra || '') + '</header>';
  }
  function hero(title, inner) { // верхний блок основного экрана
    return '<header class="hero"><div class="wrap"><p class="venue">' + logo() + '<span>' + esc(brand().name) + '</span></p><h1>' + esc(title) + '</h1>' + (inner || '') + '</div></header>';
  }
  function strip(p) { // вся программа: отрезок на каждый шаг, дни разделены промежутком
    var nx = L.next(p);
    return '<div class="strip" role="img" aria-label="Пройдено ' + L.doneCount(p) + ' из ' + L.steps.length + '">' + L.days.map(function (d, n) {
      return '<span style="flex:' + d.steps.length + '">' + L.inDay(n + 1).map(function (s) { return '<i class="' + (L.done(p, s) ? 'on' : nx && nx.id === s.id ? 'now' : '') + '"></i>'; }).join('') + '</span>';
    }).join('') + '</div>';
  }
  function stripText(p) { return '<p class="strip-text"><b>' + L.percent(p) + '%</b> Пройдено ' + L.plural(L.doneCount(p), 'шаг', 'шага', 'шагов') + ' из ' + L.steps.length + '</p>'; }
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
      d.className = 'ask'; d.innerHTML = '<h2>' + esc(o.title) + '</h2><p>' + esc(o.text) + '</p><div class="row"><button type="button" class="btn" value="">' + esc(o.no) + '</button><button type="button" class="btn ' + (o.danger ? 'danger' : 'amber') + '" value="1">' + esc(o.yes) + '</button></div>';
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
    on: on, go: function (a, b) { go(a, b); }, render: render, acts: acts, esc: esc, bar: bar, hero: hero, strip: strip, foot: foot, ago: ago, ask: ask, logo: logo, brand: brand, paint: paint, menu: menu, stripText: stripText, stills: function (el) { el.querySelectorAll('canvas[data-still]').forEach(still); },
    refHref: refHref, inkOn: inkOn, contrast: contrast, before: before, setRole: setRole, homeOf: homeOf, onLeave: function (f) { cleanup.push(f); },
    every: function (ms, f) { clearInterval(timer); timer = setInterval(f, ms); }, stack: stack,
    start: function () {
      S.onChange(function () { render(true); });
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (S.data.theme === 'auto') paint(); });
      if (!location.hash) { try { history.replaceState(null, '', '#' + (S.data.role ? homeOf(S.data.role) : '/start')); } catch (e) { pending = true; location.replace('#/start'); } }
      stack.push(here()); render();
      // установка на телефон: только по https, на file:// service worker не нужен
      if (location.protocol === 'https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js?venue=' + encodeURIComponent(V.id)).catch(function () {});
    }
  };
})();
