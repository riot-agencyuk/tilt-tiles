// Checks the rules, then generates every level and the next 14 daily boards,
// replays each stored solution and prints the par curve: node tools/simulate.js
const T = require('../core.js');
const assert = (ok, msg) => { if (!ok) { console.error('FAIL', msg); process.exitCode = 1; } };
const row = (w, walls) => ({ w, h: 1, walls: Array.from({ length: w }, (_, i) => walls.includes(i)) });
const tl = (id, c, x, f) => Object.assign({ id, c, n: 1, x, y: 0 }, f ? { f: true } : {});
let r = T.tilt(row(4, []), [tl(0, 0, 0), tl(1, 0, 2), tl(2, 1, 3)], 'left');
assert(r.tiles.length === 2 && r.merges.length === 1 && r.tiles[1].x === 1, 'merge and slide');
r = T.tilt(row(4, [1]), [tl(0, 0, 0), tl(1, 0, 3)], 'left');
assert(r.merges.length === 0 && r.tiles[1].x === 2, 'pegs split a row');
r = T.tilt(row(4, []), [tl(0, 9, 0), tl(1, 9, 3)], 'left');
assert(r.tiles.length === 2, 'stones never merge');
r = T.tilt(row(5, []), [tl(0, 1, 2, true), tl(1, 0, 4), tl(2, 0, 0)], 'left');
assert(r.tiles.find(t => t.id === 0).x === 2 && r.tiles.find(t => t.id === 1).x === 3, 'ice stays put and blocks');
r = T.tilt(row(5, []), [tl(0, 0, 1, true), tl(1, 0, 4)], 'left');
assert(r.tiles.length === 1 && r.thaws[0] === 0 && !r.tiles[0].f, 'matching tile thaws ice');
r = T.tilt(row(5, []), [tl(0, 0, 3, true), tl(1, 0, 0)], 'right');
assert(r.tiles.length === 1, 'ice merges from either side');

const check = (lv, name) => {
  let tiles = lv.tiles;
  lv.solution.forEach(d => { tiles = T.tilt(lv, tiles, d).tiles; });
  assert(T.solved(tiles), name + ' solution');
  assert(lv.par <= lv.limit, name + ' limit');
};
const t0 = Date.now();
T.WORLDS.forEach(w => {
  const out = [];
  for (let i = w.first; i < w.first + w.count; i++) {
    const t = Date.now(), lv = T.generate(i);
    check(lv, 'level ' + (i + 1));
    out.push(lv.par + (Date.now() - t > 300 ? '*' : ''));
  }
  console.log(w.name.padEnd(9), 'par:', out.join(' '));
});
const days = [];
for (let k = 0; k < 14; k++) {
  const d = new Date(2026, 11, 7 + k), s = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const lv = T.daily(s); check(lv, 'daily ' + s); days.push(lv.par);
}
console.log('Daily     par (Mon→Sun ×2):', days.join(' '));
const wks = [];
for (let k = 0; k < 6; k++) { const t = Date.now(), wk = T.weekKey(new Date(2026, 11, 7 + 7 * k)); const lv = T.weekly(wk); check(lv, 'weekly ' + wk); wks.push(wk.slice(5) + ':' + lv.par + '(' + (Date.now() - t) + 'ms)'); }
assert(T.weekKey(new Date(2026, 11, 13)) === '2026-12-07' && T.weekKey(new Date(2026, 11, 14)) === '2026-12-14', 'week starts Monday');
console.log('Weekly    par:', wks.join(' '));
console.log('Done in', Date.now() - t0, 'ms', process.exitCode ? '— with failures' : '— all good');
