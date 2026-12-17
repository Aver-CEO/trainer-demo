/* Правила обучения: программа, готовность, проверки, повторение, экзамен.
   Здесь нет экранов. Все функции получают человека p и работают одинаково
   для настоящего сотрудника и для примеров из команды. */
(function () {
  'use strict';
  var V = window.VENUE, C = V.course, Q = Object.create(null), lessons = Object.create(null), drinks = Object.create(null), practices = Object.create(null), steps = [], DAY = 864e5;
  V.questions.forEach(function (q) { Q[q.id] = q; });
  V.lessons.forEach(function (l) { lessons[l.id] = l; });
  V.drinks.list.forEach(function (d) { drinks[d.id] = d; });
  C.practices.forEach(function (p) { practices[p.id] = p; });
  C.days.forEach(function (day, n) {
    day.steps.forEach(function (s) {
      steps.push({ id: s.id, type: s.type, day: n + 1, title: s.title || (lessons[s.id] || drinks[s.id] || practices[s.id]).title || drinks[s.id].name });
    });
  });

  function dayOf(ts) { return Math.floor((ts - new Date(ts).getTimezoneOffset() * 6e4) / DAY); }
  function today() { return dayOf(Date.now()); }
  function rng(seed) { // одинаковый номер даёт одинаковый порядок: он не меняется после перезапуска
    return function () { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function hash(s) { var h = 7, i; for (i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h; }
  function shuffle(list, seed) { var a = list.slice(), r = rng(seed), i, j, t; for (i = a.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- программа ---------- */
  function attempts(p) { return p.exam.attempts; }
  function examPassed(p) { return attempts(p).some(function (a) { return a.percent >= C.exam.pass; }); }
  function done(p, s) {
    if (s.type === 'practice') return !!p.practice[s.id] && p.practice[s.id].status === 'passed';
    if (s.type === 'review') return !!p.review || examPassed(p); // экзамен сдан - программа пройдена целиком
    if (s.type === 'exam') return examPassed(p);
    return !!(p.lessons[s.id] && p.lessons[s.id].done);
  }
  function inDay(n) { return steps.filter(function (s) { return s.day === n; }); }
  // отправленная наставнику практика не держит следующий день; возврат на повтор его не закрывает
  function moves(p, s) { return done(p, s) || (s.type === 'practice' && !!p.practice[s.id]); }
  function waiting(p, s) { return s.type === 'practice' && !!p.practice[s.id] && p.practice[s.id].status === 'ready'; }
  function dayDone(p, n) { return inDay(n).every(function (s) { return done(p, s); }); }
  function dayOpen(p, n) { for (var i = 1; i < n; i++) if (!inDay(i).every(function (s) { return moves(p, s); })) return false; return true; }
  function open(p, s) { return done(p, s) || dayOpen(p, s.day); }
  function doneCount(p) { return steps.filter(function (s) { return done(p, s); }).length; }
  function percent(p) { return Math.round(doneCount(p) / steps.length * 100); } // одна формула на всех экранах
  function next(p) { // первый непройденный шаг; практика, которую уже ждёт наставник, не мешает остальным
    var left = steps.filter(function (s) { return !done(p, s) && open(p, s); });
    return left.filter(function (s) { return !waiting(p, s) && !(s.type === 'exam' && examMissing(p).length); })[0] || left[0] || null;
  }
  function currentDay(p) { var n = next(p); return n ? n.day : C.days.length; }
  function examMissing(p) { return steps.filter(function (s) { return s.type !== 'exam' && s.type !== 'review' && !done(p, s); }); }

  /* ---------- вопросы ---------- */
  function topicQuestions(t) { return V.questions.filter(function (q) { return q.topic === t; }).map(function (q) { return q.id; }); }
  function lessonQuestions(id) { return lessons[id] ? lessons[id].quiz : topicQuestions(drinks[id].topic); }
  function base(q) { // то, что перемешиваем: номера вариантов, шагов, пар или строк
    return (q.options || q.items || q.pairs || q.rows).map(function (x, i) { return i; });
  }
  function layout(q, seed) { // порядок на экране
    if (q.type === 'fix') return base(q); // строки техкарты идут как в карточке
    var a = shuffle(base(q), hash(q.id) ^ seed);
    if ((q.type === 'order' || q.type === 'match') && a.every(function (x, i) { return x === i; })) a.reverse();
    return a;
  }
  // Черновик может содержать пустые пары и снятые флажки.
  function validValue(q, v, draft) {
    var n = base(q).length, i, x;
    function index(k) { return Number.isInteger(k) && k >= 0 && k < n; }
    if (q.type !== 'many' && q.type !== 'order' && q.type !== 'match') return index(v);
    if (!Array.isArray(v) || (q.type === 'many' ? v.length > n : v.length !== n)) return false;
    if (!v.length && !draft) return false;
    for (i = 0; i < v.length; i++) {
      x = v[i];
      if (draft && q.type === 'match' && x === null) continue;
      if (!index(x) || v.indexOf(x) !== i) return false;
    }
    return true;
  }
  function empty(q, v) { return !validValue(q, v, false); }
  function right(q, v) {
    if (empty(q, v)) return false;
    if (q.type === 'fix') return v === q.bad;
    if (q.type === 'order' || q.type === 'match') return v.every(function (x, i) { return x === i; });
    if (q.type === 'many') return v.length === q.right.length && q.right.every(function (x) { return v.indexOf(x) >= 0; });
    return v === q.right[0];
  }

  /* ---------- ошибки и повторение ---------- */
  function record(p, id, ok) { // ответ в уроке или на экзамене
    var s = p.stats[id] || (p.stats[id] = { r: 0, w: 0 });
    s[ok ? 'r' : 'w']++;
    if (!ok) p.mistakes[id] = { streak: 0, due: today() + C.rules.repeatDays[0] };
  }
  function recordRepeat(p, id, ok) { // ответ в повторении: вернётся завтра, через 3 и через 7 дней
    var m = p.mistakes[id], s = p.stats[id] || (p.stats[id] = { r: 0, w: 0 });
    s[ok ? 'r' : 'w']++;
    if (!ok) { p.mistakes[id] = { streak: 0, due: today() + C.rules.repeatDays[0] }; return; }
    if (!m || m.due > today()) return; // раньше срока ответ полезен, но серию не двигает
    m.streak++;
    if (m.streak >= C.rules.repeatDays.length) delete p.mistakes[id]; else m.due = today() + C.rules.repeatDays[m.streak];
  }
  function dueToday(p) { return Object.keys(p.mistakes).filter(function (id) { return Q[id] && p.mistakes[id].due <= today(); }); }
  function allMistakes(p) { return Object.keys(p.mistakes).filter(function (id) { return Q[id]; }); }

  /* ---------- проверка урока, повторение, работа над ошибками ----------
     test: { key, kind: lesson | fix | review, ids, i, seed, answers: {вопрос: {v, ok}} } */
  function test(p, key) { return p.tests[key] || null; }
  function startLesson(p, id) {
    var all = lessonQuestions(id), seed = (Math.random() * 1e9) | 0, n = C.rules.lessonQuestions;
    var fresh = shuffle(all, seed); // сначала те, что ещё не встречались
    if (all.length > n) fresh.sort(function (a, b) { return (p.stats[a] ? 1 : 0) - (p.stats[b] ? 1 : 0); });
    return (p.tests[id] = { key: id, kind: 'lesson', ids: shuffle(fresh.slice(0, n), seed + 1), i: 0, seed: seed, answers: {}, fixed: 0 });
  }
  function startFix(p, id) { // повторить только ошибки
    var t = p.tests[id], bad = t.ids.filter(function (q) { return !t.answers[q].ok; });
    return (p.tests[id] = { key: id, kind: 'fix', ids: bad, i: 0, seed: t.seed + 17, answers: {}, fixed: t.total ? t.score : t.ids.length - bad.length, total: t.total || t.ids.length });
  }
  function startReview(p, key, ids) { return (p.tests[key] = { key: key, kind: 'review', ids: shuffle(ids, today() * 31 + ids.length), i: 0, seed: today(), answers: {} }); }
  function answer(p, t, v) {
    var id = t.ids[t.i], ok = right(Q[id], v);
    if (t.answers[id]) return t.answers[id].ok;
    if (t.finished || empty(Q[id], v)) return false;
    t.answers[id] = { v: v, ok: ok }; p.seenAt = Date.now();
    if (t.kind === 'lesson') record(p, id, ok); else if (t.kind === 'review') recordRepeat(p, id, ok); else if (!ok) record(p, id, false); else { (p.stats[id] = p.stats[id] || { r: 0, w: 0 }).r++; }
    return ok;
  }
  function finish(p, t) { // итог, когда отвечен последний вопрос
    var ok = t.ids.filter(function (q) { return t.answers[q] && t.answers[q].ok; }).length, L;
    if (t.finished || !t.ids.length || t.ids.some(function (id) { return !t.answers[id]; })) return t;
    t.finished = true; t.right = ok;
    if (t.kind === 'review') { if (t.key === 'all' && ok === t.ids.length) p.review = Date.now(); return t; }
    t.total = t.total || t.ids.length; t.score = (t.fixed || 0) + ok; t.passed = t.score >= C.rules.lessonPass;
    L = p.lessons[t.key] || (p.lessons[t.key] = { at: 0, fails: 0 });
    if (t.passed) { if (!L.done) L.done = Date.now(); } else L.fails = (L.fails || 0) + 1;
    return t;
  }

  /* ---------- экзамен ---------- */
  function examStart(p) {
    if (p.exam.run) return p.exam.run;
    var seed = (Math.random() * 1e9) | 0, ids = [], rest = [];
    C.topics.forEach(function (t, i) { var a = shuffle(topicQuestions(t.id), seed + i); ids = ids.concat(a.slice(0, C.exam.perTopic)); rest = rest.concat(a.slice(C.exam.perTopic)); });
    ids = shuffle(ids.concat(shuffle(rest, seed + 99).slice(0, C.exam.questions - ids.length)), seed + 100);
    p.exam.run = { ids: ids, i: 0, seed: seed, answers: {}, start: Date.now(), end: Date.now() + C.exam.minutes * 6e4 };
    p.seenAt = Date.now(); return p.exam.run;
  }
  function examSkipped(run) { return run.ids.filter(function (id) { return empty(Q[id], run.answers[id]); }); }
  function examFinish(p) {
    if (!p.exam.run) return null;
    delete p.tests.exam;
    var run = p.exam.run, wrong = run.ids.filter(function (id) { return !right(Q[id], run.answers[id]); }), a;
    run.ids.forEach(function (id) { record(p, id, wrong.indexOf(id) < 0); });
    a = { at: Math.min(Date.now(), run.end), percent: Math.round((1 - wrong.length / run.ids.length) * 100), wrong: wrong, ids: run.ids, answers: run.answers, seed: run.seed, late: Date.now() >= run.end };
    a.passed = a.percent >= C.exam.pass;
    p.exam.attempts.push(a); p.exam.run = null; p.seenAt = Date.now();
    return a;
  }
  function weak(wrong) { // темы по числу ошибок
    var m = {}; wrong.forEach(function (id) { m[Q[id].topic] = (m[Q[id].topic] || 0) + 1; });
    return C.topics.filter(function (t) { return m[t.id]; }).map(function (t) { return { id: t.id, title: t.title, n: m[t.id] }; }).sort(function (a, b) { return b.n - a.n; });
  }

  /* ---------- практика ---------- */
  function practiceReady(p, id) { p.practice[id] = { status: 'ready', at: Date.now() }; p.seenAt = Date.now(); }
  function validMarks(id, marks) {
    var x = practices[id];
    return !!x && Array.isArray(marks) && marks.length === x.checks.length &&
      x.checks.every(function (_, i) { return typeof marks[i] === 'boolean'; });
  }
  function practiceCheck(p, id, marks, comment) {
    if (!validMarks(id, marks) || !p.practice[id] || p.practice[id].status !== 'ready') return false;
    p.practice[id] = { status: marks.every(Boolean) ? 'passed' : 'repeat', at: Date.now(), marks: marks.slice(), comment: comment };
    return true;
  }

  /* ---------- команда ---------- */
  function fromExample(m, saved) { // пример из team.js в том же виде, что и настоящий человек
    var p = window.Store.person(), now = Date.now();
    p.name = m.name; p.seenAt = now - m.daysAgo * DAY;
    m.done.forEach(function (id) {
      if (id === 'review') { p.review = p.seenAt; return; }
      p.lessons[id] = { at: 0, fails: 0, done: p.seenAt };
      lessonQuestions(id).slice(0, C.rules.lessonQuestions).forEach(function (q) { (p.stats[q] = p.stats[q] || { r: 0, w: 0 }).r++; });
    });
    Object.keys(m.fails || {}).forEach(function (id) { p.lessons[id] = { at: 2, fails: m.fails[id] }; });
    Object.keys(m.wrong).forEach(function (q) { (p.stats[q] = p.stats[q] || { r: 0, w: 0 }).w += m.wrong[q]; });
    m.open.forEach(function (q) { p.mistakes[q] = { streak: 0, due: today() }; });
    Object.keys(m.practice).forEach(function (id) { p.practice[id] = { status: m.practice[id].status, at: now - m.practice[id].daysAgo * DAY }; });
    m.exam.forEach(function (a) { p.exam.attempts.push({ at: now - a.daysAgo * DAY, percent: a.percent, passed: a.percent >= C.exam.pass, wrong: a.wrong, example: true }); });
    if (saved) Object.keys(saved.practice || {}).forEach(function (id) { p.practice[id] = saved.practice[id]; });
    return p;
  }
  function team() {
    var d = window.Store.data;
    return [{ id: 'me', p: d.me, example: false, name: d.me.name || 'Новый сотрудник' }].concat(V.team.map(function (m) {
      return { id: m.id, p: fromExample(m, d.team[m.id]), example: true, name: m.name };
    }));
  }
  function status(p) { // одно состояние на человека, по важности
    var wait = steps.filter(function (s) { return s.type === 'practice' && p.practice[s.id] && p.practice[s.id].status === 'ready'; })[0], n = next(p), idle = p.seenAt ? today() - dayOf(p.seenAt) : 0, L;
    if (examPassed(p)) return { key: 'passed', text: 'Экзамен сдан' };
    if (wait) return { key: 'wait', text: 'Ждёт проверки', step: wait };
    if (!p.seenAt && !doneCount(p)) return { key: 'new', text: 'Ещё не начал обучение' };
    L = n && p.lessons[n.id];
    if (L && !L.done && L.fails >= C.rules.stuckFails) return { key: 'stuck', text: 'Не проходит проверку: ' + n.title, step: n };
    if (idle >= C.rules.stuckDays) return { key: 'stuck', text: 'Нет занятий ' + plural(idle, 'день', 'дня', 'дней'), step: n };
    return { key: 'go', text: 'Учится, день ' + currentDay(p), step: n };
  }
  function topicStats(list) { // где ошибаются: доля ошибок среди всех ответов
    return C.topics.map(function (t) {
      var r = 0, w = 0, qs = [];
      topicQuestions(t.id).forEach(function (id) {
        var who = [], qr = 0, qw = 0;
        list.forEach(function (m) { var s = m.p.stats[id]; if (!s) return; qr += s.r; qw += s.w; if (s.w) who.push({ name: m.name, example: m.example, n: s.w }); });
        r += qr; w += qw; if (qw) qs.push({ q: Q[id], w: qw, all: qr + qw, who: who });
      });
      qs.sort(function (a, b) { return b.w - a.w; });
      return { id: t.id, title: t.title, w: w, all: r + w, rate: r + w ? Math.round(w / (r + w) * 100) : 0, questions: qs };
    });
  }
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return n + ' ' + (m === 1 && h !== 11 ? a : m > 1 && m < 5 && (h < 10 || h > 20) ? b : c); }

  window.Logic = {
    Q: Q, lessons: lessons, drinks: drinks, practices: practices, steps: steps, days: C.days, course: C,
    today: today, dayOf: dayOf, done: done, waiting: waiting, inDay: inDay, dayDone: dayDone, dayOpen: dayOpen, open: open, doneCount: doneCount, percent: percent, next: next, currentDay: currentDay,
    lessonQuestions: lessonQuestions, topicQuestions: topicQuestions, layout: layout, validValue: validValue, validMarks: validMarks, empty: empty, right: right,
    dueToday: dueToday, allMistakes: allMistakes, test: test, startLesson: startLesson, startFix: startFix, startReview: startReview, answer: answer, finish: finish,
    examMissing: examMissing, examPassed: examPassed, examStart: examStart, examSkipped: examSkipped, examFinish: examFinish, weak: weak,
    practiceReady: practiceReady, practiceCheck: practiceCheck, team: team, status: status, topicStats: topicStats, plural: plural
  };
})();
