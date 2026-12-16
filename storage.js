/* Единственное место, где приложение читает и пишет данные.
   Сейчас это память браузера на этом устройстве. Чтобы перейти на сервер,
   нужно заменить load и save, остальной код про хранение ничего не знает. */
(function () {
  'use strict';
  var VERSION = 1, KEY = 'trainer:' + window.VENUE.id, memory = null, works = true;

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
  // переход со старой версии данных: добавлять сюда по одному шагу
  var UPGRADE = {};

  function load() {
    var raw = null, d;
    try { raw = window.localStorage.getItem(KEY); } catch (e) { works = false; }
    if (!raw) return fresh();
    try { d = JSON.parse(raw); } catch (e) { return fresh(); }
    if (!d || typeof d.version !== 'number' || d.version > VERSION) return fresh();
    while (d.version < VERSION) { if (!UPGRADE[d.version]) return fresh(); d = UPGRADE[d.version](d); }
    return fill(fresh(), d);
  }
  function save() {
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
