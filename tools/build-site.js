// Builds the public website into site/: home, help, privacy policy, and the game under play/.
// Run `npm run build` first so www/ holds the game. Change the contact email here.
const EMAIL = 'tenfoldgame.support@gmail.com';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), src = path.join(root, 'website'), out = path.join(root, 'site');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const part = n => fs.readFileSync(path.join(src, n), 'utf8').trim();
const head = part('_head.txt'), nav = part('_nav.txt'), foot = part('_foot.txt');
for (const f of fs.readdirSync(src)) {
  const p = path.join(src, f);
  if (f.startsWith('_')) continue;
  if (fs.statSync(p).isDirectory()) { fs.cpSync(p, path.join(out, f), { recursive: true }); continue; }
  if (!f.endsWith('.html')) { fs.copyFileSync(p, path.join(out, f)); continue; }
  let html = fs.readFileSync(p, 'utf8').replace('{{HEAD}}', head).replace('{{NAV}}', nav).replace('{{FOOT}}', foot).replaceAll('EMAIL', EMAIL);
  if (html.includes('{{')) throw new Error('Unfilled placeholder in ' + f);
  fs.writeFileSync(path.join(out, f), html);
}
const www = path.join(root, 'www');
if (!fs.existsSync(path.join(www, 'index.html'))) throw new Error('Run npm run build first');
fs.cpSync(www, path.join(out, 'play'), { recursive: true });
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('site/ built');
