/* Движок: состояние сцены и отрисовка.
   stateAt(шаг, прогресс, размер) -> состояние, draw(состояние) -> кадр.
   Никаких часов и Math.random: одинаковый вход всегда даёт одинаковый кадр. */
(function () {
  'use strict';

  var PI = Math.PI, TAU = PI * 2;

  /* ---------- математика ---------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  // равномерный налив с мягким началом и концом
  function trap(t) {
    var r = 0.14, k = 1 / (1 - r);
    t = clamp(t, 0, 1);
    if (t < r) return k * t * t / (2 * r);
    if (t > 1 - r) return 1 - k * (1 - t) * (1 - t) / (2 * r);
    return k * (t - r / 2);
  }
  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var NS = 64, noiseT = (function () {
    var r = rng(7), a = new Float32Array(NS * NS), i;
    for (i = 0; i < a.length; i++) a[i] = r() * 2 - 1;
    return a;
  })();
  function noise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var x0 = xi & 63, x1 = (xi + 1) & 63, y0 = (yi & 63) * NS, y1 = ((yi + 1) & 63) * NS;
    var a = noiseT[y0 + x0], b = noiseT[y0 + x1], c = noiseT[y1 + x0], d = noiseT[y1 + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  var EXP = (function () { var t = new Float32Array(1026), i; for (i = 0; i < 1025; i++) t[i] = Math.exp(-i / 128); return t; })();
  function decay(x) { return x >= 8 ? 0 : EXP[x * 128 | 0]; } // быстрая exp(-x) из таблицы
  function lerpState(a, b, t) {
    if (typeof a === 'number') return typeof b === 'number' ? a + (b - a) * t : a;
    if (a && typeof a === 'object') {
      var o = {}, k;
      for (k in a) o[k] = b && k in b ? lerpState(a[k], b[k], t) : a[k];
      return o;
    }
    return t < 0.5 ? a : b;
  }

  /* ---------- цвет ---------- */
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mixc(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function rgb(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')'; }
  function ramp(stops, n) {
    var out = new Float32Array(n * 3), i, j = 0, t, c;
    for (i = 0; i < n; i++) {
      t = i / (n - 1);
      while (j < stops.length - 2 && t > stops[j + 1][0]) j++;
      c = mixc(hex(stops[j][1]), hex(stops[j + 1][1]), clamp((t - stops[j][0]) / (stops[j + 1][0] - stops[j][0]), 0, 1));
      out[i * 3] = c[0]; out[i * 3 + 1] = c[1]; out[i * 3 + 2] = c[2];
    }
    return out;
  }
  // от эспрессо через карамель к молоку, всё в тёплой гамме
  var BREW = ramp([[0, '#25110A'], [0.14, '#43200F'], [0.34, '#7A431F'], [0.56, '#AE713C'], [0.78, '#CF9A63'], [0.9, '#E4BF92'], [1, '#FAEFDC']], 256);
  function brew(m) { var k = (clamp(m, 0, 1) * 255 | 0) * 3; return [BREW[k], BREW[k + 1], BREW[k + 2]]; }
  var C = {
    amber: hex('#9A5319'), foam: hex('#F8EEDD'), foamLow: hex('#EBD6B7'), skin: hex('#A86C35'),
    milk: hex('#FBF3E4'), milkLow: hex('#E6D6BE')
  };

  /* ---------- форма сосуда ---------- */
  function spline(p, n) {
    var out = [], i, j, t, a, b, c, d, t2, t3;
    function at(k) { return 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3); }
    for (i = 0; i < p.length - 1; i++) {
      a = p[Math.max(0, i - 1)]; b = p[i]; c = p[i + 1]; d = p[Math.min(p.length - 1, i + 2)];
      for (j = 0; j < n; j++) { t = j / n; t2 = t * t; t3 = t2 * t; out.push([Math.max(0, at(0)), at(1)]); }
    }
    out.push(p[p.length - 1].slice());
    return out;
  }
  var HN = 120;
  function bySize(sizes, size, map) {
    for (var i = 0; i < sizes.length - 1; i++) {
      if (size <= sizes[i + 1] || i === sizes.length - 2) return lerp(map[sizes[i]], map[sizes[i + 1]], clamp((size - sizes[i]) / (sizes[i + 1] - sizes[i]), 0, 1));
    }
    return map[sizes[0]];
  }
  function radiusAt(list, y) {
    var q, d;
    if (y >= list[list.length - 1][1]) return list[list.length - 1][0];
    for (q = 1; q < list.length; q++) {
      if (list[q][1] >= y) {
        d = list[q][1] - list[q - 1][1];
        return d < 1e-6 ? list[q][0] : lerp(list[q - 1][0], list[q][0], clamp((y - list[q - 1][1]) / d, 0, 1));
      }
    }
    return list[list.length - 1][0];
  }
  function buildVessel(def, size, sizes) {
    var st = bySize(sizes, size, def.stretch), cap = bySize(sizes, size, def.capacity), base = Infinity;
    def.outer.forEach(function (p) { base = Math.min(base, p[1]); });
    function prep(list, n) {
      var l = list.map(function (p) { return [p[0], (p[1] - base) * st]; });
      return n ? spline(l, n) : l;
    }
    var inner = prep(def.inner, 8), outer = prep(def.outer, 8), rim = prep(def.rim), foot = prep(def.foot);
    var h0 = inner[0][1], h1 = inner[inner.length - 1][1], vol = new Float64Array(HN + 1), rs = new Float64Array(HN + 1), i, j, r, h, k;
    for (i = 0; i <= HN; i++) rs[i] = radiusAt(inner, lerp(h0, h1, i / HN) + (i ? 0 : 1e-3));
    for (i = 1; i <= HN; i++) { // объём тела вращения слоями, мл
      r = rs[i - 1]; h = rs[i];
      vol[i] = vol[i - 1] + PI / 3 * (r * r + r * h + h * h) * (h1 - h0) / HN / 1000;
    }
    k = Math.cbrt(cap / vol[HN]);
    [inner, outer, rim, foot].forEach(function (l) { l.forEach(function (p) { p[0] *= k; p[1] *= k; }); });
    for (i = 0; i <= HN; i++) { rs[i] *= k; vol[i] *= k * k * k; }
    h0 *= k; h1 *= k;
    var sp = def.spout, spH = sp ? (sp.start - base) * st * k : 0, hd = {};
    if (def.handle) for (j in def.handle) hd[j] = j === 'width' ? def.handle[j] * k : [def.handle[j][0] * k, (def.handle[j][1] - base) * st * k];
    var V = {
      def: def, k: k, cap: cap, inner: inner, outer: outer, rim: rim, foot: foot, handle: hd,
      h0: h0, h1: h1, H: rim[0][1], R: outer[outer.length - 1][0], Ri: rs[HN], spoutH: spH,
      level: function (ml) {
        var lo = 0, hi = HN, m;
        ml = clamp(ml, 0, cap);
        while (hi - lo > 1) { m = (lo + hi) >> 1; if (vol[m] <= ml) lo = m; else hi = m; }
        return lerp(h0, h1, (lo + (vol[hi] > vol[lo] ? (ml - vol[lo]) / (vol[hi] - vol[lo]) : 0)) / HN);
      },
      volume: function (y) {
        var f = clamp((y - h0) / (h1 - h0), 0, 1) * HN, n = Math.min(HN - 1, f | 0);
        return lerp(vol[n], vol[n + 1], f - n);
      },
      ri: function (y) {
        var f = clamp((y - h0) / (h1 - h0), 0, 1) * HN, n = Math.min(HN - 1, f | 0);
        return lerp(rs[n], rs[n + 1], f - n);
      },
      ro: function (y) { return radiusAt(outer, y); },
      spout: function (y) {
        if (!sp || y <= spH) return 0;
        return sp.reach * k * Math.pow(Math.min(1.02, (y - spH) / (h1 - spH)), 1.7);
      }
    };
    // сечение по оси, слева с носиком: нужно для расчёта наклона
    var left = [], right = [];
    inner.forEach(function (p) { right.push([p[0], p[1]]); left.push([-(p[0] + V.spout(p[1])), p[1]]); });
    V.section = right.concat(left.reverse());
    V.lip = [-(V.Ri + V.spout(h1)), h1];
    return V;
  }
  function clipArea(poly, nx, ny, d) { // площадь части многоугольника, где n*p <= d
    var A = 0, n = poly.length, i, p, q, a, b, t, fx = 0, fy = 0, px = 0, py = 0, has = false;
    function add(X, Y) { if (has) A += px * Y - X * py; else { fx = X; fy = Y; has = true; } px = X; py = Y; }
    for (i = 0; i < n; i++) {
      p = poly[i]; q = poly[(i + 1) % n];
      a = p[0] * nx + p[1] * ny - d; b = q[0] * nx + q[1] * ny - d;
      if (a <= 0) add(p[0], p[1]);
      if ((a < 0 && b > 0) || (a > 0 && b < 0)) { t = a / (a - b); add(lerp(p[0], q[0], t), lerp(p[1], q[1], t)); }
    }
    if (has) A += px * fy - fx * py;
    return Math.abs(A) / 2;
  }
  var MAXT = 84 * PI / 180;
  function pourTilt(V, ml) { // наклон, при котором жидкость как раз доходит до носика
    var area = clipArea(V.section, 0, 1, V.level(ml)), lo = 0, hi = MAXT, i, m, s, c;
    for (i = 0; i < 16; i++) {
      m = (lo + hi) / 2; s = Math.sin(m); c = Math.cos(m);
      if (clipArea(V.section, s, c, V.lip[0] * s + V.lip[1] * c) > area) lo = m; else hi = m;
    }
    return lo;
  }
  function tiltedLevel(V, ml, T) {
    if (Math.abs(T) < 1e-4) return V.level(ml);
    var area = clipArea(V.section, 0, 1, V.level(ml)), s = Math.sin(T), c = Math.cos(T), lo = 1e9, hi = -1e9, i, m;
    V.section.forEach(function (p) { var v = p[0] * s + p[1] * c; lo = Math.min(lo, v); hi = Math.max(hi, v); });
    for (i = 0; i < 18; i++) { m = (lo + hi) / 2; if (clipArea(V.section, s, c, m) < area) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }

  /* ---------- рисунки на пенке: контур в долях радиуса ---------- */
  var ARTS = {
    heart: function (blob, pull, n) {
      var out = [], i, t, hx, hy, w, top, rr, S, K;
      for (i = 0; i < n; i++) {
        t = i / n * TAU; S = Math.sin(t); K = Math.cos(t);
        hx = 1.06 * Math.pow(Math.abs(S), 2.35) * (S < 0 ? -1 : 1);
        hy = -(13 * K - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16.5;
        hx = lerp(hx, S, 0.12); hy = lerp(hy, -K * 0.85, 0.3);
        hy *= hy > 0 ? 1.1 : 0.96;
        top = (1 - K) / 2; // 0 вверху, 1 у острия
        w = smooth(0, 1, pull * 1.7 - top * 0.7);
        rr = 1 + 0.018 * noise(K * 2 + 9, S * 2 + 4);
        out.push([lerp(S, hx, w) * rr, lerp(-K * 0.94, hy, w) * rr]);
      }
      return out;
    }
  };

  /* ================================================================== */
  function Engine(canvas, data, drink) {
    var ctx = canvas.getContext('2d');
    var W = 0, Hh = 0, padTop = 0, dpr = 1, fit = 1, VW = 162, VH = 190;
    var cache = {}, accent = data.colors.accent;

    function vessel(name, size) {
      var q = Math.round(size * 4), key = name + q;
      return cache[key] || (cache[key] = buildVessel(data.vessels[name], q / 4, data.sizes));
    }
    var recipes = {};
    function recipe(size) {
      if (recipes[size]) return recipes[size];
      var o = {}, k, first = drink.recipe[data.sizes[0]];
      function col(k) { var m = {}; data.sizes.forEach(function (z) { m[z] = drink.recipe[z][k]; }); return m; }
      for (k in first) o[k] = bySize(data.sizes, size, col(k));
      if (size in drink.recipe) recipes[size] = o;
      return o;
    }

    /* ---------- состояние ---------- */
    function copy(o) { var r = {}, k; for (k in o) r[k] = o[k] && typeof o[k] === 'object' ? copy(o[k]) : o[k]; return r; }
    function baseState(size) {
      var r = recipe(size);
      return {
        size: size, cam: copy(data.views.card),
        cup: { x: 0, y: 0, z: 0, yaw: 0, coffee: r.coffee, milk: r.milk, foam: r.foam, crema: 1, stir: 1, settle: 1, blob: 1, pull: 1, slosh: 0, ripple: 0 },
        jug: { x: -22, y: 340, z: 4, yaw: 0, tilt: 0, cut: 0, milk: r.milkIn, foam: 0, spin: 0, time: 0, froth: 0, temp: drink.temperature.start },
        head: { lift: 1 }, wand: { lift: 1 },
        fallHead: { a: 0, b: 0, t: 0, drop: 0 }, fallJug: { a: 0, b: 0, t: 0, drop: 0 },
        land: { x: 0, z: 0 }, saucer: { x: -190 }, steam: 0, mark: { ml: 0, a: 0 }
      };
    }
    /* Действия. s - состояние, t - прогресс действия 0..1, a - параметры, g - рецепт и формы */
    var ACT = {
      view: function (s, t, a) { // сменить ракурс
        var v = data.views[a.to], k, e = ease(t);
        for (k in v) s.cam[k] = lerp(s.cam[k], v[k], k === 'cut' ? smooth(0.05, 0.6, t) : k === 'zoom' && a.late ? ease(clamp(t * 1.5 - 0.5, 0, 1)) : e);
      },
      empty: function (s, t) {
        var c = s.cup, q = 1 - ease(t);
        c.coffee *= q; c.milk *= q; c.foam *= q;
        if (t >= 1) c.crema = c.stir = c.settle = c.blob = c.pull = 0;
      },
      tool: function (s, t, a) { var o = s[a.tool]; o.lift = lerp(o.lift, a.to === 'in' ? 0 : 1, a.to === 'in' ? easeOut(t) : t * t * (2 - t)); },
      move: function (s, t, a) {
        var e = ease(t);
        ['x', 'y', 'z', 'yaw'].forEach(function (k) { if (k in a) s.cup[k] = lerp(s.cup[k], a[k], e); });
      },
      jug: function (s, t, a, g) {
        var e = ease(t), J = g.jug, stand = a.pose === 'stand', x = stand ? a.x + J.lip[0] : a.x, y = stand ? J.lip[1] : g.cup.H + a.up;
        s.jug.x = lerp(s.jug.x, x, e); s.jug.z = lerp(s.jug.z, a.z || 0, e);
        s.jug.y = lerp(s.jug.y, y, stand ? easeOut(t) : ease(clamp(t * 1.35, 0, 1))) + (stand ? 0 : 8 * Math.sin(PI * e));
        s.jug.yaw = lerp(s.jug.yaw, a.yaw || 0, e);
        if (a.land) { s.land.x = lerp(s.land.x, a.land[0], e); s.land.z = lerp(s.land.z, a.land[1], e); }
      },
      tilt: function (s, t, a) { s.jug.tilt = lerp(s.jug.tilt, a.to, ease(t)); },
      pour: function (s, t, a, g) { // влить
        var f = a.from === 'head' ? s.fallHead : s.fallJug, ml = g.r[a.part] * trap((t - 0.05) / 0.87);
        s.cup[a.part] += ml;
        if (a.from === 'jug') s.jug[a.part] = Math.max(0, s.jug[a.part] - ml);
        s.cup.ripple = smooth(0.04, 0.1, t) * (1 - smooth(0.92, 1, t));
        if (t >= 1) return;
        f.b = smooth(0, 0.07, t); f.a = t > 0.9 ? Math.min(1, Math.pow((t - 0.9) / 0.055, 2)) : 0;
        f.t = t * a.seconds; f.drop = t > 0.95 ? (t - 0.95) / 0.05 : 0;
      },
      crema: function (s, t) { s.cup.crema = smooth(0, 1, t); },
      froth: function (s, t, a, g) { // взбить
        var q = smooth(0.04, 0.9, t), J = s.jug;
        J.milk = lerp(J.milk, g.r.milk, q); J.foam = lerp(J.foam, g.r.foam, q);
        J.temp = lerp(J.temp, drink.temperature.target, clamp((t + smooth(0, 1, t)) * 0.53, 0, 1));
        J.spin = smooth(0, 0.16, t) * (1 - smooth(0.88, 1, t)); J.time = t * a.seconds; J.froth = q;
      },
      mix: function (s, t, a) { // смешать
        s.cup.stir = 1 - (1 - t) * (1 - t * 0.2);
        s.cup.settle = smooth(a.settle[0], a.settle[1], a.at[0] + t * (a.at[1] - a.at[0]));
      },
      foam: function (s, t, a, g) { // положить пену
        ACT.pour(s, t, { part: 'foam', from: a.from, seconds: a.seconds }, g);
      },
      art: function (s, t) {
        s.cup.blob = easeOut(clamp(t / 0.62, 0, 1)); s.cup.pull = ease(clamp((t - 0.58) / 0.42, 0, 1));
        var z = lerp(lerp(s.land.z, -6, smooth(0, 0.5, t)), 27, s.cup.pull);
        s.jug.z += (z - s.land.z) * 0.3; s.land.z = z;
      },
      close: function (s, t) { s.jug.cut = smooth(0, 1, t); }, // питчер снова целый
      slosh: function (s, t, a) { s.cup.slosh = a.power * 0.075 * Math.sin(t * TAU * 2.1) * Math.exp(-2.6 * t) * (1 - t); },
      mark: function (s, t, a, g) {
        var ml = 0;
        if (a.off) { s.mark.a *= 1 - t; return; }
        a.sum.forEach(function (k) { ml += g.r[k]; });
        if (s.mark.a > 0.5) s.mark.ml = lerp(s.mark.ml, ml, ease(t)); else { s.mark.ml = ml; s.mark.a = t; }
      },
      serve: function (s, t) { // подать
        s.saucer.x = lerp(-190, 0, easeOut(clamp(t / 0.6, 0, 1)));
        s.cup.y = 22 * smooth(0, 0.3, t) * (1 - smooth(0.6, 1, t)) + 3.4 * smooth(0.6, 1, t);
      },
      steam: function (s, t) { s.steam = t; }
    };
    function apply(s, step, p, g) {
      step.actions.forEach(function (a) {
        var t = clamp((p - a.at[0]) / (a.at[1] - a.at[0]), 0, 1);
        if (t <= 0) return;
        a.seconds = (a.at[1] - a.at[0]) * step.seconds;
        ACT[a.do](s, t, a, g);
      });
    }
    function stateAt(step, p, size) {
      var s = baseState(size), g = { r: recipe(size), cup: vessel(drink.vessel, size), jug: vessel(drink.jug, size) }, i;
      apply(s, drink.intro, step > 0 ? 1 : p, g);
      for (i = 1; i <= step; i++) apply(s, drink.steps[i - 1], i < step ? 1 : p, g);
      return s;
    }
    // доли рецепта поверх чашки: готовый напиток в разрезе
    function partsState(size) { var s = baseState(size); s.cam = copy(data.views.parts); return s; }
    /* «Налей сам»: кадр задают налитые объёмы и фаза струи */
    function freeState(i, poured, flow, size) {
      var f = drink.free[i], s = stateAt(f.step, f.at, size), r = recipe(size), k, j, ml, fall;
      s.cup.coffee = s.cup.milk = s.cup.foam = 0; s.jug.milk = r.milk * 1.6; s.jug.foam = r.foam * 1.6; s.jug.tilt *= 0.82 + 0.18 * (flow.k || 0);
      for (j = 0; j <= i; j++) for (k in drink.free[j].gives) {
        ml = poured[j] / r[drink.free[j].amount] * r[drink.free[j].gives[k]];
        s.cup[k] += ml;
        if (k in s.jug) s.jug[k] = Math.max(0, s.jug[k] - ml);
      }
      s.cup.crema = smooth(0, r.coffee * 0.8, s.cup.coffee);
      s.cup.stir = clamp(s.cup.milk / r.milk, 0, 1.4) * 0.9; s.cup.settle = flow.rest || 0; s.cup.blob = s.cup.pull = 0;
      s.cup.slosh = flow.slosh || 0; s.cup.ripple = flow.b - flow.a > 0.5 ? 1 : 0;
      fall = f.part === 'coffee' ? s.fallHead : s.fallJug;
      fall.a = flow.a; fall.b = flow.b; fall.t = flow.t; fall.drop = flow.drop;
      s.mark.a = 0;
      return s;
    }

    /* ---------- камера и проекция ----------
       Все сосуды - тела вращения в 3D, камера ортогональная. Поэтому узкий
       эллипс края честно раскрывается в круг, когда камера поднимается. */
    var cam = { s: 1, c: 1, n: 0, ox: 0, oy: 0, pitch: 0 };
    function setCam(v, size) {
      var ph = v.pitch * PI / 180;
      cam.s = fit * v.zoom * bySize(data.sizes, size, data.viewScale); cam.c = Math.cos(ph); cam.n = Math.sin(ph); cam.pitch = v.pitch;
      cam.ox = W / 2 - cam.s * v.x; cam.oy = (Hh + padTop) / 2 + cam.s * (v.y * cam.c - v.z * cam.n);
    }
    function vec(x, y, z) { return [cam.s * x, cam.s * (-y * cam.c + z * cam.n)]; }
    function pt(x, y, z) { return [cam.ox + cam.s * x, cam.oy + cam.s * (-y * cam.c + z * cam.n)]; }
    function body(V, x, y, z, T, yaw) {
      var cT = Math.cos(T), sT = Math.sin(T), cy = Math.cos(yaw), sy = Math.sin(yaw);
      var b = { V: V, O: pt(x, y, z), U: vec(cT * cy, sT, -cT * sy), A: vec(-sT * cy, cT, sT * sy), W: vec(sy, 0, cy), T: T };
      b.sign = b.U[0] * b.W[1] - b.U[1] * b.W[0] >= 0 ? 1 : -1;
      return b;
    }
    function P(b, x, y, z) {
      return [b.O[0] + x * b.U[0] + y * b.A[0] + z * b.W[0], b.O[1] + x * b.U[1] + y * b.A[1] + z * b.W[1]];
    }
    function poly(pts) { for (var i = 0; i < pts.length; i++) ctx[i ? 'lineTo' : 'moveTo'](pts[i][0], pts[i][1]); }
    function polyS(pts, sign) { // многоугольник с заданным обходом
      var A = 0, i, p, q;
      for (i = 0; i < pts.length; i++) { p = pts[i]; q = pts[(i + 1) % pts.length]; A += p[0] * q[1] - q[0] * p[1]; }
      if (A * sign < 0) pts.reverse();
      poly(pts); ctx.closePath();
    }
    function plane(b, h, sl) { // плоскость кольца: дальше рисуем в мм
      sl = sl || 0;
      ctx.transform(b.U[0] + sl * b.A[0], b.U[1] + sl * b.A[1], b.W[0], b.W[1], b.O[0] + h * b.A[0], b.O[1] + h * b.A[1]);
    }
    function ring(b, r, h, c, spout) { // кольцо, обрезанное плоскостью разреза z = c
      var a = c >= r ? null : Math.asin(clamp(c / r, 0, 1)), i, n = 56, t, d, rr, pts = [];
      if (spout) {
        for (i = 0; i <= n; i++) {
          t = a === null ? i / n * TAU : lerp(PI - a, TAU + a, i / n);
          d = Math.abs(t > TAU + PI ? t - TAU - PI : t - PI); if (d > PI) d = TAU - d;
          rr = r + spout * Math.exp(-Math.pow(d / b.V.def.spout.spread, 2));
          pts.push(P(b, rr * Math.cos(t), h, Math.min(c, rr * Math.sin(t))));
        }
        return polyS(pts, b.sign);
      }
      ctx.save(); plane(b, h);
      if (a === null) { ctx.moveTo(r, 0); ctx.arc(0, 0, r, 0, TAU); }
      else { ctx.moveTo(-Math.cos(a) * r, c); ctx.arc(0, 0, r, PI - a, TAU + a); }
      ctx.closePath(); ctx.restore();
    }
    function cutX(r, c) { return r > c ? Math.sqrt(r * r - c * c) : 0; }
    function spoutCut(V, y, c, x) { return x > 0 ? V.spout(y) * Math.max(0, 1 - c / 12) : 0; }
    function innerCut(b, c, top) { // просвет сосуда в плоскости разреза
      var V = b.V, L = [], R = [];
      function add(r, y, yy) { var x = cutX(r, c); R.push(P(b, x, yy, c)); L.push(P(b, -(x + spoutCut(V, y, c, x)), yy, c)); }
      V.inner.forEach(function (p) { add(p[0], p[1], p[1]); });
      if (top) add(V.Ri, V.h1, V.h1 + top);
      return R.concat(L.reverse());
    }
    function interiorPath(b, c) {
      var V = b.V;
      ctx.beginPath();
      ring(b, V.Ri, V.h1, c, V.def.spout ? V.spout(V.h1) : 0);
      if (c < V.Ri) polyS(innerCut(b, c, 0.4), b.sign);
    }
    function silhouette(b, c) { // точный боковой контур тела вращения с учётом разреза
      var o = b.V.outer, n = o.length, l = [], r = [], i, dr, a, bb, d, hyp, q, t, rr, p0, p1;
      a = b.A[0] * b.W[1] - b.A[1] * b.W[0]; bb = -(b.A[0] * b.U[1] - b.A[1] * b.U[0]); hyp = Math.hypot(a, bb);
      var uxw = b.U[0] * b.W[1] - b.U[1] * b.W[0];
      function side(th, out) {
        var x = rr * Math.cos(th), z = rr * Math.sin(th);
        if (z > c) { z = c; x = (x < 0 ? -1 : 1) * cutX(rr, c); }
        out.push(P(b, x, o[i][1], z));
      }
      if (hyp < 1e-6) return null;
      t = Math.atan2(bb, a);
      for (i = 0; i < n; i++) {
        rr = o[i][0]; p0 = o[Math.max(0, i - 1)]; p1 = o[Math.min(n - 1, i + 1)];
        dr = (p1[0] - p0[0]) / Math.max(1e-4, p1[1] - p0[1]); d = -dr * uxw;
        q = Math.acos(clamp(d / hyp, -1, 1)); side(t + q, l); side(t - q, r);
      }
      return l.length > 1 ? l.concat(r.reverse()) : null;
    }
    function fillBody(b, c, style, line) { // один общий контур, чтобы полупрозрачный тон не накладывался дважды
      var V = b.V, sil = silhouette(b, c), o = V.outer, i, h, pts = [];
      ctx.beginPath();
      if (sil) polyS(sil, b.sign);
      ring(b, o[0][0], o[0][1], c);
      ring(b, V.R, V.H, c, V.def.spout ? V.spout(V.h1) : 0);
      if (V.def.spout) {
        for (i = 0; i <= 12; i++) { h = lerp(V.spoutH, V.H, i / 12); pts.push(P(b, -(V.ro(h) + V.spout(h)), h, 0)); }
        pts.push(P(b, 0, V.H, 0), P(b, 0, V.spoutH, 0)); polyS(pts, b.sign);
      }
      if (line) { ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke(); }
      ctx.fillStyle = style; ctx.fill();
    }
    function across(b, h, r, stops) { // градиент поперёк сосуда
      var o = P(b, 0, h, 0), l = Math.hypot(b.A[0], b.A[1]), nx = -1, ny = 0, g;
      if (l > 0.02 * cam.s) { nx = b.A[1] / l; ny = -b.A[0] / l; }
      r *= cam.s; g = ctx.createLinearGradient(o[0] + nx * r, o[1] + ny * r, o[0] - nx * r, o[1] - ny * r);
      var k = clamp((nx * -0.86 + ny * -0.5) * 2 * 0.5 + 0.5, 0, 1), i, j, t;
      if (k > 0.9) stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
      else for (i = 0, t = stops.tab || (stops.tab = ramp(stops, 33)); i <= 32; i += 2) { j = 32 - i; g.addColorStop(i / 32, rgb([lerp(t[j * 3], t[i * 3], k), lerp(t[j * 3 + 1], t[i * 3 + 1], k), lerp(t[j * 3 + 2], t[i * 3 + 2], k)])); }
      return g;
    }
    function along(p0, p1, c0, c1) {
      var g = ctx.createLinearGradient(p0[0], p0[1], p1[0], p1[1] + 0.01);
      g.addColorStop(0, c0); g.addColorStop(1, c1); return g;
    }
    var GLAZE = [[0, '#8DA39E'], [0.14, '#BDCECA'], [0.3, '#DDE8E5'], [0.48, '#C2D1CD'], [0.78, '#93A9A4'], [1, '#748B86']];
    var GLAZE_TUBE = ['#8DA39E', '#B3C5C0', '#D3DFDC', '#EDF3F1'], GLAZE_LINE = 'rgba(52,74,70,.42)';
    var STEEL = [[0, '#74858A'], [0.1, '#A3B2B3'], [0.24, '#EEF3F2'], [0.36, '#CBD6D5'], [0.58, '#93A4A5'], [0.78, '#B9C6C5'], [0.9, '#8D9E9F'], [1, '#697A7D']];
    var STEEL_TUBE = ['#66777A', '#93A4A5', '#D5DFDE', '#F5F8F7'], STEEL_LINE = 'rgba(38,54,56,.5)';
    var STEELIN = [[0, '#59696B'], [0.2, '#76888A'], [0.55, '#A9B8B8'], [0.8, '#C6D1D0'], [1, '#8A9B9C']];
    var PORCIN = [[0, '#B9C5C1'], [0.25, '#D5DEDA'], [0.65, '#F0F3EF'], [0.9, '#F7F8F4'], [1, '#DCE4E0']];

    /* ---------- заготовки текстур (зерно фиксировано) ---------- */
    function sheet(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    var cremaTex = (function () {
      var n = 320, c = sheet(n, n), x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data, i, j, u, v, f, g, k, wx, wy;
      for (j = 0; j < n; j++) for (i = 0; i < n; i++) {
        u = i / n * 2 - 1; v = j / n * 2 - 1;
        wx = noise(u * 2.2 + 3, v * 2.2 + 8); wy = noise(u * 2.2 + 21, v * 2.2 + 13);
        f = noise(u * 5 + wx * 2.4 + 5, v * 5 + wy * 2.4 + 30) * 0.6 + noise(u * 11 + wx * 3, v * 11 + wy * 3 + 9) * 0.3 + noise(u * 40, v * 40) * 0.12;
        g = f > 0; k = (j * n + i) * 4;
        d[k] = g ? 246 : 70; d[k + 1] = g ? 196 : 30; d[k + 2] = g ? 128 : 8;
        d[k + 3] = Math.min(150, Math.abs(f) * (g ? 150 : 170));
      }
      x.putImageData(im, 0, 0);
      return c;
    })();
    var puff = (function () {
      var c = sheet(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c;
    })();
    var seeds = (function () {
      var r = rng(42), a = [], i;
      for (i = 0; i < 130; i++) a.push({ u: r(), v: r(), r: r() });
      return a;
    })();

    /* ---------- поле цвета жидкости: считается мелко, растягивается мягко ---------- */
    var FMAX = 56;
    function makeField(w) { var c = sheet(w, FMAX), x = c.getContext('2d', { willReadFrequently: true }); return { c: c, x: x, w: w, im: x.createImageData(w, FMAX), key: '', h0: 0, h1: 0, half: 1, n: 1 }; }
    var cupF = makeField(66), jugF = makeField(54);
    function field(F, V, h0, h1, half, shade) {
      var FW = F.w, d = F.im.data, n = clamp(Math.ceil((h1 - h0) / (2 * half / FW)), 4, FMAX), i, j, k, y, x, hw, lim, o = [0, 0, 0];
      F.h0 = h0; F.h1 = h1; F.half = half; F.n = n;
      for (j = 0; j < n; j++) {
        y = lerp(h1, h0, (j + 0.5) / n); hw = V.ri(y); lim = hw + V.spout(y) + 4;
        for (i = 0; i < FW; i++) {
          k = (j * FW + i) * 4; x = ((i + 0.5) / FW * 2 - 1) * half;
          if (x > hw + 4 || x < -lim) { d[k + 3] = 0; continue; }
          shade(x, y, hw, o);
          d[k] = o[0]; d[k + 1] = o[1]; d[k + 2] = o[2]; d[k + 3] = 255;
        }
      }
      F.x.putImageData(F.im, 0, 0, 0, 0, FW, n);
    }
    function blitField(F, b, c) {
      ctx.save();
      ctx.transform(b.U[0], b.U[1], -b.A[0], -b.A[1], b.O[0] + c * b.W[0], b.O[1] + c * b.W[1]);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'medium';
      ctx.drawImage(F.c, 0, 0, F.w, F.n, -F.half, -F.h1, F.half * 2, F.h1 - F.h0);
      ctx.restore();
    }
    function tint(o, c, k) { o[0] = lerp(o[0], c[0], k); o[1] = lerp(o[1], c[1], k); o[2] = lerp(o[2], c[2], k); }
    var sw = [0, 0];
    function swirl(x, y, cx, r2, turn) { // поворот вокруг вихря, сильнее у центра
      var dx = x - cx, e = decay((dx * dx + y * y) / r2) * turn, ca, sa;
      if (e < 0.004 && e > -0.004) { sw[0] = x; sw[1] = y; return; }
      ca = Math.cos(e); sa = Math.sin(e);
      sw[0] = cx + dx * ca - y * sa; sw[1] = dx * sa + y * ca;
    }
    function cupField(s, V, L, Lmix) {
      var cup = s.cup, R = V.Ri, liq = cup.coffee + cup.milk, m = liq > 0 ? cup.milk / liq : 0;
      var amp = (1 - cup.settle) * Math.min(1, m * 7), st = cup.stir, yc = V.h0 + (Lmix - V.h0) * 0.46, depth = Math.max(4, Lmix - V.h0);
      var lx = (s.land.x - cup.x) / R, flow = s.fallJug.b - s.fallJug.a > 0.3 ? cup.ripple * (1 - cup.settle) : 0, gain = 4 * m * (1 - m);
      var foamOn = cup.foam > 0.4, soft = 1 + 2.6 * smooth(0, 20, cup.foam), low = [0, 0, 0];
      field(cupF, V, V.h0 - 1, L + 2, R + 2, function (x, y, hw, o) {
        var X = x / R, Y = (y - yc) / R, Yn = clamp((y - V.h0) / depth, 0, 1), c = m, n1, n2 = 0, w, j, k, l, f, ed = Math.max(0, hw - Math.abs(x));
        if (m > 0.002) {
          swirl(X, Y, 0.4, 0.13, st * 6.5); swirl(sw[0], sw[1], -0.4, 0.13, -st * 6.5);
          n1 = noise(sw[0] * 2.6 + 11, sw[1] * 4.2 + 5 - st * 1.2);
          if (amp > 0.02) n2 = noise(sw[0] * 6.5 + 3, sw[1] * 8 + 17 + st);
          c = m + amp * (0.2 + gain * 0.8) * (n1 * 0.62 + n2 * 0.2 - sw[1] * 0.5);
          if (flow) { // молоко уходит вглубь и раскрывается облаком
            w = 0.085 + 0.2 * (1 - Yn) * (1 - Yn) + 0.015 * n2;
            j = (X - lx - 0.03 * Math.sin(Yn * 7 + s.fallJug.t * 5)) / w; j = decay(j * j);
            c = lerp(c, 1, j * flow * (0.5 + 0.4 * Yn));
          }
          c += cup.settle * 0.05 * (n1 + 0.4 * n2) * gain;
          c = clamp(lerp(c, smooth(0.08, 0.95, c), amp * 0.5), 0, 1);
        }
        k = (c * 255 | 0) * 3; o[0] = BREW[k]; o[1] = BREW[k + 1]; o[2] = BREW[k + 2];
        if (m < 0.6) // янтарь у стенок, где слой тонкий
          tint(o, C.amber, Math.min(0.8, (decay(ed / 3.2) * 0.75 + decay(Math.max(0, y - V.h0) / 2.5) * 0.35) * (1 - m / 0.6)));
        if (foamOn && y > Lmix - 7) {
          f = smooth(-soft, soft, y - Lmix + noise(X * 2.2 + 2, 3) * 2.2 + noise(X * 6 + 9, y * 0.12) * 1.1);
          if (f > 0) {
            w = clamp((y - Lmix) / Math.max(2, L - Lmix), 0, 1);
            low[0] = C.foamLow[0]; low[1] = C.foamLow[1]; low[2] = C.foamLow[2]; tint(low, C.foam, w); tint(o, low, f);
          }
        }
        l = 1.05 - 0.1 * smooth(-0.6, 1, X) - 0.1 * (1 - Yn) - 0.16 * decay(ed / 2.4) * (m > 0.3 || foamOn ? 1 : 0.2);
        o[0] *= l; o[1] *= l * 0.995; o[2] *= l * 0.985;
      });
    }
    function jugField(s, V, top) {
      var j = s.jug, R = 40 * V.k, turn = j.time * 2.1, base = V.h0, span = Math.max(8, top - base), key = s.size + '/' + turn + '/' + j.spin;
      if (jugF.key === key) return; // молоко спокойно: рисунок тот же
      jugF.key = key;
      field(jugF, V, V.h0 - 1, j.spin > 0 ? top + 8 : V.h1 + 2, V.Ri + V.spout(V.h1) + 4, function (x, y, hw, o) {
        var X = x / R, Y = (y - base - span * 0.45) / R, n, l, ed = Math.max(0, hw - Math.abs(x + (x < 0 ? V.spout(y) : 0)));
        swirl(X, Y, 0.48, 0.2, turn); swirl(sw[0], sw[1], -0.48, 0.2, -turn);
        n = noise(sw[0] * 3 + 4, sw[1] * 5 + 8) * 0.7 + noise(sw[0] * 8, sw[1] * 9) * 0.3;
        l = clamp(0.72 + n * (0.12 + 0.42 * j.spin) + 0.2 * (y - base) / span, 0, 1);
        o[0] = C.milkLow[0]; o[1] = C.milkLow[1]; o[2] = C.milkLow[2]; tint(o, C.milk, l);
        l = 1.02 - 0.09 * smooth(-0.5, 1, X) - 0.12 * decay(ed / 3) - 0.07 * decay(Math.max(0, y - base) / 6);
        o[0] *= l; o[1] *= l; o[2] *= l;
      });
    }

    /* ---------- детали ---------- */
    function shadow(x, z, r, a, off) {
      var p = pt(x + off, 0, z + r * 0.1), g;
      if (a <= 0.01) return;
      ctx.save(); ctx.transform(cam.s * r, 0, 0, cam.s * r * Math.max(cam.n, 0.1), p[0], p[1]);
      g = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
      g.addColorStop(0, 'rgba(28,46,43,' + a + ')'); g.addColorStop(0.62, 'rgba(28,46,43,' + a * 0.62 + ')'); g.addColorStop(1, 'rgba(28,46,43,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore();
    }
    function tube(pts, w, tones, line) { // изогнутая трубка: контур, тень, тон, блик
      function go(d, lw, st) {
        ctx.beginPath(); ctx.moveTo(pts[0][0] - d, pts[0][1] - d);
        if (pts.length === 4) ctx.bezierCurveTo(pts[1][0] - d, pts[1][1] - d, pts[2][0] - d, pts[2][1] - d, pts[3][0] - d, pts[3][1] - d);
        else for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] - d, pts[i][1] - d);
        ctx.lineWidth = lw; ctx.strokeStyle = st; ctx.stroke();
      }
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      go(0, w + 2, line); go(0, w, tones[0]); go(w * 0.07, w * 0.74, tones[1]); go(w * 0.15, w * 0.42, tones[2]); go(w * 0.2, w * 0.14, tones[3]);
    }
    function handle(b, yaw, tones, line) {
      var h = b.V.handle, c = Math.cos(yaw), n = Math.sin(yaw);
      if (!h.from) return;
      tube([h.from, h.c1, h.c2, h.to].map(function (p) { return P(b, p[0] * c, p[1], p[0] * n); }), h.width * cam.s, tones, line);
    }
    function joints(b, yaw, color) {
      var h = b.V.handle, c = Math.cos(yaw), n = Math.sin(yaw), r = h.width * cam.s * 0.95;
      [h.from, h.to].forEach(function (p) {
        var q = P(b, (p[0] - 2.6) * c, p[1], (p[0] - 2.6) * n), g = ctx.createRadialGradient(q[0], q[1], r * 0.35, q[0], q[1], r);
        g.addColorStop(0, rgb(color, 1)); g.addColorStop(1, rgb(color, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, TAU); ctx.fill();
      });
    }
    function wallCut(b, c, fill, line, glaze) { // срез стенки показывает её толщину
      var V = b.V;
      [1, -1].forEach(function (sd) {
        var pts = [], out = [], rin = [], i, p, q;
        function at(p) { var x = cutX(p[0], c) || (c < 1 ? -0.4 : 0); return P(b, sd * (x + (sd < 0 ? spoutCut(V, p[1], c, x) : 0)), p[1], c); }
        V.foot.forEach(function (p) { pts.push(at(p)); });
        V.outer.concat(V.rim).forEach(function (p) { q = at(p); pts.push(q); if (p[0] > c) out.push(q); });
        for (i = V.inner.length - 1; i >= 0; i--) { p = V.inner[i]; q = at(p); pts.push(q); if (p[0] >= c) rin.push(q); }
        if (out.length < 2) return;
        ctx.beginPath(); poly(pts); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        if (glaze) { ctx.beginPath(); poly(out); ctx.lineWidth = Math.max(1.4, 1.1 * cam.s); ctx.strokeStyle = glaze; ctx.stroke(); }
        ctx.lineWidth = 1; ctx.strokeStyle = line;
        ctx.beginPath(); poly(out); ctx.stroke();
        if (rin.length > 1) { ctx.beginPath(); poly(rin); ctx.stroke(); }
      });
    }

    /* ---------- поверхность напитка, в мм в плоскости зеркала ---------- */
    var artKey = '', artPts = null;
    function artPath(cup, r, sc, dy) {
      var key = cup.blob + '/' + cup.pull, p = artKey === key ? artPts : (artKey = key, artPts = ARTS[drink.card.art](cup.blob, cup.pull, 96)), i;
      ctx.beginPath();
      for (i = 0; i < p.length; i++) ctx[i ? 'lineTo' : 'moveTo'](p[i][0] * r * sc, p[i][1] * r * sc + dy);
      ctx.closePath();
    }
    function drawArt(cup, R) {
      var r = R * 0.6 * lerp(0.1, 1, cup.blob), dy = lerp(-R * 0.14, -R * 0.07, cup.pull), g;
      artPath(cup, r, 1.035, dy); ctx.fillStyle = 'rgba(92,46,16,.34)'; ctx.fill();
      artPath(cup, r, 1.015, dy); ctx.fillStyle = '#DDB98C'; ctx.fill();
      artPath(cup, r, 0.985, dy);
      g = ctx.createRadialGradient(-r * 0.3, dy - r * 0.35, r * 0.1, 0, dy, r * 1.25);
      g.addColorStop(0, '#FFFAF0'); g.addColorStop(0.6, '#FBF1E1'); g.addColorStop(1, '#EFDCC0');
      ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.clip();
      [[0.875, 0.95, 0.5, 0.02], [0.775, 0.7, 0.4, 0.035], [0.69, 0.55, 0.3, 0.05], [0.53, 0.5, 0.2, 0.1]].forEach(function (k) { // слои пены у лопастей
        var al = k[2] * smooth(0.3, 1, cup.blob) * (0.4 + 0.6 * cup.pull), lg = ctx.createLinearGradient(r * 0.2, dy - r * 0.95, -r * 0.1, dy + r * 0.5);
        artPath(cup, r, k[0], dy + r * k[3]);
        lg.addColorStop(0, rgb(C.skin, al)); lg.addColorStop(0.35, rgb(C.skin, al * 0.8)); lg.addColorStop(0.75, rgb(C.skin, al * 0.18)); lg.addColorStop(1, rgb(C.skin, 0));
        ctx.strokeStyle = lg; ctx.lineWidth = k[1] * 2.6 * R / 47; ctx.globalAlpha = 0.28; ctx.stroke();
        ctx.lineWidth = k[1] * R / 47; ctx.globalAlpha = 0.85; ctx.stroke(); ctx.globalAlpha = 1;
      });
      if (cup.pull > 0.02) { // след струи, которая вытянула острие
        g = ctx.createLinearGradient(0, dy - r * 0.5, 0, dy + r * 0.9); g.addColorStop(0, 'rgba(255,253,246,0)'); g.addColorStop(0.3, 'rgba(255,253,246,.8)'); g.addColorStop(1, 'rgba(255,253,246,.2)');
        ctx.beginPath(); ctx.moveTo(0, dy - r * 0.48); ctx.quadraticCurveTo(r * 0.16, dy + r * 0.2, 0.2, dy + r * 1.1); ctx.quadraticCurveTo(-r * 0.16, dy + r * 0.2, 0, dy - r * 0.48);
        ctx.globalAlpha = cup.pull * 0.55; ctx.fillStyle = g; ctx.fill(); ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    function surface(b, s, L, c) {
      var cup = s.cup, V = b.V, r = V.ri(L) + 0.3, liq = cup.coffee + cup.milk, m = liq > 0 ? cup.milk / liq : 0, g, i, q, mk, t;
      var lx = s.land.x - cup.x, lz = s.land.z - cup.z;
      ctx.save(); interiorPath(b, c); ctx.clip();
      plane(b, L, cup.slosh);
      ctx.beginPath(); ctx.rect(-r - 1, -r - 1, 2 * r + 2, r + 1 + Math.min(r + 1, c)); ctx.clip();
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = rgb(brew(m * 0.8)); ctx.fill(); ctx.clip();
      if (cup.crema > 0) {
        ctx.globalAlpha = cup.crema;
        g = ctx.createRadialGradient(-r * 0.22, -r * 0.28, r * 0.08, 0, 0, r);
        g.addColorStop(0, '#C98F4E'); g.addColorStop(0.5, '#B4763A'); g.addColorStop(0.86, '#93572A'); g.addColorStop(0.955, '#7C4520'); g.addColorStop(0.985, '#C99258'); g.addColorStop(1, '#8D5A30');
        ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r);
        ctx.globalAlpha = cup.crema * 0.62;
        ctx.save(); ctx.rotate(0.7 + cup.stir * 0.9); ctx.drawImage(cremaTex, -r, -r, 2 * r, 2 * r); ctx.restore();
        ctx.globalAlpha = 1;
      }
      g = ctx.createRadialGradient(-r * 0.5, -r * 0.55, 0, -r * 0.5, -r * 0.55, r * 0.95); // свет слева сверху
      g.addColorStop(0, 'rgba(255,236,206,.2)'); g.addColorStop(1, 'rgba(255,236,206,0)');
      ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r);
      if (cup.ripple > 0) { // место, куда входит струя
        mk = s.fallJug.b - s.fallJug.a > 0.2; t = mk ? s.fallJug.t : s.fallHead.t;
        (mk ? [[lx, lz, 1]] : [[-7, 0, 0.5], [7, 0, 0.5]]).forEach(function (o) {
          if (mk && cup.blob < 0.35) {
            g = ctx.createRadialGradient(o[0], o[1], 0, o[0], o[1], 15);
            g.addColorStop(0, rgb(C.foam, 0.95 * cup.ripple)); g.addColorStop(0.4, rgb(C.foam, 0.6 * cup.ripple)); g.addColorStop(1, rgb(C.foam, 0));
            ctx.globalAlpha = 1 - cup.blob / 0.35; ctx.fillStyle = g; ctx.fillRect(o[0] - 15, o[1] - 15, 30, 30); ctx.globalAlpha = 1;
          }
          for (i = 0; i < 3; i++) {
            q = (t * 1.5 + i / 3) % 1;
            ctx.beginPath(); ctx.arc(o[0], o[1], 2.5 + q * 13 * o[2], 0, TAU); ctx.lineWidth = 0.7;
            ctx.strokeStyle = 'rgba(255,240,214,' + 0.34 * (1 - q) * cup.ripple * (1 - cup.blob) + ')'; ctx.stroke();
          }
        });
      }
      if (cup.blob > 0.01) drawArt(cup, V.Ri);
      if (cup.crema > 0.5) { // мелкие пузырьки у края
        ctx.beginPath();
        seeds.slice(0, 46).forEach(function (e) {
          var a = e.u * TAU, d = r * (0.985 - 0.05 * e.v * e.v), x = Math.cos(a) * d, y = Math.sin(a) * d, k = 0.35 + e.r * 0.75;
          ctx.moveTo(x + k, y); ctx.arc(x, y, k, 0, TAU);
        });
        ctx.lineWidth = 0.22; ctx.strokeStyle = 'rgba(70,32,10,.45)'; ctx.fillStyle = 'rgba(255,226,180,.35)'; ctx.fill(); ctx.stroke();
      }
      g = ctx.createRadialGradient(r * 0.1, r * 0.12, r * 0.78, 0, 0, r * 1.02); // тень от бортика
      g.addColorStop(0, 'rgba(50,22,6,0)'); g.addColorStop(1, 'rgba(50,22,6,.3)'); ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r);
      ctx.restore();
    }

    /* ---------- чашка ---------- */
    function drawCup(s) {
      var cup = s.cup, V = vessel(drink.vessel, s.size), b = body(V, cup.x, cup.y, cup.z, 0, 0), c = s.cam.cut * V.R * 1.01 > V.Ri * 0.99 ? 1e9 : s.cam.cut * V.R * 1.01, total = cup.coffee + cup.milk + cup.foam;
      var L = V.level(total), Lm = V.level(cup.coffee + cup.milk), yaw = cup.yaw * PI / 180, g, i, x, pts, band, aw;
      handle(b, yaw, GLAZE_TUBE, GLAZE_LINE);
      fillBody(b, c, across(b, V.H, V.R, GLAZE), GLAZE_LINE);
      if (c > 0.5 && cam.pitch < 88) fillBody(b, c, along(P(b, 0, V.H * 0.7, Math.min(c, V.R)), P(b, 0, 0, Math.min(c, 24)), 'rgba(48,72,67,0)', 'rgba(48,72,67,.34)'));
      if (c > V.R * 0.9 && cam.pitch < 85) { handle(b, yaw, GLAZE_TUBE, GLAZE_LINE); joints(b, yaw, hex('#92A8A3')); }
      ctx.beginPath(); ring(b, V.R - 0.2, V.H + 1.2, c); // торец края
      ctx.fillStyle = across(b, V.H, V.R, [[0, '#EEF2EE'], [0.4, '#FAFBF7'], [1, '#D5DEDA']]); ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(52,74,70,.3)'; ctx.stroke();
      interiorPath(b, c); ctx.fillStyle = across(b, V.h1, V.Ri, PORCIN); ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = along(P(b, 0, V.h1, -V.Ri), P(b, 0, V.h0, Math.min(c, V.Ri)), 'rgba(60,84,79,0)', 'rgba(60,84,79,.28)'); ctx.fillRect(0, 0, W, Hh);
      plane(b, V.h0); x = 27 * V.k; // дно, пока чашка пустая
      g = ctx.createRadialGradient(0, 0, 2, 0, 0, x); g.addColorStop(0, 'rgba(250,251,247,.75)'); g.addColorStop(1, 'rgba(250,251,247,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, x, PI, TAU); ctx.fill(); ctx.restore();

      if (total > 0.25) surface(b, s, L, c);
      if (total > 0.25 && c < V.Ri) {
        ctx.save();
        ctx.beginPath(); polyS(innerCut(b, c), 1); ctx.clip();
        pts = [];
        for (i = 0; i <= 24; i++) { x = lerp(-V.R, V.R, i / 24); pts.push(P(b, x, L + cup.slosh * x, c)); }
        ctx.beginPath(); poly(pts.concat([P(b, V.R, -4, c), P(b, -V.R, -4, c)])); ctx.closePath(); ctx.clip();
        cupField(s, V, L, Lm); blitField(cupF, b, c);
        if (cup.crema > 0) { // крема в срезе
          band = cup.foam > 0.5 ? lerp(3.6, 1.5, smooth(0, 12, cup.foam)) : 3.6 * smooth(0, 26 * V.k, cup.coffee + cup.milk);
          ctx.save();
          ctx.transform(b.U[0] + cup.slosh * b.A[0], b.U[1] + cup.slosh * b.A[1], -b.A[0], -b.A[1], b.O[0] + L * b.A[0] + c * b.W[0], b.O[1] + L * b.A[1] + c * b.W[1]);
          g = ctx.createLinearGradient(0, 0, 0, band * 1.25 + 0.01);
          g.addColorStop(0, rgb(hex('#CD9652'), cup.crema)); g.addColorStop(0.45, rgb(hex('#B5783A'), cup.crema * 0.92)); g.addColorStop(1, rgb(hex('#8A4F22'), 0));
          ctx.beginPath(); ctx.moveTo(-V.R, -1);
          for (i = 0; i <= 40; i++) { x = lerp(-V.R, V.R, i / 40); ctx.lineTo(x, band * (1.25 + 0.4 * noise(x * 0.16 + 4, 2) + 0.2 * noise(x * 0.5, 7))); }
          ctx.lineTo(V.R, -1); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
          if (cup.blob > 0.05 && cup.foam > 1) { // под рисунком пена белая до самого верха
            aw = V.Ri * 0.58 * cup.blob; g = ctx.createLinearGradient(-aw - 3, 0, aw + 3, 0);
            g.addColorStop(0, rgb(C.foam, 0)); g.addColorStop(0.08, rgb(C.foam)); g.addColorStop(0.92, rgb(C.foam)); g.addColorStop(1, rgb(C.foam, 0));
            ctx.fillStyle = g; ctx.fillRect(-aw - 3, -1, 2 * aw + 6, band * 2.4);
          }
          ctx.restore();
        }
        if (cup.foam > 2) { // микропузырьки
          ctx.beginPath();
          seeds.forEach(function (e) {
            var y = lerp(Lm + 1, L - 1.6, Math.pow(e.v, 0.7)), xx = (e.u * 2 - 1) * (cutX(V.ri(y), c) - 1.5), k = (0.22 + 0.5 * e.r * e.r) * cam.s, q = P(b, xx, y + cup.slosh * xx, c);
            ctx.moveTo(q[0] + k, q[1]); ctx.arc(q[0], q[1], k, 0, TAU);
          });
          ctx.lineWidth = Math.max(0.5, 0.14 * cam.s); ctx.strokeStyle = 'rgba(158,112,62,' + 0.42 * smooth(2, 20, cup.foam) + ')'; ctx.stroke();
        }
        ctx.beginPath(); poly(pts); ctx.lineWidth = Math.max(1, 0.5 * cam.s); ctx.strokeStyle = 'rgba(255,232,196,.55)'; ctx.stroke();
        ctx.restore();
      }
      if (c < V.R) wallCut(b, c, along(P(b, -V.R, V.H, c), P(b, V.R, 0, c), '#FBFCF9', '#E3EAE6'), GLAZE_LINE, '#9DB3AD');
      return b;
    }

    function drawSaucer(s) {
      if (s.saucer.x <= -189) return;
      var V = vessel(drink.vessel, s.size), k = V.k, x = s.saucer.x, b = body(V, x, 0, 0, 0, 0);
      function disc(r, h, st, ln) { ctx.beginPath(); ring(b, r * k, h * k, 1e9); ctx.fillStyle = st; ctx.fill(); if (ln) { ctx.lineWidth = 1; ctx.strokeStyle = ln; ctx.stroke(); } }
      shadow(x, 0, 73 * k, 0.36, 5);
      disc(36, 0, '#7F9590'); disc(54, 3.2, '#8FA49F');
      disc(67, 6.4, across(b, 0, 73 * k, GLAZE), 'rgba(52,74,70,.45)');
      disc(66.5, 7.4, across(b, 0, 67 * k, [[0, '#E9EEEA'], [0.3, '#FAFBF7'], [0.8, '#E6ECE8'], [1, '#CBD6D1']]), 'rgba(52,74,70,.25)');
      disc(64, 7, across(b, 0, 64 * k, [[0, '#C3CFCA'], [0.3, '#DFE7E3'], [0.75, '#F3F6F2'], [1, '#F9FAF6']]));
      disc(40, 3.6, across(b, 0, 40 * k, [[0, '#B7C5C0'], [0.5, '#D6DFDB'], [1, '#EAEFEB']]), 'rgba(52,74,70,.1)');
      if (Math.abs(x) < 60) { ctx.save(); ctx.translate(0, -3.5 * k * cam.s * cam.c); shadow(x, 0, 44 * k, 0.42 * (1 - Math.abs(x) / 60), 7); ctx.restore(); }
    }

    /* ---------- рожок с двойным носиком ---------- */
    var headV = {
      def: {}, outer: [[10, -2.5], [22, -1], [28, 3], [30, 8], [30, 18], [30.1, 19], [32.5, 20], [32.5, 26], [32.4, 27]], R: 32.4, H: 27, h1: 27, Ri: 27,
      spout: function () { return 0; }
    };
    var HEADRIM = [[0, '#8FA0A1'], [0.4, '#DDE6E4'], [1, '#90A1A2']];
    var HEAD_GAP = 26, OUT = 190;
    function drawHead(s) {
      if (s.head.lift >= 1) return;
      var V = vessel(drink.vessel, s.size), b = body(headV, s.cup.x, V.H + HEAD_GAP + 16 + s.head.lift * OUT, 0, 0, 0);
      tube([P(b, 30, 15, 0), P(b, 44, 15, 0)], 9 * cam.s, STEEL_TUBE, STEEL_LINE);
      tube([P(b, 48, 14.5, 0), P(b, 60, 13.5, 0), P(b, 74, 11.5, 0)], 12.5 * cam.s, ['#172120', '#24302F', '#3A4948', '#748583'], 'rgba(20,30,29,.6)');
      [-1, 1].forEach(function (d) {
        var q = P(b, d * 7, -18.2, 0);
        tube([P(b, 0, -1, 0), P(b, d * 2, -8, 0), P(b, d * 7, -6, 0), P(b, d * 7, -15, 0)], 6.4 * cam.s, STEEL_TUBE, STEEL_LINE);
        ctx.beginPath(); ctx.ellipse(q[0], q[1], 2.1 * cam.s, 0.7 * cam.s, 0, 0, TAU); ctx.fillStyle = '#3A2418'; ctx.fill();
      });
      fillBody(b, 1e9, across(b, 10, 31, STEEL), STEEL_LINE);
      ctx.beginPath(); ring(b, 30.5, 27.2, 1e9); ctx.fillStyle = across(b, 10, 31, HEADRIM); ctx.fill();
      ctx.beginPath(); ring(b, 26.5, 27.2, 1e9); ctx.fillStyle = '#3A211A'; ctx.fill();
      ctx.save(); ctx.clip(); ctx.beginPath(); ring(b, 25, 25.6, 1e9); ctx.fillStyle = '#573222'; ctx.fill(); ctx.restore();
    }

    /* ---------- струи ---------- */
    var COFFEE = ['rgba(96,46,14,.9)', '#4A230F', '#B06C2C'], MILK = ['rgba(176,146,106,.75)', '#F5E9D5', '#FFFBF2'];
    function strand(p0, p1, w0, w1, a, b, bow, time, wob, tones) { // сужается и чуть живёт
      var n = 22, i, u, q, r, L = [], R = [], M = [], w, dx, dy, l, o, pts = [];
      if (b - a < 0.02) return;
      for (i = 0; i <= n; i++) {
        u = lerp(a, b, i / n);
        pts.push(pt(lerp(p0[0], p1[0], bow ? 1 - Math.pow(1 - u, 1.5) : u), lerp(p0[1], p1[1], bow ? 0.12 * u + 0.88 * u * u : u), lerp(p0[2], p1[2], u)));
      }
      for (i = 0; i <= n; i++) {
        u = lerp(a, b, i / n); q = pts[Math.min(n, i + 1)]; r = pts[Math.max(0, i - 1)];
        dx = q[0] - r[0]; dy = q[1] - r[1]; l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        w = lerp(w0, w1, Math.sqrt(u)) * (1 + 0.1 * Math.sin(u * 14 - time * 13)) * cam.s / 2;
        if (b < 1) w *= 1 + 0.5 * smooth(0.75, 0.95, i / n) - 1.2 * smooth(0.95, 1, i / n);
        if (a > 0) w *= smooth(0, 0.3, i / n);
        o = wob * u * Math.sin(u * 5 - time * 7) * cam.s;
        L.push([pts[i][0] - dy * w + o, pts[i][1] + dx * w]); R.push([pts[i][0] + dy * w + o, pts[i][1] - dx * w]);
        M.push([pts[i][0] + dy * w * -0.3 + o, pts[i][1] + dx * w * 0.3]);
      }
      ctx.beginPath(); poly(L.concat(R.reverse())); ctx.closePath();
      ctx.lineJoin = 'round'; ctx.lineWidth = 1.4; ctx.strokeStyle = tones[0]; ctx.stroke(); ctx.fillStyle = tones[1]; ctx.fill();
      ctx.beginPath(); poly(M); ctx.lineCap = 'round'; ctx.lineWidth = Math.max(0.8, w1 * 0.36 * cam.s); ctx.strokeStyle = tones[2]; ctx.stroke();
    }
    function bead(p, r, tones) {
      r *= cam.s; ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, TAU); ctx.moveTo(p[0] - r * 0.9, p[1]);
      ctx.lineTo(p[0], p[1] - r * 2.4); ctx.lineTo(p[0] + r * 0.9, p[1]); ctx.fillStyle = tones[1]; ctx.fill();
    }
    function drawFalls(s, jb) {
      var V = vessel(drink.vessel, s.size), cup = s.cup, L = V.level(cup.coffee + cup.milk + cup.foam) + cup.y, f = s.fallHead, y0 = V.H + HEAD_GAP - 2.2 + s.head.lift * OUT, d, p0, p1;
      if (f.b > 0) [-7, 7].forEach(function (x, i) {
        strand([cup.x + x, y0, 0], [cup.x + x * 0.96, L, 0], 2.7, 1.5, f.a, f.b, 0, f.t + i * 0.7, 0.28, COFFEE);
        if (f.drop > 0 && f.drop < 1 && !i) bead(pt(cup.x + x, lerp(y0 - 2, L, f.drop * f.drop), 0), 1.3, COFFEE);
      });
      f = s.fallJug; d = f.drop;
      if (f.b > 0 && jb) {
        p0 = [s.jug.x - 0.5, s.jug.y - 0.6, s.jug.z]; p1 = [s.land.x, L, s.land.z];
        strand(p0, p1, 7, 4, f.a, f.b, 1, f.t, 0.3, MILK);
        if (d > 0 && d < 1) bead(pt(lerp(p0[0], p1[0], d), lerp(p0[1] - 2, L, d * d), lerp(p0[2], p1[2], d)), 1.9, MILK);
      }
    }

    /* ---------- питчер, паровая трубка, термометр ---------- */
    var WX = 5; // где стоит трубка и воронка
    function jugBody(s) { // положение задано носиком, наклон считается из остатка
      var J = s.jug, V = vessel(drink.jug, s.size), T = J.tilt > 0 ? J.tilt * pourTilt(V, J.milk + J.foam) : 0, yaw = J.yaw * PI / 180;
      var ax = V.lip[0] * Math.cos(T) - V.lip[1] * Math.sin(T), ay = V.lip[0] * Math.sin(T) + V.lip[1] * Math.cos(T);
      return body(V, J.x - ax * Math.cos(yaw), J.y - ay, J.z + ax * Math.sin(yaw), T, yaw);
    }
    function drawJug(s, b) {
      var k = s.jug.cut;
      if (k < 1) jugLayer(s, b, 0);
      if (k > 0) { ctx.globalAlpha = k; jugLayer(s, b, 1e9); ctx.globalAlpha = 1; }
    }
    function jugLayer(s, b, c) {
      var J = s.jug, V = b.V, vol = J.milk + J.foam, T = b.T, sT = Math.sin(T), cT = Math.cos(T), L = tiltedLevel(V, vol, T);
      var i, n, a, pts, e = [], half, mid, dz, span = V.H * 1.5, line = [], hh, big, LL;
      function dip(u) { return J.spin * (2.4 * Math.pow(u / V.Ri, 2) - 12.5 * Math.exp(-Math.pow((u - WX) / 9.5, 2)) + 0.5 * Math.sin(u * 0.5 + J.time * 9)); }
      function top(u) { var v = L + dip(u); return [u * cT + v * sT, -u * sT + v * cT]; } // точка зеркала в осях сосуда
      handle(b, 0, STEEL_TUBE, STEEL_LINE);
      fillBody(b, c, across(b, V.H, V.R, STEEL), ctx.globalAlpha < 1 ? null : STEEL_LINE);
      ctx.beginPath(); ring(b, V.R - 0.3, V.H + 0.4, c, V.spout(V.h1)); ctx.fillStyle = '#DCE5E3'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = STEEL_LINE; ctx.stroke();
      interiorPath(b, c); ctx.fillStyle = across(b, V.h1, V.R, STEELIN); ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = along(P(b, 0, V.h1, 0), P(b, 0, V.h0, 0), 'rgba(34,48,50,0)', 'rgba(34,48,50,.36)'); ctx.fillRect(0, 0, W, Hh);
      if (vol > 0.5) {
        for (i = 0; i <= 160; i++) { n = lerp(-span, span, i / 160); a = top(n); if (a[1] >= V.h0 && a[1] <= V.h1 + 1 && a[0] <= V.ri(a[1]) && a[0] >= -(V.ri(a[1]) + V.spout(a[1]))) e.push(n); }
        if (e.length > 1) {
          half = (e[e.length - 1] - e[0]) / 2 + 2.5; mid = (e[e.length - 1] + e[0]) / 2; dz = Math.min(V.Ri + 1, half + 2); pts = [];
          for (i = 0; i <= 48; i++) { n = i / 48 * TAU; a = top(mid + half * Math.cos(n)); pts.push(P(b, a[0], a[1], Math.min(c, dz * Math.sin(n)))); }
          ctx.beginPath(); poly(pts); ctx.closePath(); ctx.fillStyle = '#EADCC6'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,250,240,.8)'; ctx.stroke();
          if (J.spin > 0.02) for (i = 1; i < 4; i++) {
            pts = []; for (n = 0; n <= 30; n++) { a = top(WX + i * 7.5 * Math.cos(PI + n / 30 * PI)); pts.push(P(b, a[0], a[1], i * 7.5 * Math.sin(PI + n / 30 * PI))); }
            ctx.beginPath(); poly(pts); ctx.lineWidth = 0.6 * cam.s; ctx.strokeStyle = 'rgba(178,148,108,' + 0.4 * J.spin + ')'; ctx.stroke();
          }
        }
      }
      ctx.restore();
      if (s.wand.lift < 1) drawWand(s, b, false);
      if (vol > 0.5 && c < V.Ri) {
        ctx.save(); ctx.beginPath(); polyS(innerCut(b, c), 1); ctx.clip();
        for (i = 0; i <= 90; i++) { a = top(lerp(-span, span, i / 90)); line.push(P(b, a[0], a[1], c)); }
        pts = [[span, -2 * span], [-span, -2 * span]].map(function (q) { return P(b, q[0] * cT + q[1] * sT, -q[0] * sT + q[1] * cT, c); });
        ctx.beginPath(); poly(line.concat(pts)); ctx.closePath(); ctx.clip();
        n = recipe(s.size); jugField(s, V, V.level(n.milk + n.foam)); blitField(jugF, b, c);
        if (J.froth > 0 && T < 0.02) { // пузырьки: сначала крупнее, потом гладкая пена
          LL = V.level(vol); hh = LL - V.h0; big = lerp(1.25, 0.42, smooth(0.1, 0.8, J.froth));
          ctx.beginPath();
          seeds.forEach(function (z, n) {
            var d = n % 2 ? 1 : -1, ro = 0.2 + 0.78 * z.u, an = z.v * TAU - d * J.time * 3.2 / (ro + 0.35), k = (0.25 + z.r * z.r) * big * cam.s, q;
            var X = d * V.Ri * 0.5 + Math.cos(an) * ro * V.Ri * 0.46, Y = V.h0 + hh * 0.48 + Math.sin(an) * ro * hh * 0.42;
            if (n > 78) { X = (z.u * 2 - 1) * V.Ri * 0.93; Y = LL - 1.2 - z.v * z.v * hh * 0.3 + dip(X); }
            q = P(b, X, Y, c); ctx.moveTo(q[0] + k, q[1]); ctx.arc(q[0], q[1], k, 0, TAU);
          });
          ctx.lineWidth = Math.max(0.55, 0.16 * cam.s); ctx.strokeStyle = 'rgba(150,118,78,' + 0.55 * smooth(0, 0.12, J.froth) + ')'; ctx.fillStyle = 'rgba(255,253,247,.5)'; ctx.fill(); ctx.stroke();
        }
        if (s.wand.lift < 1) { ctx.globalAlpha = 0.5; drawWand(s, b, true); ctx.globalAlpha = 1; } // под молоком трубка видна бледнее
        ctx.beginPath(); poly(line); ctx.lineWidth = Math.max(1, 0.7 * cam.s); ctx.strokeStyle = 'rgba(255,252,244,.95)'; ctx.stroke();
        ctx.restore();
      }
      if (c < V.R) wallCut(b, c, '#5D6E71', 'rgba(30,44,46,.55)');
      if (s.wand.lift < 1) drawGauge(s, b);
    }
    function drawWand(s, b, inside) {
      var V = b.V, up = s.wand.lift * OUT, y = V.level(s.jug.milk + s.jug.foam) - 9 + up, q = P(b, WX, y, 0), g, ln = 'rgba(38,54,56,.55)';
      tube([q, P(b, WX + 7, V.H + 22 + up, 0), P(b, WX + 12, V.H + 42 + up, 0)], 4.6 * cam.s, ['#6E7F81', '#9DAEAE', '#E3EAE9', '#F8FAF9'], ln);
      tube([q, P(b, WX + 0.6, y + 4, 0)], 6 * cam.s, ['#57686A', '#86989A', '#C4D0CF', '#EFF4F3'], ln);
      if (inside) return;
      q = P(b, WX + 12.6, V.H + 45 + up, 0); g = ctx.createRadialGradient(q[0] - 2.4 * cam.s, q[1] - 2.6 * cam.s, 0, q[0], q[1], 7 * cam.s);
      g.addColorStop(0, '#F6F9F8'); g.addColorStop(0.45, '#B9C6C6'); g.addColorStop(1, '#6A7B7D');
      ctx.beginPath(); ctx.arc(q[0], q[1], 6.6 * cam.s, 0, TAU); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = STEEL_LINE; ctx.stroke();
    }
    function drawGauge(s, b) { // рабочая зона отмечена акцентом
      var V = b.V, up = s.wand.lift * OUT, o = P(b, -15, V.H + 21 + up, 0), r = 14.5 * cam.s, i, a, g, T = drink.temperature;
      function ang(t) { return PI * 0.75 + clamp(t, 0, 100) / 100 * PI * 1.5; }
      function circle(k, st) { ctx.beginPath(); ctx.arc(o[0], o[1], r * k, 0, TAU); ctx.fillStyle = st; ctx.fill(); }
      function ray(a, k0, k1) { ctx.moveTo(o[0] + Math.cos(a) * r * k0, o[1] + Math.sin(a) * r * k0); ctx.lineTo(o[0] + Math.cos(a) * r * k1, o[1] + Math.sin(a) * r * k1); }
      function arc(k, t0, t1, w, st) { ctx.beginPath(); ctx.arc(o[0], o[1], r * k, ang(t0), ang(t1)); ctx.lineWidth = r * w; ctx.strokeStyle = st; ctx.stroke(); }
      tube([P(b, -14, V.H + 8 + up, 0), P(b, -4.5, V.level(s.jug.milk + s.jug.foam) - 12 + up, 0)], 1.7 * cam.s, ['#7C8D8F', '#A6B5B5', '#E3EAE9', '#F6F9F8'], STEEL_LINE);
      g = ctx.createLinearGradient(o[0] - r, o[1] - r, o[0] + r, o[1] + r); g.addColorStop(0, '#F1F5F4'); g.addColorStop(0.5, '#A8B7B7'); g.addColorStop(1, '#6C7D7F');
      circle(1, g); ctx.lineWidth = 1; ctx.strokeStyle = STEEL_LINE; ctx.stroke(); circle(0.86, '#F8F9F5');
      ctx.lineCap = 'butt'; arc(0.66, 0, 100, 0.07, '#D3DBD9'); arc(0.63, T.min - 1, T.max + 1, 0.3, accent);
      ctx.beginPath(); for (i = 0; i <= 100; i += 10) ray(ang(i), 0.79, 0.68);
      ctx.lineWidth = Math.max(0.8, r * 0.035); ctx.strokeStyle = '#55605E'; ctx.stroke();
      a = ang(s.jug.temp); ctx.beginPath(); ray(a, -0.18, 0.64); ctx.lineCap = 'round'; ctx.lineWidth = r * 0.085; ctx.strokeStyle = '#1E2524'; ctx.stroke();
      circle(0.1, '#1E2524');
    }

    function drawSteam(s) {
      var t = s.steam, V = vessel(drink.vessel, s.size), k, i, u, p, r, y;
      if (t <= 0) return;
      y = V.level(s.cup.coffee + s.cup.milk + s.cup.foam) + 4;
      for (k = 0; k < 3; k++) for (i = 0; i < 34; i++) {
        u = i / 33; if (u > t * 1.25) break;
        p = pt((k - 1) * 15 + 7 * Math.sin(u * 4.6 + k * 2.1 - t * 2.2) * (0.3 + u), y + u * (62 + 12 * (k % 2)), -8 + k * 4);
        r = (2.2 + 5.5 * u) * cam.s; ctx.globalAlpha = 0.2 * smooth(0, 0.16, u) * (1 - smooth(0.5, 1, u)) * smooth(0, 0.4, t);
        ctx.drawImage(puff, p[0] - r, p[1] - r, 2 * r, 2 * r);
      }
      ctx.globalAlpha = 1;
    }

    /* ---------- отметки и подписи ---------- */
    function font(px, w) { ctx.font = w + ' ' + px + 'px Geologica'; }
    function textSize() { return clamp(fit * 5.6, 13, 17); }
    function dash(b, y, color, a) {
      var r = b.V.ri(y), p = P(b, -r, y, 0), q = P(b, r, y, 0);
      ctx.save(); ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.setLineDash([5, 4]); ctx.lineWidth = 1.6; ctx.strokeStyle = color; ctx.stroke(); ctx.restore();
    }
    function tick(b, ml, text, color, a, dy) { // отметка на стенке, dy раздвигает соседние подписи
      var V = b.V, y = V.level(ml), p = P(b, -V.ri(y), y, 0), q = P(b, -V.ro(y) - 4, y, 0);
      ctx.save(); ctx.globalAlpha = a;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); if (dy) ctx.lineTo(q[0] - 7, q[1] + dy);
      ctx.lineWidth = 2; ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.strokeStyle = color; ctx.stroke();
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = color; font(textSize() + 1, 650);
      ctx.fillText(text, q[0] - (dy ? 11 : 5), q[1] + dy + 0.5);
      ctx.restore();
    }
    function drawParts(s, b, k) {
      var V = b.V, r = recipe(s.size), sum = 0, px = textSize();
      var fills = { coffee: 'rgba(44,20,10,.78)', milk: 'rgba(226,186,138,.5)', foam: 'rgba(252,245,232,.72)' };
      ctx.save(); ctx.globalAlpha = k;
      drink.parts.forEach(function (p, i) {
        var y0 = V.level(sum), y1, ym, j, y, R = [], L = [], a, e;
        sum += r[p.material]; y1 = V.level(sum); ym = (y0 + y1) / 2;
        for (j = 0; j <= 10; j++) { y = lerp(y0, y1, j / 10); R.push(P(b, V.ri(y), y, 0)); L.push(P(b, -V.ri(y), y, 0)); }
        ctx.beginPath(); poly(R.concat(L.reverse())); ctx.closePath(); ctx.fillStyle = fills[p.material]; ctx.fill();
        if (i) dash(b, y0, accent, k);
        a = P(b, -V.ri(ym) + 5, ym, 0); e = P(b, -V.R - 5, ym, 0);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(e[0], e[1]); ctx.lineWidth = 1.6; ctx.strokeStyle = accent; ctx.stroke();
        ctx.beginPath(); ctx.arc(a[0], a[1], 3, 0, TAU); ctx.fillStyle = accent; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = '#F2F5F3'; ctx.stroke();
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = data.colors.text;
        font(px, 500); ctx.fillText(p.name, e[0] - 5, e[1] - px * 0.6);
        ctx.fillStyle = accent; font(px + 2, 650); ctx.fillText(Math.round(r[p.material]) + ' мл', e[0] - 5, e[1] + px * 0.66);
      });
      ctx.restore();
    }

    /* ---------- кадр ---------- */
    function draw(s, opt) {
      var v = s.cam, V = vessel(drink.vessel, s.size), jb, cb, p, J = s.jug, back = clamp(-s.cup.z / 52, 0, 1), up, flat, m;
      opt = opt || {};
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, Hh);
      setCam(v, s.size);
      p = pt(lerp(s.cup.x + 5 * (1 - v.cut), 0, back), 0, s.cup.z * 0.45); // круглый стол
      ctx.beginPath(); ctx.ellipse(p[0], p[1], v.table * cam.s, v.table * cam.s * cam.n, 0, 0, TAU); ctx.fillStyle = opt.plane || data.colors.plane; ctx.fill();
      if (s.saucer.x < -60) shadow(s.cup.x, s.cup.z, V.R * 0.92, 0.36 * clamp(1 - s.cup.y / 40, 0.3, 1), 7);
      drawSaucer(s);
      cb = drawCup(s);
      if (J.y < 335 && J.z > -255) {
        jb = jugBody(s); up = J.y - jb.V.lip[1];
        if (J.tilt < 0.4) shadow(J.x - jb.V.lip[0], J.z, jb.V.R * (1 + clamp(up, 0, 60) / 120), 0.4 * clamp(1 - up / 55, 0, 1), 7);
      }
      drawFalls(s, jb);
      if (jb) drawJug(s, jb);
      drawHead(s);
      drawSteam(s);
      flat = clamp(1 - (v.pitch - 14) / 10, 0, 1);
      if (s.mark.a > 0.01 && flat > 0 && !opt.parts) { dash(cb, V.level(s.mark.ml), accent, s.mark.a * flat * 0.8); tick(cb, s.mark.ml, Math.round(s.mark.ml) + ' мл', accent, s.mark.a * flat, 0); }
      if (opt.parts > 0) drawParts(s, cb, opt.parts);
      if (opt.marks) {
        m = opt.marks; p = P(cb, 0, V.level(m.have), 0)[1] - P(cb, 0, V.level(m.need), 0)[1]; up = Math.max(0, textSize() * 1.45 - Math.abs(p)) / 2 * (p < 0 ? -1 : 1);
        dash(cb, V.level(m.have), data.colors.text, 1); dash(cb, V.level(m.need), accent, 1);
        tick(cb, m.have, m.haveText, data.colors.text, 1, up); tick(cb, m.need, m.needText, accent, 1, -up);
      }
    }

    function resize(w, h, ratio, top) {
      W = w; Hh = h; padTop = top || 0; dpr = Math.min(2, ratio || 1); fit = Math.min(w / VW, (h - padTop) / VH);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    }
    return {
      resize: resize, stateAt: stateAt, partsState: partsState, freeState: freeState, draw: draw, recipe: recipe,
      vessel: function (size) { return vessel(drink.vessel, size); },
      render: function (step, p, size, opt) { var s = stateAt(step, p, size); draw(s, opt); return s; },
      frame: function () { return { w: VW * fit, h: VH * fit }; }
    };
  }

  window.Trainer = { Engine: Engine, lerpState: lerpState, ease: ease, clamp: clamp, smooth: smooth };
})();
