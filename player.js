/* Проигрыватель напитка: время, кнопки и подписи. Картинку рисует engine.js.
   Player(box, напиток, { step, play, onStep, onEnd, endText }) -> { destroy } */
(function () {
  'use strict';
  var T = window.Trainer, clamp = T.clamp, ease = T.ease, stills = {};
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var ICON = {
    play: '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M6 3.5v13l10-6.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M5 4h3.4v12H5zM11.6 4H15v12h-3.4z" fill="currentColor"/></svg>'
  };

  // готовый напиток одной картинкой: для карточек и списков
  function still(canvas, drink, w, h, opt) {
    var e = new T.Engine(canvas, window.VENUE.drinks, drink), s;
    e.resize(w, h, window.devicePixelRatio || 1, 0);
    s = e.stateAt(drink.steps.length, 1, drink.size); s.steam = 0;
    if (opt && opt.zoom) s.cam.zoom *= opt.zoom;
    if (opt && opt.y) s.cam.y += opt.y;
    e.draw(s, opt && opt.plane ? { plane: opt.plane } : {});
  }

  function Player(box, drink, o) {
    var steps = drink.steps, N = steps.length, size = drink.size, sizeNow = size, dead = false;
    var pos = 0, goal = 0, playing = false, whole = false, parts = false, partsK = 0, from = null, blend = 1, raf = 0, last = 0, dirty = true, shown = -1, ended = false, idle = !o.step; // idle: до первого нажатия показан готовый напиток
    box.innerHTML =
      '<div class="pl-stage' + (drink.sizes.length > 1 ? ' many' : '') + '" style="background:' + drink.scene.color + ';color:' + drink.scene.ink + '">' +
        '<canvas aria-hidden="true"></canvas>' +
        '<p class="pl-hint" hidden>' + window.VENUE.drinks.partsHint + '</p>' +
      '</div>' +
      '<div class="pl-panel">' +
        (drink.sizes.length > 1 ? '<div class="sizes" role="group" aria-label="Объём">' + drink.sizes.map(function (z) { return '<button type="button" data-size="' + z + '">' + z + ' мл</button>'; }).join('') + '</div>' : '') +
        '<div class="pl-bar" aria-hidden="true">' + steps.map(function () { return '<i><b></b></i>'; }).join('') + '</div>' +
        '<div class="pl-head"><div class="pl-text"><h2></h2><p></p></div><p class="pl-num"><b></b> <span></span><small></small></p></div>' +
        '<div class="pl-ctl"><button type="button" class="btn" data-do="prev">Назад</button><button type="button" class="btn sq" data-do="play"></button><button type="button" class="btn main" data-do="next">Дальше</button></div>' +
        '<div class="pl-more"><button type="button" class="link" data-do="whole">Показать целиком</button><label class="switch"><input type="checkbox" data-do="parts"><i aria-hidden="true"></i>Состав</label></div>' +
        '<p class="sr" aria-live="polite"></p>' +
      '</div>';
    var $ = function (s) { return box.querySelector(s); }, canvas = $('canvas'), stage = $('.pl-stage'), bars = box.querySelectorAll('.pl-bar b');
    var engine = new T.Engine(canvas, window.VENUE.drinks, drink), el = { h: $('h2'), p: $('.pl-text p'), num: $('.pl-num b'), unit: $('.pl-num span'), label: $('.pl-num small'), prev: $('[data-do=prev]'), next: $('[data-do=next]'), play: $('[data-do=play]'), live: $('.sr'), hint: $('.pl-hint'), parts: $('[data-do=parts]') };

    function fill(t) { var r = engine.recipe(size); return t.replace(/\{(\w+)\}/g, function (m, k) { return k === 'water' && drink.base === 'water' ? r.coffee : k in r ? r[k] : m; }); }
    function stateFor(x) { var k = Math.min(N - 1, Math.floor(x + 1e-9)); return engine.stateAt(k + 1, x - k, sizeNow); }
    function current() {
      var s = idle ? engine.stateAt(N, 1, sizeNow) : stateFor(pos);
      if (partsK > 0) s = T.lerpState(s, engine.partsState(sizeNow), ease(partsK));
      if (blend < 1) s = T.lerpState(from, s, ease(blend));
      return s;
    }
    function value(of, s) {
      if (Array.isArray(of)) return of.reduce(function (a, k) { return a + s.cup[k]; }, 0);
      return of === 'temp' ? s.jug.temp : of === 'total' ? engine.recipe(sizeNow).total : of === 'smooth' ? (1 - s.cup.raw) * 100 : s.cup[of];
    }
    function stepNow() { return goal > pos || pos === 0 ? Math.min(N, Math.floor(pos + 1e-9) + 1) : Math.max(1, Math.ceil(pos - 1e-9)); }
    function texts(s) {
      var k = stepNow(), st = steps[k - 1], n, end = pos >= N && !parts;
      el.num.textContent = Math.round(value(st.metric.of, stateFor(pos)));
      for (n = 0; n < N; n++) bars[n].style.transform = 'scaleX(' + clamp(pos - n, 0, 1) + ')';
      el.play.innerHTML = playing ? ICON.pause : ICON.play; el.play.setAttribute('aria-label', playing ? 'Пауза' : pos >= N ? 'Смотреть сначала' : 'Смотреть');
      el.prev.disabled = pos <= 0;
      el.next.textContent = idle ? 'Смотреть' : end && o.endText ? o.endText : 'Дальше'; el.num.parentNode.style.visibility = idle ? 'hidden' : ''; el.next.disabled = end && !o.onEnd;
      el.next.classList.toggle('amber', !!(end && o.onEnd));
      el.hint.hidden = !parts;
      if (k === shown) return;
      shown = k; el.h.textContent = st.title; el.p.textContent = fill(st.text); el.unit.textContent = st.metric.unit; el.label.textContent = fill(st.metric.label);
      el.live.textContent = 'Шаг ' + k + ' из ' + N + '. ' + fill(st.alt);
      if (o.onStep) o.onStep(k);
    }
    function frame(now) {
      var dt, k;
      raf = 0; if (dead) return;
      dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
      var busy = false;
      if (sizeNow !== size) { sizeNow += clamp(size - sizeNow, -dt * 260, dt * 260); busy = true; }
      if (partsK !== (parts ? 1 : 0)) { partsK = clamp(partsK + (parts ? dt : -dt) / 0.5, 0, 1); busy = true; }
      if (blend < 1) { blend = Math.min(1, blend + dt / 0.5); busy = true; }
      else if (playing && partsK === 0) {
        k = Math.min(N - 1, Math.floor(pos + 1e-9)); pos = Math.min(goal, k + 1, pos + dt / steps[k].seconds); busy = true;
        if (Math.abs(pos - Math.round(pos)) < 1e-9) pos = Math.round(pos);
        if (pos >= goal) { playing = false; whole = false; dirty = true; }
      }
      if (busy || dirty) { dirty = false; var s = current(); engine.draw(s, partsK > 0 ? { parts: T.smooth(0.55, 1, partsK) } : {}); texts(s); }
      if (pos >= N && !ended) { ended = true; if (o.onSeen) o.onSeen(); }
      if (busy || playing) raf = requestAnimationFrame(frame); else last = 0;
    }
    function run() { dirty = true; if (!raf && !dead && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
    function jump(a, b, all) { // перейти к месту a и показать до b
      from = current(); idle = false; parts = false; el.parts.checked = false; partsK = 0;
      pos = a; goal = b; whole = !!all; playing = b > a; blend = 0; shown = -1;
      if (calm.matches) { pos = b; playing = false; blend = 1; sizeNow = size; }
      run();
    }
    function next() {
      if (parts && !idle) { parts = false; el.parts.checked = false; return run(); }
      if (pos >= N) { if (o.onEnd) o.onEnd(); return; }
      if (playing) { var k = Math.floor(pos + 1e-9) + 1; return k >= N ? jump(N, N) : jump(k, whole ? N : k + 1, whole); } // пропустить до следующего шага
      if (idle) return jump(0, 1);
      if (pos === 0 || pos === Math.round(pos)) { goal = pos + 1; if (pos === 0 && blend >= 1) return jump(0, 1); playing = true; if (calm.matches) { pos = goal; playing = false; } return run(); }
      goal = Math.ceil(pos); playing = true; run();
    }
    function prev() { // конец предыдущего шага
      if (pos <= 0) return;
      from = current(); parts = false; el.parts.checked = false; partsK = 0; playing = whole = false;
      pos = goal = Math.ceil(pos - 1e-9) - 1; blend = calm.matches ? 1 : 0; shown = -1; run();
    }
    function toggle() {
      if (parts && !idle) { parts = false; el.parts.checked = false; return run(); }
      if (pos >= N) return jump(0, 1);
      if (playing) { playing = false; return run(); }
      if (pos === Math.round(pos)) return next();
      goal = whole ? N : Math.ceil(pos); playing = true; run();
    }
    function layout() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (w < 10 || h < 10) return;
      engine.resize(w, h, Math.min(2, window.devicePixelRatio || 1), 0); run();
    }
    function sizes() { box.querySelectorAll('[data-size]').forEach(function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-size') === size); }); }
    function click(e) {
      var b = e.target.closest('button'), d; if (!b) return; d = b.getAttribute('data-do');
      if (b.hasAttribute('data-size')) { size = +b.getAttribute('data-size'); if (calm.matches) sizeNow = size; shown = -1; sizes(); run(); }
      if (d === 'next') next(); if (d === 'prev') prev(); if (d === 'play') toggle(); if (d === 'whole') jump(0, N, true);
    }
    function keys(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') { next(); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { prev(); e.preventDefault(); }
      else if (e.key === ' ' && !e.target.closest('button,a')) { toggle(); e.preventDefault(); }
    }
    function vis() { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; last = 0; } else run(); }
    var watch = new ResizeObserver(layout);
    box.addEventListener('click', click); el.parts.addEventListener('change', function () { parts = el.parts.checked; playing = false; if (calm.matches) partsK = parts ? 1 : 0; run(); });
    document.addEventListener('keydown', keys); document.addEventListener('visibilitychange', vis);
    sizes(); watch.observe(stage); layout();
    if (o.step) { pos = goal = o.step - 1; if (calm.matches) pos = goal = o.step; else { goal = o.step; playing = true; } } // показать нужный шаг
    run();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!dead) run(); });
    this.destroy = function () { dead = true; cancelAnimationFrame(raf); watch.disconnect(); document.removeEventListener('keydown', keys); document.removeEventListener('visibilitychange', vis); };
    this.info = function () { return { pos: pos, goal: goal, playing: playing, size: size, total: engine.fullness(stateFor(pos).cup) }; };
    this.seek = function (k, p, z) { if (z) { size = sizeNow = z; sizes(); } pos = goal = k - 1 + p; playing = false; blend = 1; idle = false; parts = false; partsK = 0; shown = -1; run(); };
  }
  window.Player = Player; window.drinkStill = still;
})();
