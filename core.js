/* Tilt Tiles core: rules, solver, worlds and level generator. No DOM; runs in Node. */
(function (root) {
  'use strict';
  var STONE = 9;
  var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  var DIR_KEYS = ['up', 'right', 'down', 'left'];

  // Worlds: each adds one new piece. `gate` = total stars needed to open it.
  var WORLDS = [
    { id: 'workshop', name: 'Workshop', first: 0, count: 30, gate: 0, intro: 'Tilt the tray. Same colours that bump together merge.' },
    { id: 'ice', name: 'Ice rink', first: 30, count: 30, gate: 60, intro: 'Ice blocks never slide. Bump a matching tile into one to thaw it.' }
  ];
  var LEVELS = WORLDS.reduce(function (a, w) { return a + w.count; }, 0);
  function worldOf(i) { for (var k = WORLDS.length - 1; k >= 0; k--) if (i >= WORLDS[k].first) return WORLDS[k]; return WORLDS[0]; }

  function rng(seed) {
    var s = (Math.abs(seed) % 2147483646) + 1;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }

  function lines(w, h, dir) {
    var d = DIRS[dir], out = [], i, j;
    if (d[0] !== 0) {
      for (j = 0; j < h; j++) { var row = []; for (i = 0; i < w; i++) row.push([d[0] < 0 ? i : w - 1 - i, j]); out.push(row); }
    } else {
      for (i = 0; i < w; i++) { var col = []; for (j = 0; j < h; j++) col.push([i, d[1] < 0 ? j : h - 1 - j]); out.push(col); }
    }
    return out;
  }

  // Tilt: every loose tile slides as far as it can. A tile that runs into a tile of
  // the same colour merges into it. Stones slide but never merge. Frozen (ice) tiles
  // never move; a matching tile that runs into one merges and thaws it.
  function tilt(level, tiles, dir) {
    var w = level.w, at = {}, k;
    tiles.forEach(function (t) { at[t.y * w + t.x] = t; });
    var next = [], merges = [], thaws = [], moved = false;
    lines(w, level.h, dir).forEach(function (line) {
      var slot = 0, last = null;
      for (k = 0; k < line.length; k++) {
        var x = line[k][0], y = line[k][1], idx = y * w + x;
        if (level.walls[idx]) { slot = k + 1; last = null; continue; }
        var t = at[idx];
        if (!t) continue;
        if (t.f) { // ice: stays put, blocks like a wall, but can be merged into
          var ft = { id: t.id, c: t.c, n: t.n, x: x, y: y, f: true };
          next.push(ft); last = ft; slot = k + 1; continue;
        }
        if (last && last.c === t.c && t.c !== STONE) {
          merges.push({ from: t.id, into: last.id, x: last.x, y: last.y });
          if (last.f) { last.f = false; thaws.push(last.id); }
          last.n += t.n; moved = true;
          continue;
        }
        var p = line[slot];
        var nt = { id: t.id, c: t.c, n: t.n, x: p[0], y: p[1] };
        if (nt.x !== t.x || nt.y !== t.y) moved = true;
        next.push(nt); last = nt; slot++;
      }
    });
    return { tiles: next, merges: merges, thaws: thaws, moved: moved };
  }

  function solved(tiles) {
    var seen = {};
    for (var i = 0; i < tiles.length; i++) {
      var c = tiles[i].c;
      if (c === STONE) continue;
      if (seen[c]) return false;
      seen[c] = 1;
    }
    return true;
  }

  function key(level, tiles) {
    var a = new Array(level.w * level.h).fill('.');
    tiles.forEach(function (t) { a[t.y * level.w + t.x] = t.f ? 'abcd'[t.c] : t.c; });
    return a.join('');
  }

  // Breadth-first search for the shortest solution. Returns an array of dirs, or null.
  function solve(level, tiles, maxDepth, maxStates) {
    maxDepth = maxDepth || 14; maxStates = maxStates || 60000;
    if (solved(tiles)) return [];
    var seen = {}, q = [{ t: tiles, path: [] }], head = 0, n = 0;
    seen[key(level, tiles)] = 1;
    while (head < q.length) {
      var cur = q[head++];
      if (cur.path.length >= maxDepth) continue;
      for (var i = 0; i < 4; i++) {
        var r = tilt(level, cur.t, DIR_KEYS[i]);
        if (!r.moved) continue;
        var kk = key(level, r.tiles);
        if (seen[kk]) continue;
        seen[kk] = 1;
        var path = cur.path.concat(DIR_KEYS[i]);
        if (solved(r.tiles)) return path;
        if (++n > maxStates) return null;
        q.push({ t: r.tiles, path: path });
      }
    }
    return null;
  }

  // Level recipe: board size, colours, tiles per colour, stones, pegs, ice, target par.
  function plan(i) {
    var p;
    if (i < 30) {
      if (i < 6)       p = { w: 4, colours: 2, per: 2, stones: 0, walls: 1 + (i >> 1) };
      else if (i < 14) p = { w: 5, colours: 3, per: 2, stones: (i - 6) >> 2, walls: 3 + ((i - 6) >> 1) };
      else if (i < 22) p = { w: 5, colours: 3, per: 3, stones: 1 + ((i - 14) >> 2), walls: 4 + ((i - 14) >> 2) };
      else             p = { w: 6, colours: 4, per: 2 + (((i - 22) >> 2) % 2), stones: 1 + ((i - 22) >> 3), walls: 6 + ((i - 22) >> 2) };
      p.ice = 0; p.target = Math.min(11, 3 + Math.floor(i / 3.2));
    } else {
      var j = i - 30;
      if (j < 10)      p = { w: 5, colours: 2 + (j >> 2 > 0 ? 1 : 0), per: 2, stones: 0, walls: 2 + (j >> 2), ice: 1 };
      else if (j < 20) p = { w: 5, colours: 3, per: 2 + (j >= 15 ? 1 : 0), stones: 1, walls: 3 + ((j - 10) >> 2), ice: 2 };
      else             p = { w: 6, colours: 3 + (j >= 25 ? 1 : 0), per: 2 + (j >= 23 && j < 27 ? 1 : 0), stones: 1 + (j >> 4), walls: 5 + ((j - 20) >> 2), ice: 2 + (j >= 26 ? 1 : 0) };
      p.target = Math.min(12, 3 + Math.floor(j / 3));
    }
    p.h = p.w;
    return p;
  }

  function build(p, r) {
    var cells = p.w * p.h, walls = new Array(cells).fill(false), free = [], c, k;
    for (c = 0; c < cells; c++) free.push(c);
    for (c = free.length - 1; c > 0; c--) { var j = Math.floor(r() * (c + 1)); var tmp = free[c]; free[c] = free[j]; free[j] = tmp; }
    for (c = 0; c < p.walls; c++) walls[free.pop()] = true;
    var tiles = [], id = 0;
    for (c = 0; c < p.colours; c++) for (k = 0; k < p.per; k++) {
      var cell = free.pop();
      tiles.push({ id: id++, c: c, n: 1, x: cell % p.w, y: Math.floor(cell / p.w), f: k === 0 && c < p.ice });
    }
    for (c = 0; c < p.stones; c++) { var sc = free.pop(); tiles.push({ id: id++, c: STONE, n: 1, x: sc % p.w, y: Math.floor(sc / p.w) }); }
    tiles.forEach(function (t) { if (!t.f) delete t.f; });
    return { level: { w: p.w, h: p.h, walls: walls }, tiles: tiles };
  }

  // Generate a level from its recipe: try many random boards, keep the one whose
  // shortest solution is closest to the target. Deterministic for (recipe, seed).
  function fromPlan(p, seed, slack) {
    var r = rng(seed), best = null;
    for (var attempt = 0; attempt < 400; attempt++) {
      var b = build(p, r);
      if (solved(b.tiles)) continue;
      var sol = solve(b.level, b.tiles, p.target + 2, 40000);
      if (!sol || sol.length < 2) continue;
      var score = Math.abs(sol.length - p.target);
      if (!best || score < best.score) best = { score: score, b: b, sol: sol };
      if (score === 0) break;
    }
    var par = best.sol.length;
    return { w: p.w, h: p.h, walls: best.b.level.walls, tiles: best.b.tiles, par: par, limit: par + slack, solution: best.sol, hasIce: p.ice > 0 };
  }

  function generate(i, seed) {
    var lv = fromPlan(plan(i), (seed || 7919) * 131 + i * 977 + 13, i < 10 ? 3 : 2);
    lv.index = i; lv.world = worldOf(i).id;
    return lv;
  }

  // Daily tilt: one board per date for everyone. Monday is gentle, Sunday is tough;
  // Saturday and Sunday use ice.
  var DAILY_PLAN = [52, 9, 12, 15, 18, 21, 46]; // by getDay(): Sun..Sat
  function daily(dateStr) {
    var d = new Date(dateStr + 'T12:00:00'), seed = Number(dateStr.replace(/-/g, ''));
    var lv = fromPlan(plan(DAILY_PLAN[d.getDay()]), seed * 7 + 3, 2);
    lv.daily = dateStr; lv.world = 'daily';
    return lv;
  }

  // Weekly tray: one big board per week (key = that Monday's date), played for the
  // fewest tilts. Generous limit so everyone can finish; the par is the target.
  function weekKey(d) { var m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7);
    return m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0') + '-' + String(m.getDate()).padStart(2, '0'); }
  function weekly(wk) {
    var seed = Number(wk.replace(/-/g, '')), p = plan(54 + seed % 4);
    p.w = p.h = 6; p.target = 11;
    var lv = fromPlan(p, seed * 31 + 5, 5);
    lv.weekly = wk; lv.world = 'weekly';
    return lv;
  }

  var api = { weekKey: weekKey, weekly: weekly, STONE: STONE, DIRS: DIR_KEYS, WORLDS: WORLDS, LEVELS: LEVELS, worldOf: worldOf,
    tilt: tilt, solved: solved, solve: solve, plan: plan, generate: generate, daily: daily };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TiltCore = api;
})(this);
