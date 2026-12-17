'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');

function boot(raw) {
  const data = new Map([['trainer:demo', raw]]);
  const w = vm.createContext({
    VENUE: { id: 'demo' },
    localStorage: { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) }
  });
  w.window = w;
  for (const f of ['brand', 'drinks', 'lessons', 'questions', 'course', 'team'].map(f => 'venues/demo/' + f).concat('logic', 'storage', 'demo')) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f + '.js'), 'utf8'), w);
  }
  return { L: w.Logic, p: w.Store.data.me, S: w.Store, D: w.Demo, saved: () => data.get('trainer:demo') };
}
function correct(q) {
  if (q.items || q.pairs) return (q.items || q.pairs).map((_, i) => i);
  if (q.type === 'fix') return q.bad;
  return q.type === 'many' ? q.right.slice() : q.right[0];
}
function wrong(q) {
  const v = correct(q);
  if (q.items || q.pairs) return v.reverse();
  if (q.type === 'many') return v.length > 1 ? v.slice(1) : [(v[0] + 1) % q.options.length];
  return (v + 1) % (q.rows || q.options).length;
}

test('Все типы вопросов, включая неполные и повторяющиеся индексы', () => {
  const { L } = boot();
  for (const q of Object.values(L.Q)) {
    assert.ok(L.right(q, correct(q)), q.id);
    assert.ok(!L.right(q, wrong(q)), q.id);
    for (const bad of [null, [], {}, '0', -1, [0, 0], [null]]) assert.ok(!L.right(q, bad), q.id);
    if (q.items || q.pairs) {
      const v = correct(q);
      for (const bad of [v.slice(1), v.slice(0, -1), [...v, v.length], Array(v.length)]) assert.ok(L.empty(q, bad));
    }
  }
});
test('Практика требует всех отметок и отправки наставнику', () => {
  const { L, p } = boot();
  for (const id of Object.keys(L.practices)) {
    const all = L.practices[id].checks.map(() => true);
    assert.equal(L.practiceCheck(p, id, all), false);
    L.practiceReady(p, id);
    for (const bad of [null, [], all.slice(1), [...all, true], all.map(Number), Array(all.length)]) {
      assert.equal(L.practiceCheck(p, id, bad), false);
      assert.equal(p.practice[id].status, 'ready');
    }
    L.practiceCheck(p, id, all.map((_, i) => i !== 0));
    assert.equal(p.practice[id].status, 'repeat');
    L.practiceReady(p, id);
    L.practiceCheck(p, id, all);
    assert.equal(p.practice[id].status, 'passed');
  }
});
test('Перезапуск, черновик, повторная отправка и исправление ошибок', () => {
  let { L, p, S, saved } = boot();
  let t = L.startLesson(p, 'first');
  L.finish(p, t);
  assert.ok(!t.finished);
  t.draft = wrong(L.Q[t.ids[0]]);
  S.save();
  ({ L, p } = boot(saved()));
  t = p.tests.first;
  assert.ok(t.draft !== undefined);
  for (const [i, id] of t.ids.entries()) {
    t.i = i;
    L.answer(p, t, (i < 3 ? wrong : correct)(L.Q[id]));
    L.answer(p, t, correct(L.Q[id]));
    assert.equal(p.stats[id].r + p.stats[id].w, 1);
  }
  L.finish(p, t);
  L.finish(p, t);
  assert.equal(p.lessons.first.fails, 1);
  t = L.startFix(p, 'first');
  assert.equal(t.ids.length, 3);
  t.ids.forEach((id, i) => { t.i = i; L.answer(p, t, (i ? correct : wrong)(L.Q[id])); });
  assert.equal(L.finish(p, t).score, 7);
  assert.ok(p.lessons.first.done);
});
test('Досрочное повторение не меняет серию, сроки 1/3/7', () => {
  const { L, p } = boot();
  const id = Object.keys(L.Q)[0], q = L.Q[id];
  const repeat = v => L.answer(p, L.startReview(p, 'today', [id]), v);
  repeat(wrong(q));
  repeat(correct(q));
  for (const days of [1, 3, 7]) {
    assert.equal(p.mistakes[id].due, L.today() + days);
    p.mistakes[id].due = L.today();
    repeat(correct(q));
  }
  assert.equal(p.mistakes[id], undefined);
});
test('Экзамен, пропуски, порог 90%, единственный итог', () => {
  for (const n of [17, 18]) {
    const { L, p } = boot(), r = L.examStart(p);
    assert.equal(new Set(r.ids).size, 20);
    assert.equal(L.examStart(p), r);
    r.ids.slice(0, n).forEach(id => { r.answers[id] = correct(L.Q[id]); });
    assert.equal(L.examSkipped(r).length, 20 - n);
    assert.equal(L.examFinish(p).passed, n === 18);
    assert.equal(L.examFinish(p), null);
    assert.equal(p.exam.attempts.length, 1);
  }
});
test('Восстановление отдельных записей, битый JSON, новая версия', () => {
  assert.equal(boot('{').p.name, '');
  const future = boot('{"version":2}');
  assert.equal(future.S.save(), false);
  assert.equal(future.saved(), '{"version":2}');
  const { p, S, saved } = boot();
  p.name = 'Ира';
  p.lessons.first = { done: 10, at: 1.5 };
  p.practice['show-ice'] = { at: 1, status: 'passed', marks: [] };
  p.exam = { attempts: [null, {}], run: { ids: ['constructor'] } };
  p.tests.first = { ids: null };
  p.stats.invalid = {};
  S.save();
  const restored = boot(saved()).p;
  assert.equal(restored.name, 'Ира');
  assert.equal(restored.lessons.first.done, 10);
  assert.equal(restored.exam.run, null);
  assert.equal(restored.exam.attempts.length, 0);
  for (const map of [restored.tests, restored.practice, restored.stats]) assert.equal(Object.keys(map).length, 0);
});
test('Сценарии показа переживают перезагрузку без потери прогресса', () => {
  for (const id of ['first', 'mentor', 'before', 'passed']) {
    const { D, S, saved } = boot();
    D.set(id);
    const next = boot(saved());
    assert.equal(JSON.stringify(next.p), JSON.stringify(S.data.me));
    assert.equal(next.D.own(), false);
    assert.equal(next.L.examMissing(next.p).length === 0, ['before', 'passed'].includes(id));
  }
});
