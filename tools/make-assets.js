// Renders the source images @capacitor/assets needs (icon + splash) with Playwright.
// Then run: npx capacitor-assets generate --iconBackgroundColor '#ffc93c' --splashBackgroundColor '#ffc93c'
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const font = 'data:font/woff2;base64,' + fs.readFileSync(path.join(root, 'node_modules/@fontsource/fredoka/files/fredoka-latin-700-normal.woff2')).toString('base64');
// a walnut tray, tipped, with four candy tiles (two about to merge)
const tray = s => `<div style="width:${s}px;height:${s}px;transform:perspective(${s * 3}px) rotateX(14deg) rotateZ(-8deg)">
  <div style="width:100%;height:100%;box-sizing:border-box;padding:${s * .07}px;border-radius:${s * .16}px;background:linear-gradient(160deg,#8a5530,#6a3d22);box-shadow:0 ${s * .06}px 0 -${s * .015}px #3a1f0f,0 ${s * .08}px ${s * .1}px #0004">
    <div style="position:relative;width:100%;height:100%;border-radius:${s * .08}px;background:#3b2213;box-shadow:inset 0 ${s * .02}px ${s * .05}px #000a">
      ${[['#ef4b3f', 0, 0], ['#ef4b3f', 1, 0], ['#2f7dea', 0, 1], ['#17b07c', 1, 1]].map(([c, x, y]) => `<div style="position:absolute;left:${4 + x * 48}%;top:${4 + y * 48}%;width:44%;height:44%;border-radius:22%;background:linear-gradient(160deg,color-mix(in srgb,${c} 70%,#fff),${c} 45%,color-mix(in srgb,${c} 75%,#000));box-shadow:inset 0 ${s * .012}px 0 #fff8,inset 0 -${s * .02}px 0 #0003,0 ${s * .02}px 0 color-mix(in srgb,${c} 55%,#000)"></div>`).join('')}
    </div></div></div>`;
const page = (w, h, bg, body) => `<html><head><style>@font-face{font-family:F;src:url(${font})}
  body{margin:0;width:${w}px;height:${h}px;background:${bg};display:grid;place-items:center;font-family:F}</style></head><body>${body}</body></html>`;
(async () => {
  const br = await chromium.launch();
  const shot = async (file, w, h, html, transparent) => {
    const p = await br.newPage({ viewport: { width: w, height: h } });
    await p.setContent(html); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(root, 'assets', file), omitBackground: !!transparent }); await p.close();
  };
  await shot('icon-only.png', 1024, 1024, page(1024, 1024, '#ffc93c', tray(700)));
  await shot('icon-foreground.png', 1024, 1024, page(1024, 1024, 'transparent', tray(500)), true);
  await shot('icon-background.png', 1024, 1024, page(1024, 1024, '#ffc93c', ''));
  const splash = bg => page(2732, 2732, bg, `<div style="display:grid;justify-items:center;gap:120px">${tray(800)}<div style="font-size:220px;color:#2b1a0e;letter-spacing:-4px">Tilt Tiles</div></div>`);
  await shot('splash.png', 2732, 2732, splash('#ffc93c'));
  await shot('splash-dark.png', 2732, 2732, splash('#1e150c').replace('color:#2b1a0e', 'color:#ffe9b8'));
  await br.close(); console.log('assets rendered');
})();
