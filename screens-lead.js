/* Экраны руководителя: команда, темы, материалы, кофейня. */
(function () {
  'use strict';
  var A = window.App, S = window.Store, L = window.Logic, V = window.VENUE, P = window.Parts, esc = A.esc, acts = A.acts;
  function person(id) { return L.team().filter(function (m) { return m.id === id; })[0]; }
  function nm(m) { return esc(m.name) + (m.example ? ', пример' : ''); }
  var NUM = ['', 'Один', 'Двое', 'Трое', 'Четверо', 'Пятеро', 'Шестеро', 'Семеро'];
  function num(n) { return NUM[n] || String(n); }
  function low(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function topicColor(id) { var d = L.drinks[id]; return d ? d.scene.color : { service: '#24140C', cash: '#7A3517', clean: '#A77B45' }[id] || '#24140C'; }
  var NOTE = '<p class="note">Настоящий сотрудник здесь один: это прогресс с этого устройства. Остальные добавлены для примера.</p>';

  /* ---------- команда ---------- */
  A.on('/team', 'lead', function () {
    var team = L.team(), st = team.map(function (m) { return L.status(m.p); }), wait = [], h;
    var pass = [], stuck = [], go = 0, title, text = [];
    team.forEach(function (m, i) {
      var k = st[i].key; if (k === 'passed') pass.push(m); else if (k === 'stuck') stuck.push([m, st[i]]); else if (k !== 'wait') go++;
      L.course.practices.forEach(function (x) { if (m.p.practice[x.id] && m.p.practice[x.id].status === 'ready') wait.push([m, x]); });
    });
    var who = wait.map(function (w) { return w[0].id; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).length; // людей, а не заданий
    title = who > 1 ? num(who) + ' ждут проверки' : who ? wait[0][0].name + ' ждёт проверки' : pass.length === team.length ? 'Все сдали экзамен' : stuck.length === 1 ? 'Нужна помощь: ' + stuck[0][0].name : stuck.length ? num(stuck.length) + ' застряли' : pass.length ? 'Экзамен сдан: ' + pass.map(function (m) { return m.name; }).join(', ') : 'Все учатся';
    if (pass.length && pass.length < team.length) text.push(low(num(pass.length)) + (pass.length > 1 ? ' сдали экзамен' : ' сдал экзамен'));
    if (stuck.length === 1) text.push(stuck[0][1].text.indexOf('Не проходит') === 0 ? 'один застрял на ' + (L.drinks[stuck[0][1].step.id] ? low(stuck[0][1].step.title) : 'шаге «' + esc(stuck[0][1].step.title) + '»') : 'один давно не заходил'); else if (stuck.length) text.push(low(num(stuck.length)) + ' застряли');
    if (go && text.length < 2) text.push(low(num(go)) + (go > 1 ? ' учатся' : ' учится'));
    text = text.join(', '); if (text) text = text.charAt(0).toUpperCase() + text.slice(1) + '.';
    h = A.top(title, text, { lap: !!wait.length });
    if (wait.length) h += '<section class="tasks" aria-label="Нужна твоя проверка">' + wait.map(function (w) { return '<div class="task"><div><h2>' + nm(w[0]) + '</h2><p>' + esc(w[1].task.replace('Приготовь ', '').replace(' при наставнике', '').replace(/^./, function (c) { return c.toUpperCase(); })) + '</p></div><a class="btn main" href="#/check/' + w[0].id + '/' + w[1].id + '" aria-label="Проверить: ' + nm(w[0]) + '">Проверить</a></div>'; }).join('') + '</section>';
    h += '<section class="people" aria-label="Сотрудники"><ul>' + team.map(function (m, i) {
      var pc = L.percent(m.p), s = st[i].text;
      if (s.indexOf('Не проходит') === 0) s = 'Не проходит ' + (L.drinks[st[i].step.id] ? low(st[i].step.title) : '«' + st[i].step.title + '»');
      return '<li><a href="#/team/' + m.id + '"><span class="name">' + nm(m) + '</span>' + A.marks(m.p) + '<span class="st ' + st[i].key + '">' + esc(s) + '</span><span class="pc">' + pc + '%</span></a></li>';
    }).join('') + '</ul></section>' + NOTE;
    return { title: 'Команда', cls: 'team', scene: 'brand', html: h };
  });
  A.on('/team/:id', 'lead', function (id) {
    var m = person(id), p, st, h, bad, ts;
    if (!m) { A.go('/team', true); return false; }
    p = m.p; st = L.status(p); bad = L.allMistakes(p); ts = L.topicStats([m]).filter(function (t) { return t.w; }).sort(function (a, b) { return b.w - a.w; });
    h = A.top(m.name, esc(st.text) + '. Последнее занятие: ' + A.ago(p.seenAt) + '.', { kick: A.kick('Сотрудник', '/team', 'К команде'), extra: m.example ? ', пример' : '' }) + '<div class="body cols"><section class="all">' + P.progress(p) + '</section>';
    h += '<section><h2>Практика</h2><ul class="lines">' + L.course.practices.map(function (x) {
      var q = p.practice[x.id], go = q && q.status === 'ready', s = !q ? 'ещё не показывал' : go ? 'проверить' : q.status === 'passed' ? 'пройдена ' + A.ago(q.at) : 'повторяет';
      return '<li>' + (go ? '<a class="line two" href="#/check/' + id + '/' + x.id + '">' : '<span class="line two">') + '<span class="grow">' + esc(x.task) + (q && q.comment ? '<small>Комментарий: ' + esc(q.comment) + '</small>' : '') + '</span><span class="state">' + s + '</span>' + (go ? '</a>' : '</span>') + '</li>';
    }).join('') + '</ul></section>';
    h += '<section><h2>Программа</h2>' + L.days.map(function (d, i) {
      return '<details class="fold"' + (i + 1 === L.currentDay(p) ? ' open' : '') + '><summary><span class="grow yes">' + esc(A.dayTitle(i + 1)) + '</span><span class="state">' + L.inDay(i + 1).filter(function (s) { return L.done(p, s); }).length + ' из ' + d.steps.length + '</span></summary><ul class="lines in">' + L.inDay(i + 1).map(function (s) {
        var ok = L.done(p, s), l = p.lessons[s.id], f = l && !l.done && l.fails;
        return '<li><span class="line"><span class="grow">' + esc(s.title) + '</span><span class="state">' + (ok ? 'пройдено' : f ? 'не прошёл ' + L.plural(f, 'раз', 'раза', 'раз') : 'впереди') + '</span></span></li>';
      }).join('') + '</ul></details>';
    }).join('') + '</section>';
    h += '<section><h2>Где ошибается</h2>' + (ts.length ? '<ul class="lines">' + ts.map(function (t) { return '<li><span class="line two"><span class="grow">' + esc(t.title) + '<small>' + esc(t.questions[0].q.q) + '</small></span><span class="state">' + L.plural(t.w, 'ошибка', 'ошибки', 'ошибок') + '</span></span></li>'; }).join('') + '</ul><p class="note after">' + (bad.length ? 'Сейчас на повторении ' + L.plural(bad.length, 'вопрос', 'вопроса', 'вопросов') + '.' : 'Все ошибки уже разобраны.') + '</p>' : '<p class="note">Ошибок пока нет. Они появятся после первой проверки.</p>') + '</section>';
    h += '<section><h2>Попытки экзамена</h2>' + (p.exam.attempts.length ? P.attemptRows(p, false) : '<p class="note">Экзамен ещё не сдавал. ' + (L.examMissing(p).length ? 'До него осталось ' + L.plural(L.examMissing(p).length, 'шаг', 'шага', 'шагов') + '.' : 'Всё готово, можно сдавать.') + '</p>') + '</section>';
    return { title: m.name, scene: 'brand', html: h + '</div>' };
  });

  /* ---------- проверка практики ---------- */
  A.on('/check/:id/:pr', 'lead', function (id, pr) {
    var m = person(id), x = L.practices[pr], q = m && m.p.practice[pr];
    if (!m || !x || !q) { A.go('/team', true); return false; }
    var d = L.drinks[x.drink];
    if (q.status !== 'ready') return { title: 'Проверка', scene: d.scene.color, html: A.split({ kick: A.kick('Проверка'), title: q.status === 'passed' ? 'Практика пройдена' : 'Отправлено на повтор', pic: [d.id], html: '<h2>' + nm(m) + '</h2><p class="lead">' + (q.status === 'passed' ? 'Все пункты получились.' : 'Увидит, что повторить, и позовёт тебя снова.') + '</p><div class="cta"><a class="btn big main" href="#/team">К команде</a></div>' }) };
    return { title: 'Проверка', scene: d.scene.color, html: A.split({ kick: A.kick('Проверка', '/team', 'К команде'), title: x.task.replace(' при наставнике', ''), pic: [d.id], html: '<h2>' + nm(m) + '</h2><p class="lead">Готовит напиток при тебе. Смотри на работу и отмечай каждый пункт.</p><form id="check">' + x.checks.map(function (c, i) {
      return '<fieldset class="mark"><legend>' + esc(c.text) + '</legend><div class="two"><label><input type="radio" name="c' + i + '" value="1"><span>Получилось</span></label><label class="no"><input type="radio" name="c' + i + '" value="0"><span>Повторить</span></label></div></fieldset>';
    }).join('') + '<label class="field"><span>Комментарий, если нужен</span><textarea id="comment" maxlength="200" rows="2" placeholder="Например: держи питчер ниже"></textarea></label><div class="cta"><button type="submit" class="btn big main" id="send" disabled>Отметь все пункты</button></div></form>' }),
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
    return { title: 'Темы', scene: 'brand', html: A.top(top.w ? 'Труднее всего: ' + low(top.title) : 'Ошибок пока нет', top.w ? 'В этой теме ошибка в ' + top.rate + '% ответов. Её стоит разобрать на смене.' : 'Они появятся здесь после первых проверок.') + '<div class="body"><section aria-label="Доля ошибок по темам">' + ts.map(function (t) {
      return '<details class="fold topic"><summary><span class="yes">' + esc(t.title) + '</span><span class="t-bar"><b style="width:' + (t.rate / max * 100) + '%;--d:' + topicColor(t.id) + '"></b></span><span class="t-val">' + t.rate + '%</span></summary>' + (t.questions.length ? '<ul class="lines in">' + t.questions.map(function (x) {
        return '<li><a class="line two" href="#' + A.refHref(x.q.ref) + '"><span class="grow">' + esc(x.q.q) + '<small>' + x.who.map(function (w) { return esc(w.name) + (w.example ? ' (пример)' : '') + ': ' + w.n; }).join(', ') + '</small></span><span class="state">' + L.plural(x.w, 'ошибка', 'ошибки', 'ошибок') + '</span></a></li>';
      }).join('') + '</ul>' : '<p class="in">В этой теме никто не ошибся.</p>') + '</details>';
    }).join('') + '</section>' + NOTE + '</div>' };
  });

  /* ---------- материалы ---------- */
  A.on('/materials', 'lead', function () {
    return { title: 'Материалы', scene: 'brand', html: A.top('Материалы', 'Техкарты, уроки и вопросы глазами сотрудника.') + P.bands(function (d) { return '/materials/drink/' + d.id + '/card'; }, 'low') + '<div class="body cols"><section><h2>Уроки</h2><ul class="lines">' + V.lessons.map(function (l) {
      return '<li><a class="line two" href="#/materials/lesson/' + l.id + '/1"><span class="grow"><b>' + esc(l.title) + '</b><small>' + esc(l.about) + '</small></span><span class="state">' + L.plural(l.screens.length, 'экран', 'экрана', 'экранов') + '</span></a></li>';
    }).join('') + '</ul></section><section><h2>Вопросы по темам</h2><div class="q-count">' + L.course.topics.map(function (t) { var n = L.topicQuestions(t.id).length; return '<a href="#/materials/questions/' + t.id + '"><b>' + n + '</b>' + esc(t.title) + '</a>'; }).join('') + '</div></section></div>' };
  });
  A.on('/materials/drink/:id/:tab', 'lead', function (id, tab) { return P.drinkView(id, tab, 0, true); });
  A.on('/materials/drink/:id/:tab/:step', 'lead', function (id, tab, step) { return P.drinkView(id, tab, step, true); });
  A.on('/materials/lesson/:id/:n', 'lead', function (id, n) { return P.lessonView(id, n, true); });
  A.on('/materials/questions/:id', 'lead', function (id) {
    var t = L.course.topics.filter(function (x) { return x.id === id; })[0];
    if (!t) { A.go('/materials', true); return false; }
    return { title: t.title, scene: 'brand', html: A.top(t.title, L.plural(L.topicQuestions(id).length, 'вопрос', 'вопроса', 'вопросов') + ' с верными ответами и разбором.', { kick: A.kick('Вопросы темы', '/materials', 'К материалам') }) + '<div class="body narrow"><section>' + L.topicQuestions(id).map(function (k) {
      var q = L.Q[k], right = q.type === 'many' ? q.right : q.type === 'fix' ? q.bad : q.options ? q.right[0] : (q.items || q.pairs).map(function (x, i) { return i; });
      return '<details class="fold"><summary><span class="grow">' + esc(q.q) + '</span></summary><div class="in">' + P.reveal(q, right, 1) + '<p>' + esc(q.why) + '</p><a class="link" href="#' + A.refHref(q.ref) + '">Посмотреть этот шаг</a></div></details>';
    }).join('') + '</section></div>' };
  });

  /* ---------- кофейня ---------- */
  function preview() { // живой телефон: первый экран сотрудника в цветах кофейни
    return '<div class="pv"><div class="pv-top">' + A.venue() + '<p class="pv-h">Первый день в кофейне</p>' + A.set(A.FOUR) + '<div class="counter"></div></div><p class="pv-btn">Начать урок</p><div class="pv-days">' + A.DAYS.map(function (c, i) { return '<i style="--c:' + (i ? c : 'var(--brand)') + ';--c-ink:' + (i ? A.inkOn(c) : 'var(--on-brand)') + '">' + (i ? i + 1 : 'День 1') + '</i>'; }).join('') + '</div><div class="pv-nav"><b>Учёба</b><span>Напитки</span><span>Экзамен</span><span>Я</span></div></div>';
  }
  A.on('/venue', 'lead', function () {
    var b = A.brand();
    return { title: 'Кофейня', scene: 'brand', html: '<div class="venue-page"><div class="venue-form"><h1>Кофейня</h1><p>Поменяй название, цвет и логотип. Приложение сразу станет вашим.</p>' +
      '<label class="field big-name"><span>Название</span><input id="vname" maxlength="45" autocomplete="off" value="' + esc(S.data.brand.name || '') + '" placeholder="' + esc(V.brand.name) + '"></label>' +
      '<fieldset class="swatches"><legend>Цвет</legend><div class="sw">' + V.brand.swatches.map(function (s) { return '<label><input type="radio" name="color" value="' + s[0] + '"' + (s[0].toLowerCase() === b.color.toLowerCase() ? ' checked' : '') + '><span style="background:' + s[0] + '"></span><em>' + s[1] + '</em></label>'; }).join('') + '</div></fieldset>' +
      '<label class="field own"><span>Свой цвет</span><input type="color" id="vcolor" value="' + b.color + '"></label>' +
      '<div class="field"><span>Логотип</span><div class="row"><label class="btn file">Загрузить картинку<input type="file" id="vlogo" accept="image/png,image/jpeg,image/webp,image/svg+xml"></label>' + (S.data.brand.logo ? '<button type="button" class="btn" data-act="nologo">Убрать логотип</button>' : '') + '</div><p class="note" id="vmsg" role="status">Картинка остаётся на этом устройстве.</p></div>' +
      '<div class="col under">' + P.rolesBox('learner', 'Открыть экран сотрудника') + P.resetBox() + A.foot() + '</div></div><div class="preview" aria-hidden="true">' + preview() + '</div></div>',
      after: function (m) {
        function now() {
          S.save(); A.paint('brand'); A.menu(); m.querySelector('.preview').innerHTML = preview(); document.title = 'Кофейня. ' + A.brand().name;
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
