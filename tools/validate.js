/* Проверка данных заведения: node tools/validate.js [папка]
   Ловит вопросы без ответа, битые ссылки, повторы и состав, который не сходится. */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var id = process.argv[2] || 'demo', dir = path.join(__dirname, '..', 'venues', id), box = { VENUE: { id: id } }, bad = [];
vm.createContext(box);
['brand', 'drinks', 'lessons', 'questions', 'course', 'team'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(dir, f + '.js'), 'utf8'), box, f + '.js'); });
var V = box.VENUE, D = V.drinks, C = V.course, Q = {}, L = {}, K = {}, P = {}, T = {};
function need(ok, text) { if (!ok) bad.push(text); }
function uniq(list, name) { need(new Set(list).size === list.length, name + ': есть повторы'); }
D.list.forEach(function (d) { K[d.id] = d; }); V.lessons.forEach(function (l) { L[l.id] = l; });
C.practices.forEach(function (p) { P[p.id] = p; }); C.topics.forEach(function (t) { T[t.id] = t; });
uniq(D.list.map(function (d) { return d.id; }).concat(V.lessons.map(function (l) { return l.id; })), 'Уроки и напитки');

function ref(r, where) {
  var p = String(r).split(':'), n = +p[2];
  if (p[0] === 'step') return need(K[p[1]] && n >= 1 && n <= K[p[1]].steps.length, where + ': нет шага ' + r);
  if (p[0] === 'card') return need(K[p[1]] && K[p[1]].tech, where + ': нет техкарты ' + r);
  if (p[0] === 'lesson') return need(L[p[1]] && n >= 1 && n <= L[p[1]].screens.length, where + ': нет экрана ' + r);
  need(false, where + ': непонятная ссылка ' + r);
}

/* вопросы */
var types = ['one', 'many', 'case', 'order', 'match', 'fix'], longest = 0, single = 0, table = {}, texts = [];
V.questions.forEach(function (q) {
  var w = 'Вопрос ' + q.id, o = q.options || [], lens;
  need(!Q[q.id], w + ': номер повторяется'); Q[q.id] = q; texts.push(q.q + JSON.stringify(q.options || q.items || q.pairs || q.rows));
  need(T[q.topic], w + ': нет темы ' + q.topic); need(types.indexOf(q.type) >= 0, w + ': неизвестный тип');
  need(q.q && q.why, w + ': нет текста или объяснения'); ref(q.ref, w);
  if (q.type === 'one' || q.type === 'case' || q.type === 'many') {
    uniq(o, w); need(o.length >= 4, w + ': мало вариантов');
    need(q.right && q.right.length && q.right.every(function (i) { return o[i] !== undefined; }), w + ': нет верного ответа');
    if (q.type === 'many') need(q.right.length > 1 && q.right.length < o.length, w + ': нужно больше одного верного и хотя бы один неверный');
    else {
      need(q.right.length === 1, w + ': верный ответ должен быть один');
      single++; lens = o.map(function (x) { return x.length; });
      if (lens.every(function (n, i) { return i === q.right[0] || n < lens[q.right[0]]; })) longest++;
    }
  }
  if (q.type === 'order') { need(q.items && q.items.length >= 3, w + ': мало шагов'); uniq(q.items, w); }
  if (q.type === 'match') { need(q.pairs && q.pairs.length >= 3, w + ': мало пар'); uniq(q.pairs.map(function (p) { return p[0]; }), w); uniq(q.pairs.map(function (p) { return p[1]; }), w); }
  if (q.type === 'fix') need(q.rows && q.rows[q.bad] && q.fixed, w + ': не указана строка с ошибкой');
  table[q.topic] = table[q.topic] || {}; table[q.topic][q.type] = (table[q.topic][q.type] || 0) + 1;
});
uniq(texts, 'Вопросы');
need(longest / single < 0.45, 'Верный ответ слишком часто самый длинный: ' + longest + ' из ' + single);

/* напитки: состав сходится с итогом, вопросы про состав сходятся с рецептом */
D.list.forEach(function (d) {
  var w = 'Напиток ' + d.id;
  need(T[d.topic], w + ': нет темы'); need(D.vessels[d.vessel], w + ': нет посуды ' + d.vessel); need(d.sizes.indexOf(d.size) >= 0, w + ': размер по умолчанию не из списка');
  d.sizes.forEach(function (z) {
    var r = d.recipe[z], sum = 0;
    if (!r) return need(false, w + ': нет рецепта ' + z);
    ['coffee', 'water', 'milk', 'foam', 'ice'].forEach(function (k) { sum += r[k] || 0; });
    need(sum === r.total, w + ' ' + z + ': сумма ' + sum + ', итого ' + r.total);
    need(r.total <= D.vessels[d.vessel].capacity[z], w + ' ' + z + ': не помещается в посуду');
    d.tech.rows.forEach(function (x) { need(r[x[1]] > 0, w + ': в рецепте нет строки ' + x[0]); });
    V.questions.forEach(function (q) {
      (q.pairs || []).forEach(function (p) {
        if (p[0] !== d.name + ' ' + z) return;
        var got = (p[1].match(/\d+/g) || []).map(Number).sort().join(), want = ['matcha', 'coffee', 'water', 'milk', 'foam', 'ice'].map(function (k) { return r[k]; }).filter(Boolean).sort().join();
        need(got === want, 'Вопрос ' + q.id + ': состав «' + p[0] + '» ' + got + ', в рецепте ' + want);
      });
    });
  });
  need(d.tech.order.length >= 3 && d.tech.say && d.tech.dish && d.tech.heat && d.tech.errors.length, w + ': техкарта не заполнена');
  V.questions.forEach(function (q) { if (q.type === 'order' && q.topic === d.topic) need(q.items.join() === d.tech.order.join(), 'Вопрос ' + q.id + ': порядок не совпадает с техкартой'); });
});

/* уроки и программа */
function ofTopic(t) { return V.questions.filter(function (q) { return q.topic === t; }).map(function (q) { return q.id; }); }
function quiz(list, w, id) { uniq(list, w); list.forEach(function (q) { need(Q[q], w + ': нет вопроса ' + q); need(!used[q], w + ': вопрос ' + q + ' уже есть в проверке «' + used[q] + '»'); used[q] = id; need(Q[q] && Q[q].ref.split(':')[1] === id, w + ': ответ на ' + q + ' лежит в другом уроке'); }); need(list.length >= C.rules.lessonQuestions, w + ': меньше ' + C.rules.lessonQuestions + ' вопросов'); }
var seen = {}, used = {}, steps = 0;
V.lessons.forEach(function (l) { need(l.screens.length >= 4 && l.screens.length <= 6, 'Урок ' + l.id + ': экранов ' + l.screens.length); quiz(l.quiz, 'Урок ' + l.id, l.id); });
D.list.forEach(function (d) { quiz(ofTopic(d.topic), 'Напиток ' + d.id, d.id); });
V.questions.forEach(function (q) {
  need(used[q.id], 'Вопрос ' + q.id + ' не входит ни в один урок');
  if (q.type === 'order' && q.ref.indexOf('lesson') === 0) { var p = q.ref.split(':'), s = L[p[1]] && L[p[1]].screens[p[2] - 1]; need(s && s.order && s.order.join() === q.items.join(), 'Вопрос ' + q.id + ': порядок не совпадает с уроком'); }
});
C.days.forEach(function (day, n) {
  day.steps.forEach(function (s) {
    var w = 'День ' + (n + 1) + ', ' + s.id, list = []; steps++;
    need(!seen[s.id], w + ': шаг повторяется'); seen[s.id] = n + 1;
    if (s.type === 'lesson') { need(L[s.id], w + ': нет урока'); list = L[s.id] ? L[s.id].quiz : []; }
    else if (s.type === 'drink') { need(K[s.id], w + ': нет напитка'); list = K[s.id] ? ofTopic(K[s.id].topic) : []; }
    else if (s.type === 'practice') { need(P[s.id], w + ': нет практики'); if (P[s.id]) need(seen[P[s.id].drink], w + ': практика раньше урока'); }
    else need(s.type === 'review' || s.type === 'exam', w + ': неизвестный шаг');
    list.forEach(function (q) { if (Q[q]) need(seen[Q[q].ref.split(':')[1]], w + ': вопрос ' + q + ' про урок, который ещё впереди'); });
  });
});
Object.keys(L).concat(Object.keys(K)).forEach(function (i) { need(seen[i], i + ' не входит в программу'); });
C.practices.forEach(function (p) { need(K[p.drink], p.id + ': нет напитка'); need(p.checks.length >= 5 && p.checks.length <= 6, p.id + ': пунктов ' + p.checks.length); p.checks.forEach(function (c) { ref(c.ref, p.id); }); });
C.topics.forEach(function (t) { need(ofTopic(t.id).length >= C.exam.perTopic, 'Тема ' + t.id + ': мало вопросов для экзамена'); });
need(C.topics.length * C.exam.perTopic <= C.exam.questions, 'Экзамен: тем больше, чем вопросов');

need(Number.isInteger(C.exam.questions) && C.exam.questions <= V.questions.length, 'Недостаточно вопросов для экзамена');
need(C.exam.pass > 0 && C.exam.pass <= 100 && C.exam.minutes > 0, 'Проверь порог и время экзамена');
need(Number.isInteger(C.rules.lessonPass) && C.rules.lessonPass > 0 && C.rules.lessonPass <= C.rules.lessonQuestions, 'Недостижимый порог урока');

/* команда */
V.team.forEach(function (m) {
  (m.done || []).forEach(function (s) { need(seen[s], m.name + ': нет шага ' + s); });
  Object.keys(m.wrong || {}).concat(m.open || []).forEach(function (q) { need(Q[q], m.name + ': нет вопроса ' + q); });
  (m.open || []).forEach(function (q) { need((m.wrong || {})[q], m.name + ': ошибка ' + q + ' открыта, но её не было'); });
  (m.exam || []).forEach(function (a) { need(Math.round((1 - a.wrong.length / C.exam.questions) * 100) === a.percent, m.name + ': процент экзамена не сходится с ошибками'); });
});

/* тексты */
fs.readdirSync(dir).forEach(function (f) { need(!/[–—]/.test(fs.readFileSync(path.join(dir, f), 'utf8')), f + ': длинное тире'); });

console.log('Тема'.padEnd(20) + types.map(function (t) { return t.padStart(7); }).join('') + '  всего');
C.topics.forEach(function (t) { var r = table[t.id] || {}, n = 0; console.log(t.title.padEnd(20) + types.map(function (k) { n += r[k] || 0; return String(r[k] || 0).padStart(7); }).join('') + String(n).padStart(7)); });
console.log('Вопросов ' + V.questions.length + ', шагов программы ' + steps + ', верный ответ самый длинный в ' + longest + ' из ' + single);
if (bad.length) { console.log('\nОшибки:\n- ' + bad.join('\n- ')); process.exit(1); }
console.log('Ошибок нет');
