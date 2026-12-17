/* Проигрыватель напитка: время, кнопки и подписи. Картинку рисует engine.js.
   Player(box, напиток, { step, play, onStep, onEnd, endText }) -> { destroy } */
(function () {
  'use strict';
  var T = window.Trainer, clamp = T.clamp, ease = T.ease;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  function Player(box, drink, o) {
    var steps = drink.steps, N = steps.length, size = drink.size, sizeNow = size, dead = false;
    var pos = 0, goal = 0, playing = false, whole = false, parts = false, partsK = 0, from = null, blend = 1, raf = 0, last = 0, dirty = true, shown = -1, ended = false, idle = !o.step; // idle: до первого нажатия показан готовый напиток
    box.innerHTML =
      '<div class="pl-stage"><canvas aria-hidden="true"></canvas></div>' +
      '<div class="pl-head"><div class="kick"><p class="pl-where"></p>' + (o.back || '') + '</div><h1></h1></div><div class="pl-gap"></div>' +
      '<p class="pl-text"></p><p class="pl-num"><b></b><span></span></p>' +
      '<div class="pl-steps" role="group" aria-label="Шаги">' + steps.map(function (s, i) { return '<button type="button" data-step="' + (i + 1) + '" aria-label="Шаг ' + (i + 1) + ': ' + s.title + '"><i><b></b></i><span>' + s.title + '</span></button>'; }).join('') + '</div>' +
      '<div class="pl-foot"><div class="pl-ctl"><button type="button" class="btn" data-do="prev">Назад</button><button type="button" class="btn main" data-do="next">Дальше</button></div>' +
        '<div class="pl-more"><div class="pl-row">' + (drink.sizes.length > 1 ? '<div class="sizes" role="group" aria-label="Объём, мл">' + drink.sizes.map(function (z) { return '<button type="button" data-size="' + z + '" aria-label="' + z + ' мл">' + z + '</button>'; }).join('') + '</div>' : '') + '<button type="button" class="link" data-do="parts" aria-pressed="false">Состав</button>' + (o.links || '') + '</div>' +
        '<div class="pl-row"><button type="button" class="link" data-do="play"></button><button type="button" class="link" data-do="whole">Показать целиком</button></div></div></div>' +
      '<p class="sr" aria-live="polite"></p>';
    var $ = function (s) { return box.querySelector(s); }, canvas = $('canvas'), stage = $('.pl-stage'), bars = box.querySelectorAll('.pl-steps i b'), tabs = box.querySelectorAll('[data-step]');
    var engine = new T.Engine(canvas, window.VENUE.drinks, drink), el = { h: $('h1'), p: $('.pl-text'), num: $('.pl-num b'), unit: $('.pl-num span'), where: $('.pl-where'), prev: $('[data-do=prev]'), next: $('[data-do=next]'), play: $('[data-do=play]'), live: $('.sr'), parts: $('[data-do=parts]') };
    el.h.tabIndex = -1;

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
      el.play.textContent = playing ? 'Пауза' : pos >= N ? 'Сначала' : 'Смотреть'; el.play.hidden = idle;
      el.prev.disabled = pos <= 0; el.prev.hidden = idle;
      el.next.textContent = idle ? 'Смотреть' : end && o.endText ? o.endText : 'Дальше'; el.num.parentNode.style.visibility = idle ? 'hidden' : ''; el.next.disabled = end && !o.onEnd;
      n = (idle ? 'idle' : k) + (parts ? 'p' : '') + size;
      if (n === shown) return;
      shown = n; el.parts.setAttribute('aria-pressed', parts);
      el.where.textContent = drink.name + (idle ? ', ' + N + (N < 5 ? ' шага' : ' шагов') : ', шаг ' + k + ' из ' + N);
      el.h.textContent = idle ? 'Как готовить' : st.title;  el.h.className = /\S{8}/.test(el.h.textContent) ? 'wordy' : ''; el.p.textContent = parts ? window.VENUE.drinks.partsHint : idle ? drink.about + '.' : fill(st.text);
      el.unit.textContent = st.metric.unit + (st.metric.unit === '°C' ? ', ' : ' ') + fill(st.metric.label);
      tabs.forEach(function (b, i) { if (!idle && i + 1 === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      el.live.textContent = idle ? '' : 'Шаг ' + k + ' из ' + N + '. ' + fill(st.alt);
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
      if (busy || dirty) { dirty = false; var s = current(); engine.draw(s, { bare: true, quiet: true, parts: partsK > 0 ? T.smooth(0.55, 1, partsK) : 0 }); texts(s); }
      if (pos >= N && !ended) { ended = true; if (o.onSeen) o.onSeen(); }
      if (busy || playing) raf = requestAnimationFrame(frame); else last = 0;
    }
    function run() { dirty = true; if (!raf && !dead && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
    function jump(a, b, all) { // перейти к месту a и показать до b
      from = current(); idle = false; parts = false; partsK = 0;
      pos = a; goal = b; whole = !!all; playing = b > a; blend = 0; shown = -1;
      if (calm.matches) { pos = b; playing = false; blend = 1; sizeNow = size; }
      run();
    }
    function next() {
      if (parts && !idle) { parts = false; return run(); }
      if (pos >= N) { if (o.onEnd) o.onEnd(); return; }
      if (playing) { var k = Math.floor(pos + 1e-9) + 1; return k >= N ? jump(N, N) : jump(k, whole ? N : k + 1, whole); } // пропустить до следующего шага
      if (idle) return jump(0, 1);
      if (pos === 0 || pos === Math.round(pos)) { goal = pos + 1; if (pos === 0 && blend >= 1) return jump(0, 1); playing = true; if (calm.matches) { pos = goal; playing = false; } return run(); }
      goal = Math.ceil(pos); playing = true; run();
    }
    function prev() { // конец предыдущего шага
      if (pos <= 0) return;
      from = current(); parts = false; partsK = 0; playing = whole = false;
      pos = goal = Math.ceil(pos - 1e-9) - 1; blend = calm.matches ? 1 : 0; shown = -1; run();
    }
    function toggle() {
      if (parts && !idle) { parts = false; return run(); }
      if (pos >= N) return jump(0, 1);
      if (playing) { playing = false; return run(); }
      if (pos === Math.round(pos)) return next();
      goal = whole ? N : Math.ceil(pos); playing = true; run();
    }
    function layout() { // куда поставить посуду, чтобы она не задевала текст
      var w = box.clientWidth, h = box.clientHeight, wide = window.matchMedia('(min-width: 900px)').matches, gap = $('.pl-gap'), o = box.getBoundingClientRect(), p, a, b;
      if (w < 10 || h < 10) return;
      if (wide) {
        a = $('.pl-text').parentNode && $('.pl-head').getBoundingClientRect(); b = $('.pl-num').getBoundingClientRect();
        p = { left: a.right - o.left + 12, right: b.left - o.left - 4, top: 98, edge: Math.round(h * 0.7222), ground: h * 0.802, bottom: $('.pl-steps').getBoundingClientRect().top - o.top - 10, x: w * 0.46, fit: Math.min(h / 190, w / 250), names: 104, text: 17, low: '#FBE9CB' };
      } else {
        a = gap.offsetTop; b = gap.offsetHeight;
        p = { left: 14, right: w - 14, top: a + 14, edge: a + b - 46, ground: a + b - 26, bottom: a + b - 6, x: w / 2, fit: Math.min(b / 138, 7), names: 92, text: 15, low: '#24140C' }; h = a + b + 14;
      }
      stage.style.setProperty('--edge-y', p.edge + 'px');
      // предметы, которые приходят и уходят, растворяются у границы, а не режутся о текст
      a = 'linear-gradient(transparent ' + (p.top - (wide ? 26 : 12)) + 'px, #000 ' + (p.top - 2) + 'px)'; b = 'linear-gradient(90deg, transparent ' + (p.left - 26) + 'px, #000 ' + p.left + 'px, #000 ' + p.right + 'px, transparent ' + (p.right + 26) + 'px)';
      canvas.style.webkitMaskImage = canvas.style.maskImage = wide ? a + ',' + b : a; canvas.style.webkitMaskComposite = 'source-in'; canvas.style.maskComposite = 'intersect';
      engine.resize(w, h, Math.min(2, window.devicePixelRatio || 1), 0, p); run();
    }
    function sizes() { box.querySelectorAll('[data-size]').forEach(function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-size') === size); }); }
    function click(e) {
      var b = e.target.closest('button'), d, k; if (!b) return; d = b.getAttribute('data-do'); k = +b.getAttribute('data-step');
      if (k) jump(k - 1, k);
      if (d === 'parts') { parts = !parts; playing = false; if (calm.matches) partsK = parts ? 1 : 0; run(); }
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
    box.addEventListener('click', click);
    document.addEventListener('keydown', keys); document.addEventListener('visibilitychange', vis);
    sizes(); watch.observe(box); layout();
    if (o.step) { pos = goal = o.step - 1; if (calm.matches) pos = goal = o.step; else { goal = o.step; playing = true; } } // показать нужный шаг
    run();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!dead) layout(); });
    this.destroy = function () { dead = true; cancelAnimationFrame(raf); watch.disconnect(); document.removeEventListener('keydown', keys); document.removeEventListener('visibilitychange', vis); };
    this.info = function () { return { pos: pos, goal: goal, playing: playing, size: size, total: engine.fullness(stateFor(pos).cup) }; };
    this.seek = function (k, p, z) { if (z) { size = sizeNow = z; sizes(); } pos = goal = k - 1 + p; playing = false; blend = 1; idle = false; parts = false; partsK = 0; shown = -1; run(); };
  }
  window.Player = Player;
})();
