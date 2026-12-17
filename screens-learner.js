/* Экраны сотрудника: старт, учёба, уроки, напитки, практика, «Я». */
(function () {
  'use strict';
  var A = window.App, S = window.Store, L = window.Logic, V = window.VENUE, esc = A.esc, acts = A.acts;
  var WARM = '#C9702F', TEAL = '#0E4A47';
  function me() { return S.data.me; }
  function wide() { return window.matchMedia('(min-width: 900px)').matches; }

  /* ---------- первый запуск ---------- */
  A.on('/', null, function () { A.go(S.data.role ? A.homeOf(S.data.role) : '/start', true); return false; });
  A.on('/start', null, function () {
    return { title: 'Выбор роли', cls: 'start', scene: WARM, html: '<section class="next"><div class="next-top">' + A.venue() + '<h1>Обучение новых сотрудников</h1><p class="about">Пять дней: уроки, техкарты, проверка наставником и экзамен.</p>' + A.set(A.FOUR) + '<div class="counter"></div></div>' +
      '<div class="roles"><button type="button" class="role" data-act="role" data-role="learner"><b>Я учусь</b><span>Уроки, напитки и экзамен</span></button>' +
      '<button type="button" class="role alt" data-act="role" data-role="lead"><b>Я руководитель</b><span>Команда, проверка и оформление</span></button></div>' +
      '<p class="small">Вход не нужен, роль можно поменять в любой момент.</p></section>' };
  });
  acts.role = function (b) { A.setRole(b.getAttribute('data-role')); };

  /* ---------- учёба ---------- */
  function hrefOf(s) {
    var p = me(), l = p.lessons[s.id] || {}, t = p.tests[s.id];
    if (s.type === 'practice') return '/practice/' + s.id;
    if (s.type === 'review') return '/review/all';
    if (s.type === 'exam') return '/exam';
    if (t && !t.finished) return '/quiz/' + s.id; // продолжить с того же вопроса
    return '/lesson/' + s.id + '/' + (l.done ? 1 : Math.max(1, Math.min(l.at || 1, stages(s.id))));
  }
  function stages(id) { return L.drinks[id] ? 2 : L.lessons[id].screens.length; }
  function about(s) { // одна строка под заголовком сцены
    var p = me(), l = p.lessons[s.id], t = p.tests[s.id], q = p.practice[s.id], n, d = L.drinks[s.id];
    if (s.type === 'practice') return q && q.status === 'ready' ? 'Ждём наставника. Он отметит результат у себя.' : q && q.status === 'repeat' ? 'Наставник отметил, что повторить.' : L.practices[s.id].task + '.';
    if (s.type === 'review') { n = L.allMistakes(p).length; return n ? L.plural(n, 'вопрос', 'вопроса', 'вопросов') + ' с ошибкой.' : 'Ошибок не осталось.'; }
    if (s.type === 'exam') return p.exam.run ? 'Экзамен идёт, время не остановлено.' : L.course.exam.questions + ' вопросов, ' + L.course.exam.minutes + ' минут.';
    if (t && !t.finished && t.i) return 'Ты остановился на проверке: вопрос ' + (t.i + 1) + ' из ' + t.ids.length + '.';
    if (d) return l && l.at > 1 ? 'Дальше техкарта и проверка.' : d.about + '. ' + L.plural(d.steps.length, 'шаг', 'шага', 'шагов') + ' и проверка.';
    return l && l.at > 1 ? 'Ты остановился на экране ' + l.at + ' из ' + stages(s.id) + '.' : L.lessons[s.id].about.replace(/\.$/, '') + '. ' + L.plural(stages(s.id), 'короткий экран', 'коротких экрана', 'коротких экранов') + '.';
  }
  function sceneOf(s) { // что стоит на стойке
    var d = L.drinks[s.id] || (L.practices[s.id] && L.drinks[L.practices[s.id].drink]);
    if (d) return { color: d.scene.color, set: [d.id] };
    return s.type === 'exam' || s.type === 'review' ? { color: TEAL, set: A.FIVE } : { color: WARM, set: A.FOUR };
  }
  function goWord(s) {
    var p = me(), l = p.lessons[s.id], t = p.tests[s.id];
    if (s.type === 'practice') return 'Открыть задание';
    if (s.type === 'review') return 'Повторить ошибки';
    if (s.type === 'exam') return p.exam.run ? 'Продолжить экзамен' : 'К экзамену';
    return (l && l.at > 1) || t ? 'Продолжить урок' : 'Начать урок';
  }
  function stepRow(s, i) {
    var p = me(), done = L.done(p, s), open = L.open(p, s), nx = L.next(p), now = nx && nx.id === s.id, q = p.practice[s.id];
    var word = done ? 'пройдено' : s.type === 'practice' && q ? (q.status === 'ready' ? 'ждёт проверки' : 'повторить') : now ? 'сейчас' : open ? 'открыто' : 'позже';
    var inner = '<span class="num">' + (i + 1) + '</span><span class="grow">' + esc(s.title) + '</span><span class="state">' + word + '</span>';
    return '<li>' + (open ? '<a class="line" href="#' + hrefOf(s) + '">' + inner + '</a>' : '<span class="line off">' + inner + '</span>') + '</li>';
  }
  var TILE = ['jug', 'latte', 'matcha', 'cappuccino', 'americano'], openDay = 0, touched = false;
  function days(p) {
    var cur = L.currentDay(p), big = wide(), b = getComputedStyle(document.documentElement);
    if (!openDay) openDay = cur;
    return '<section class="days' + (touched ? ' tapped' : '') + '" aria-label="Пять дней" style="--cols:' + L.days.map(function (d, i) { return i + 1 === cur ? 'var(--wide)' : 'minmax(0,1fr)'; }).join(' ') + '">' + L.days.map(function (d, i) {
      var n = i + 1, now = n === cur, ok = L.dayDone(p, n), list = L.inDay(n), wait = list.some(function (s) { return L.waiting(p, s); }), open = L.dayOpen(p, n), got = list.filter(function (s) { return L.done(p, s); }).length;
      var st = ok ? 'пройден' : now ? 'сегодня' : wait ? 'ждёт проверки' : open ? 'открыт' : '', c = now ? 'var(--brand)' : A.DAYS[i], ink = now ? 'var(--on-brand)' : A.inkOn(A.DAYS[i]), on = n === openDay && (big || touched);
      return '<div class="day-c' + (now ? ' now' : '') + (n === openDay ? ' open' : '') + '" data-n="' + n + '" style="--c:' + c + ';--c-ink:' + ink + (now ? ';--num:var(--nav-on);--c-2:var(--on-brand-2)' : '') + '">' +
        '<button type="button" class="day-h" id="day' + n + '" data-act="day" data-n="' + n + '" aria-expanded="' + on + '" aria-controls="dayb' + n + '" aria-label="День ' + n + '. ' + esc(A.dayTitle(n)) + (st ? ', ' + st : ', откроется после дня ' + i) + '"><span class="d-num"><span class="d-word">День </span>' + n + '</span><span class="d-sum">' + (now ? (ok ? 'пройден' : got + ' из ' + list.length) : '') + '</span><span class="d-say">День ' + n + (st ? ', ' + st : '') + '</span><span class="d-name">' + esc(A.dayTitle(n)).replace(' и ', ' и&nbsp;') + '</span><span class="d-art" aria-hidden="true">' + A.img(TILE[i]) + '</span></button>' +
        '<div class="day-b" id="dayb' + n + '"><p>День ' + n + (st ? ', ' + st : ', откроется после дня ' + i) + '</p><h2 tabindex="-1">' + esc(A.dayTitle(n)) + '</h2><ol>' + list.map(stepRow).join('') + '</ol></div></div>';
    }).join('') + '</section>';
  }
  acts.day = function (b) {
    var n = +b.getAttribute('data-n'), box = b.closest('.days'), h, same = n === openDay && touched && !wide();
    openDay = n; touched = !same; box.classList.toggle('tapped', touched);
    box.querySelectorAll('.day-c').forEach(function (c) { var on = +c.getAttribute('data-n') === n; c.classList.toggle('open', on); c.querySelector('.day-h').setAttribute('aria-expanded', on && touched); });
    h = box.querySelector('.open .day-b h2');
    if (wide()) h.focus({ preventScroll: true }); // кнопка раскрытого дня скрыта, фокус идёт внутрь
    else if (touched) box.querySelector('.open .day-b').scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  A.on('/learn', 'learner', function () {
    var p = me(), nx = L.next(p), due = L.dueToday(p), all = L.percent(p) === 100, sc = nx && !all ? sceneOf(nx) : { color: TEAL, set: A.FIVE }, title = nx && !all ? nx.title : 'Экзамен сдан', html;
    openDay = 0; touched = false;
    html = '<section class="next"><div class="next-top">' + A.venue() + A.h1(title) + '<p class="about">' + esc(nx && !all ? about(nx) : 'Техкарты остаются под рукой: открывай их на смене.') + '</p>' + A.set(sc.set) + '<div class="counter"></div></div>' +
      '<div class="cta">' + (nx && !all ? '<a class="btn big main" href="#' + hrefOf(nx) + '">' + goWord(nx) + '</a>' : '<a class="btn big main" href="#/drinks">Открыть напитки</a>') + '</div></section>';
    if (due.length) html += '<section class="due"><div class="due-in"><div><h2>Повторение на сегодня</h2><p>' + L.plural(due.length, 'вопрос', 'вопроса', 'вопросов') + '<span class="more">, где была ошибка</span></p></div><a class="btn main" href="#/review">Повторить</a></div></section>';
    html += days(p) + L.steps.filter(function (s) { return L.waiting(p, s); }).map(function (s) { return '<p class="under-days wait"><a class="link" href="#' + hrefOf(s) + '">Ждёт проверки: ' + esc(L.drinks[L.practices[s.id].drink].name.toLowerCase()) + '</a></p>'; }).join('') + '<p class="note under-days">' + (due.length ? 'Вопрос уходит из повторения после трёх верных ответов.' : L.allMistakes(p).length ? 'На сегодня повторять нечего. Вопросы с ошибками вернутся в свой день.' : 'Если ошибёшься в проверке, вопрос вернётся сюда на следующий день.') + '</p>';
    return { title: 'Учёба', cls: 'learn', scene: sc.color, html: html };
  });

  /* ---------- урок ---------- */
  // какая посуда стоит рядом с экраном урока
  var PIC = {
    first: [['head'], ['cappuccino'], ['jug', 'glass'], ['jug'], ['latte'], ['americano']],
    service: [['americano'], ['cappuccino', 'ice'], ['cappuccino', 'latte'], ['latte'], ['americano', 'latte'], ['cappuccino']],
    cash: [['americano'], ['latte'], ['cappuccino'], ['ice'], ['matcha'], ['americano', 'cappuccino']],
    clean: [['jug'], ['head'], ['glass', 'jug'], ['bowl', 'whisk'], ['glass'], ['jug']],
    cases: [['cappuccino'], ['matcha'], ['ice'], ['latte'], ['americano'], ['head']]
  };
  function pic(id, n) { var a = PIC[id] || PIC.clean; return a[(n - 1) % a.length]; }
  function locked(id) { var s = L.steps.filter(function (x) { return x.id === id; })[0]; return !s || (S.data.role === 'learner' && !L.open(me(), s)); }
  function mark(id, n) { var p = me(), l = p.lessons[id] || (p.lessons[id] = { at: 0, fails: 0 }); if (n > l.at) l.at = n; p.seenAt = Date.now(); S.save(); }
  function body(s) { // текст экрана урока
    var h = '<p class="lead">' + esc(s.text) + '</p>';
    if (s.order) h += '<ol class="points">' + s.order.map(function (x, i) { return '<li><span class="num">' + (i + 1) + '</span><span>' + esc(x) + '</span></li>'; }).join('') + '</ol>';
    if (s.list) h += '<ul class="points plain">' + s.list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    return h;
  }
  function pages(n, all) { var h = '', i; for (i = 1; i <= all; i++) h += '<i class="' + (i < n ? 'on' : i === n ? 'now' : '') + '"></i>'; return '<div class="pages" aria-hidden="true">' + h + '</div>'; }
  function lessonView(id, n, preview) {
    var d = L.drinks[id], l = L.lessons[id], total, base = preview ? '/materials/lesson/' + id + '/' : '/lesson/' + id + '/', out = preview ? '/materials' : '/learn', s, quiz;
    if (!d && !l) { A.go(out, true); return false; }
    n = Math.max(1, Math.min(Math.floor(+n) || 1, stages(id))); total = stages(id);
    if (!preview) mark(id, n);
    quiz = preview ? '<a class="btn big main" href="#/materials/questions/' + (d || l).topic + '">Вопросы урока</a>' : '<button type="button" class="btn big main" data-act="startquiz" data-id="' + id + '">Проверить себя</button>';
    if (d && n === 1) return { title: d.name, scene: d.scene.color, html: '<div class="player" id="pl"></div>', after: function () { mountPlayer(id, { endText: 'К техкарте', onEnd: function () { A.go(base + 2); }, back: A.backTo(out, preview ? 'К материалам' : 'Выйти'), links: '<a class="link" href="#' + base + '2">К техкарте</a>' }); } };
    if (d) return { title: d.name, scene: d.scene.color, html: A.split({ kick: A.kick('Запомни техкарту', out, 'Выйти'), title: d.name, pic: [d.id], html: techCard(d) + '<div class="cta">' + quiz + '<a class="btn big" href="#' + base + '1">Посмотреть ещё раз</a></div>' }) };
    s = l.screens[n - 1];
    return { title: l.title, scene: WARM, html: A.split({ cls: 'read', kick: A.kick('Экран ' + n + ' из ' + total, out, 'Выйти'), title: s.title, pic: pic(id, n), html: pages(n, total) + body(s) + '<div class="cta pair">' +
      (n < total ? '<a class="btn big main" href="#' + base + (n + 1) + '">Дальше</a>' : quiz) + (n > 1 ? '<a class="btn big" href="#' + base + (n - 1) + '" data-prev>Назад</a>' : '') + '</div>' }),
      after: function (m) { var b = m.querySelector('[data-prev]'); if (b) b.addEventListener('click', function (e) { if (A.before() === base + (n - 1)) { e.preventDefault(); history.back(); } }); } };
  }
  A.on('/lesson/:id/:n', 'learner', function (id, n) { if (locked(id)) { A.go('/learn', true); return false; } return examNow() ? closedForExam() : lessonView(id, n, false); });
  A.on('/read/:id/:n', 'learner', function (id, n) { // экран урока по ссылке из вопроса
    var l = L.lessons[id]; if (!l) { A.go('/learn', true); return false; }
    if (examNow()) return closedForExam();
    n = Math.max(1, Math.min(Math.floor(+n) || 1, l.screens.length));
    return { title: l.title, scene: WARM, html: A.split({ cls: 'read', kick: A.kick('Экран урока'), title: l.screens[n - 1].title, pic: pic(id, n), html: body(l.screens[n - 1]) + '<div class="cta"><button type="button" class="btn big main" data-back="/learn">' + backLabel() + '</button></div>' }) };
  });
  function backLabel() { var b = A.before(); return b.indexOf('/quiz') === 0 || b.indexOf('/review') === 0 ? 'К вопросу' : b.indexOf('/exam/result') === 0 ? 'К разбору' : b.indexOf('/practice') === 0 ? 'К практике' : 'Назад'; }

  function mountPlayer(id, o) { var p = new window.Player(document.getElementById('pl'), L.drinks[id], o || {}); A.player = p; A.onLeave(function () { p.destroy(); A.player = null; }); }

  /* ---------- техкарта ---------- */
  function techCard(d, extra) {
    var t = d.tech, many = d.sizes.length > 1;
    return '<div class="tech"><div class="mix-top"><h2>Состав</h2>' + (many ? '<div class="sizes" role="group" aria-label="Объём, мл">' + d.sizes.map(function (z) { return '<button type="button" data-act="mix" data-size="' + z + '" aria-pressed="' + (z === d.size) + '">' + z + ' мл</button>'; }).join('') + '</div>' : '<p>' + d.sizes[0] + ' мл</p>') + '</div>' +
      d.sizes.map(function (z) {
        var x = d.recipe[z];
        return '<dl class="mix" data-mix="' + z + '"' + (z === d.size ? '' : ' hidden') + '>' + t.rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + x[r[1]] + '<small>' + r[2] + '</small></dd></div>'; }).join('') +
          '<div class="total"><dt>Итого' + (t.totalNote ? ' ' + t.totalNote : '') + '</dt><dd>' + x.total + '<small>мл</small></dd></div></dl>';
      }).join('') + (extra || '') +
      '<section><h2>Порядок</h2><ol class="steps">' + t.order.map(function (x, i) { return '<li><span class="num">' + (i + 1) + '</span><span>' + esc(x) + '</span></li>'; }).join('') + '</ol></section>' +
      '<section><h2>Частые ошибки</h2><ul class="errors">' + t.errors.map(function (e) { return '<li><b>' + esc(e[0]) + '</b><span>' + esc(e[1]) + '</span></li>'; }).join('') + '</ul></section>' +
      '<section><h2>Что сказать гостю</h2><p class="say">«' + esc(t.say) + '»</p></section>' +
      '<section><dl class="facts2"><div><dt>Температура</dt><dd>' + esc(t.heat) + '</dd></div><div><dt>Посуда</dt><dd>' + esc(t.dish) + '</dd></div></dl></section>' +
      '<section><p class="note">' + V.brand.recipeNote + '</p></section></div>';
  }
  acts.mix = function (b) {
    var box = b.closest('.tech'), z = b.getAttribute('data-size');
    box.querySelectorAll('[data-size]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    box.querySelectorAll('[data-mix]').forEach(function (x) { x.hidden = x.getAttribute('data-mix') !== z; });
  };

  /* ---------- напитки ---------- */
  function bands(href, cls, p) {
    return '<div class="bands ' + cls + '">' + V.drinks.list.map(function (d) {
      var ok = p && p.lessons[d.id] && p.lessons[d.id].done;
      return '<a class="band ' + d.id + '" href="#' + href(d) + '" data-name="' + esc((d.name + ' ' + d.about).toLowerCase()) + '" style="--b:' + d.scene.color + ';--b-ink:' + d.scene.ink + '"><b>' + esc(d.name) + '</b><span>' + d.sizes.join(', ') + ' мл</span>' + (ok ? '<span>Выучено</span>' : '') + A.img(d.id) + '</a>';
    }).join('') + '</div>';
  }
  function examNow() { return S.data.role === 'learner' && me().exam.run; }
  function closedForExam() { return { title: 'Идёт экзамен', scene: TEAL, html: A.split({ title: 'Идёт экзамен', pic: ['cappuccino'], html: '<p class="lead">Техкарты и уроки откроются, когда сдашь работу.</p><div class="cta"><a class="btn big main" href="#/exam/run">Вернуться к экзамену</a></div>' }) }; }
  A.on('/drinks', 'learner', function () {
    if (examNow()) return closedForExam();
    return { title: 'Напитки', cls: 'menu', scene: '#F4E1C1', html: '<header class="menu-head"><h1>Напитки</h1><label class="search"><span class="sr">Найти напиток</span><input id="find" type="search" placeholder="Поиск" autocomplete="off"></label></header>' +
      bands(function (d) { return '/drink/' + d.id + '/card'; }, 'full', me()) + '<div class="empty" id="none" hidden><p>Такого напитка нет в меню.</p><button type="button" class="btn" data-act="clear">Показать все</button></div><p class="note after-bands">' + V.brand.recipeNote + '</p>',
      after: function (m) {
        var f = m.querySelector('#find');
        f.addEventListener('input', function () { var q = f.value.trim().toLowerCase().replace(/ё/g, 'е'), n = 0; m.querySelectorAll('.band').forEach(function (c) { c.hidden = c.getAttribute('data-name').replace(/ё/g, 'е').indexOf(q) < 0; if (!c.hidden) n++; }); m.querySelector('#none').hidden = n > 0; m.querySelector('.bands').hidden = !n; });
      } };
  });
  acts.clear = function () { var f = document.getElementById('find'); f.value = ''; f.dispatchEvent(new Event('input')); f.focus(); };
  function drinkView(id, tab, step, preview) {
    var d = L.drinks[id], base = (preview ? '/materials/drink/' : '/drink/') + id, parent = preview ? '/materials' : '/drinks', how, back, label;
    if (!d || (tab !== 'card' && tab !== 'how')) { A.go(parent, true); return false; }
    if (!preview && examNow()) return closedForExam();
    how = tab === 'how'; label = backLabel(); if (label === 'Назад') label = preview ? 'К материалам' : 'Все напитки';
    back = A.backTo(parent, label);
    return { title: d.name, scene: d.scene.color, html: how ? '<div class="player" id="pl"></div>' :
      A.split({ cls: 'card', kick: '<div class="kick">' + (preview ? '<p>Так видит сотрудник</p>' : '') + back + '</div>', title: d.name, pic: [d.id], html: techCard(d, '<div class="cta"><a class="btn big main" href="#' + base + '/how" data-tab>Смотреть, как готовить</a></div>') }),
      after: function (m) {
        if (how) mountPlayer(id, { step: step ? Math.max(1, Math.min(Math.floor(+step) || 1, d.steps.length)) : 0, back: back, links: '<a class="link" href="#' + base + '/card" data-tab>Техкарта</a>' });
        m.querySelectorAll('[data-tab]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); A.go(a.getAttribute('href').slice(1), true); }); }); // вкладки не копятся в истории
      } };
  }
  A.on('/drink/:id/:tab', 'learner', function (id, tab) { return drinkView(id, tab, 0, false); });
  A.on('/drink/:id/:tab/:step', 'learner', function (id, tab, step) { return drinkView(id, tab, step, false); });

  /* ---------- практика ---------- */
  A.on('/practice/:id', 'learner', function (id) {
    var p = me(), x = L.practices[id], q = p.practice[id], d, h;
    if (!x || locked(id)) { A.go('/learn', true); return false; }
    d = L.drinks[x.drink];
    if (q && q.status === 'passed') h = verdict(true, 'Практика пройдена', 'Наставник отметил все пункты ' + A.ago(q.at) + '.' + (q.comment ? ' Комментарий: ' + q.comment : ''));
    else if (q && q.status === 'ready') h = verdict(true, 'Ждём наставника', 'Позови его к кофемашине. Результат он отметит у себя, в разделе «Команда». Пока ждёшь, проходи следующие уроки.');
    else if (q) h = verdict(false, 'Повтори и покажи ещё раз', q.comment ? 'Комментарий наставника: ' + q.comment : 'Ниже отмечено, что не получилось.');
    else h = '<p class="lead">Готовишь у настоящей кофемашины, наставник стоит рядом. Подсматривать в техкарту до показа можно.</p>';
    h += '<section><h2>Что проверят</h2><ol class="checks">' + x.checks.map(function (c, i) {
      var bad = q && q.status === 'repeat' && !q.marks[i], ok = q && q.marks && q.marks[i];
      return '<li class="' + (bad ? 'bad' : '') + '"><span class="num">' + (i + 1) + '</span><span>' + esc(c.text) + '</span>' + (bad ? '<b>Повторить</b><a class="link" href="#' + A.refHref(c.ref) + '">Посмотреть этот шаг</a>' : ok ? '<em>Получилось</em>' : '') + '</li>';
    }).join('') + '</ol></section><div class="cta pair">';
    if (!q || q.status === 'repeat') h += '<button type="button" class="btn big main" data-act="ready" data-id="' + id + '">Я готов показать</button><a class="btn big" href="#/drink/' + d.id + '/card">Открыть техкарту</a>';
    else h += '<a class="btn big main" href="#/learn">К программе</a>';
    return { title: x.title, scene: d.scene.color, html: A.split({ kick: A.kick('Практика', '/learn', 'К программе'), title: x.task, pic: [d.id], html: h + '</div>' }) };
  });
  acts.ready = function (b) { L.practiceReady(me(), b.getAttribute('data-id')); S.save(); A.render(); };
  function verdict(ok, title, text) { return '<div class="verdict ' + (ok ? 'ok' : 'bad') + '" role="status"><h2>' + esc(title) + '</h2>' + (text ? '<p class="lead">' + esc(text) + '</p>' : '') + '</div>'; }

  /* ---------- я ---------- */
  function progress(p) { return '<div class="prog"><p><span>Пройдено ' + L.plural(L.doneCount(p), 'шаг', 'шага', 'шагов') + ' из ' + L.steps.length + '</span><b>' + L.percent(p) + '%</b></p>' + A.marks(p) + '</div>'; }
  A.on('/me', 'learner', function () {
    var p = me(), bad = L.allMistakes(p).sort(function (a, b) { return p.mistakes[a].due - p.mistakes[b].due; }), nx = L.next(p);
    return { title: 'Я', scene: 'brand', html: A.top(p.name || 'Привет!', L.percent(p) === 100 ? 'Обучение пройдено, экзамен сдан.' : nx ? 'Сейчас день ' + nx.day + ': ' + esc(nx.title) + '.' : '') + '<div class="body cols">' +
      '<section class="all">' + progress(p) + '</section>' +
      '<section><h2>Мои ошибки</h2>' + (bad.length ? '<ul class="lines">' + bad.map(function (id) {
        var m = p.mistakes[id], n = m.due - L.today();
        return '<li><a class="line two" href="#' + A.refHref(L.Q[id].ref) + '"><span class="grow">' + esc(L.Q[id].q) + '</span><span class="state">' + (n <= 0 ? 'повторить сегодня' : n === 1 ? 'вернётся завтра' : 'вернётся через ' + L.plural(n, 'день', 'дня', 'дней')) + '</span></a></li>';
      }).join('') + '</ul>' + (L.dueToday(p).length ? '<a class="btn main" href="#/review">Повторить на сегодня</a>' : '') : '<p class="lead">Ошибок нет. Они появятся здесь после проверок.</p>') + '</section>' +
      '<div class="col"><section><label class="field"><span>Имя</span><input id="name" maxlength="30" autocomplete="off" value="' + esc(p.name) + '" placeholder="Как к тебе обращаться"></label><p class="note" id="saved" role="status">Его увидит руководитель на этом устройстве.</p></section>' +
      rolesBox('lead', 'Открыть экран руководителя') + resetBox() + A.foot() + '</div></div>',
      after: function (m) { var f = m.querySelector('#name'); f.addEventListener('input', function () { p.name = f.value.trim(); S.save(); m.querySelector('#saved').textContent = 'Сохранено.'; m.querySelector('h1').textContent = p.name || 'Привет!'; }); } };
  });
  function rolesBox(role, text) { return '<section><h2>Роль</h2><button type="button" class="btn" data-act="role" data-role="' + role + '">' + text + '</button></section>'; }
  function resetBox() { return '<section><h2>Показать с этого места</h2><div class="row">' + window.Demo.places.map(function (x) { return '<button type="button" class="btn" data-act="show" data-id="' + x.id + '">' + x.title + '</button>'; }).join('') + '</div><p class="note">Подставит пример прогресса. Название, цвет и логотип останутся.</p><button type="button" class="link" data-act="reset">Начать демо заново</button></section>'; }
  function show(id) { var x = window.Demo.set(id); A.stack.length = 0; A.go(x.to); }
  acts.show = function (b) {
    var id = b.getAttribute('data-id');
    if (!window.Demo.own()) return show(id);
    A.ask({ title: 'Заменить прогресс примером?', text: 'Пройденные уроки, результаты проверок и экзамена на этом устройстве удалятся. Имя и оформление кофейни останутся.', yes: 'Заменить', no: 'Оставить', danger: true })
      .then(function (ok) { if (ok) show(id); });
  };
  acts.reset = function () {
    A.ask({ title: 'Начать демо заново?', text: 'Прогресс, результаты проверок и оформление кофейни на этом устройстве удалятся. Вернуть их не получится.', yes: 'Удалить и начать', no: 'Оставить', danger: true })
      .then(function (ok) { if (ok) { S.reset(); A.stack.length = 0; A.go('/start'); } });
  };

  window.Parts = { lessonView: lessonView, drinkView: drinkView, bands: bands, verdict: verdict, progress: progress, rolesBox: rolesBox, resetBox: resetBox, closedForExam: closedForExam, hrefOf: hrefOf };
})();
