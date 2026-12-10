// App Store screenshots (6.9" iPhone, 1320×2868) from the real game with sample progress.
// node tools/make-screenshots.js  → store/screenshots/iphone-1.png …
const { chromium } = require('playwright');
const path = require('path'), root = path.join(__dirname, '..');
const url = 'file://' + path.join(root, 'index.html');
const day = (d) => { const x = new Date(); x.setDate(x.getDate() - d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const sample = (cur, extra) => {
  const stars = {}; for (let i = 0; i < cur; i++) stars[i] = i % 7 === 3 ? 2 : 3;
  const ontime = {}, daily = {}; for (let d = 1; d <= 9; d++) { ontime[day(d)] = 1; daily[day(d)] = 3; }
  return Object.assign({ stars, cur, ontime, daily, best: 9, sound: false, seen: { ice: 1, paint: 1, hole: 1, gate: 1, portal: 1, arrow: 1 }, earned: { _init: 1 },
    weekly: { [day(14)]: { best: 12 }, [day(7)]: { best: 11, par: 1 } } }, extra || {});
};
const shots = [
  { save: sample(12), moves: ['left'], caption: 'Tilt the tray. Merge the colours.' },
  { save: sample(67, { tray: 'maple', tileset: 'candy' }), moves: ['down'], caption: 'Eight worlds of new tricks' },
  { save: sample(155, { tray: 'neon', tileset: 'gems' }), moves: [], caption: 'Portals, paint, keys and more' },
  { save: sample(20), open: '#btnDailyOpen', caption: 'A new daily puzzle every day' },
  { save: sample(70, { tray: 'candy', tileset: 'fruit' }), open: '#btnCollection', caption: 'Unlock trays, tiles and stickers' }
];
(async () => {
  const br = await chromium.launch();
  for (let k = 0; k < shots.length; k++) {
    const s = shots[k];
    const ctx = await br.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 });
    const p = await ctx.newPage();
    await p.goto(url); await p.evaluate(v => localStorage.setItem('tilt-tiles-v1', JSON.stringify(v)), s.save);
    await p.reload(); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
    for (const d of s.moves || []) { await p.keyboard.press({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[d]); await p.waitForTimeout(500); }
    if (s.open) { await p.click(s.open); await p.waitForTimeout(400); }
    // caption banner over the top of the screen
    await p.evaluate(text => {
      const b = document.createElement('div'); b.textContent = text;
      b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:20;padding:22px 20px 34px;background:#2b1a0e;color:#ffc93c;font:700 30px/1.1 Fredoka,sans-serif;text-align:center;letter-spacing:-.02em';
      document.body.appendChild(b);
      document.querySelector('.toast').style.display = 'none';
    }, s.caption);
    await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(root, 'store/screenshots', `iphone-${k + 1}.png`) });
    await ctx.close();
  }
  await br.close(); console.log('screenshots written');
})();
