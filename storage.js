/* Единственное место, где приложение читает и пишет данные.
   Сейчас это память браузера на этом устройстве. Чтобы перейти на сервер,
   нужно заменить load и save, остальной код про хранение ничего не знает. */
(function () {
  'use strict';
  var VERSION = 1, KEY = 'trainer:' + window.VENUE.id, memory = null, works = true, newer = false;

  function fresh() {
    return {
      version: VERSION, role: null, theme: 'auto',
      brand: {},                       // то, что поменяли на экране «Кофейня»
      me: person(),                    // настоящий сотрудник, прогресс с этого устройства
      team: {}                         // решения руководителя по примерам из команды
    };
  }
  function person() {
    return {
      name: '', seenAt: 0,
      lessons: {},                     // урок: { at: экран, fails, done }
      practice: {},                    // практика: { status, at, marks, comment }
      review: 0,                       // когда пройден шаг «Повторение ошибок»
      stats: {},                       // вопрос: { r: верно, w: ошибок }
      mistakes: {},                    // вопрос: { streak, due } - день, когда вернётся
      tests: {},                       // незаконченные проверки
      exam: { run: null, attempts: [] }
    };
  }
  function fill(def, got) { // недостающие поля берём из образца, лишние не теряем
    if (!got || typeof got !== 'object' || Array.isArray(got) !== Array.isArray(def)) return def;
    Object.keys(def).forEach(function (k) {
      if (!(k in got) || got[k] === undefined) got[k] = def[k];
      else if (def[k] && typeof def[k] === 'object') got[k] = fill(def[k], got[k]);
    });
    return got;
  }
  function object(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function count(x) { return Number.isSafeInteger(x) && x >= 0; }
  function clean(map, valid) {
    Object.keys(map).forEach(function (id) {
      if (!object(map[id]) || !valid(map[id], id)) delete map[id];
    });
  }
  function restore(d) {
    var L = window.Logic, p = d.me, C = L.course;
    if (d.role !== 'learner' && d.role !== 'lead') d.role = null;
    if (typeof p.name !== 'string') p.name = '';
    if (!count(p.seenAt)) p.seenAt = 0;
    if (!count(p.review)) p.review = 0;
    if (typeof d.brand.name !== 'string') delete d.brand.name;
    if (typeof d.brand.color !== 'string' || !/^#[a-f0-9]{6}$/i.test(d.brand.color)) delete d.brand.color;
    if (typeof d.brand.logo !== 'string' || !/^data:image\/png;base64,/.test(d.brand.logo)) delete d.brand.logo;
    clean(p.lessons, function (x, id) {
      if (!L.lessons[id] && !L.drinks[id]) return false;
      if (!count(x.at) || x.at > (L.lessons[id] ? L.lessons[id].screens.length : 2)) x.at = 0;
      if (!count(x.fails)) x.fails = 0;
      if (!count(x.done)) delete x.done;
      return true;
    });
    function practice(x, id) {
      if (!L.practices[id] || !count(x.at)) return false;
      if (typeof x.comment !== 'string') delete x.comment;
      if (x.status === 'ready') { delete x.marks; return true; }
      return L.validMarks(id, x.marks) && x.status === (x.marks.every(Boolean) ? 'passed' : 'repeat');
    }
    clean(p.practice, practice);
    clean(d.team, function (m, id) {
      if (!object(m.practice) || !window.VENUE.team.some(function (x) { return x.id === id; })) return false;
      clean(m.practice, practice);
      return true;
    });
    clean(p.stats, function (x, id) { return L.Q[id] && count(x.r) && count(x.w); });
    clean(p.mistakes, function (x, id) {
      return L.Q[id] && count(x.streak) && x.streak < C.rules.repeatDays.length && count(x.due);
    });

    function session(t) {
      return object(t) && object(t.answers) && count(t.seed) && Array.isArray(t.ids) &&
        t.ids.length > 0 && t.ids.length <= window.VENUE.questions.length &&
        t.ids.every(function (id, i) { return typeof id === 'string' && L.Q[id] && t.ids.indexOf(id) === i; });
    }
    function cursor(t) { return count(t.i) && t.i < t.ids.length; }
    clean(p.tests, function (t, key) {
      if (!session(t) || !cursor(t) || t.key !== key || (t.finished !== undefined && t.finished !== true)) return false;
      if (t.kind === 'review') {
        if (['all', 'exam', 'today'].indexOf(key) < 0) return false;
      } else {
        if ((!L.lessons[key] && !L.drinks[key]) || (t.kind !== 'lesson' && t.kind !== 'fix')) return false;
        if (!count(t.fixed) || t.fixed + t.ids.length !== C.rules.lessonQuestions ||
            (t.kind === 'lesson' && t.fixed !== 0) ||
            t.ids.some(function (id) { return L.lessonQuestions(key).indexOf(id) < 0; })) return false;
        if (t.kind === 'fix') t.total = C.rules.lessonQuestions;
      }
      var current = t.ids[t.i], score = 0;
      if (!t.ids.every(function (id, i) {
        var a = t.answers[id];
        if (a === undefined) return !t.finished && i >= t.i;
        if (i > t.i || !object(a) || L.empty(L.Q[id], a.v)) return false;
        a.ok = L.right(L.Q[id], a.v);
        if (a.ok) score++;
        return true;
      })) return false;
      if (!L.validValue(L.Q[current], t.draft, true)) delete t.draft;
      if (t.finished) {
        t.right = score;
        if (t.kind !== 'review') {
          t.total = C.rules.lessonQuestions;
          t.score = t.fixed + score;
          t.passed = t.score >= C.rules.lessonPass;
        }
      }
      return true;
    });
    function exam(t) {
      if (!session(t) || t.ids.length !== C.exam.questions) return false;
      Object.keys(t.answers).forEach(function (id) {
        if (!t.ids.includes(id) || !L.validValue(L.Q[id], t.answers[id], true)) delete t.answers[id];
      });
      return true;
    }
    var r = p.exam.run;
    if (!exam(r) || !cursor(r) || !count(r.start) || !count(r.end) ||
        r.end <= r.start || r.end - r.start > C.exam.minutes * 60000 + 1000) p.exam.run = null;
    p.exam.attempts = p.exam.attempts.filter(function (a) {
      if (!exam(a) || !count(a.at)) return false;
      a.wrong = a.ids.filter(function (id) { return !L.right(L.Q[id], a.answers[id]); });
      a.percent = Math.round((1 - a.wrong.length / a.ids.length) * 100);
      a.passed = a.percent >= C.exam.pass;
      return true;
    });
    return d;
  }

  // переход со старой версии данных: добавлять сюда по одному шагу
  var UPGRADE = {};

  function load() {
    var raw = null, d;
    try { raw = window.localStorage.getItem(KEY); } catch (e) { works = false; }
    newer = false;
    if (!raw) return fresh();
    try { d = JSON.parse(raw); } catch (e) { return fresh(); }
    if (d && typeof d.version === 'number' && d.version > VERSION) { newer = true; works = false; return fresh(); }
    if (!d || typeof d.version !== 'number') return fresh();
    while (d.version < VERSION) { if (!UPGRADE[d.version]) return fresh(); d = UPGRADE[d.version](d); }
    return restore(fill(fresh(), d));
  }
  function save() {
    if (newer) return false;
    try { window.localStorage.setItem(KEY, JSON.stringify(memory)); works = true; } catch (e) { works = false; }
    return works;
  }
  memory = load();
  try { window.localStorage.setItem(KEY + ':check', '1'); window.localStorage.removeItem(KEY + ':check'); } catch (e) { works = false; }

  window.Store = {
    get data() { return memory; },
    get works() { return works; },
    save: save,
    person: person,
    reset: function () { memory = fresh(); save(); },
    // другая вкладка изменила данные
    onChange: function (fn) { window.addEventListener('storage', function (e) { if (e.key === KEY) { memory = load(); fn(); } }); }
  };
})();
