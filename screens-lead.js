/* Экраны руководителя: команда, темы, материалы, кофейня. */
(function () {
  'use strict';
  var A = window.App, S = window.Store, L = window.Logic, V = window.VENUE, P = window.Parts, esc = A.esc, acts = A.acts;
  function person(id) { return L.team().filter(function (m) { return m.id === id; })[0]; }
  function tag(m) { return m.example ? ' <em class="tag">пример</em>' : ''; }
  var NOTE = '<p class="note">Настоящий сотрудник здесь один: это прогресс с этого устройства. Остальные добавлены для примера.</p>';

  /* ---------- команда ---------- */
  A.on('/team', 'lead', function () {
    var team = L.team(), st = team.map(function (m) { return L.status(m.p); }), wait = [], h;
    function count(k) { return st.filter(function (s) { return s.key === k; }).length; }
    team.forEach(function (m) { L.course.practices.forEach(function (x) { if (m.p.practice[x.id] && m.p.practice[x.id].status === 'ready') wait.push([m, x]); }); });
    h = A.hero('Команда', '<dl class="sum"><div><dt>Сдали экзамен</dt><dd>' + count('passed') + '</dd></div><div><dt>Ждут проверки</dt><dd>' + count('wait') + '</dd></div><div><dt>Застряли</dt><dd>' + count('stuck') + '</dd></div><div><dt>Всего в команде</dt><dd>' + team.length + '</dd></div></dl>') + '<div class="wrap body">';
    if (wait.length) h += '<section><h2>Нужна твоя проверка</h2>' + wait.map(function (w) { return '<div class="due"><div><h3>' + esc(w[0].name) + tag(w[0]) + '</h3><p>' + esc(w[1].task) + '</p></div><a class="btn amber" href="#/check/' + w[0].id + '/' + w[1].id + '">Проверить</a></div>'; }).join('') + '</section>';
    h += '<section><h2>Сотрудники</h2><div class="people"><div class="p-head" aria-hidden="true"><span>Имя</span><span>Состояние</span><span>Готовность</span><span>Последнее занятие</span></div><ul>' + team.map(function (m, i) {
      var pc = L.percent(m.p);
      return '<li><a href="#/team/' + m.id + '"><span class="p-name"><b>' + esc(m.name) + '</b>' + tag(m) + '</span><span class="p-state ' + st[i].key + '">' + esc(st[i].text) + '</span><span class="p-pc"><span class="line-bar"><b style="width:' + pc + '%"></b></span><b>' + pc + '%</b></span><span class="p-seen">' + A.ago(m.p.seenAt) + '</span></a></li>';
    }).join('') + '</ul></div>' + NOTE + '</section>';
    return { title: 'Команда', cls: 'broad', html: h + '</div>' };
  });
  A.on('/team/:id', 'lead', function (id) {
    var m = person(id), p, st, h, bad, ts;
    if (!m) { A.go('/team', true); return false; }
    p = m.p; st = L.status(p); bad = L.allMistakes(p); ts = L.topicStats([m]).filter(function (t) { return t.w; }).sort(function (a, b) { return b.w - a.w; });
    h = A.bar('Сотрудник', '/team', 'Команда') + '<div class="wrap body"><h1>' + esc(m.name) + tag(m) + '</h1><p class="lead">' + esc(st.text) + '. Последнее занятие: ' + A.ago(p.seenAt) + '.</p><div class="strip-card">' + A.strip(p) + A.stripText(p) + '</div>';
    h += '<section><h2>Практика</h2><ul class="lines">' + L.course.practices.map(function (x) {
      var q = p.practice[x.id], go = q && q.status === 'ready', s = !q ? 'ещё не показывал' : go ? 'проверить' : q.status === 'passed' ? 'пройдена ' + A.ago(q.at) : 'повторяет';
      return '<li>' + (go ? '<a class="line two" href="#/check/' + id + '/' + x.id + '">' : '<span class="line two">') + '<span class="grow">' + esc(x.task) + (q && q.comment ? '<small>Комментарий: ' + esc(q.comment) + '</small>' : '') + '</span><span class="state">' + s + '</span>' + (go ? '</a>' : '</span>') + '</li>';
    }).join('') + '</ul></section>';
    h += '<section><h2>Программа</h2>' + L.days.map(function (d, i) {
      return '<details class="day"' + (i + 1 === L.currentDay(p) ? ' open' : '') + '><summary><span class="grow">День ' + (i + 1) + '. ' + esc(d.title) + '</span><span class="state">' + L.inDay(i + 1).filter(function (s) { return L.done(p, s); }).length + ' из ' + d.steps.length + '</span></summary><ul class="lines">' + L.inDay(i + 1).map(function (s) {
        var ok = L.done(p, s), l = p.lessons[s.id], f = l && !l.done && l.fails;
        return '<li><span class="line"><span class="grow">' + esc(s.title) + '</span><span class="state">' + (ok ? 'пройдено' : f ? 'не прошёл ' + L.plural(f, 'раз', 'раза', 'раз') : 'впереди') + '</span></span></li>';
      }).join('') + '</ul></details>';
    }).join('') + '</section>';
    h += '<section><h2>Где ошибается</h2>' + (ts.length ? '<ul class="lines">' + ts.map(function (t) { return '<li><span class="line two"><span class="grow">' + esc(t.title) + '<small>' + esc(t.questions[0].q.q) + '</small></span><span class="state">' + L.plural(t.w, 'ошибка', 'ошибки', 'ошибок') + '</span></span></li>'; }).join('') + '</ul><p class="note">' + (bad.length ? 'Сейчас на повторении ' + L.plural(bad.length, 'вопрос', 'вопроса', 'вопросов') + '.' : 'Все ошибки уже разобраны.') + '</p>' : '<p class="note">Ошибок пока нет. Они появятся после первой проверки.</p>') + '</section>';
    h += '<section><h2>Попытки экзамена</h2>' + (p.exam.attempts.length ? P.attemptRows(p, false) : '<p class="note">Экзамен ещё не сдавал. ' + (L.examMissing(p).length ? 'До него осталось ' + L.plural(L.examMissing(p).length, 'шаг', 'шага', 'шагов') + '.' : 'Всё готово, можно сдавать.') + '</p>') + '</section>';
    return { title: m.name, html: h + '</div>' };
  });

  /* ---------- проверка практики ---------- */
  A.on('/check/:id/:pr', 'lead', function (id, pr) {
    var m = person(id), x = L.practices[pr], q = m && m.p.practice[pr];
    if (!m || !x || !q) { A.go('/team', true); return false; }
    if (q.status !== 'ready') return { title: 'Проверка', html: A.bar('Проверка', '/team', 'Команда') + '<div class="wrap body"><h1>' + (q.status === 'passed' ? 'Практика пройдена' : 'Отправлено на повтор') + '</h1><p class="lead">' + esc(m.name) + ': ' + (q.status === 'passed' ? 'все пункты получились.' : 'увидит, что повторить, и позовёт тебя снова.') + '</p><div class="cta"><a class="btn big amber" href="#/team">К команде</a></div></div>' };
    return { title: 'Проверка', html: A.bar('Проверка', '/team', 'Команда') + '<div class="wrap body"><h1>' + esc(x.task.replace(' при наставнике', '')) + '</h1><p class="lead">Показывает ' + esc(m.name) + tag(m) + '. Смотри на работу и отмечай каждый пункт.</p><form id="check">' + x.checks.map(function (c, i) {
      return '<fieldset class="mark"><legend>' + esc(c.text) + '</legend><label><input type="radio" name="c' + i + '" value="1"><span>Получилось</span></label><label class="no"><input type="radio" name="c' + i + '" value="0"><span>Повторить</span></label></fieldset>';
    }).join('') + '<label class="field"><span>Комментарий, если нужен</span><textarea id="comment" maxlength="200" rows="2" placeholder="Например: держи питчер ниже"></textarea></label><div class="cta"><button type="submit" class="btn big amber" id="send" disabled>Отметь все пункты</button></div></form></div>',
      after: function (el) {
        var f = el.querySelector('#check'), b = el.querySelector('#send');
        function marks() { return x.checks.map(function (c, i) { var r = f.querySelector('[name=c' + i + ']:checked'); return r ? r.value === '1' : null; }); }
        f.addEventListener('change', function () { var v = marks(), all = v.indexOf(null) < 0; b.disabled = !all; b.textContent = !all ? 'Отметь все пункты' : v.every(Boolean) ? 'Подтвердить практику' : 'Отправить на повтор'; });
        f.addEventListener('submit', function (e) {
          var v = marks(), box; e.preventDefault(); if (v.indexOf(null) >= 0) return;
          L.practiceCheck(m.p, pr, v, f.querySelector('#comment').value.trim());
          if (m.example) { box = S.data.team[id] || (S.data.team[id] = { practice: {} }); box.practice[pr] = m.p.practice[pr]; }
          S.save(); A.render();
        });
      } };
  });

  /* ---------- темы ---------- */
  A.on('/topics', 'lead', function () {
    var ts = L.topicStats(L.team()).sort(function (a, b) { return b.rate - a.rate || b.w - a.w; }), max = ts[0].rate || 1, top = ts[0];
    return { title: 'Темы', html: A.hero('Темы', '<p class="hero-text">' + (top.w ? 'Чаще всего ошибаются в теме «' + esc(top.title) + '». Её стоит разобрать на смене.' : 'Ошибок пока нет.') + '</p>') + '<div class="wrap body"><section><h2>Доля ошибок в ответах</h2>' + ts.map(function (t) {
      return '<details class="day topic"><summary><span class="t-name">' + esc(t.title) + '</span><span class="t-bar"><b style="width:' + (t.rate / max * 100) + '%"></b></span><span class="t-val">' + t.rate + '%</span></summary>' + (t.questions.length ? '<ul class="lines">' + t.questions.map(function (x) {
        return '<li><a class="line two" href="#' + A.refHref(x.q.ref) + '"><span class="grow">' + esc(x.q.q) + '<small>' + x.who.map(function (w) { return esc(w.name) + (w.example ? ' (пример)' : '') + ': ' + w.n; }).join(', ') + '</small></span><span class="state">' + L.plural(x.w, 'ошибка', 'ошибки', 'ошибок') + '</span></a></li>';
      }).join('') + '</ul>' : '<p class="in">В этой теме никто не ошибся.</p>') + '</details>';
    }).join('') + NOTE + '</section></div>' };
  });

  /* ---------- материалы ---------- */
  A.on('/materials', 'lead', function () {
    return { title: 'Материалы', html: A.hero('Материалы', '<p class="hero-text">Так уроки и техкарты видит сотрудник.</p>') + '<div class="wrap body"><section><h2>Техкарты</h2><div class="dcards">' + V.drinks.list.map(function (d) { return P.drinkCard(d, '/materials/drink/' + d.id + '/card'); }).join('') + '</div></section><section><h2>Уроки</h2><ul class="lines">' + V.lessons.map(function (l) {
      return '<li><a class="line two" href="#/materials/lesson/' + l.id + '/1"><span class="grow">' + esc(l.title) + '<small>' + esc(l.about) + '</small></span><span class="state">' + L.plural(l.screens.length, 'экран', 'экрана', 'экранов') + '</span></a></li>';
    }).join('') + '</ul></section><section><h2>Вопросы по темам</h2><ul class="lines">' + L.course.topics.map(function (t) { return '<li><a class="line" href="#/materials/questions/' + t.id + '"><span class="grow">' + esc(t.title) + '</span><span class="state">' + L.plural(L.topicQuestions(t.id).length, 'вопрос', 'вопроса', 'вопросов') + '</span></a></li>'; }).join('') + '</ul></section></div>' };
  });
  A.on('/materials/drink/:id/:tab', 'lead', function (id, tab) { return P.drinkView(id, tab, 0, true); });
  A.on('/materials/drink/:id/:tab/:step', 'lead', function (id, tab, step) { return P.drinkView(id, tab, step, true); });
  A.on('/materials/lesson/:id/:n', 'lead', function (id, n) { return P.lessonView(id, n, true); });
  A.on('/materials/questions/:id', 'lead', function (id) {
    var t = L.course.topics.filter(function (x) { return x.id === id; })[0];
    if (!t) { A.go('/materials', true); return false; }
    return { title: t.title, html: A.bar('Вопросы', '/materials', 'Назад') + '<div class="wrap body"><h1>' + esc(t.title) + '</h1>' + L.topicQuestions(id).map(function (k) {
      var q = L.Q[k], right = q.type === 'many' ? q.right : q.type === 'fix' ? q.bad : q.options ? q.right[0] : (q.items || q.pairs).map(function (x, i) { return i; });
      return '<details class="day"><summary><span class="grow">' + esc(q.q) + '</span></summary><div class="in">' + P.reveal(q, right, 1) + '<p>' + esc(q.why) + '</p><a class="btn" href="#' + A.refHref(q.ref) + '">Посмотреть этот шаг</a></div></details>';
    }).join('') + '</div>' };
  });

  /* ---------- кофейня ---------- */
  function preview() { // уменьшенный экран сотрудника, меняется вместе с настройками
    var d = V.drinks.list[0], team = L.team();
    return '<div class="pv-top"><p class="venue">' + A.logo() + '<span>' + esc(A.brand().name) + '</span></p><p class="pv-h">Привет!</p>' + A.strip(team[team.length > 2 ? 2 : 0].p) + '</div><div class="pv-next" style="background:' + d.scene.color + ';color:' + d.scene.ink + '"><span><b>' + esc(d.name) + '</b><i class="btn amber">Продолжить</i></span><span class="pv-art"><canvas data-still="' + d.id + '"></canvas></span></div><div class="pv-nav"><i class="on"></i><i></i><i></i><i></i></div>';
  }
  A.on('/venue', 'lead', function () {
    var b = A.brand();
    return { title: 'Кофейня', cls: 'broad', html: A.hero('Кофейня', '<p class="hero-text">Поменяй название, логотип и цвет. Приложение сразу станет вашим.</p>') + '<div class="wrap body venue-grid"><div class="venue-form">' +
      '<label class="field"><span>Название</span><input id="vname" maxlength="32" autocomplete="off" value="' + esc(S.data.brand.name || '') + '" placeholder="' + esc(V.brand.name) + '"></label>' +
      '<fieldset class="swatches"><legend>Цвет</legend>' + V.brand.swatches.map(function (s) { return '<label><input type="radio" name="color" value="' + s[0] + '"' + (s[0].toLowerCase() === b.color.toLowerCase() ? ' checked' : '') + '><span style="background:' + s[0] + '"></span><em>' + s[1] + '</em></label>'; }).join('') + '</fieldset>' +
      '<label class="field own"><span>Свой цвет</span><input type="color" id="vcolor" value="' + b.color + '"></label>' +
      '<div class="field"><span>Логотип</span><div class="row"><label class="btn file">Загрузить картинку<input type="file" id="vlogo" accept="image/png,image/jpeg,image/webp,image/svg+xml"></label>' + (S.data.brand.logo ? '<button type="button" class="btn" data-act="nologo">Убрать логотип</button>' : '') + '</div><p class="note" id="vmsg" role="status">Картинка остаётся на этом устройстве.</p></div></div>' +
      '<div class="preview" aria-hidden="true">' + preview() + '</div></div><div class="wrap body under">' + P.themeBox(S.data.theme) + P.rolesBox('learner', 'Открыть экран сотрудника') + P.resetBox() + A.foot() + '</div>',
      after: function (m) {
        function now() {
          var p = m.querySelector('.preview'); S.save(); A.paint(); A.menu(); p.innerHTML = preview(); A.stills(p);
          m.querySelector('.hero .venue').innerHTML = A.logo() + '<span>' + esc(A.brand().name) + '</span>'; document.title = 'Кофейня. ' + A.brand().name;
        }
        m.querySelector('#vname').addEventListener('input', function (e) { S.data.brand.name = e.target.value.trim(); now(); });
        m.querySelector('.swatches').addEventListener('change', function (e) { S.data.brand.color = e.target.value; m.querySelector('#vcolor').value = e.target.value; now(); });
        m.querySelector('#vcolor').addEventListener('input', function (e) { S.data.brand.color = e.target.value; m.querySelectorAll('[name=color]').forEach(function (r) { r.checked = r.value.toLowerCase() === e.target.value.toLowerCase(); }); now(); });
        m.querySelector('#vlogo').addEventListener('change', function (e) {
          var f = e.target.files[0]; if (!f) return;
          readLogo(f, function (url) { if (!url) { m.querySelector('#vmsg').textContent = 'Не получилось открыть картинку. Попробуй PNG или JPG.'; return; } S.data.brand.logo = url; S.save(); A.render(true); });
        });
      } };
  });
  acts.nologo = function () { S.data.brand.logo = null; S.save(); A.render(true); };
  function readLogo(file, done) { // уменьшаем до 160 px, чтобы влезло в память браузера
    var url = URL.createObjectURL(file), img = new Image();
    img.onerror = function () { URL.revokeObjectURL(url); done(null); };
    img.onload = function () {
      var w = img.naturalWidth || 160, h = img.naturalHeight || 160, k = Math.min(1, 160 / Math.max(w, h)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      try { done(c.toDataURL('image/png')); } catch (e) { done(null); }
    };
    img.src = url;
  }
  A.start();
})();
