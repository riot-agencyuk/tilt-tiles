/* Tilt Tiles core: rules, solver, worlds and level generator. No DOM; runs in Node. */
(function (root) {
  'use strict';
  var STONE = 9, KEY = 8;
  var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  var DIR_KEYS = ['up', 'right', 'down', 'left'];

  // Worlds: each adds one new piece. `gate` = total stars needed to open it
  // (and the world before must be finished). After the last world: endless levels.
  var WORLDS = [
    { id: 'workshop', name: 'Workshop', first: 0, count: 30, gate: 0 },
    { id: 'ice', name: 'Ice rink', first: 30, count: 30, gate: 60 },
    { id: 'paint', name: 'Paint shop', first: 60, count: 30, gate: 120 },
    { id: 'trap', name: 'Trapdoors', first: 90, count: 30, gate: 180 },
    { id: 'locks', name: 'Locks', first: 120, count: 30, gate: 240 },
    { id: 'portals', name: 'Portals', first: 150, count: 30, gate: 300 },
    { id: 'arrows', name: 'Arrows', first: 180, count: 30, gate: 360 },
    { id: 'mixed', name: 'Grand tour', first: 210, count: 30, gate: 420 }
  ];
  var LEVELS = 240; // levels in the worlds; endless levels start here and never stop
  var ENDLESS = { id: 'endless', name: 'Endless', first: LEVELS, count: Infinity, gate: 0 };
  function worldOf(i) {
    if (i >= LEVELS) return ENDLESS;
    for (var k = WORLDS.length - 1; k >= 0; k--) if (i >= WORLDS[k].first) return WORLDS[k];
    return WORLDS[0];
  }

  function rng(seed) {
    var s = (Math.abs(seed) % 2147483646) + 1;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }

  // The cell feature at idx, or null. `mods` marks cells changed during play
  // (a trapdoor filled by a stone, a gate opened by a key): those are plain floor.
  function featureAt(level, mods, idx) {
    if (!level.cells || (mods && mods[idx])) return null;
    return level.cells[idx] || null;
  }

  // Tilt: every loose tile slides as far as it can, front tiles first.
  // - A tile that runs into a tile of the same colour merges into it (stones and keys never merge).
  // - Ice (frozen) tiles never move; a matching tile that runs into one merges and thaws it.
  // - Paint pads recolour a coloured tile that slides over them.
  // - Trapdoors swallow tiles: a stone fills the hole (it becomes floor); a coloured tile is lost.
  // - Gates block everything except a key: the key opens the gate and is used up.
  // - Portals: a tile that slides onto one comes out of its twin and keeps going (once per tilt).
  // - Arrows can only be crossed in their direction.
  function tilt(level, tiles, dir, mods) {
    mods = mods || {};
    var w = level.w, h = level.h, dx = DIRS[dir][0], dy = DIRS[dir][1];
    var nm = null, at = {}, gone = {}, thawed = {}, ported = {};
    var ev = { merges: [], thaws: [], fell: [], ports: [], paint: 0, fill: 0, open: 0, arrow: 0, lost: false };
    var ts = tiles.map(function (t) { var c = { id: t.id, c: t.c, n: t.n, x: t.x, y: t.y }; if (t.f) c.f = true; at[t.y * w + t.x] = c; return c; });
    var cur = function (idx) { return featureAt(level, nm || mods, idx); };
    var setMod = function (idx) { if (!nm) nm = Object.assign({}, mods); nm[idx] = 1; };
    var proj = function (t) { return dx ? (dx < 0 ? t.x : w - 1 - t.x) : (dy < 0 ? t.y : h - 1 - t.y); };
    var moved = false, changed = true;
    while (changed) {
      changed = false;
      var order = ts.filter(function (t) { return !gone[t.id] && !t.f && !thawed[t.id]; }).sort(function (a, b) { return proj(a) - proj(b); });
      for (var o = 0; o < order.length; o++) {
        var t = order[o];
        if (gone[t.id]) continue;
        for (;;) {
          var nx = t.x + dx, ny = t.y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) break;
          var ni = ny * w + nx;
          if (level.walls[ni]) break;
          var f = cur(ni);
          if (f && f.t === 'gate') {
            if (t.c === KEY) { setMod(ni); gone[t.id] = 1; delete at[t.y * w + t.x]; ev.open++; ev.fell.push({ id: t.id, x: nx, y: ny }); moved = changed = true; }
            break;
          }
          if (f && f.t === 'arrow' && f.d !== dir) { ev.arrow++; break; }
          var u = at[ni];
          if (u) {
            if (u.c === t.c && t.c !== STONE && t.c !== KEY) {
              u.n += t.n; gone[t.id] = 1; delete at[t.y * w + t.x];
              ev.merges.push({ from: t.id, into: u.id, x: u.x, y: u.y });
              if (u.f) { delete u.f; thawed[u.id] = 1; ev.thaws.push(u.id); }
              moved = changed = true;
            }
            break;
          }
          delete at[t.y * w + t.x]; t.x = nx; t.y = ny; at[ni] = t; moved = changed = true;
          if (f && f.t === 'paint' && t.c !== STONE && t.c !== KEY && t.c !== f.c) { t.c = f.c; ev.paint++; }
          if (f && f.t === 'hole') {
            gone[t.id] = 1; delete at[ni]; ev.fell.push({ id: t.id, x: nx, y: ny });
            if (t.c === STONE) { setMod(ni); ev.fill++; } else if (t.c !== KEY) ev.lost = true;
            break;
          }
          if (f && f.t === 'portal' && !ported[t.id] && !at[f.to]) {
            ported[t.id] = 1; delete at[ni];
            t.x = f.to % w; t.y = Math.floor(f.to / w); at[f.to] = t; ev.ports.push(t.id);
          }
        }
      }
    }
    return {
      tiles: ts.filter(function (t) { return !gone[t.id]; }), mods: nm || mods, moved: moved, lost: ev.lost,
      merges: ev.merges, thaws: ev.thaws, fell: ev.fell, ports: ev.ports, ev: ev
    };
  }

  function solved(tiles) {
    var seen = {};
    for (var i = 0; i < tiles.length; i++) {
      var c = tiles[i].c;
      if (c === STONE || c === KEY) continue;
      if (seen[c]) return false;
      seen[c] = 1;
    }
    return true;
  }

  function key(level, tiles, mods) {
    var a = new Array(level.w * level.h).fill('.');
    tiles.forEach(function (t) { a[t.y * level.w + t.x] = t.f ? 'abcd'[t.c] : t.c === KEY ? 'k' : t.c; });
    var m = mods ? Object.keys(mods) : [];
    return a.join('') + (m.length ? '|' + m.sort().join(',') : '');
  }

  // Breadth-first search for the shortest solution. Returns an array of dirs, or null.
  function solve(level, tiles, maxDepth, maxStates, mods) {
    maxDepth = maxDepth || 14; maxStates = maxStates || 60000; mods = mods || {};
    if (solved(tiles)) return [];
    var seen = {}, q = [{ t: tiles, m: mods, path: [] }], head = 0, n = 0;
    seen[key(level, tiles, mods)] = 1;
    while (head < q.length) {
      var cur = q[head++];
      if (cur.path.length >= maxDepth) continue;
      for (var i = 0; i < 4; i++) {
        var r = tilt(level, cur.t, DIR_KEYS[i], cur.m);
        if (!r.moved || r.lost) continue;
        var kk = key(level, r.tiles, r.mods);
        if (seen[kk]) continue;
        seen[kk] = 1;
        var path = cur.path.concat(DIR_KEYS[i]);
        if (solved(r.tiles)) return path;
        if (++n > maxStates) return null;
        q.push({ t: r.tiles, m: r.mods, path: path });
      }
    }
    return null;
  }

  // Level recipe: board size, colours, tiles per colour, stones, pegs, ice, pieces, target par.
  var FEATS = ['paint', 'holes', 'gates', 'portals', 'arrows'];
  function plan(i) {
    var p;
    if (i < 30) {
      if (i < 6)       p = { w: 4, colours: 2, per: 2, stones: 0, walls: 1 + (i >> 1) };
      else if (i < 14) p = { w: 5, colours: 3, per: 2, stones: (i - 6) >> 2, walls: 3 + ((i - 6) >> 1) };
      else if (i < 22) p = { w: 5, colours: 3, per: 3, stones: 1 + ((i - 14) >> 2), walls: 4 + ((i - 14) >> 2) };
      else             p = { w: 6, colours: 4, per: 2 + (((i - 22) >> 2) % 2), stones: 1 + ((i - 22) >> 3), walls: 6 + ((i - 22) >> 2) };
      p.ice = 0; p.target = Math.min(11, 3 + Math.floor(i / 3.2));
    } else if (i < 60) {
      var j = i - 30;
      if (j < 10)      p = { w: 5, colours: 2 + (j >> 2 > 0 ? 1 : 0), per: 2, stones: 0, walls: 2 + (j >> 2), ice: 1 };
      else if (j < 20) p = { w: 5, colours: 3, per: 2 + (j >= 15 ? 1 : 0), stones: 1, walls: 3 + ((j - 10) >> 2), ice: 2 };
      else             p = { w: 6, colours: 3 + (j >= 25 ? 1 : 0), per: 2 + (j >= 23 && j < 27 ? 1 : 0), stones: 1 + (j >> 4), walls: 5 + ((j - 20) >> 2), ice: 2 + (j >= 26 ? 1 : 0) };
      p.target = Math.min(12, 3 + Math.floor(j / 3));
    } else {
      // Worlds 3 to 8 share one difficulty curve (k = level within the world);
      // endless levels repeat the last third of it with fresh boards.
      var k = i < LEVELS ? i % 30 : 20 + (i - LEVELS) % 10, wid = i < LEVELS ? worldOf(i).id : 'endless';
      p = { w: k >= 18 ? 6 : 5, colours: k < 6 ? 2 : k < 24 ? 3 : 4, per: 2, stones: 0, walls: 2 + (k >> 3), ice: 0, target: Math.min(12, 3 + Math.floor(k / 3)) };
      var F = { paint: 0, holes: 0, gates: 0, portals: 0, arrows: 0 };
      var add = function (f, n) {
        if (f === 'paint') F.paint = n;
        else if (f === 'holes') { F.holes = n; p.stones = Math.max(p.stones, n); }
        else if (f === 'gates') F.gates = Math.min(2, n);
        else if (f === 'portals') F.portals = n >= 3 ? 2 : 1;
        else F.arrows = 1 + n;
      };
      var amt = 1 + (k >= 10 ? 1 : 0) + (k >= 22 ? 1 : 0);
      if (FEATS.indexOf(wid === 'trap' ? 'holes' : wid === 'locks' ? 'gates' : wid) >= 0) add(wid === 'trap' ? 'holes' : wid === 'locks' ? 'gates' : wid, amt);
      else { // Grand tour and endless: two pieces at once, sometimes ice too
        var s = wid === 'endless' ? i * 7 : k;
        var a = FEATS[s % 5], b = FEATS[(s + 1 + Math.floor(s / 5)) % 5];
        if (b === a) b = FEATS[(s + 2) % 5];
        add(a, Math.max(1, amt - 1)); add(b, 1);
        p.ice = s % 3 === 0 ? 1 : 0;
      }
      if (F.paint) p.per = 0; // paint levels pick 1 to 3 tiles of each colour
      p.f = F;
    }
    p.h = p.w;
    return p;
  }

  function build(p, r) {
    var cells = p.w * p.h, walls = new Array(cells).fill(false), free = [], c, k, cell;
    for (c = 0; c < cells; c++) free.push(c);
    for (c = free.length - 1; c > 0; c--) { var j = Math.floor(r() * (c + 1)); var tmp = free[c]; free[c] = free[j]; free[j] = tmp; }
    for (c = 0; c < p.walls; c++) walls[free.pop()] = true;
    var tiles = [], id = 0;
    for (c = 0; c < p.colours; c++) {
      var per = p.per || (1 + Math.floor(r() * 3));
      for (k = 0; k < per; k++) {
        cell = free.pop();
        tiles.push({ id: id++, c: c, n: 1, x: cell % p.w, y: Math.floor(cell / p.w), f: k === 0 && c < p.ice });
      }
    }
    for (c = 0; c < p.stones; c++) { var sc = free.pop(); tiles.push({ id: id++, c: STONE, n: 1, x: sc % p.w, y: Math.floor(sc / p.w) }); }
    tiles.forEach(function (t) { if (!t.f) delete t.f; });
    var level = { w: p.w, h: p.h, walls: walls }, F = p.f;
    if (F) {
      var cs = new Array(cells).fill(null);
      for (c = 0; c < F.paint; c++) cs[free.pop()] = { t: 'paint', c: Math.floor(r() * p.colours) };
      for (c = 0; c < F.holes; c++) cs[free.pop()] = { t: 'hole' };
      for (c = 0; c < F.gates; c++) {
        cs[free.pop()] = { t: 'gate' };
        cell = free.pop(); tiles.push({ id: id++, c: KEY, n: 1, x: cell % p.w, y: Math.floor(cell / p.w) });
      }
      for (c = 0; c < F.portals; c++) { var a = free.pop(), b = free.pop(); cs[a] = { t: 'portal', to: b, p: c }; cs[b] = { t: 'portal', to: a, p: c }; }
      for (c = 0; c < F.arrows; c++) cs[free.pop()] = { t: 'arrow', d: DIR_KEYS[Math.floor(r() * 4)] };
      level.cells = cs;
    }
    return { level: level, tiles: tiles };
  }

  // The new pieces must matter: with them turned into plain floor the best
  // solution must change (or the board must become unsolvable).
  function matters(b, sol, depth) {
    if (!b.level.cells) return true;
    var bare = { w: b.level.w, h: b.level.h, walls: b.level.walls };
    var alt = solve(bare, b.tiles, depth, 30000);
    return !alt || alt.length !== sol.length;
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
      if (best && score >= best.score) continue;
      if (!matters(b, sol, p.target + 2)) continue;
      best = { score: score, b: b, sol: sol };
      if (score === 0) break;
    }
    var par = best.sol.length;
    var lv = { w: p.w, h: p.h, walls: best.b.level.walls, tiles: best.b.tiles, par: par, limit: par + slack, solution: best.sol, hasIce: p.ice > 0 };
    if (best.b.level.cells) lv.cells = best.b.level.cells;
    return lv;
  }

  // Levels of the worlds are built ahead of time (tools/build-levels.js writes
  // levels.js) so they open instantly; endless levels are made on the spot.
  var DIRCH = { u: 'up', r: 'right', d: 'down', l: 'left' };
  function pack(lv) {
    var cells = [];
    (lv.cells || []).forEach(function (c, i) { if (c) cells.push([i, c.t, c.t === 'paint' ? c.c : c.t === 'portal' ? c.to : c.t === 'arrow' ? c.d[0] : 0]); });
    var walls = [];
    lv.walls.forEach(function (on, i) { if (on) walls.push(i); });
    var o = { w: lv.w, par: lv.par, lim: lv.limit, sol: lv.solution.map(function (d) { return d[0]; }).join(''), walls: walls,
      tiles: lv.tiles.map(function (t) { return [t.id, t.c, t.x, t.y].concat(t.f ? [1] : []); }) };
    if (cells.length) o.cells = cells;
    if (lv.hasIce) o.ice = 1;
    return o;
  }
  function unpack(o) {
    var n = o.w * o.w, walls = new Array(n).fill(false);
    o.walls.forEach(function (i) { walls[i] = true; });
    var lv = { w: o.w, h: o.w, walls: walls, par: o.par, limit: o.lim, hasIce: !!o.ice,
      solution: o.sol.split('').map(function (ch) { return DIRCH[ch]; }),
      tiles: o.tiles.map(function (a) { var t = { id: a[0], c: a[1], n: 1, x: a[2], y: a[3] }; if (a[4]) t.f = true; return t; }) };
    if (o.cells) {
      lv.cells = new Array(n).fill(null);
      o.cells.forEach(function (a) {
        var c = { t: a[1] };
        if (a[1] === 'paint') c.c = a[2];
        if (a[1] === 'portal') { c.to = a[2]; c.p = Math.min(a[0], a[2]); }
        if (a[1] === 'arrow') c.d = DIRCH[a[2]];
        lv.cells[a[0]] = c;
      });
      // number portal pairs 0, 1, ... in board order
      var pairs = {}, k = 0;
      lv.cells.forEach(function (c) { if (c && c.t === 'portal') { if (!(c.p in pairs)) pairs[c.p] = k++; } });
      lv.cells.forEach(function (c) { if (c && c.t === 'portal') c.p = pairs[c.p]; });
    }
    return lv;
  }

  function generate(i, seed, fresh) {
    var G = typeof window !== 'undefined' ? window : root;
    var pre = !fresh && !seed && i < LEVELS && G && G.TILT_LEVELS && G.TILT_LEVELS[i];
    var lv = pre ? unpack(pre) : fromPlan(plan(i), (seed || 7919) * 131 + i * 977 + 13, i < 10 ? 3 : 2);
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

  var api = { weekKey: weekKey, weekly: weekly, STONE: STONE, KEY: KEY, DIRS: DIR_KEYS, WORLDS: WORLDS, ENDLESS: ENDLESS, LEVELS: LEVELS,
    worldOf: worldOf, pack: pack, unpack: unpack, tilt: tilt, solved: solved, solve: solve, plan: plan, generate: generate, daily: daily, featureAt: featureAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TiltCore = api;
})(this);
