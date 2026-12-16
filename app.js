/* Экран: карточка, управление показом и режим «Налей сам».
   Вся картинка берётся из движка, здесь только время и кнопки. */
(function () {
  'use strict';
  var data = window.TRAINER_DATA, T = window.Trainer, drink = data.drinks[0], steps = drink.steps, N = steps.length;
  var clamp = T.clamp, ease = T.ease, smooth = T.smooth;
  function $(id) { return document.getElementById(id); }
  function each(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); }
  var root = document.documentElement, home = $('home'), slot = $('slot'), sheet = $('sheet'), card = $('card'), ui = $('ui'), stage = $('stage'), head = document.querySelector('.top'), view = $('view');
  var engine = new T.Engine(view, data, drink);
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- данные в разметку ---------- */
  Object.keys(data.colors).forEach(function (k) { root.style.setProperty('--' + k, data.colors[k]); });
  each('[data-venue]', function (e) { e.textContent = data.venue.name; });
  each('[data-logo]', function (e) { e.innerHTML = data.venue.logo; });
  each('[data-drink]', function (e) { e.textContent = drink.name; });
  each('[data-demo]', function (e) { e.textContent = data.texts.demo; e.href = data.texts.demoUrl; });
  $('lead').textContent = data.texts.lead; $('note').textContent = data.texts.note; $('cardOpen').textContent = data.texts.open;
  $('cardMeta').textContent = plural(data.sizes.length, ['размер', 'размера', 'размеров']) + ', ' + plural(N, ['шаг', 'шага', 'шагов']);
  function plural(n, w) { return n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? w[0] : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? w[1] : w[2]); }
  function fill(text) { var r = engine.recipe(size); return text.replace(/\{(\w+)\}/g, function (m, k) { return k in r ? r[k] : m; }); }

  /* ---------- состояние экрана ---------- */
  var mode = 'closed';              // closed, opening, open, closing
  var o = 0, intro = 0, closeFrom = 1, closeT = 0, snap = null;
  var pos = 0, goal = 0, fastTo = 0, paused = false, whole = false;   // pos: 2.4 = шаг 3, прогресс 0.4
  var size = data.defaultSize, sizeNow = size, sizeFrom = size, sizeT = 1;
  var partsOn = false, partsK = 0;
  var blend = 1, blendFrom = null;  // мягкий переход между дальними кадрами
  var free = null;
  var vw = 0, vh = 0, stageBox = { x: 0, y: 0, w: 1, h: 1 };
  var raf = 0, last = 0, dirty = true, shownKey = '', lastShow = null;

  function showState() {
    if (free) return free.done ? resultState() : engine.freeState(free.i, free.poured, flowOf(free), sizeNow);
    var k = Math.max(1, Math.ceil(pos - 1e-9));
    return lastShow = engine.stateAt(k, clamp(pos - (k - 1), 0, 1), sizeNow);
  }
  function current() {
    var s;
    if (mode === 'closed') return engine.stateAt(0, 0, sizeNow);
    if (mode === 'opening') return engine.stateAt(0, intro, sizeNow);
    if (mode === 'closing') { s = T.lerpState(snap, engine.stateAt(0, 0, sizeNow), ease(closeT)); s.mark.a = snap.mark.a * Math.max(0, 1 - closeT * 6); return s; }
    s = showState();
    if (partsK > 0) s = T.lerpState(s, engine.partsState(sizeNow), ease(partsK));
    if (blend < 1) s = T.lerpState(blendFrom, s, ease(blend));
    return s;
  }
  function mixHex(a, b, t) {
    var r = '#', i; for (i = 1; i < 7; i += 2) r += Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0'); return r;
  }
  function paint() {
    var opt = { plane: mixHex('#C3CECB', data.colors.plane, o) };
    if (mode === 'open') {
      opt.parts = smooth(0.55, 1, partsK);
      if (free && free.done && blend >= 1) opt.marks = { need: engine.recipe(size).total, have: cupTotal(), needText: 'Нужно', haveText: 'У тебя' };
    }
    engine.draw(current(), opt);
  }

  /* ---------- геометрия: карточка растёт до экрана ---------- */
  function layout() {
    vw = root.clientWidth; vh = window.innerHeight;
    ui.style.width = vw + 'px'; ui.style.height = vh + 'px';
    stageBox = { x: stage.offsetLeft, y: stage.offsetTop, w: Math.max(50, stage.offsetWidth), h: Math.max(50, stage.offsetHeight), top: 0 };
    if (head.offsetLeft < stageBox.x + stageBox.w / 2) stageBox.top = head.offsetHeight;
    engine.resize(stageBox.w, stageBox.h, window.devicePixelRatio, stageBox.top);
    place(); dirty = true; run();
  }
  function place() {
    var r = slot.getBoundingClientRect(), e = o, closed = mode === 'closed', fr = engine.frame(), mid = (stageBox.h + stageBox.top) / 2;
    var x = r.left * (1 - e), y = r.top * (1 - e), w = r.width + (vw - r.width) * e, h = r.height + (vh - r.height) * e;
    var textH = card.clientHeight ? card.clientHeight - card.firstElementChild.offsetTop : 130;
    var artH = r.height - textH, k0 = Math.min(r.width / fr.w, artH / (fr.h * 0.7)), k = k0 + (1 - k0) * e;
    var cx = (r.left + r.width / 2) * (1 - e) + (stageBox.x + stageBox.w / 2) * e;
    var cy = (r.top + artH / 2 + 4) * (1 - e) + (stageBox.y + mid) * e - Math.sin(Math.PI * e) * 26;
    var st = sheet.style;
    st.position = closed ? 'absolute' : 'fixed';
    st.left = (closed ? r.left + window.scrollX : x) + 'px'; st.top = (closed ? r.top + window.scrollY : y) + 'px';
    st.width = w + 'px'; st.height = h + 'px'; st.borderRadius = 8 * (1 - e) + 'px';
    st.background = mixHex(data.colors.plane, data.colors.bg, e);
    ui.style.left = -x + 'px'; ui.style.top = -y + 'px';
    ui.style.opacity = smooth(0.6, 1, e); ui.style.visibility = e > 0.5 ? 'visible' : 'hidden';
    card.style.opacity = 1 - smooth(0, 0.35, e); card.style.visibility = e > 0.4 ? 'hidden' : 'visible';
    view.style.transform = 'translate(' + (cx - x - stageBox.w / 2 * k) + 'px,' + (cy - y - mid * k) + 'px) scale(' + k + ')';
  }

  /* ---------- часы ---------- */
  function run() { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0;
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0, busy = advance(dt);
    last = now;
    if (busy || dirty) { dirty = false; paint(); texts(); }
    if (busy) raf = requestAnimationFrame(tick); else last = 0;
  }
  function advance(dt) {
    var busy = false, sec, nx, lim;
    if (mode === 'opening') {
      intro = Math.min(1, intro + dt / drink.intro.seconds); o = ease(clamp(intro * 1.25, 0, 1)); place(); busy = true;
      if (intro >= 1) { mode = 'open'; o = 1; place(); go(1); }
    } else if (mode === 'closing') {
      closeT = Math.min(1, closeT + dt / 0.75); o = closeFrom * (1 - ease(closeT)); busy = true;
      if (closeT >= 1) closed(); else place();
    }
    if (mode !== 'open') return busy;
    if (sizeT < 1) { sizeT = Math.min(1, sizeT + dt / 0.5); sizeNow = sizeFrom + (size - sizeFrom) * ease(sizeT); busy = true; }
    if (partsK !== (partsOn ? 1 : 0)) { partsK = clamp(partsK + (partsOn ? dt : -dt) / 0.55, 0, 1); busy = true; }
    if (blend < 1) { blend = Math.min(1, blend + dt / 0.5); return true; }
    if (free) return pourTick(dt) || busy;
    if (partsK > 0) return busy;
    if (pos !== goal && !paused) {
      busy = true;
      if (pos > goal) pos = Math.max(goal, pos - dt / 0.6);
      else {
        nx = Math.floor(pos + 1e-9); lim = Math.min(goal, nx + 1); sec = pos < fastTo - 1e-9 ? 0.3 : steps[nx].seconds;
        pos = Math.min(lim, pos + dt / sec); if (Math.abs(pos - Math.round(pos)) < 1e-9) pos = Math.round(pos);
      }
      if (pos === goal) { whole = false; dirty = true; }
    }
    return busy;
  }

  /* ---------- показ по шагам ---------- */
  function shown() { // какой шаг сейчас на экране, с 1
    var f = Math.floor(pos + 1e-9);
    return pos === goal || pos > goal ? Math.max(1, Math.ceil(pos - 1e-9)) : Math.min(N, f + 1);
  }
  function go(g) { goal = clamp(g, 0, N); if (calm.matches) pos = goal = Math.max(1, goal); dirty = true; run(); }
  function partsOff() { if (partsOn) { partsOn = false; if (calm.matches) partsK = 0; } }
  function next() {
    if (mode !== 'open' || free) return;
    partsOff(); paused = false;
    if (pos >= goal) { if (pos > goal) { goal = pos = Math.round(Math.ceil(pos)); } fastTo = 0; return go(pos + 1); }
    if (whole) fastTo = Math.floor(pos + 1e-9) + 1; else { fastTo = goal; go(goal + 1); }
    if (fastTo >= N) go(N);
    run();
  }
  function prev() {
    if (mode !== 'open' || free) return;
    partsOff(); paused = false; whole = false; fastTo = 0;
    go(pos > goal ? goal - 1 : Math.ceil(pos - 1e-9) - 1);
  }
  function jump(from, to) { // переход на любой шаг
    if (mode !== 'open') return;
    var s = current();
    partsOn = false; partsK = 0; free = null; paused = false; whole = to - from > 1; fastTo = 0;
    pos = from; goal = to;
    if (calm.matches) pos = goal; else { blendFrom = s; blend = 0; }
    dirty = true; run();
  }
  function pause() {
    if (mode !== 'open' || free) return;
    if (partsOn) return next();
    if (pos === goal) return pos < N ? next() : jump(0, 1);
    paused = !paused; dirty = true; run();
  }

  /* ---------- открыть и закрыть ---------- */
  function open() {
    if (mode !== 'closed') return;
    layout();
    mode = 'opening'; intro = 0; pos = goal = 0; paused = whole = partsOn = false; partsK = 0; free = null; blend = 1; shownKey = '';
    document.body.classList.add('open'); home.inert = true; card.tabIndex = -1;
    if (calm.matches) { mode = 'open'; o = intro = 1; place(); go(1); }
    $('next').focus({ preventScroll: true });
    run();
  }
  function close() {
    if (mode !== 'open' && mode !== 'opening') return;
    if (free) free.hold = false;
    snap = current(); closeFrom = o; closeT = 0; mode = 'closing';
    document.body.classList.remove('open');
    if (calm.matches) closed();
    run();
  }
  function closed() {
    mode = 'closed'; o = 0; free = null; partsOn = false; partsK = 0; blend = 1; sizeNow = size; sizeT = 1;
    home.inert = false; card.tabIndex = 0; place(); dirty = true; run();
    card.focus({ preventScroll: true }); $('live').textContent = '';
  }

  function setSize(z) {
    if (z === size) return;
    sizeFrom = sizeNow; size = z; sizeT = calm.matches ? 1 : 0; if (calm.matches) sizeNow = size;
    if (free) startFree();
    shownKey = ''; dirty = true; run();
  }

  /* ---------- «Налей сам» ---------- */
  function startFree() {
    var s = current();
    free = { i: 0, poured: drink.free.map(function () { return 0; }), a: 1, b: 1, t: 0, drop: 1, k: 0, rest: 0, since: 9, hold: false, full: false, done: false };
    partsOn = false; partsK = 0; paused = false;
    if (!calm.matches) { blendFrom = s; blend = 0; }
    dirty = true; texts(); $('hold').focus({ preventScroll: true }); run();
  }
  function flowOf(f) {
    return { a: f.a, b: f.b, t: f.t, drop: f.drop < 1 ? f.drop : 0, k: f.k, rest: f.rest, slosh: f.since < 2.2 && !calm.matches ? 0.035 * Math.sin(f.since * 12) * Math.exp(-2.6 * f.since) * (1 - f.since / 2.2) : 0 };
  }
  function cupTotal(f) { // мл в чашке по налитым объёмам
    var r = engine.recipe(size), sum = 0; f = f || free;
    drink.free.forEach(function (q, j) { Object.keys(q.gives).forEach(function (k) { sum += f.poured[j] / r[q.amount] * r[q.gives[k]]; }); });
    return sum;
  }
  function pourTick(dt) {
    var f = free, q = drink.free[f.i], r = engine.recipe(size), per = 0, room, add;
    if (f.done) return false;
    if (f.hold && !f.full) {
      f.t += dt; f.k = Math.min(1, f.k + dt / 0.14); f.rest = Math.max(0, f.rest - dt / 0.3);
      if (f.b < 1) f.b = Math.min(1, f.b + dt / 0.16);
      else {
        Object.keys(q.gives).forEach(function (k) { per += r[q.gives[k]] / r[q.amount]; });
        room = Math.max(0, (engine.vessel(size).cap - cupTotal()) / per); add = q.rate * dt;
        if (add >= room) { add = room; f.full = true; letGo(); }
        f.poured[f.i] += add;
      }
      return true;
    }
    if (f.a < 1) { f.a = Math.min(1, f.a + dt / 0.2); f.t += dt; if (f.a >= 1) f.drop = 0; return true; }
    if (f.drop < 1) { f.drop = Math.min(1, f.drop + dt / 0.28); f.since = 0; return true; }
    f.k = Math.max(0, f.k - dt / 0.25);
    if (f.since < 2.2) { f.since += dt; f.rest = Math.min(1, f.rest + dt / 1.6); return true; }
    return f.k > 0;
  }
  function canPour() { return free && !free.done && !free.full && mode === 'open' && blend >= 1; }
  function press() {
    if (!canPour() || free.hold) return;
    free.hold = true; free.a = 0; free.b = 0; free.drop = 1; $('hold').classList.add('on'); texts(); run();
  }
  function letGo() {
    if (!free || !free.hold) return;
    free.hold = false; $('hold').classList.remove('on'); texts(); run();
  }
  function freeNext() {
    if (!free || free.hold || !free.poured[free.i]) return;
    var s = current();
    if (free.i < drink.free.length - 1 && !free.full) { free.i++; free.a = free.b = 1; free.drop = 1; free.since = 9; free.k = 0; free.rest = 0; }
    else free.done = true;
    if (!calm.matches) { blendFrom = s; blend = 0; }
    dirty = true; texts(); $(free.done ? 'retry' : 'hold').focus({ preventScroll: true }); run();
  }
  function resultState() {
    var s = engine.partsState(sizeNow), p = engine.freeState(drink.free.length - 1, free.poured, { a: 1, b: 1, t: 0, drop: 0, rest: 1 }, sizeNow);
    ['coffee', 'milk', 'foam', 'crema', 'stir', 'settle', 'blob', 'pull'].forEach(function (k) { s.cup[k] = p.cup[k]; });
    return s;
  }
  function verdict(diff) { var i = 0; while (diff > drink.verdicts[i][0]) i++; return drink.verdicts[i][1]; }

  /* ---------- тексты и кнопки ---------- */
  data.sizes.forEach(function (z) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = z; b.setAttribute('aria-label', z + ' мл');
    b.onclick = function () { setSize(z); }; $('sizes').appendChild(b);
  });
  var bars = steps.map(function (st, i) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'step';
    b.innerHTML = '<span class="step-n" aria-hidden="true"></span><span class="step-name"></span><span class="bar"><i></i></span>';
    b.children[0].textContent = i + 1; b.children[1].textContent = st.title; b.setAttribute('aria-label', 'Шаг ' + (i + 1) + '. ' + st.title);
    b.onclick = function () { jump(i, i + 1); }; $('steps').appendChild(b);
    return b;
  });
  var putted = {};
  function put(id, t) { if (putted[id] !== t) { putted[id] = t; $(id).textContent = t; } }
  function rows(el, list) {
    el.textContent = '';
    list.forEach(function (r) {
      var d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'), s;
      a.textContent = r[0]; if (r[2]) { s = document.createElement('span'); s.className = 'sub'; s.textContent = r[2] + ' '; b.appendChild(s); }
      b.appendChild(document.createTextNode(r[1])); d.appendChild(a); d.appendChild(b); el.appendChild(d);
    });
  }
  function texts() {
    if (mode !== 'open' && mode !== 'opening') return;
    var i = shown(), st = steps[i - 1], r = engine.recipe(size), end = !free && !partsOn && pos === N && goal === N, s, v, m = st.metric, key;
    // то, что меняется каждый кадр
    if (!free) {
      bars.forEach(function (b, j) { var f = clamp(pos - j, 0, 1); if (b.part !== f) { b.part = f; b.children[2].firstChild.style.transform = 'scaleX(' + f + ')'; } });
      if (!end) {
        if (partsOn) v = r.total;
        else {
          s = mode === 'opening' || blend < 1 ? engine.stateAt(i, clamp(pos - i + 1, 0, 1), size) : lastShow || showState();
          v = m.of === 'temp' ? s.jug.temp : m.of === 'total' ? s.cup.coffee + s.cup.milk + s.cup.foam : s.cup[m.of];
        }
        put('num', Math.round(v));
      }
    }
    // остальное только при смене состояния
    key = [mode, i, end, partsOn, paused, size, pos === goal, pos === 0, free && [free.i, free.done, free.full, free.hold, free.poured[free.i] > 0]].join();
    if (key === shownKey) return;
    shownKey = key;
    Array.prototype.forEach.call($('sizes').children, function (b, j) { b.setAttribute('aria-pressed', data.sizes[j] === size); });
    $('steps').hidden = !!free; $('rowExtra').hidden = !!free;
    $('sum').hidden = !end; $('now').hidden = end || !!(free && free.done); $('count').hidden = !!free;
    $('rowPlay').hidden = end || !!free; $('rowEnd').hidden = !end;
    $('rowFree').hidden = !free || free.done; $('rowResult').hidden = $('result').hidden = !(free && free.done);
    $('whole').hidden = calm.matches;
    $('parts').setAttribute('aria-pressed', partsOn);
    put('foot', data.texts.recipeNote);
    if (free) return freeTexts(r);
    bars.forEach(function (b, j) { if (j === i - 1) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    $('prev').disabled = pos === 0; $('pause').disabled = pos === goal && !partsOn;
    $('pause').classList.toggle('paused', paused || partsOn); $('pause').setAttribute('aria-label', paused || partsOn ? 'Продолжить' : 'Пауза');
    put('title', partsOn ? 'Состав' : st.title); put('text', partsOn ? data.texts.partsHint + '.' : st.text);
    put('unit', partsOn ? 'мл' : m.unit); put('countLabel', partsOn ? 'итого в чашке' : fill(m.label));
    view.setAttribute('aria-label', partsOn ? drink.name + ': ' + drink.parts.map(function (p) { return p.name + ' ' + r[p.material] + ' мл'; }).join(', ') : fill(st.alt));
    if (end) rows($('sum'), [['Размер', size + ' мл'], ['Эспрессо', r.coffee + ' мл'], ['Молоко', r.milk + ' мл'], ['Температура', drink.temperature.label], ['Пена', r.foam + ' мл'], ['Итого', r.total + ' мл']]);
    say(partsOn ? view.getAttribute('aria-label') + '. ' + data.texts.partsHint : 'Шаг ' + i + ' из ' + N + '. ' + st.title + '. ' + st.text + ' ' + fill(st.alt) + (end ? ' Итого: эспрессо ' + r.coffee + ' мл, молоко ' + r.milk + ' мл, ' + drink.temperature.label + ', пена ' + r.foam + ' мл.' : ''));
  }
  var said = '';
  function say(t) { if (t !== said) { said = t; $('live').textContent = t; } }
  function freeTexts(r) {
    var q = drink.free[free.i], list;
    if (!free.done) {
      put('title', q.name); put('text', free.full ? 'Чашка полная.' : q.text); put('hold', q.button); put('freeNext', free.full ? 'Проверить' : q.done);
      $('hold').disabled = free.full; $('freeNext').disabled = free.hold || !(free.poured[free.i] > 0);
      view.setAttribute('aria-label', 'Чашка в разрезе, ' + q.name.toLowerCase() + ' льётся, пока нажата кнопка.');
      return say('Налей сам. ' + q.name + '. ' + $('text').textContent);
    }
    list = drink.free.map(function (p, j) {
      var need = r[p.amount], have = Math.round(free.poured[j]);
      return [p.name + (free.full && j === free.i ? ', чашка полная' : ''), verdict(Math.abs(need - have)), 'Нужно ' + need + ' мл, у тебя ' + have + ' мл.'];
    });
    rows($('result'), list);
    view.setAttribute('aria-label', 'Чашка в разрезе, отмечены верный уровень и твой.');
    say(list.map(function (l) { return l[0] + '. ' + l[2] + ' ' + l[1]; }).join('. '));
  }

  /* ---------- события ---------- */
  card.onclick = open; $('close').onclick = close; $('next').onclick = next; $('prev').onclick = prev; $('pause').onclick = pause;
  $('again').onclick = function () { jump(0, 1); $('next').focus({ preventScroll: true }); };
  $('whole').onclick = function () { jump(0, N); };
  $('parts').onclick = function () {
    if (mode !== 'open' || free) return;
    partsOn = !partsOn; if (calm.matches) partsK = partsOn ? 1 : 0;
    dirty = true; run();
  };
  $('free').onclick = startFree; $('retry').onclick = startFree; $('freeNext').onclick = freeNext;
  $('toShow').onclick = function () { var s = current(); free = null; pos = goal = N; if (!calm.matches) { blendFrom = s; blend = 0; } dirty = true; run(); $('free').focus({ preventScroll: true }); };

  var hold = $('hold'), pid = null;
  hold.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    pid = e.pointerId; try { hold.setPointerCapture(pid); } catch (x) { /* палец уже убран */ }
    press();
  });
  hold.addEventListener('pointermove', function (e) {
    if (e.pointerId !== pid || !free || !free.hold) return;
    var r = hold.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) letGo();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { hold.addEventListener(n, function () { pid = null; letGo(); }); });
  hold.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  hold.addEventListener('touchstart', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
  hold.addEventListener('dragstart', function (e) { e.preventDefault(); });

  function onButton() { var a = document.activeElement; return a && a !== hold && a !== document.body && a.matches('button, a') && a.matches(':focus-visible') ? a : null; }
  document.addEventListener('keydown', function (e) {
    if (mode === 'closed' || mode === 'closing' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); return close(); }
    if (free) {
      if ((e.key === ' ' || e.key === 'Enter' && document.activeElement === hold) && !free.done && !onButton()) { e.preventDefault(); if (!e.repeat) press(); }
      return;
    }
    if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    else if (e.key === ' ') {
      var b = onButton();
      if (b && b !== $('next') && b !== $('pause')) return; // выбранная с клавиатуры кнопка работает сама
      e.preventDefault(); if (!e.repeat) pause();
    }
  });
  document.addEventListener('keyup', function (e) {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (free && free.hold) { e.preventDefault(); letGo(); }
    else if (e.key === ' ' && mode !== 'closed' && !onButton()) e.preventDefault();
  });
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { letGo(); if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; } else { dirty = true; run(); }
  });
  window.addEventListener('resize', layout);
  if (window.ResizeObserver) new ResizeObserver(function () { if (mode === 'closed') place(); else if (stage.offsetHeight !== stageBox.h || stage.offsetWidth !== stageBox.w) layout(); }).observe(stage);

  /* для проверки и обложек: точный кадр по шагу, прогрессу и размеру */
  T.app = {
    engine: engine,
    seek: function (k, p, z) { if (z) { size = sizeNow = z; sizeT = 1; } if (mode !== 'open') { layout(); mode = 'open'; o = 1; home.inert = true; document.body.classList.add('open'); place(); } free = null; blend = 1; partsK = 0; partsOn = false; pos = k - 1 + p; goal = p < 1 ? k : pos; paused = p < 1; shownKey = ''; paint(); texts(); },
    info: function () { return { mode: mode, pos: pos, goal: goal, size: size, sizeNow: sizeNow, free: free, paused: paused, blend: blend, partsK: partsK }; }
  };

  layout(); texts();
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('600 16px Geologica', 'мл'), document.fonts.load('600 16px Geologica', '0')]).then(layout, layout);
})();
