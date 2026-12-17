/* Вопросы, проверка урока, повторение ошибок и экзамен. */
(function () {
  'use strict';
  var A = window.App, S = window.Store, L = window.Logic, esc = A.esc, acts = A.acts;
  var HINT = { many: 'Выбери все верные ответы', order: 'Перетащи строки или двигай кнопками', match: 'Нажми на строку, потом на подходящий ответ', fix: 'Выбери строку с ошибкой' };
  function me() { return S.data.me; }

  var WARM = '#C9702F', TEAL = '#0E4A47';
  // короткие варианты стоят плитками 2x2, длинные строками
  function tiles(q) { return q.options && q.options.length % 2 === 0 && q.options.every(function (x) { return x.length <= 22 && x.split(' ').every(function (w) { return w.length <= 10; }); }); }
  function heading(text) { var n = text.length; return '<h1' + (n > 80 ? ' class="longer"' : n > 56 ? ' class="long"' : '') + '>' + esc(text) + '</h1>'; }
  function bars(i, n) { var h = '', k; for (k = 0; k < n; k++) h += '<i' + (k <= i ? ' class="on"' : '') + '></i>'; return '<div class="q-bar" aria-hidden="true">' + h + '</div>'; }
  function ask(kick, q, i, n, answer) { // экран вопроса: слева вопрос, справа ответ
    return '<div class="quiz"><div class="ask-l">' + kick + heading(q.q) + bars(i, n) + '</div><div class="answer">' + answer + '</div></div>';
  }
  function colorOf(id) { var d = L.drinks[id]; return d ? d.scene.color : WARM; }
  function picOf(id) { return L.drinks[id] ? [id] : ['cappuccino', 'latte']; }

  /* ---------- поля для ответа ---------- */
  function control(q, seed, v, set) { // { html, after }
    var ids = L.layout(q, seed), multi = q.type === 'many';
    if (q.type === 'order') return { html: '<ol class="order" id="order"></ol>', after: function (m) { orderList(m.querySelector('#order'), q, (v || ids).slice(), set); } };
    if (q.type === 'match') return { html: '<div class="match" id="match"></div>', after: function (m) { matchList(m.querySelector('#match'), q, ids, v ? v.slice() : q.pairs.map(function () { return null; }), set); } };
    return { html: '<fieldset class="opts' + (tiles(q) ? ' tiles' : '') + '"><legend class="sr">' + esc(q.q) + '</legend>' + ids.map(function (i) {
      var on = multi ? (v || []).indexOf(i) >= 0 : v === i, text = q.rows ? '<b>' + esc(q.rows[i][0]) + '</b> ' + esc(q.rows[i][1]) : esc(q.options[i]);
      return '<label class="opt"><input type="' + (multi ? 'checkbox' : 'radio') + '" name="opt" value="' + i + '"' + (on ? ' checked' : '') + '><span>' + text + '</span></label>';
    }).join('') + '</fieldset>', after: function (m) {
      m.querySelector('.opts').addEventListener('change', function (e) {
        if (multi) set([].slice.call(m.querySelectorAll('.opts input:checked')).map(function (x) { return +x.value; })); else set(+e.target.value);
      });
    } };
  }
  function orderList(box, q, v, set) {
    var up = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 12.500l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.200"/></svg>';
    function draw(focus) {
      box.innerHTML = v.map(function (i, n) {
        return '<li data-n="' + n + '"><span class="num">' + (n + 1) + '</span><span class="grow">' + esc(q.items[i]) + '</span>' +
          '<button type="button" data-move="-1"' + (n ? '' : ' disabled') + ' aria-label="Выше: ' + esc(q.items[i]) + '">' + up + '</button><button type="button" class="down" data-move="1"' + (n < v.length - 1 ? '' : ' disabled') + ' aria-label="Ниже: ' + esc(q.items[i]) + '">' + up + '</button></li>';
      }).join('');
      if (focus) { var b = box.children[focus[0]].querySelector('[data-move="' + focus[1] + '"]'); (b.disabled ? box.children[focus[0]].querySelector('button:not(:disabled)') : b).focus({ preventScroll: true }); }
    }
    function move(a, b) { v.splice(b, 0, v.splice(a, 1)[0]); set(v.slice()); }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-move]'), n, d; if (!b) return;
      n = +b.closest('li').getAttribute('data-n'); d = +b.getAttribute('data-move'); move(n, n + d); draw([n + d, d]);
    });
    box.addEventListener('pointerdown', function (e) { // перетаскивание за номер или текст
      var li = e.target.closest('li'), y0 = e.clientY, from, to, h, on = false;
      if (!li || e.target.closest('button') || e.button) return;
      from = to = +li.getAttribute('data-n'); h = li.offsetHeight + 8;
      function go(ev) {
        var dy = ev.clientY - y0; if (!on && Math.abs(dy) < 6) return;
        on = true; li.classList.add('drag'); li.style.transform = 'translateY(' + dy + 'px)';
        to = Math.max(0, Math.min(v.length - 1, from + Math.round(dy / h)));
        [].forEach.call(box.children, function (x, n) { if (x !== li) x.style.transform = n > from && n <= to ? 'translateY(-' + h + 'px)' : n < from && n >= to ? 'translateY(' + h + 'px)' : ''; });
      }
      function end() { window.removeEventListener('pointermove', go); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); if (on) { if (to !== from) move(from, to); draw(); } }
      window.addEventListener('pointermove', go); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    });
    draw();
  }
  function matchList(box, q, ids, v, set) {
    var sel = Math.max(0, v.indexOf(null));
    function draw(focus) {
      box.innerHTML = '<div class="left">' + q.pairs.map(function (p, i) {
        return '<button type="button" id="ml' + i + '" data-left="' + i + '" aria-pressed="' + (i === sel) + '"><b>' + esc(p[0]) + '</b><span class="' + (v[i] === null ? 'none' : '') + '">' + (v[i] === null ? 'Не выбрано' : esc(q.pairs[v[i]][1])) + '</span></button>';
      }).join('') + '</div><p class="match-for">Что подходит к строке «' + esc(q.pairs[sel][0]) + '»?</p><div class="right">' + ids.map(function (i) {
        return '<button type="button" id="mr' + i + '" data-right="' + i + '"' + (v.indexOf(i) >= 0 ? ' class="used"' : '') + '>' + esc(q.pairs[i][1]) + '</button>';
      }).join('') + '</div>';
      if (focus) box.querySelector('#' + focus).focus({ preventScroll: true });
    }
    box.addEventListener('click', function (e) {
      var l = e.target.closest('[data-left]'), r = e.target.closest('[data-right]'), x, was, f;
      if (l) { sel = +l.getAttribute('data-left'); return draw('ml' + sel); }
      if (!r) return;
      x = +r.getAttribute('data-right'); was = v.indexOf(x); if (was >= 0) v[was] = null;
      v[sel] = x; set(v.slice()); f = v.indexOf(null); if (f >= 0) sel = f; draw('mr' + x);
    });
    draw();
  }

  /* ---------- разбор ответа ---------- */
  function reveal(q, v, seed) { // что выбрано и как верно: словом и цветом
    var ids = L.layout(q, seed), none = L.empty(q, v);
    function line(text, kind, word) { return '<li class="' + kind + '"><span class="grow">' + text + '</span>' + (word ? '<b>' + word + '</b>' : '') + '</li>'; }
    if (q.type === 'order') return (none ? '<p>Нет ответа. Верный порядок:</p>' : '') + '<ol class="shown">' + (none ? q.items.map(function (x, i) { return i; }) : v).map(function (i, n) {
      return line('<span class="num">' + (n + 1) + '</span> ' + esc(q.items[i]), i === n ? 'ok' : 'bad', none ? '' : i === n ? 'верно' : 'должно быть ' + (i + 1));
    }).join('') + '</ol>';
    if (q.type === 'match') return '<ul class="shown">' + q.pairs.map(function (p, i) {
      var got = v && v[i] !== null && v[i] !== undefined, ok = got && v[i] === i;
      return line('<strong>' + esc(p[0]) + '</strong><br>' + esc(p[1]), ok ? 'ok' : 'bad', ok ? 'верно' : got ? 'твой ответ: ' + esc(q.pairs[v[i]][1]) : 'нет ответа');
    }).join('') + '</ul>';
    if (q.type === 'fix') return '<ul class="shown">' + q.rows.map(function (r, i) {
      return line('<strong>' + esc(r[0]) + '</strong> ' + esc(r[1]), i === q.bad ? 'ok' : i === v ? 'bad' : '', i === q.bad ? 'ошибка здесь' : i === v ? 'твой ответ' : '');
    }).join('') + '</ul><p class="fixed">Как правильно: <strong>' + esc(q.fixed) + '</strong></p>';
    return '<ul class="shown' + (tiles(q) ? ' tiles' : '') + '">' + ids.map(function (i) {
      var r = q.right.indexOf(i) >= 0, mine = q.type === 'many' ? (v || []).indexOf(i) >= 0 : v === i;
      return line(esc(q.options[i]), r ? 'ok' : mine ? 'bad' : '', r ? (mine || q.type !== 'many' ? 'верно' : 'пропущено') : mine ? 'твой ответ' : '');
    }).join('') + '</ul>';
  }
  function feedback(q, ok) {
    var one = q.type === 'one' || (q.options && q.right.length === 1), a = one && q.options[q.right[0]];
    return '<div role="status" id="fb" class="' + (ok ? 'good' : 'wrong') + '"><h2>' + (ok ? 'Верно' : a && a.length <= 22 ? 'Верно ' + esc(a.charAt(0).toLowerCase() === a.charAt(0) || /^[A-Z0-9]/.test(a) ? a : a.charAt(0).toLowerCase() + a.slice(1)) : 'Пока неверно') + '</h2><p>' + esc(q.why) + '</p><a class="link" href="#' + A.refHref(q.ref) + '">Посмотреть этот шаг</a></div>';
  }

  /* ---------- проверка урока и повторение ---------- */
  function runTest(t, title, parent) { // один вопрос
    var id = t.ids[t.i], q = L.Q[id], a = t.answers[id], c, h;
    h = A.kick((title.length > 14 ? 'Вопрос ' : title + ', вопрос ') + (t.i + 1) + ' из ' + t.ids.length, parent, 'Выйти');
    if (a) return { title: title, scene: 'brand', dark: true, html: ask(h, q, t.i, t.ids.length, reveal(q, a.v, t.seed) + feedback(q, a.ok) + '<div class="cta"><button type="button" class="btn big main" id="next" data-act="nextq" data-key="' + t.key + '">' + (t.i + 1 < t.ids.length ? 'Дальше' : 'Посмотреть итог') + '</button></div>') };
    c = control(q, t.seed, t.draft, function (v) { t.draft = v; S.save(); document.getElementById('answer').disabled = L.empty(q, v); });
    return { title: title, scene: 'brand', dark: true, html: ask(h, q, t.i, t.ids.length, (HINT[q.type] ? '<p class="hint">' + HINT[q.type] + '</p>' : '') + c.html + '<div class="cta"><button type="button" class="btn big main" id="answer" data-act="answer" data-key="' + t.key + '"' + (L.empty(q, t.draft) ? ' disabled' : '') + '>Ответить</button></div>'), after: c.after };
  }
  function calm() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  acts.answer = function (b) {
    var t = me().tests[b.getAttribute('data-key')], f;
    L.answer(me(), t, t.draft); delete t.draft; S.save(); A.render(true);
    f = document.getElementById('next'); if (f) f.focus({ preventScroll: true });
    f = document.getElementById('fb'); if (f) f.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  };
  acts.nextq = function (b) { var t = me().tests[b.getAttribute('data-key')]; if (t.i + 1 < t.ids.length) t.i++; else L.finish(me(), t); S.save(); A.render(); };
  acts.startquiz = function (b) { var id = b.getAttribute('data-id'), t = me().tests[id]; if (t && t.finished) { delete me().tests[id]; S.save(); } A.go('/quiz/' + id); };
  acts.again = function (b) { L.startLesson(me(), b.getAttribute('data-id')); S.save(); A.render(); };
  acts.fix = function (b) { L.startFix(me(), b.getAttribute('data-id')); S.save(); A.render(); };
  function wrongList(ids) {
    return '<ul class="lines">' + ids.map(function (id) { return '<li><a class="line two" href="#' + A.refHref(L.Q[id].ref) + '"><span class="grow">' + esc(L.Q[id].q) + '</span><span class="state">посмотреть шаг</span></a></li>'; }).join('') + '</ul>';
  }
  function valid(t) { return t && t.ids.length && t.ids.every(function (id) { return L.Q[id]; }); }

  A.on('/quiz/:id', 'learner', function (id) {
    var p = me(), s = L.steps.filter(function (x) { return x.id === id; })[0], t, bad, nx, h;
    if (!s || !(L.lessons[id] || L.drinks[id]) || !L.open(p, s)) { A.go('/learn', true); return false; }
    if (p.exam.run) return window.Parts.closedForExam();
    t = L.test(p, id); // начатая проверка со старым набором вопросов собирается заново
    if (!valid(t) || (!t.finished && t.ids.some(function (q) { return L.lessonQuestions(id).indexOf(q) < 0; }))) { L.startLesson(p, id); S.save(); }
    t = L.test(p, id);
    if (!t.finished) return runTest(t, s.title, '/lesson/' + id + '/1');
    bad = t.ids.filter(function (q) { return !t.answers[q].ok; }); nx = L.next(p);
    h = '<p class="score"><b>' + t.score + '</b> верно из ' + t.total + '</p><p class="lead">' +
      (t.passed ? (bad.length ? 'Вопрос с ошибкой вернётся завтра.' : t.kind === 'fix' ? 'Ошибки разобраны. Завтра эти вопросы вернутся.' : 'Ни одной ошибки.') : 'Чтобы пройти урок, нужно ' + L.course.rules.lessonPass + ' из ' + L.course.rules.lessonQuestions + '. Повтори только то, где ошибся.') + '</p>';
    h += '<div class="cta pair">' + (t.passed ? (nx && nx.id !== id ? '<a class="btn big main" href="#' + window.Parts.hrefOf(nx) + '">Следующий шаг</a>' : '') + '<a class="btn big" href="#/learn">К программе</a>' :
      '<button type="button" class="btn big main" data-act="fix" data-id="' + id + '">Повторить ошибки</button><button type="button" class="btn big" data-act="again" data-id="' + id + '">Пройти заново</button>') + '</div>' +
      (t.passed && nx && nx.id !== id ? '<p class="note after">Дальше: ' + esc(nx.title) + '</p>' : '');
    if (bad.length) h += '<section><h2>Где ошибка</h2>' + wrongList(bad) + '</section>';
    return { title: s.title, scene: colorOf(id), html: A.split({ kick: A.kick(s.title), title: t.passed ? 'Урок пройден' : 'Пока не хватает', pic: picOf(id), html: h }) };
  });

  A.on('/review/:key?', 'learner', review);
  A.on('/review/exam/:attempt', 'learner', function (n) { return review('exam', n); });
  function review(key, attempt) {
    var p = me(), all = key === 'all', ex = key === 'exam', title = all || ex ? 'Повторение ошибок' : 'Повторение на сегодня', t, ids, last, bad, h;
    if (key && !all && !ex && key !== 'today') { A.go('/learn', true); return false; }
    key = all || ex ? key : 'today';
    if (p.exam.run) return window.Parts.closedForExam();
    if (all && !L.dayOpen(p, L.steps.filter(function (s) { return s.type === 'review'; })[0].day)) { A.go('/learn', true); return false; }
    t = L.test(p, key);
    if (ex) {
      attempt = attempt === undefined ? p.exam.attempts.length : Number(attempt);
      last = p.exam.attempts[attempt - 1];
      if (!last) { A.go('/exam', true); return false; }
      if (t && (t.attempt || p.exam.attempts.length) !== attempt) t = null;
    }
    if (!valid(t)) {
      ids = all ? L.allMistakes(p) : ex ? (last ? last.wrong : []) : L.dueToday(p);
      if (!ids.length) {
        if (all && !p.review) { p.review = Date.now(); S.save(); }
        return { title: title, scene: WARM, html: A.split({ kick: A.kick(title), title: 'Повторять нечего', pic: ['latte'], html: '<p class="lead">' + (all ? 'Все ошибки разобраны, шаг пройден.' : 'Вопрос с ошибкой возвращается на следующий день, потом через 3 и 7 дней.') + '</p><div class="cta"><a class="btn big main" href="#/' + (all ? 'exam' : 'learn') + '">' + (all ? 'К экзамену' : 'К программе') + '</a></div>' }) };
      }
      t = L.startReview(p, key, ids);
      if (ex) t.attempt = attempt;
      S.save();
    }
    if (!t.finished) return runTest(t, title, '/learn');
    bad = t.ids.filter(function (q) { return !t.answers[q].ok; });
    delete p.tests[key]; S.save(); // итог показываем один раз
    h = '<p class="score"><b>' + t.right + '</b> верно из ' + t.ids.length + '</p><p class="lead">' +
      (bad.length ? 'Эти вопросы вернутся завтра.' : key === 'today' ? 'Вопрос уходит из списка после трёх верных ответов в свой день.' : ex ? 'Чтобы сдать, пройди экзамен целиком ещё раз.' : 'Шаг пройден. Впереди экзамен.') + '</p>' +
      '<div class="cta pair">' + (bad.length && key !== 'today' ? '<button type="button" class="btn big main" data-act="rereview" data-attempt="' + (attempt || 0) + '" data-key="' + key + '" data-ids="' + bad.join(',') + '">Повторить ошибки</button>' : key !== 'today' ? '<a class="btn big main" href="#/exam">К экзамену</a>' : '') + '<a class="btn big' + (key === 'today' ? ' main' : '') + '" href="#/learn">К программе</a></div>' + (bad.length ? '<section><h2>Где ошибка</h2>' + wrongList(bad) + '</section>' : '');
    return { title: title, scene: WARM, html: A.split({ kick: A.kick(title), title: bad.length ? 'Осталось разобрать' : 'Всё верно', pic: ['latte', 'cappuccino'], html: h }) };
  }
  acts.rereview = function (b) { var t = L.startReview(me(), b.getAttribute('data-key'), b.getAttribute('data-ids').split(',')); if (t.key === 'exam') t.attempt = +b.dataset.attempt; S.save(); A.render(); };

  /* ---------- экзамен ---------- */
  function over() { // время вышло прямо на экране
    var r = me().exam.run;
    if (r && Date.now() >= r.end) { L.examFinish(me()); S.save(); return true; }
    return false;
  }
  function attemptRows(p, links) {
    return '<ul class="lines">' + p.exam.attempts.map(function (a, i) {
      var inner = '<span class="grow"><b>' + a.percent + '%, ' + (a.passed ? 'сдан' : 'не сдан') + '</b></span><span class="state">попытка ' + (i + 1) + ', ' + A.ago(a.at) + '</span>';
      return '<li>' + (links ? '<a class="line" href="#/exam/result/' + (i + 1) + '">' + inner + '</a>' : '<span class="line">' + inner + '</span>') + '</li>';
    }).reverse().join('') + '</ul>';
  }
  A.on('/exam', 'learner', function () {
    var p = me(), E = L.course.exam, miss = L.examMissing(p), ok = L.examPassed(p), due = L.allMistakes(p).length, h;
    var title = 'Экзамен', text, act;
    if (p.exam.run) { title = 'Экзамен идёт'; text = 'Отвечено ' + (p.exam.run.ids.length - L.examSkipped(p.exam.run).length) + ' из ' + p.exam.run.ids.length + '. Осталось <b id="left"></b>.'; act = '<a class="btn big main" href="#/exam/run">Продолжить экзамен</a>'; }
    else if (miss.length) { text = 'До него ' + L.plural(miss.length, 'шаг', 'шага', 'шагов') + '. Откроется, когда пройдёшь уроки и практику.'; act = '<a class="btn big main" href="#' + window.Parts.hrefOf(L.next(p)) + '">К следующему шагу</a>'; }
    else {
      title = ok ? 'Экзамен сдан' : 'Можно сдавать'; text = ok ? 'Результат сохранён. Можно пройти ещё раз, чтобы освежить.' : due ? 'Сначала стоит повторить ошибки: их&nbsp;' + due + '.' : 'Ошибок в повторении не осталось.';
      act = '<button type="button" class="btn big main" data-act="examstart">' + (p.exam.attempts.length ? 'Сдать ещё раз' : 'Начать экзамен') + '</button>' + (due && !ok ? '<a class="btn big" href="#/review/all">Повторить ошибки</a>' : '');
    }
    h = '<section class="next"><div class="next-top">' + A.venue() + A.h1(title) + '<p class="about must">' + text + '</p>' + A.set(A.FIVE) + '<div class="counter"></div></div><div class="cta">' + act + '</div></section><div class="body">';
    h += '<section><h2 class="sr">Как проходит</h2><ul class="sum3"><li><b>' + E.questions + '</b>вопросов по всем темам</li><li><b>' + E.minutes + '</b>минут на всю работу</li><li><b>' + E.pass + '%</b>верных ответов, чтобы сдать</li><li><b>0</b>подсказок, техкарты закрыты</li></ul></section></div><div class="body cols next-body">';
    if (miss.length && !p.exam.run) h += '<section><h2>До экзамена осталось</h2><ul class="lines">' + L.days.map(function (d, k) {
      var left = miss.filter(function (s) { return s.day === k + 1; }), s = left[0], q = s && p.practice[s.id], h;
      if (!s) return '';
      h = '<span class="grow"><b>' + esc(d.title) + '</b><small>' + left.map(function (x) { return esc(x.title); }).join(', ') + '</small></span><span class="state">' + (left.length === 1 && q && q.status === 'ready' ? 'ждёт наставника' : L.plural(left.length, 'шаг', 'шага', 'шагов')) + '</span>';
      return '<li>' + (L.open(p, s) ? '<a class="line" href="#' + window.Parts.hrefOf(s) + '">' + h + '</a>' : '<span class="line off">' + h + '</span>') + '</li>';
    }).join('') + '</ul></section>';
    h += '<section><h2>Попытки</h2>' + (p.exam.attempts.length ? attemptRows(p, true) : '<p class="lead">Попыток ещё не было. Результаты появятся здесь.</p>') + '</section>';
    return { title: 'Экзамен', cls: 'exam', scene: TEAL, html: h + '</div>', after: function (m) { if (p.exam.run) clock(m.querySelector('#left')); } };
  });
  acts.examstart = function () { if (L.examMissing(me()).length) return; L.examStart(me()); S.save(); A.go('/exam/run'); };
  function clock(el) {
    function tick() {
      var r = me().exam.run, s; if (!r) return;
      s = Math.max(0, Math.ceil((r.end - Date.now()) / 1000));
      el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); el.classList.toggle('soon', s <= 60);
      if (over()) A.go('/exam/result/' + me().exam.attempts.length, true);
    }
    tick(); A.every(500, tick);
  }
  A.on('/exam/run', 'learner', function () {
    var p = me(), r = p.exam.run, q, c, h, last;
    if (!r) { A.go('/exam', true); return false; }
    q = L.Q[r.ids[r.i]]; last = r.i === r.ids.length - 1;
    c = control(q, r.seed, r.answers[q.id], function (v) { if (over()) return A.go('/exam', true); r.answers[q.id] = v; p.seenAt = Date.now(); S.save(); state(); });
    function state() {
      var e = L.empty(q, r.answers[q.id]), n = document.getElementById('go'), b = document.querySelector('.map [data-i="' + r.i + '"]');
      if (n && !last) n.textContent = e ? 'Пропустить' : 'Дальше';
      if (b) b.classList.toggle('on', !e);
    }
    h = ask(A.kick('Вопрос ' + (r.i + 1) + ' из ' + r.ids.length, '/exam', 'Выйти', '<span class="clock"><span class="sr">Осталось </span><b id="left"></b></span>'), q, r.i, r.ids.length,
      (HINT[q.type] ? '<p class="hint">' + HINT[q.type] + '</p>' : '') + c.html +
      '<div class="cta pair">' + (last ? '<button type="button" class="btn big main" id="go" data-act="exend">Сдать работу</button>' : '<button type="button" class="btn big main" id="go" data-act="exgo" data-i="' + (r.i + 1) + '">Дальше</button>') + (r.i ? '<button type="button" class="btn big" data-act="exgo" data-i="' + (r.i - 1) + '">Назад</button>' : '') + '</div>' +
      '<h2 class="map-h">Все вопросы</h2><div class="map">' + r.ids.map(function (id, i) {
        var on = !L.empty(L.Q[id], r.answers[id]);
        return '<button type="button" data-act="exgo" data-i="' + i + '" class="' + (on ? 'on' : '') + '"' + (i === r.i ? ' aria-current="true"' : '') + ' aria-label="Вопрос ' + (i + 1) + (on ? ', есть ответ' : '') + '">' + (i + 1) + '</button>';
      }).join('') + '</div><p class="note">Закрашены вопросы с ответом.</p>' + (last ? '' : '<button type="button" class="link" data-act="exend">Сдать работу сейчас</button>'));
    return { title: 'Экзамен', scene: 'brand', dark: true, html: h, after: function (m) { c.after(m); state(); clock(m.querySelector('#left')); } };
  });
  acts.exgo = function (b) { me().exam.run.i = +b.getAttribute('data-i'); S.save(); A.render(); };
  acts.exend = function () {
    var r = me().exam.run, skip = L.examSkipped(r);
    A.ask({ title: skip.length ? 'Без ответа: ' + L.plural(skip.length, 'вопрос', 'вопроса', 'вопросов') : 'Сдать работу?', text: skip.length ? 'Пропущенные вопросы засчитаются как ошибки.' : 'Ответы больше нельзя будет поменять.', yes: 'Сдать', no: skip.length ? 'К пропущенным' : 'Вернуться' }).then(function (ok) {
      if (me().exam.run !== r) return;
      if (ok) { L.examFinish(me()); S.save(); return A.go('/exam/result/' + me().exam.attempts.length, true); }
      if (skip.length && ok === false) { me().exam.run.i = r.ids.indexOf(skip[0]); S.save(); A.render(); }
    });
  };
  A.on('/exam/result/:n', 'learner', function (n) {
    var p = me(), a = p.exam.attempts[n - 1], h;
    if (!a || p.exam.run) { A.go('/exam', true); return false; }
    h = '<p class="score"><b>' + a.percent + '%</b> верно ' + (a.ids.length - a.wrong.length) + ' из ' + a.ids.length + '</p><p class="lead">' + (a.late ? 'Время вышло, работа сдалась сама. ' : '') + (a.passed ? 'Руководитель видит результат у себя.' : 'Нужно ' + L.course.exam.pass + '%. Повтори ошибки и попробуй ещё раз.') + '</p>';
    if (a.wrong.length) h += '<div class="cta"><a class="btn big main" href="#/review/exam/' + Number(n) + '">Повторить ошибки</a></div><section><h2>Слабые темы</h2><ul class="lines">' + L.weak(a.wrong).map(function (t) { return '<li><span class="line"><span class="grow"><b>' + esc(t.title) + '</b></span><span class="state">' + L.plural(t.n, 'ошибка', 'ошибки', 'ошибок') + '</span></span></li>'; }).join('') + '</ul></section><section><h2>Разбор ошибок</h2>' +
      a.wrong.map(function (id) { var q = L.Q[id]; return '<details class="fold"><summary><span class="grow">' + esc(q.q) + '</span></summary><div class="in">' + reveal(q, a.answers[id], a.seed) + '<p>' + esc(q.why) + '</p><a class="link" href="#' + A.refHref(q.ref) + '">Посмотреть этот шаг</a></div></details>'; }).join('') + '</section>';
    else h += '<div class="cta"><a class="btn big main" href="#/learn">К программе</a></div>';
    return { title: 'Итог экзамена', scene: TEAL, html: A.split({ kick: A.kick('Итог экзамена', '/exam', 'К экзамену'), title: a.passed ? 'Экзамен сдан' : 'Экзамен не сдан', pic: ['cappuccino'], html: h }) };
  });
  window.Parts.reveal = reveal; window.Parts.attemptRows = attemptRows;
})();
