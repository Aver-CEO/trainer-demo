/* Режим показа: ставит сотруднику готовый прогресс, чтобы показать приложение
   с нужного места. Ответы проходят через те же правила, что и у настоящего
   человека, поэтому проценты, ошибки и статусы сходятся. Оформление не трогает. */
(function () {
  'use strict';
  var S = window.Store, L = window.Logic, DAY = 864e5;
  var PLACES = [
    { id: 'first', title: 'Первый день', role: 'learner', to: '/learn', days: [0, 0] },
    { id: 'mentor', title: 'Ждёт наставника', role: 'lead', to: '/team', days: [1, 0] },
    { id: 'before', title: 'Перед экзаменом', role: 'learner', to: '/exam', days: [4, 3, 2, 1, 0] },
    { id: 'passed', title: 'Экзамен сдан', role: 'learner', to: '/learn', days: [7, 6, 5, 4, 3] }
  ];

  function answerFor(q, good) { // ответ в том же виде, что с экрана
    var a = L.layout(q, 0).slice().sort(function (x, y) { return x - y; });
    if (q.type === 'order' || q.type === 'match') { if (!good) a.push(a.shift()); return a; }
    if (q.type === 'many') return good ? q.right.slice() : q.right.slice(1);
    if (q.type === 'fix') return good ? q.bad : (q.bad + 1) % a.length;
    return good ? q.right[0] : (q.right[0] + 1) % a.length;
  }
  function study(p, id, wrong, at) { // урок пройден, первые wrong ответов неверные
    var t = L.startLesson(p, id), i;
    for (i = 0; i < t.ids.length; i++) { t.i = i; L.answer(p, t, answerFor(L.Q[t.ids[i]], i >= wrong)); }
    L.finish(p, t); p.lessons[id].at = L.drinks[id] ? 2 : L.lessons[id].screens.length; p.lessons[id].done = at;
  }
  function exam(p, wrong, at) {
    var r = L.examStart(p), a;
    r.ids.forEach(function (id, i) { r.answers[id] = answerFor(L.Q[id], i >= wrong); });
    a = L.examFinish(p); a.at = at; return a;
  }
  function due(p, ids, streak, days) { ids.forEach(function (id) { if (p.mistakes[id]) p.mistakes[id] = { streak: streak, due: L.today() + days }; }); }

  function build(place) {
    var p = S.person(), now = Date.now(), n = 0, a, b;
    function ago(d) { return now - d * DAY; }
    L.steps.forEach(function (s) {
      var d = place.days[s.day - 1];
      if (d === undefined || (place.id === 'first' && s.id !== L.steps[0].id)) return;
      if (s.type === 'practice') p.practice[s.id] = place.id === 'mentor' ? { status: 'ready', at: now } : { status: 'passed', at: ago(d), marks: L.practices[s.id].checks.map(function () { return true; }), comment: '' };
      else if (s.type === 'review') p.review = ago(d);
      else if (s.type !== 'exam') study(p, s.id, n++ % 3 === 0 ? 1 : 0, ago(d));
    });
    due(p, L.allMistakes(p), 1, 2); // в повторении уже был один верный ответ
    if (place.id === 'passed') {
      a = exam(p, 4, ago(2)); b = exam(p, 1, now);
      due(p, a.wrong.slice(0, 2), 0, 0); due(p, a.wrong.slice(2), 1, 2); due(p, b.wrong, 0, 1);
    }
    p.seenAt = now; return p;
  }

  // отпечаток прогресса: отличает нетронутый показ от своего прогресса
  function print() {
    var d = S.data, c = JSON.parse(JSON.stringify({ me: d.me, team: d.team })), s, h = 7, i;
    delete c.me.name; delete c.me.seenAt; s = JSON.stringify(c);
    for (i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
    return s.length + ':' + h;
  }
  function own() { // есть ли что терять
    var d = S.data, e = S.person(), m = JSON.parse(JSON.stringify(d.me));
    if (d.show && d.show === print()) return false;
    m.name = ''; m.seenAt = 0;
    return JSON.stringify(m) !== JSON.stringify(e) || Object.keys(d.team).length > 0;
  }
  function set(id) {
    var place = PLACES.filter(function (x) { return x.id === id; })[0], d = S.data, name = d.me.name;
    if (!place) return null;
    d.me = build(place); d.me.name = name; d.team = {}; d.role = place.role; d.show = print(); S.save();
    return place;
  }
  window.Demo = { places: PLACES, own: own, set: set };
})();
