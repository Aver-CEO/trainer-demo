/* Экраны сотрудника: старт, учёба, уроки, напитки, практика, «Я». */
(function () {
  'use strict';
  var A = window.App, S = window.Store, L = window.Logic, V = window.VENUE, esc = A.esc, acts = A.acts;
  function me() { return S.data.me; }

  /* ---------- первый запуск ---------- */
  A.on('/', null, function () { A.go(S.data.role ? A.homeOf(S.data.role) : '/start', true); return false; });
  A.on('/start', null, function () {
    return { title: 'Выбор роли', cls: 'start', html: '<div class="start-in"><p class="venue big">' + A.logo() + '<span>' + esc(A.brand().name) + '</span></p><h1>Обучение новых сотрудников</h1>' +
      '<div class="roles"><button type="button" class="role amber" data-act="role" data-role="learner"><b>Я учусь</b><span>Уроки, напитки и экзамен</span></button>' +
      '<button type="button" class="role" data-act="role" data-role="lead"><b>Я руководитель</b><span>Команда, проверка и оформление</span></button></div>' +
      '<p class="small">Вход не нужен. Роль можно поменять в любой момент.</p></div>' };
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
  function about(s) {
    var p = me(), l = p.lessons[s.id], t = p.tests[s.id], q = p.practice[s.id], n;
    if (s.type === 'practice') return q && q.status === 'ready' ? 'Ждём наставника. Он отметит результат у себя.' : q && q.status === 'repeat' ? 'Наставник отметил, что повторить.' : L.practices[s.id].task;
    if (s.type === 'review') { n = L.allMistakes(p).length; return n ? L.plural(n, 'вопрос', 'вопроса', 'вопросов') + ' с ошибкой' : 'Ошибок не осталось'; }
    if (s.type === 'exam') return p.exam.run ? 'Экзамен идёт, время не остановлено' : L.course.exam.questions + ' вопросов, ' + L.course.exam.minutes + ' минут';
    if (t && !t.finished && t.i) return 'Проверка: вопрос ' + (t.i + 1) + ' из ' + t.ids.length;
    if (L.drinks[s.id]) return l && l.at > 1 ? 'Дальше: техкарта и проверка' : L.drinks[s.id].about;
    return l && l.at > 1 ? 'Экран ' + l.at + ' из ' + stages(s.id) : L.lessons[s.id].about;
  }
  function stepRow(s, i) {
    var p = me(), done = L.done(p, s), open = L.open(p, s), nx = L.next(p), now = nx && nx.id === s.id, q = p.practice[s.id];
    var word = done ? 'пройдено' : s.type === 'practice' && q ? (q.status === 'ready' ? 'ждёт проверки' : 'повторить') : now ? 'сейчас' : open ? 'открыто' : 'позже';
    var inner = '<span class="num ' + (done ? 'on' : now ? 'now' : '') + '">' + (i + 1) + '</span><span class="grow">' + esc(s.title) + '</span><span class="state">' + word + '</span>';
    return '<li>' + (open ? '<a class="line" href="#' + hrefOf(s) + '">' + inner + '</a>' : '<span class="line off">' + inner + '</span>') + '</li>';
  }
  function art(s) { // картинка шага: сам напиток или рисунок урока
    var d = L.drinks[s.id] || (L.practices[s.id] && L.drinks[L.practices[s.id].drink]);
    if (d) return { bg: d.scene.color, ink: d.scene.ink, html: '<canvas data-still="' + d.id + '" aria-hidden="true"></canvas>' };
    var l = L.lessons[s.id];
    return { bg: '#C9793F', ink: '#1F1A14', html: (l && l.art) || V.lessons.art[s.type] || '' };
  }
  A.on('/learn', 'learner', function () {
    var p = me(), nx = L.next(p), day = L.currentDay(p), due = L.dueToday(p), pc = L.percent(p), a, html, all = pc === 100;
    html = A.hero(p.name ? 'Привет, ' + p.name : 'Привет!', A.strip(p) + A.stripText(p));
    html += '<div class="wrap body">';
    if (nx && !all) {
      a = art(nx);
      html += '<section class="next" style="background:' + a.bg + ';color:' + a.ink + '"><div class="next-text"><p>День ' + nx.day + '</p><h2>' + esc(nx.title) + '</h2><p>' + esc(about(nx)) + '</p>' +
        '<a class="btn big" style="' + act(a.bg) + '" href="#' + hrefOf(nx) + '">' + (p.seenAt || L.doneCount(p) ? 'Продолжить' : 'Начать') + '</a></div><div class="next-art">' + a.html + '</div></section>';
    } else html += '<section class="next plain"><div class="next-text"><h2>Экзамен сдан</h2><p>Техкарты остаются под рукой: открывай их на смене.</p><a class="btn big amber" href="#/drinks">Открыть напитки</a></div></section>';
    if (due.length) html += '<section class="due"><div><h2>Повторение на сегодня</h2><p>' + L.plural(due.length, 'вопрос', 'вопроса', 'вопросов') + ', где была ошибка</p></div><a class="btn main" href="#/review">Повторить</a></section>';
    html += '<section><h2>День ' + day + '. ' + esc(L.days[day - 1].title) + '</h2><ol class="lines">' + L.inDay(day).map(stepRow).join('') + '</ol></section>';
    html += '<section><h2>Остальные дни</h2>' + L.days.map(function (d, i) {
      var n = i + 1, ok = L.dayDone(p, n), wait = L.inDay(n).some(function (s) { return L.waiting(p, s); }), st = ok ? 'пройден' : wait ? 'ждёт проверки' : L.dayOpen(p, n) ? 'открыт' : 'откроется после дня ' + i;
      return n === day ? '' : '<details class="day"' + (wait ? ' open' : '') + '><summary><span class="grow">День ' + n + '. ' + esc(d.title) + '</span><span class="state">' + st + '</span></summary><ol class="lines">' + L.inDay(n).map(stepRow).join('') + '</ol></details>';
    }).join('') + '</section>';
    if (!due.length) html += '<p class="note">' + (L.allMistakes(p).length ? 'На сегодня повторять нечего. Вопросы с ошибками вернутся в свой день.' : 'Если ошибёшься в проверке, вопрос вернётся сюда на следующий день.') + '</p>';
    return { title: 'Учёба', html: html + '</div>' };
  });
  function act(bg) { return A.contrast('#F6B765', bg) >= 1.7 ? 'background:#F6B765;color:#1F1A14;border-color:#F6B765' : 'background:#1F1A14;color:#F0DDBD;border-color:#1F1A14'; }

  /* ---------- урок ---------- */
  function locked(id) { var s = L.steps.filter(function (x) { return x.id === id; })[0]; return !s || (S.data.role === 'learner' && !L.open(me(), s)); }
  function mark(id, n) { var p = me(), l = p.lessons[id] || (p.lessons[id] = { at: 0, fails: 0 }); if (n > l.at) l.at = n; p.seenAt = Date.now(); S.save(); }
  function screen(l, n) {
    var s = l.screens[n - 1], h = '<h1>' + esc(s.title) + '</h1><p class="lead">' + esc(s.text) + '</p>';
    if (s.order) h += '<ol class="steps">' + s.order.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>';
    if (s.list) h += '<ul class="facts">' + s.list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    return (n === 1 && l.art ? '<div class="lesson-art">' + l.art + '</div>' : '') + h;
  }
  function dots(n, all) { var h = '', i; for (i = 1; i <= all; i++) h += '<i class="' + (i < n ? 'on' : i === n ? 'now' : '') + '"></i>'; return '<div class="dots" aria-hidden="true">' + h + '</div>'; }
  function lessonView(id, n, preview) {
    var d = L.drinks[id], l = L.lessons[id], total, base = preview ? '/materials/lesson/' + id + '/' : '/lesson/' + id + '/', h, seen;
    if (!d && !l) { A.go('/learn', true); return false; }
    n = Math.max(1, Math.min(+n || 1, stages(id))); total = stages(id);
    if (!preview) mark(id, n);
    if (d) {
      h = A.bar('Урок: ' + d.name, preview ? '/materials' : '/learn', 'Выйти') + '<div class="wrap body lesson">' +
        '<ol class="stages"><li' + (n === 1 ? ' aria-current="step"' : '') + '>Посмотри</li><li' + (n === 2 ? ' aria-current="step"' : '') + '>Запомни</li><li>Проверь себя</li></ol>';
      if (n === 1) return { title: d.name, cls: 'wide', html: h + '<h1 class="sr">' + esc(d.name) + ': посмотри, как готовить</h1><div class="player" id="pl"></div></div>', after: function () { mountPlayer(id, { endText: 'К техкарте', onEnd: function () { A.go(base + 2); } }); } };
      h += '<h1>Запомни техкарту</h1>' + techCard(d) + '<div class="cta">' + (preview ? '<a class="btn big main" href="#/materials/questions/' + d.topic + '">Вопросы урока</a>' : '<button type="button" class="btn big amber" data-act="startquiz" data-id="' + id + '">Проверить себя</button>') + '</div></div>';
      return { title: d.name, html: h };
    }
    h = A.bar(l.title, preview ? '/materials' : '/learn', 'Выйти') + '<div class="wrap body lesson read">' + dots(n, total) + '<p class="sr">Экран ' + n + ' из ' + total + '</p>' + screen(l, n) + '<div class="cta pair">' +
      (n > 1 ? '<a class="btn big" href="#' + base + (n - 1) + '" data-prev>Назад</a>' : '') +
      (n < total ? '<a class="btn big amber" href="#' + base + (n + 1) + '">Дальше</a>' : preview ? '<a class="btn big main" href="#/materials/questions/' + l.topic + '">Вопросы темы</a>' : '<button type="button" class="btn big amber" data-act="startquiz" data-id="' + id + '">Проверить себя</button>') + '</div></div>';
    return { title: l.title, html: h, after: function (m) { var b = m.querySelector('[data-prev]'); if (b) b.addEventListener('click', function (e) { if (A.before() === base + (n - 1)) { e.preventDefault(); history.back(); } }); } };
  }
  A.on('/lesson/:id/:n', 'learner', function (id, n) { if (locked(id)) { A.go('/learn', true); return false; } return examNow() ? closedForExam() : lessonView(id, n, false); });
  A.on('/read/:id/:n', 'learner', function (id, n) { // экран урока по ссылке из вопроса
    var l = L.lessons[id]; if (!l) { A.go('/learn', true); return false; }
    if (examNow()) return closedForExam();
    n = Math.max(1, Math.min(+n || 1, l.screens.length));
    return { title: l.title, html: A.bar(l.title, '/learn', backLabel()) + '<div class="wrap body lesson read">' + screen(l, n) + '<div class="cta"><button type="button" class="btn big amber" data-back="/learn">' + backLabel() + '</button></div></div>' };
  });
  function backLabel() { var b = A.before(); return b.indexOf('/quiz') === 0 || b.indexOf('/review') === 0 ? 'К вопросу' : b.indexOf('/exam/result') === 0 ? 'К разбору' : b.indexOf('/practice') === 0 ? 'К практике' : 'Назад'; }

  function mountPlayer(id, o) { var p = new window.Player(document.getElementById('pl'), L.drinks[id], o || {}); A.player = p; A.onLeave(function () { p.destroy(); A.player = null; }); }

  /* ---------- техкарта ---------- */
  function techCard(d) {
    var t = d.tech, many = d.sizes.length > 1;
    function cells(f) { return d.sizes.map(function (z) { return '<td>' + f(d.recipe[z]) + '</td>'; }).join(''); }
    return '<div class="tech"><table class="recipe"><caption class="sr">Состав</caption>' +
      '<thead><tr><th scope="col">' + (many ? 'Объём, мл' : 'Состав') + '</th>' + d.sizes.map(function (z) { return '<th scope="col">' + z + (many ? '' : ' мл') + '</th>'; }).join('') + '</tr></thead><tbody>' +
      t.rows.map(function (r) { return '<tr><th scope="row">' + esc(r[0]) + '</th>' + cells(function (x) { return x[r[1]] + (many && r[2] === 'мл' ? '' : ' ' + r[2]); }) + '</tr>'; }).join('') +
      '<tr class="sum"><th scope="row">Итого' + (t.totalNote ? ' ' + t.totalNote : '') + '</th>' + cells(function (x) { return x.total + (many ? '' : ' мл'); }) + '</tr></tbody></table>' +
      '<h2>Порядок</h2><ol class="steps">' + t.order.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
      '<dl><dt>Температура</dt><dd>' + esc(t.heat) + '</dd><dt>Посуда</dt><dd>' + esc(t.dish) + '</dd><dt>Что сказать гостю</dt><dd>«' + esc(t.say) + '»</dd></dl>' +
      '<h2>Частые ошибки</h2><ul class="errors">' + t.errors.map(function (e) { return '<li><b>' + esc(e[0]) + '</b><span>' + esc(e[1]) + '</span></li>'; }).join('') + '</ul>' +
      '<p class="note">' + V.brand.recipeNote + '</p></div>';
  }

  /* ---------- напитки ---------- */
  function drinkCard(d, href, p) {
    var ok = p && p.lessons[d.id] && p.lessons[d.id].done;
    return '<a class="dcard" href="#' + href + '" data-name="' + esc((d.name + ' ' + d.about).toLowerCase()) + '" style="background:' + d.scene.color + ';color:' + d.scene.ink + '"><span class="dcard-text"><b>' + esc(d.name) + '</b><span>' + d.sizes.join(', ') + ' мл</span>' + (p ? '<em>' + (ok ? 'Выучено' : 'Ещё не выучено') + '</em>' : '') + '</span><span class="dcard-art"><canvas data-still="' + d.id + '" aria-hidden="true"></canvas></span></a>';
  }
  function examNow() { return S.data.role === 'learner' && me().exam.run; }
  function closedForExam() { return { title: 'Идёт экзамен', html: A.hero('Идёт экзамен') + '<div class="wrap body"><p class="lead">Техкарты и уроки откроются, когда сдашь работу.</p><div class="cta"><a class="btn big amber" href="#/exam/run">Вернуться к экзамену</a></div></div>' }; }
  A.on('/drinks', 'learner', function () {
    if (examNow()) return closedForExam();
    return { title: 'Напитки', html: A.hero('Напитки', '<label class="search"><span class="sr">Найти напиток</span><input id="find" type="search" placeholder="Найти напиток" autocomplete="off"></label>') +
      '<div class="wrap body"><div class="dcards">' + V.drinks.list.map(function (d) { return drinkCard(d, '/drink/' + d.id + '/card', me()); }).join('') + '</div><div class="empty" id="none" hidden><p>Такого напитка нет в меню.</p><button type="button" class="btn" data-act="clear">Показать все</button></div><p class="note">' + V.brand.recipeNote + '</p></div>',
      after: function (m) {
        var f = m.querySelector('#find');
        f.addEventListener('input', function () { var q = f.value.trim().toLowerCase().replace(/ё/g, 'е'), n = 0; m.querySelectorAll('.dcard').forEach(function (c) { c.hidden = c.getAttribute('data-name').replace(/ё/g, 'е').indexOf(q) < 0; if (!c.hidden) n++; }); m.querySelector('#none').hidden = n > 0; });
      } };
  });
  acts.clear = function () { var f = document.getElementById('find'); f.value = ''; f.dispatchEvent(new Event('input')); f.focus(); };
  function drinkView(id, tab, step, preview) {
    var d = L.drinks[id], base = (preview ? '/materials/drink/' : '/drink/') + id, parent = preview ? '/materials' : '/drinks', h;
    if (!d) { A.go(parent, true); return false; }
    if (!preview && examNow()) return closedForExam();
    tab = tab === 'how' ? 'how' : 'card';
    h = A.bar(preview ? 'Так видит сотрудник' : 'Напиток', parent, backLabel()) + '<div class="wrap body drink"><div class="drink-top"><h1>' + esc(d.name) + '</h1><nav class="tabs" aria-label="Разделы напитка"><a href="#' + base + '/card" data-tab' + (tab === 'card' ? ' aria-current="page"' : '') + '>Техкарта</a><a href="#' + base + '/how" data-tab' + (tab === 'how' ? ' aria-current="page"' : '') + '>Как готовить</a></nav></div>';
    h += tab === 'how' ? '<div class="player" id="pl"></div><p class="note">' + V.brand.recipeNote + '</p>' : '<div class="tech-wrap"><div class="tech-art" style="background:' + d.scene.color + '"><canvas data-still="' + d.id + '" aria-hidden="true"></canvas></div>' + techCard(d) + '</div>';
    return { title: d.name, cls: tab === 'how' ? 'wide' : '', html: h + '</div>', after: function (m) {
      m.querySelectorAll('[data-tab]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); A.go(a.getAttribute('href').slice(1), true); }); }); // вкладки не копятся в истории
      if (tab === 'how') mountPlayer(id, { step: step ? Math.max(1, Math.min(+step, d.steps.length)) : 0 });
    } };
  }
  A.on('/drink/:id/:tab', 'learner', function (id, tab) { return drinkView(id, tab, 0, false); });
  A.on('/drink/:id/:tab/:step', 'learner', function (id, tab, step) { return drinkView(id, tab, step, false); });

  /* ---------- практика ---------- */
  A.on('/practice/:id', 'learner', function (id) {
    var p = me(), x = L.practices[id], q = p.practice[id], d, h;
    if (!x || locked(id)) { A.go('/learn', true); return false; }
    d = L.drinks[x.drink];
    h = A.bar('Практика', '/learn') + '<div class="wrap body"><h1>' + esc(x.task) + '</h1>';
    if (q && q.status === 'passed') h += verdict(true, 'Практика пройдена', 'Наставник отметил все пункты ' + A.ago(q.at) + '.' + (q.comment ? ' Комментарий: ' + q.comment : ''));
    else if (q && q.status === 'ready') h += '<div class="box"><h2>Ждём наставника</h2><p>Позови его к кофемашине. Результат он отметит у себя, в разделе «Команда». Пока ждёшь, проходи следующие уроки.</p></div>';
    else if (q) h += verdict(false, 'Повтори и покажи ещё раз', (q.comment ? 'Комментарий наставника: ' + q.comment : 'Ниже отмечено, что не получилось.'));
    else h += '<p class="lead">Готовишь у настоящей кофемашины, наставник стоит рядом. Подсматривать в техкарту до показа можно.</p>';
    h += '<h2>Что проверят</h2><ol class="checks">' + x.checks.map(function (c, i) {
      var bad = q && q.status === 'repeat' && !q.marks[i], ok = q && q.marks && q.marks[i];
      return '<li class="' + (bad ? 'bad' : '') + '"><span>' + esc(c.text) + '</span>' + (bad ? '<b>Повторить</b><a class="btn" href="#' + A.refHref(c.ref) + '">Посмотреть этот шаг</a>' : ok ? '<em>Получилось</em>' : '') + '</li>';
    }).join('') + '</ol><div class="cta pair">';
    if (!q || q.status === 'repeat') h += '<a class="btn big" href="#/drink/' + d.id + '/card">Открыть техкарту</a><button type="button" class="btn big amber" data-act="ready" data-id="' + id + '">Я готов показать</button>';
    else h += '<a class="btn big main" href="#/learn">К программе</a>';
    return { title: x.title, html: h + '</div></div>' };
  });
  acts.ready = function (b) { L.practiceReady(me(), b.getAttribute('data-id')); S.save(); A.render(); };
  function verdict(ok, title, text) { return '<div class="verdict ' + (ok ? 'ok' : 'bad') + '" role="status"><h2>' + esc(title) + '</h2>' + (text ? '<p>' + esc(text) + '</p>' : '') + '</div>'; }

  /* ---------- я ---------- */
  A.on('/me', 'learner', function () {
    var p = me(), bad = L.allMistakes(p).sort(function (a, b) { return p.mistakes[a].due - p.mistakes[b].due; }), th = S.data.theme;
    return { title: 'Я', html: A.hero(p.name || 'Я', A.strip(p) + A.stripText(p)) + '<div class="wrap body">' +
      '<section><label class="field"><span>Имя</span><input id="name" maxlength="30" autocomplete="off" value="' + esc(p.name) + '" placeholder="Как к тебе обращаться"></label><p class="note" id="saved" role="status">Его увидит руководитель на этом устройстве.</p></section>' +
      '<section><h2>Мои ошибки</h2>' + (bad.length ? '<ul class="lines">' + bad.map(function (id) {
        var m = p.mistakes[id], n = m.due - L.today();
        return '<li><a class="line two" href="#' + A.refHref(L.Q[id].ref) + '"><span class="grow">' + esc(L.Q[id].q) + '</span><span class="state">' + (n <= 0 ? 'повторить сегодня' : n === 1 ? 'вернётся завтра' : 'вернётся через ' + L.plural(n, 'день', 'дня', 'дней')) + '</span></a></li>';
      }).join('') + '</ul>' + (L.dueToday(p).length ? '<a class="btn main" href="#/review">Повторить на сегодня</a>' : '') : '<div class="empty"><p>Ошибок нет. Они появятся здесь после проверок.</p><a class="btn" href="#/learn">К программе</a></div>') + '</section>' +
      themeBox(th) + rolesBox('lead', 'Открыть экран руководителя') + resetBox() + A.foot() + '</div>',
      after: function (m) { var f = m.querySelector('#name'); f.addEventListener('input', function () { p.name = f.value.trim(); S.save(); m.querySelector('#saved').textContent = 'Сохранено.'; m.querySelector('h1').textContent = p.name || 'Я'; }); } };
  });
  function themeBox(th) { return '<section><fieldset class="seg"><legend>Тема</legend>' + [['auto', 'Как в телефоне'], ['light', 'Светлая'], ['dark', 'Тёмная']].map(function (t) { return '<label><input type="radio" name="theme" value="' + t[0] + '"' + (t[0] === th ? ' checked' : '') + '><span>' + t[1] + '</span></label>'; }).join('') + '</fieldset></section>'; }
  function rolesBox(role, text) { return '<section><h2>Роль</h2><button type="button" class="btn" data-act="role" data-role="' + role + '">' + text + '</button></section>'; }
  function resetBox() { return '<section><h2>Демо</h2><button type="button" class="btn" data-act="reset">Начать демо заново</button><h3>Показать с этого места</h3><div class="row">' + window.Demo.places.map(function (x) { return '<button type="button" class="btn" data-act="show" data-id="' + x.id + '">' + x.title + '</button>'; }).join('') + '</div><p class="note">Подставит пример прогресса. Название, цвет и логотип останутся.</p></section>'; }
  document.addEventListener('change', function (e) { if (e.target.name === 'theme') { S.data.theme = e.target.value; S.save(); A.paint(); } });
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

  window.Parts = { techCard: techCard, lessonView: lessonView, drinkView: drinkView, drinkCard: drinkCard, verdict: verdict, themeBox: themeBox, rolesBox: rolesBox, resetBox: resetBox, closedForExam: closedForExam, hrefOf: hrefOf };
})();
