/* Tilt Tiles app: screens, game loop, daily streak and rewards. */
{
const T = window.TiltCore;
const COLORS = ['#ef4b3f', '#2f7dea', '#17b07c', '#8e5be8'];
const NAMES = ['Red', 'Blue', 'Mint', 'Violet'];
const $ = id => document.getElementById(id);
const KEY = 'tilt-tiles-v1';

// ---------- saved progress ----------
let S = {};
try { S = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
function fill() {
  S.stars = S.stars || {}; S.cur = S.cur || 0; S.daily = S.daily || {};
  S.ontime = S.ontime || {}; S.frozen = S.frozen || {}; S.freezes = S.freezes || 0;
  S.claimed = S.claimed || {}; S.badges = S.badges || []; S.bank = S.bank || 0;
  S.hintDay = S.hintDay || { d: '', used: 0 }; S.seen = S.seen || {}; S.weekly = S.weekly || {};
  S.best = S.best || 0; S.tray = S.tray || 'walnut'; S.tileset = S.tileset || 'candy'; S.earned = S.earned || {}; S.unseen = S.unseen || 0;
}
fill();
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

// ---------- dates (local) ----------
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const today = () => ymd(new Date());

// ---------- streak (same model as Tenfold) ----------
// A streak day = today's daily finished on that day, or a day covered by a freeze.
// Catching up a missed day fills the calendar but does not rebuild a streak.
const onStreak = ds => !!(S.ontime[ds] || S.frozen[ds]);
function streakInfo() {
  let d = new Date();
  if (!onStreak(ymd(d))) d = addDays(d, -1);
  let n = 0, start = null;
  while (onStreak(ymd(d))) { if (S.ontime[ymd(d)]) n++; start = ymd(d); d = addDays(d, -1); }
  return { n, start };
}
const streak = () => streakInfo().n;
const MILESTONES = [
  { d: 3, daily: 1, hints: 2, badge: 'Warming up' },
  { d: 7, daily: 1, hints: 3, freeze: 1, badge: 'Week of tilts' },
  { d: 14, hints: 5, freeze: 1, badge: 'Fortnight flow' },
  { d: 30, daily: 1, hints: 8, freeze: 2, badge: 'Month on the tray' },
  { d: 60, hints: 10, freeze: 2, badge: 'Steady hands' },
  { d: 100, daily: 1, hints: 15, freeze: 3, badge: 'Century tilt' },
  { d: 365, daily: 1, hints: 30, freeze: 5, badge: 'Year of tilts' }
];
const MAX_FREEZES = 5, BASE_HINTS = 3;
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const rewardText = r => [r.daily && '+' + r.daily + ' daily hint for good', r.hints && plural(r.hints, 'bonus hint'),
  r.freeze && plural(r.freeze, 'streak freeze')].filter(Boolean).join(', ');

// Missed days: spend freezes to keep the streak alive, only if every missed day can be covered.
function applyFreezes() {
  if (!S.freezes) return 0;
  let d = addDays(new Date(), -1), gap = 0;
  while (!onStreak(ymd(d)) && gap <= S.freezes) { gap++; d = addDays(d, -1); }
  if (!gap || gap > S.freezes || !onStreak(ymd(d))) return 0;
  for (let k = 1; k <= gap; k++) S.frozen[ymd(addDays(new Date(), -k))] = 1;
  S.freezes -= gap; store();
  return gap;
}
function claimStreakRewards() {
  const { n, start } = streakInfo(), got = { daily: 0, hints: 0, freeze: 0, badges: [] };
  S.best = Math.max(S.best, n);
  for (const m of MILESTONES) {
    const k = m.d + '@' + start;
    if (n >= m.d && !S.claimed[k]) {
      S.claimed[k] = 1;
      got.daily += m.daily || 0; got.hints += m.hints || 0; got.freeze += m.freeze || 0;
      if (!S.badges.includes(m.badge)) { S.badges.push(m.badge); got.badges.push(m.badge); }
    }
  }
  // past 30 days: a freeze and 2 hints every 7 days
  if (n > 30 && (n - 30) % 7 === 0 && !S.claimed['w' + n + '@' + start]) { S.claimed['w' + n + '@' + start] = 1; got.freeze++; got.hints += 2; }
  S.bank += got.hints;
  S.freezes = Math.min(MAX_FREEZES, S.freezes + got.freeze);
  store();
  return { n, got };
}

// ---------- hints: a daily allowance (expires at midnight) plus banked bonus hints ----------
const dailyAllowance = () => BASE_HINTS + MILESTONES.filter(m => m.daily && streak() >= m.d).reduce((a, m) => a + m.daily, 0);
const dailyLeft = () => Math.max(0, dailyAllowance() - (S.hintDay.d === today() ? S.hintDay.used : 0));
const hintsLeft = () => dailyLeft() + S.bank;
function spendHint() {
  if (dailyLeft() > 0) { if (S.hintDay.d !== today()) S.hintDay = { d: today(), used: 0 }; S.hintDay.used++; }
  else if (S.bank > 0) S.bank--;
  else return false;
  store(); return true;
}

// ---------- levels ----------
const cache = {};
const getLevel = id => cache[id] || (cache[id] = Object.assign(typeof id === 'number' ? T.generate(id) : id.startsWith('w:') ? T.weekly(id.slice(2)) : T.daily(id), { id }));
const isLevel = () => typeof lv.id === 'number';
const totalStars = () => Object.values(S.stars).reduce((a, b) => a + b, 0);
const worldOpen = w => totalStars() >= w.gate && (w.first === 0 || !!S.stars[w.first - 1]);
const levelOpen = i => { const w = T.worldOf(i); return worldOpen(w) && (i === w.first || !!S.stars[i - 1]); };
const clone = ts => ts.map(t => Object.assign({}, t));
let lv, tiles, hist, over, hinted, busy = false;

function load(id) {
  lv = getLevel(id); tiles = clone(lv.tiles); hist = []; over = false; hinted = false;
  if (typeof id === 'number') { S.cur = id; store(); }
  const w = T.worldOf(lv.index || 0);
  const short = ds => parse(ds).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  $('lvlname').textContent = lv.weekly ? 'Weekly tray · week of ' + short(lv.weekly) : lv.daily
    ? 'Daily tilt · ' + parse(lv.daily).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })
    : w.name + ' · level ' + (lv.index - w.first + 1);
  $('tray').classList.toggle('icy', !!lv.hasIce);
  applyLook();
  build(); draw(); updateHeader();
  if (lv.weekly) note('Weekly tray: fewest tilts wins. No hints on this one.');
  else note(lv.hasIce ? 'Ice blocks never slide. Bump a matching tile into one to thaw it.' : 'Swipe, or use the arrows. Merge each colour into one tile.');
  if (lv.hasIce && !S.seen.ice) { S.seen.ice = 1; store(); showIntro(); }
  // warm up the next level in the background so it opens instantly
  if (isLevel() && lv.index + 1 < T.LEVELS) setTimeout(() => getLevel(lv.index + 1), 700);
}

// Tile art for the fruit and planet sets (the other sets are pure CSS).
const FRUIT = [
  '<path class="f" d="M20 13c-3-3-12-2-12 7 0 8 6 14 9 14 1.6 0 2-1 3-1s1.4 1 3 1c3 0 9-6 9-14 0-9-9-10-12-7z"/><path d="M20 13c0-3 1-6 3-7" stroke="#5a3a1e" stroke-width="2" fill="none"/><path d="M21 11c2-4 7-4 8-3-2 3-5 4-8 3z" fill="#3fae4a"/>',
  '<circle class="f" cx="14" cy="24" r="8"/><circle class="f" cx="27" cy="22" r="8"/><circle class="f" cx="20" cy="31" r="7"/><path d="M25 17l2-2 2 2M12 19l2-2 2 2" stroke="#1d2f6b" stroke-width="1.6" fill="none"/>',
  '<circle cx="20" cy="21" r="13" fill="#e9f8c8"/><circle class="f" cx="20" cy="21" r="13" fill="none" stroke-width="3" style="stroke:var(--c)"/>' + [0, 1, 2, 3, 4, 5].map(k => { const a = k * Math.PI / 3; return `<path d="M20 21L${(20 + 10 * Math.cos(a)).toFixed(1)} ${(21 + 10 * Math.sin(a)).toFixed(1)}" stroke="#bfe07a" stroke-width="1.6"/>`; }).join(''),
  ['13 15', '21 15', '29 15', '17 22', '25 22', '21 29'].map(p => `<circle class="f" cx="${p.split(' ')[0]}" cy="${p.split(' ')[1]}" r="5.5"/>`).join('') + '<path d="M21 10c0-3 2-5 4-5" stroke="#5a3a1e" stroke-width="2" fill="none"/>'
];
const art = c => c === T.STONE ? '' :
  `<svg class="fruit" viewBox="0 0 40 40" aria-hidden="true">${FRUIT[c]}</svg><svg class="ring" viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="21" rx="19" ry="6" fill="none" stroke="#fff8" stroke-width="2.5"/></svg>`;
const tileHtml = (t, pct) => `<div class="tile c${t.c}${t.c === T.STONE ? ' stone' : ''}${t.f ? ' ice' : ''}" id="t${t.id}" style="width:${pct};height:${pct};--c:${COLORS[t.c] || '#999'}"><div class="face">${art(t.c)}</div><div class="frost"></div><div class="pips"></div></div>`;
function build() {
  const pct = 100 / lv.w;
  let h = '';
  for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
    const box = `width:${pct}%;height:${pct}%;left:${x * pct}%;top:${y * pct}%`;
    h += `<div class="cell" style="${box}"></div>`;
    if (lv.walls[y * lv.w + x]) h += `<div class="wallbox" style="${box}"><div class="wall"></div></div>`;
  }
  // every original tile gets an element; merged-away ones stay hidden
  h += lv.tiles.map(t => tileHtml(t, pct + '%')).join('');
  $('grid').innerHTML = h;
}

function draw(merges) {
  const live = new Set(tiles.map(t => t.id));
  tiles.forEach(t => {
    const el = $('t' + t.id);
    el.classList.remove('gone');
    el.classList.toggle('ice', !!t.f);
    el.style.transform = `translate(${t.x * 100}%,${t.y * 100}%)`;
    el.querySelector('.pips').innerHTML = t.n > 1 ? '<span></span>'.repeat(t.n) : '';
  });
  lv.tiles.forEach(t0 => { if (!live.has(t0.id)) $('t' + t0.id).classList.add('gone'); });
  (merges || []).forEach(m => {
    $('t' + m.from).style.transform = `translate(${m.x * 100}%,${m.y * 100}%)`;
    const into = $('t' + m.into); into.classList.remove('pop'); void into.offsetWidth; into.classList.add('pop');
  });
  const counts = {};
  tiles.forEach(t => { if (t.c !== T.STONE) counts[t.c] = (counts[t.c] || 0) + 1; });
  const cols = [...new Set(lv.tiles.filter(t => t.c !== T.STONE).map(t => t.c))].sort();
  $('goal').innerHTML = cols.map(c => `<span class="chip${counts[c] === 1 ? ' done' : ''}" title="${NAMES[c]}"><i style="background:${COLORS[c]}"></i>${counts[c] === 1 ? '✓' : '×' + counts[c]}</span>`).join('');
  $('left').textContent = lv.limit - hist.length;
  document.querySelectorAll('.pad button').forEach(b => b.classList.remove('hint-on'));
}

function updateHeader() {
  $('streakNum').textContent = streak();
  $('btnHint').textContent = lv && lv.weekly ? 'No hints' : 'Hint (' + hintsLeft() + ')';
  $('btnHint').disabled = !!(lv && lv.weekly);
}
function note(s) { $('note').textContent = s; }
let toastTimer;
function toast(s) { const t = $('toast'); t.textContent = s; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600); }
const anyOpen = () => !!document.querySelector('.sheet.open');
const openSheet = id => $(id).classList.add('open');
const closeSheet = id => $(id).classList.remove('open');

function tiltBoard(d) {
  const tray = $('tray');
  tray.style.transform = { up: 'rotateX(9deg)', down: 'rotateX(-9deg)', left: 'rotateY(-9deg)', right: 'rotateY(9deg)' }[d];
  setTimeout(() => { tray.style.transform = ''; }, 170);
}

function move(d) {
  if (over || busy || anyOpen()) return;
  const r = T.tilt(lv, tiles, d);
  tiltBoard(d);
  if (!r.moved) { note('Nothing slid that way.'); return; }
  hist.push(tiles); tiles = r.tiles;
  draw(r.merges);
  note(r.thaws.length ? 'Thawed!' : r.merges.length ? 'Merged!' : ' ');
  if (T.solved(tiles)) { over = true; busy = true; setTimeout(() => { busy = false; win(); }, 380); }
  else if (hist.length >= lv.limit) { over = true; setTimeout(() => openSheet('sheetLose'), 380); }
}

function starsFor(used) { const s = used <= lv.par ? 3 : used <= lv.par + 1 ? 2 : 1; return hinted ? Math.min(s, 2) : s; }
function win() {
  const used = hist.length, s = starsFor(used);
  let reward = '';
  if (lv.weekly) {
    const w = S.weekly[lv.weekly] || {}, first = !w.best, better = !w.best || used < w.best;
    if (better) w.best = used;
    if (first) { S.bank += 2; reward = '<div class="reward">First finish this week: +2 bonus hints</div>'; }
    if (used <= lv.par && !w.par) { w.par = 1; S.freezes = Math.min(MAX_FREEZES, S.freezes + 1); reward += '<div class="reward">Par! You matched the best possible: +1 streak freeze</div>'; }
    if (better && !first) reward += `<div class="reward"><b>New best!</b> ${plural(used, 'tilt')}</div>`;
    S.weekly[lv.weekly] = w;
    if (better) pushScore();
  } else if (lv.daily) {
    S.daily[lv.daily] = Math.max(S.daily[lv.daily] || 0, s);
    if (lv.daily === today() && !S.ontime[lv.daily]) {
      applyFreezes(); S.ontime[lv.daily] = 1;
      const { n, got } = claimStreakRewards();
      const extra = rewardText(got);
      reward = `<div class="reward"><b>${n}</b> day streak!` +
        (extra ? `<br>${extra}` : '') + (got.badges.length ? `<br>New badge: ${got.badges.join(', ')}` : '') + '</div>';
    } else if (lv.daily !== today()) reward = '<div class="reward">Caught up! The day is filled in on your calendar.</div>';
  } else {
    const before = totalStars();
    S.stars[lv.index] = Math.max(S.stars[lv.index] || 0, s);
    const opened = T.WORLDS.find(w => w.gate && before < w.gate && totalStars() >= w.gate && worldOpen(w));
    if (opened) reward = `<div class="reward">The <b style="font-size:20px">${opened.name}</b> is open!</div>`;
  }
  store(); updateHeader();
  $('winStars').innerHTML = [0, 1, 2].map(i => `<span class="${i < s ? '' : 'off'}">★</span>`).join('');
  $('winText').textContent = `${plural(used, 'tilt')} · best possible is ${lv.par}${hinted ? ' · hint used' : ''}`;
  const fresh = checkUnlocks();
  if (fresh.length) reward += `<div class="reward">New in your collection: ${fresh.map(esc).join(', ')}<br><button class="pill" data-open="collection" style="margin-top:8px">See collection</button></div>`;
  $('winReward').innerHTML = reward;
  const next = isLevel() ? lv.index + 1 : null;
  $('btnNext').textContent = lv.weekly ? 'Leaderboard' : lv.daily ? 'Calendar' : next < T.LEVELS && levelOpen(next) ? 'Next level' : 'Levels';
  openSheet('sheetWin');
}

function undo() {
  if (!hist.length) return;
  closeSheet('sheetLose');
  tiles = hist.pop(); over = false; draw(); note('Undone.');
}
function restart() { closeSheet('sheetLose'); closeSheet('sheetWin'); load(lv.id); }
function hint() {
  if (over || lv.weekly) return;
  if (!hintsLeft()) { note('No hints left today. New ones arrive at midnight.'); return; }
  const sol = T.solve(lv, tiles, 14, 80000);
  if (!sol) { note('No way out from here. Try Undo.'); return; }
  spendHint(); hinted = true; updateHeader();
  document.querySelector(`.pad [data-d="${sol[0]}"]`).classList.add('hint-on');
  note(`Tilt ${sol[0]} · ${plural(sol.length, 'tilt')} to finish from here.`);
}

// ---------- levels sheet ----------
let tabWorld = 0;
function openLevels() {
  tabWorld = T.WORLDS.indexOf(T.worldOf(isLevel() ? lv.index : S.cur));
  renderLevels(); openSheet('sheetLevels');
}
function renderLevels() {
  const total = totalStars(), w = T.WORLDS[tabWorld];
  $('worldTabs').innerHTML = T.WORLDS.map((x, i) => `<button class="pill" role="tab" data-w="${i}" aria-selected="${i === tabWorld}">${x.name}</button>`).join('');
  const ws = Array.from({ length: w.count }, (_, k) => S.stars[w.first + k] || 0).reduce((a, b) => a + b, 0);
  $('lvTotal').textContent = `${ws} of ${w.count * 3} stars here · ${total} in total`;
  let body = '';
  if (!worldOpen(w)) {
    const need = Math.max(0, w.gate - total), pct = Math.min(100, Math.round(total / w.gate * 100));
    const prevDone = !!S.stars[w.first - 1];
    body = `<div class="gate">${need ? `Collect ${plural(need, 'more star')} to open the ${w.name}.` : ''}${need && !prevDone ? '<br>' : ''}${!prevDone ? 'Finish the last level of the world before it.' : ''}<div class="bar"><i style="width:${pct}%"></i></div><small>${total} / ${w.gate} stars</small></div>`;
  }
  const cur = isLevel() ? lv.index : -1;
  body += '<div class="levels">' + Array.from({ length: w.count }, (_, k) => {
    const i = w.first + k, s = S.stars[i] || 0;
    return `<button data-i="${i}" class="${i === cur ? 'cur' : ''}" ${levelOpen(i) ? '' : 'disabled'} aria-label="Level ${k + 1}${s ? ', ' + s + ' stars' : ''}">${k + 1}<small>${'★'.repeat(s)}</small></button>`;
  }).join('') + '</div>';
  $('levelBody').innerHTML = body;
}

// ---------- daily sheet: streak, calendar, rewards ----------
let calMonth;
function openDaily() {
  const saved = applyFreezes();
  if (saved) toast('Streak saved! ' + plural(saved, 'freeze') + ' used');
  const d = new Date(); calMonth = new Date(d.getFullYear(), d.getMonth(), 1);
  renderDaily(); updateHeader(); openSheet('sheetDaily');
}
function renderDaily() {
  const n = streak(), td = today(), doneToday = !!S.ontime[td];
  const nx = MILESTONES.find(m => m.d > n), prev = [...MILESTONES].reverse().find(m => m.d <= n), base = prev ? prev.d : 0;
  const pct = nx ? Math.round((n - base) / (nx.d - base) * 100) : 100;
  $('streakBox').innerHTML = `<div class="streak"><div class="flame"><b>${n}</b><small>day streak</small></div><div class="txt">` +
    `<b>${doneToday ? 'Today done. Come back tomorrow!' : n ? 'Play today to keep your streak.' : 'Finish today’s tilt to start a streak.'}</b>` +
    (nx ? `<div class="bar"><i style="width:${pct}%"></i></div><small>${plural(nx.d - n, 'more day')} to <b>${nx.badge}</b>: ${rewardText(nx)}</small>` : '<small>Every milestone reached. Legend!</small>') +
    `</div></div><div class="bank"><span class="chip plain">${plural(dailyLeft(), 'hint')} today</span><span class="chip plain">${S.bank} bonus</span><span class="chip plain">${plural(S.freezes, 'freeze')}</span></div>`;
  $('btnPlayToday').textContent = doneToday ? 'Replay today’s tilt' : 'Play today’s tilt';
  // calendar: this month and last month can be played
  const now = new Date(), first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  $('calMonth').textContent = calMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  $('calPrev').disabled = calMonth <= first;
  $('calNext').disabled = calMonth.getMonth() === now.getMonth() && calMonth.getFullYear() === now.getFullYear();
  const days = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 0).getDate();
  const lead = (calMonth.getDay() + 6) % 7; // Monday first
  let h = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span>${x}</span>`).join('') + '<span></span>'.repeat(lead);
  for (let k = 1; k <= days; k++) {
    const ds = ymd(new Date(calMonth.getFullYear(), calMonth.getMonth(), k)), s = S.daily[ds] || 0;
    const future = ds > td;
    const cls = S.ontime[ds] ? 'on' : s ? 'late' : S.frozen[ds] ? 'frz' : future || ds === td ? '' : 'miss';
    const label = parse(ds).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) + (s ? ', ' + plural(s, 'star') : cls === 'frz' ? ', freeze' : cls === 'miss' ? ', missed' : '');
    h += `<button data-ds="${ds}" class="${cls}${ds === td ? ' today' : ''}" ${future ? 'disabled' : ''} aria-label="${label}">${k}<small>${'★'.repeat(s)}</small></button>`;
  }
  $('cal').innerHTML = h;
  $('miles').innerHTML = MILESTONES.map(m => `<li class="${n >= m.d ? 'got' : ''}"><b>${m.d} days</b><span>${m.badge}<small>${rewardText(m)}</small></span>${S.badges.includes(m.badge) ? '✓' : ''}</li>`).join('');
}

// ---------- weekly tray and leaderboard (shared with everyone the game is shared with) ----------
// One doc per player at lb/<id>: { wk, tilts, at }. Only this week's rows are shown.
let DB = null, USER = null, ME = null, writing = Promise.resolve();
(async () => {
  try {
    if (!window.claude || !window.claude.use) return;
    DB = await window.claude.use('db'); USER = await window.claude.use('user');
    if (USER) ME = await USER.id();
    if (DB && ME) pushScore();
  } catch (e) { DB = null; }
})();
const thisWeek = () => T.weekKey(new Date());
function pushScore() {
  if (!DB || !ME) return;
  const wk = thisWeek(), best = (S.weekly[wk] || {}).best;
  if (!best && !S.lbOff) return;
  const doc = S.lbOff ? { wk: '', tilts: 0, at: Date.now() } : { wk, tilts: best, at: Date.now() };
  writing = writing.then(() => DB.doc('lb/' + ME).set(doc)).catch(() => {});
}
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function openWeekly() {
  const wk = thisWeek(), mine = S.weekly[wk] || {}, end = addDays(parse(wk), 6);
  $('wkWhen').textContent = 'Week of ' + parse(wk).toLocaleDateString(undefined, { day: 'numeric', month: 'long' }) +
    ' · new tray ' + addDays(end, 1).toLocaleDateString(undefined, { weekday: 'long' }) + ' ' + addDays(end, 1).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  $('wkMine').textContent = mine.best ? `Your best: ${plural(mine.best, 'tilt')}` + (mine.par ? ' (par!)' : '') : 'Not played yet this week';
  $('btnPlayWeekly').textContent = mine.best ? 'Try to beat it' : 'Play the weekly tray';
  $('btnLbOff').textContent = 'Show me on the leaderboard: ' + (S.lbOff ? 'Off' : 'On');
  openSheet('sheetWeekly');
  loadBoard(wk);
}
async function loadBoard(wk) {
  const box = $('lb');
  if (!DB) { box.innerHTML = '<li class="msg">The shared leaderboard works when the game is opened on Claude while signed in. Your best still counts here.</li>'; return; }
  box.innerHTML = '<li class="msg">Loading…</li>';
  const timer = setTimeout(() => { box.innerHTML = '<li class="msg">Can’t reach the leaderboard right now.</li>'; }, 10000);
  try {
    await writing;
    const snap = await DB.collection('lb').where('wk', '==', wk).limit(200).get();
    clearTimeout(timer);
    const rows = snap.docs.map(d => ({ id: d.id, v: +(d.data() || {}).tilts || 0, at: +(d.data() || {}).at || 0 }))
      .filter(r => r.v > 0).sort((a, b) => a.v - b.v || a.at - b.at).slice(0, 50);
    if (!rows.length) { box.innerHTML = '<li class="msg">No scores yet this week. Be the first on the board!</li>'; return; }
    let names = {};
    try { names = USER ? await USER.profiles(rows.map(r => r.id)) : {}; } catch (e) {}
    let rank = 0, prev = null;
    box.innerHTML = rows.map((r, i) => {
      if (r.v !== prev) { rank = i + 1; prev = r.v; }
      const nm = (names[r.id] && names[r.id].name) || (r.id === ME ? 'You' : 'Player');
      return `<li class="${r.id === ME ? 'me' : ''}"><span class="rk">${rank}</span><span class="nm">${esc(nm)}${r.id === ME ? ' (you)' : ''}</span><span class="pt">${plural(r.v, 'tilt')}</span></li>`;
    }).join('');
  } catch (e) {
    clearTimeout(timer);
    box.innerHTML = '<li class="msg">Can’t load the leaderboard right now.</li>';
  }
}

// ---------- collection: tray skins, tile sets and the sticker book ----------
// Everything is earned by playing; nothing is bought. `have()` counts progress toward `goal`.
const worldStars = k => { const w = T.WORLDS[k]; let n = 0; for (let i = w.first; i < w.first + w.count; i++) n += S.stars[i] || 0; return n; };
const weeksDone = () => Object.values(S.weekly).filter(w => w.best).length;
const weeklyPars = () => Object.values(S.weekly).filter(w => w.par).length;
const onTimeDays = () => Object.keys(S.ontime).length;
function fullWeeks() { // calendar weeks with all 7 dailies finished on the day
  const weeks = {};
  Object.keys(S.ontime).forEach(ds => { const k = T.weekKey(parse(ds)); weeks[k] = (weeks[k] || 0) + 1; });
  return Object.values(weeks).filter(n => n >= 7).length;
}
const need = (text, have, goal) => ({ text, have, goal });
const TRAYS = [
  { id: 'walnut', name: 'Walnut' },
  { id: 'maple', name: 'Maple', need: need('Collect 15 stars', totalStars, 15) },
  { id: 'candy', name: 'Candy stripe', need: need('Reach a 3-day streak', () => S.best, 3) },
  { id: 'marble', name: 'Marble', need: need('Collect 45 stars', totalStars, 45) },
  { id: 'neon', name: 'Neon', need: need('Finish a weekly tray', weeksDone, 1) },
  { id: 'frost', name: 'Ice palace', need: need('Collect 30 stars in the Ice rink', () => worldStars(1), 30) },
  { id: 'gold', name: 'Gold', need: need('Get all 90 stars in one world', () => Math.max(worldStars(0), worldStars(1)), 90) }
];
const TILESETS = [
  { id: 'candy', name: 'Candy' },
  { id: 'gems', name: 'Gems', need: need('Collect 30 stars', totalStars, 30) },
  { id: 'fruit', name: 'Fruit', need: need('Reach a 7-day streak', () => S.best, 7) },
  { id: 'planets', name: 'Planets', need: need('Match par on 3 weekly trays', weeklyPars, 3) }
];
const STICKERS = [
  { id: 'first', name: 'First tilt', mark: '1', hue: '#ef4b3f', need: need('Finish any level', () => Object.keys(S.stars).length, 1) },
  { id: 'w0', name: 'Workshop graduate', mark: 'W', hue: '#8a5530', need: need('Finish Workshop level 30', () => S.stars[29] ? 1 : 0, 1) },
  { id: 'w0m', name: 'Workshop master', mark: '★', hue: '#c96a00', need: need('All 90 stars in the Workshop', () => worldStars(0), 90) },
  { id: 'ice1', name: 'Ice breaker', mark: '❄', hue: '#5f8fa8', need: need('Finish Ice rink level 1', () => S.stars[30] ? 1 : 0, 1) },
  { id: 'w1', name: 'Ice rink graduate', mark: 'I', hue: '#2f7dea', need: need('Finish Ice rink level 30', () => S.stars[59] ? 1 : 0, 1) },
  { id: 'w1m', name: 'Ice rink master', mark: '★', hue: '#1d4a63', need: need('All 90 stars in the Ice rink', () => worldStars(1), 90) },
  { id: 'd1', name: 'Early bird', mark: 'D', hue: '#17b07c', need: need('Finish a daily tilt on the day', onTimeDays, 1) },
  { id: 'd7', name: 'Full week', mark: '7', hue: '#0f7a55', need: need('Finish all 7 dailies of a Monday–Sunday week', fullWeeks, 1) },
  { id: 'wk1', name: 'Weekly finisher', mark: 'T', hue: '#8e5be8', need: need('Finish a weekly tray', weeksDone, 1) },
  { id: 'wkp', name: 'On par', mark: 'P', hue: '#5b2fb8', need: need('Match par on a weekly tray', weeklyPars, 1) },
  { id: 'wk5', name: 'Regular', mark: '5', hue: '#b83fa6', need: need('Finish 5 weekly trays', weeksDone, 5) }
].concat(MILESTONES.map(m => ({ id: 's' + m.d, name: m.badge, mark: String(m.d), hue: '#e2810a', need: need(`Reach a ${m.d}-day streak`, () => S.best, m.d) })));
const ALL = [['tray', TRAYS], ['tile set', TILESETS], ['sticker', STICKERS]];
const owned = it => !it.need || it.need.have() >= it.need.goal;
function checkUnlocks(silent) {
  const fresh = [];
  ALL.forEach(([kind, list]) => list.forEach(it => {
    const k = kind + ':' + it.id;
    if (it.need && owned(it) && !S.earned[k]) { S.earned[k] = today(); if (!silent) { fresh.push(it.name + ' ' + kind); S.unseen++; } }
  }));
  store(); updateBadge();
  return fresh;
}
function updateBadge() { $('colDot').hidden = !S.unseen; }
function applyLook() {
  const tray = $('tray');
  tray.className = tray.className.replace(/\bskin-\S+/g, '').trim() + ' skin-' + S.tray;
  const g = $('grid'); g.className = 'grid set-' + S.tileset;
}
function stickerSvg(st, got) {
  const pts = [];
  for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, r = k % 2 ? 44 : 48; pts.push((50 + r * Math.cos(a)).toFixed(1) + ',' + (50 + r * Math.sin(a)).toFixed(1)); }
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="${pts.join(' ')}" fill="${got ? st.hue : 'none'}" stroke="${got ? '#fff' : 'currentColor'}" stroke-width="${got ? 3 : 2}" stroke-dasharray="${got ? '' : '5 5'}"/>` +
    `<circle cx="50" cy="50" r="31" fill="${got ? '#fff3' : 'none'}" stroke="${got ? '#fffc' : 'currentColor'}" stroke-width="2.5"/>` +
    `<text x="50" y="${st.mark.length > 2 ? 59 : 62}" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="${st.mark.length > 2 ? 26 : 34}" fill="${got ? '#fff' : 'currentColor'}">${esc(st.mark)}</text></svg>`;
}
const miniTray = (skin, set) => `<div class="mini tray skin-${skin}"><div class="grid set-${set}">` +
  [[0, 0, 0], [1, 1, 0], [2, 0, 1], [3, 1, 1]].map(([c, x, y]) => tileHtml({ id: 'm', c, f: false }, '50%').replace(' id="tm"', '').replace('style="', `style="transform:translate(${x * 100}%,${y * 100}%);`)).join('') + '</div></div>';
const progress = it => { const h = Math.min(it.need.have(), it.need.goal); return `<div class="bar"><i style="width:${Math.round(h / it.need.goal * 100)}%"></i></div><small>${esc(it.need.text)} · ${h} / ${it.need.goal}</small>`; };
let colTab = 'trays';
function openCollection(tab) {
  if (tab) colTab = tab;
  checkUnlocks(true); S.unseen = 0; store(); updateBadge();
  renderCollection(); openSheet('sheetCollection');
}
function renderCollection() {
  document.querySelectorAll('#colTabs [data-t]').forEach(b => b.setAttribute('aria-selected', b.dataset.t === colTab));
  let h = '';
  if (colTab === 'trays' || colTab === 'tiles') {
    const list = colTab === 'trays' ? TRAYS : TILESETS, cur = colTab === 'trays' ? S.tray : S.tileset;
    const got = list.filter(owned).length;
    h = `<p>${got} of ${list.length} unlocked</p><div class="items">` + list.map(it => {
      const have = owned(it), on = it.id === cur;
      const preview = colTab === 'trays' ? miniTray(it.id, S.tileset) : miniTray(S.tray, it.id);
      return `<div class="item${have ? '' : ' locked'}">${preview}<b>${esc(it.name)}</b>` +
        (have ? `<button class="pill${on ? ' go' : ''}" data-use="${it.id}" ${on ? 'aria-pressed="true"' : ''}>${on ? 'In use' : 'Use'}</button>` : progress(it)) + '</div>';
    }).join('') + '</div>';
  } else {
    const got = STICKERS.filter(owned).length;
    h = `<p>${got} of ${STICKERS.length} stickers</p><div class="book">` + STICKERS.map(st => {
      const have = owned(st), when = S.earned['sticker:' + st.id];
      return `<div class="stk${have ? '' : ' locked'}">${stickerSvg(st, have)}<b>${esc(st.name)}</b><small>${have ? (when ? parse(when).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Earned') : esc(st.need.text)}</small></div>`;
    }).join('') + '</div>';
    const weeks = Object.keys(S.weekly).filter(k => S.weekly[k].best).sort().reverse();
    h += '<h3>Weekly tray stamps</h3>' + (weeks.length
      ? '<div class="stamps">' + weeks.map(k => `<div class="stamp${S.weekly[k].par ? ' par' : ''}"><b>${parse(k).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</b><small>${plural(S.weekly[k].best, 'tilt')}${S.weekly[k].par ? ' · par' : ''}</small></div>`).join('') + '</div>'
      : '<p style="color:var(--soft)">Finish a weekly tray to get your first stamp.</p>');
  }
  $('colBody').innerHTML = h;
}

// ---------- intro for a new world ----------
function showIntro() {
  const t = (c, f) => tileHtml({ id: 'demo' + c + (f ? 'f' : ''), c, f }, '64px');
  $('introDemo').innerHTML = t(1, false) + '→' + t(1, true) + '=' + t(1, false);
  $('introText').textContent = 'Ice blocks never slide, and other tiles stop against them. Bump a tile of the same colour into one and they merge, thawing the ice.';
  openSheet('sheetIntro');
}

// ---------- controls ----------
document.querySelectorAll('.pad button').forEach(b => b.addEventListener('click', () => move(b.dataset.d)));
$('btnUndo').onclick = undo;
$('btnReset').onclick = restart;
$('btnHint').onclick = hint;
$('btnLevels').onclick = openLevels;
$('btnCollection').onclick = () => openCollection();
$('btnCloseCollection').onclick = () => closeSheet('sheetCollection');
$('colTabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { colTab = b.dataset.t; renderCollection(); } };
$('colBody').onclick = e => {
  const b = e.target.closest('[data-use]'); if (!b) return;
  if (colTab === 'trays') S.tray = b.dataset.use; else S.tileset = b.dataset.use;
  store(); applyLook(); renderCollection();
};
$('winReward').onclick = e => { if (e.target.closest('[data-open=collection]')) { closeSheet('sheetWin'); openCollection(); } };
$('btnDailyOpen').onclick = openDaily;
$('btnWeeklyOpen').onclick = openWeekly;
$('btnCloseWeekly').onclick = () => closeSheet('sheetWeekly');
$('btnPlayWeekly').onclick = () => {
  closeSheet('sheetWeekly'); note('Building this week’s tray…');
  setTimeout(() => load('w:' + thisWeek()), 30);
};
$('btnLbOff').onclick = () => {
  S.lbOff = !S.lbOff; store(); pushScore();
  toast(S.lbOff ? 'You’re hidden from the leaderboard' : 'You’re shown on the leaderboard');
  openWeekly();
};
$('btnCloseLevels').onclick = () => closeSheet('sheetLevels');
$('btnCloseDaily').onclick = () => closeSheet('sheetDaily');
$('btnIntroOk').onclick = () => closeSheet('sheetIntro');
$('worldTabs').onclick = e => { const b = e.target.closest('[data-w]'); if (b) { tabWorld = +b.dataset.w; renderLevels(); } };
$('levelBody').onclick = e => { const b = e.target.closest('button[data-i]'); if (b && !b.disabled) { closeSheet('sheetLevels'); load(+b.dataset.i); } };
$('btnPlayToday').onclick = () => { closeSheet('sheetDaily'); load(today()); };
$('cal').onclick = e => { const b = e.target.closest('button[data-ds]'); if (b && !b.disabled) { closeSheet('sheetDaily'); load(b.dataset.ds); } };
$('calPrev').onclick = () => { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1); renderDaily(); };
$('calNext').onclick = () => { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1); renderDaily(); };
$('btnAgain').onclick = restart;
$('btnNext').onclick = () => {
  closeSheet('sheetWin');
  if (lv.weekly) { openWeekly(); return; }
  if (lv.daily) { openDaily(); return; }
  const next = lv.index + 1;
  if (next < T.LEVELS && levelOpen(next)) load(next); else openLevels();
};
$('btnLoseUndo').onclick = undo;
$('btnLoseReset').onclick = restart;
document.addEventListener('keydown', e => {
  const d = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' }[e.key];
  if (d) { e.preventDefault(); move(d); }
  else if (anyOpen()) { if (e.key === 'Escape') document.querySelectorAll('.sheet').forEach(s => s.classList.remove('open')); }
  else if (e.key === 'z' || e.key === 'u') undo();
  else if (e.key === 'r') restart();
});
let sx = null, sy = 0;
document.addEventListener('pointerdown', e => { if (e.target.closest('button,.sheet')) return; sx = e.clientX; sy = e.clientY; });
document.addEventListener('pointerup', e => {
  if (sx === null) return;
  const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
});

function start(data) {
  if (data && data.S) { S = data.S; fill(); }
  const saved = applyFreezes();
  if (saved) setTimeout(() => toast('Streak saved! ' + plural(saved, 'freeze') + ' used'), 300);
  if (!S.earned._init) { S.best = Math.max(S.best, streak()); checkUnlocks(true); S.earned._init = 1; store(); }
  updateBadge();
  load(Math.min(S.cur || 0, T.LEVELS - 1));
  if (!S.ontime[today()]) note('Today’s daily tilt is waiting. Tap the flame.');
}
window.claude?.hot?.snapshot?.(() => ({ S }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
