# Tilt Tiles

Tilt the wooden tray and every tile slides until it hits something. Two tiles of the same colour that bump together merge. Get each colour down to one tile before you run out of tilts.

## Play
Open `index.html` in a browser, or install the phone apps (see [TESTING.md](TESTING.md)). Swipe, use the arrow keys / WASD, or the arrow buttons. `Z` undoes, `R` restarts. Progress is saved in the browser.

## What's inside
- **Worlds** (30 levels each; each adds one new piece and opens with stars once the world before is finished):
  1. **Workshop:** wooden pegs never move; grey stones slide but never merge.
  2. **Ice rink** (60 stars): ice blocks never slide; a matching tile that bumps one merges and thaws it.
  3. **Paint shop** (120): paint pads recolour any tile that slides over them.
  4. **Trapdoors** (180): holes swallow tiles; a stone fills a hole, a coloured tile falling in loses the tray.
  5. **Locks** (240): gates block everything except gold keys; a key opens a gate and is used up.
  6. **Portals** (300): a tile that slides onto a portal comes out of its twin and keeps going (once per tilt).
  7. **Arrows** (360): one-way tiles, crossable only in their direction.
  8. **Grand tour** (420): two pieces at once, sometimes with ice.
  - **Endless:** after the Grand tour, a fresh mixed tray every level, forever.
  Each piece gets a one-time intro the first time it appears.
- **Stars:** 3 for the fewest possible tilts, 2 for one extra, 1 otherwise. A hint caps the level at 2.
- **Daily tilt:** one board per date for everyone, gentle on Monday, toughest at the weekend (weekends use ice).
  Calendar for this month and last; missed days can be caught up but only on-the-day wins count toward the streak.
- **Streak rewards** (same model as Tenfold): milestones at 3, 7, 14, 30, 60, 100 and 365 days give badges, bonus hints, extra daily hints and streak freezes. A freeze covers a missed day automatically.
- **Weekly tray:** one big 6×6 board per week (Monday to Sunday) for everyone. Fewest tilts wins, like golf; replay as often as you like and your best counts. No hints. First finish of the week gives +2 bonus hints, matching par gives a streak freeze.
- **Leaderboard:** when opened on Claude while signed in, each player's best this week is stored at `lb/<player id>` in the artifact's shared database (everyone can read; each player writes only their own row) and shown under their profile name. Players can hide themselves.
- **Collection** (star button; everything is earned by playing, nothing is bought):
  - **Trays:** Walnut, Maple (15 stars), Candy stripe (3-day streak), Marble (45 stars), Neon (a weekly tray), Ice palace (30 Ice rink stars), Gold (all 90 stars in a world).
  - **Tile sets:** Candy, Gems (30 stars), Fruit (7-day streak), Planets (par on 3 weekly trays). Gems and Fruit also give each colour its own shape.
  - **Sticker book:** 32 stickers for worlds, dailies, weekly trays and streak milestones, each dated, plus a stamp for every weekly tray finished.
- **Hints:** 3 free a day (more with a long streak), expiring at midnight, plus banked bonus hints from rewards.

## Files
- `android/`, `ios/`, `capacitor.config.json` – the phone apps (Capacitor). `npm run sync` copies the game in
- `tools/build-www.js` – builds `www/` for the apps with fonts bundled for offline play
- `tools/make-assets.js`, `tools/make-screenshots.js` – icon, splash and store screenshots; `store/` holds the listing text
- `privacy-policy.html` – privacy policy for the stores
- `core.js` – rules, solver, worlds, level, daily and weekly generation (no DOM; runs in Node)
- `levels.js` – every world level, prebuilt so levels open instantly (written by `node tools/build-levels.js`; rerun it after changing the generator)
- `app.js` – screens, game loop, streak and rewards
- `index.html` – layout and styles
- `tools/simulate.js` – rule checks, then replays the solution of every level, some endless levels, two weeks of dailies and six weekly trays: `node tools/simulate.js`

## Roadmap
1. ~~Daily streak and calendar~~
2. ~~World 2 (ice) and star gates~~
3. ~~Weekly tray and leaderboard (fewest tilts, like golf)~~
4. ~~Tray skins, tile sets and a sticker book~~
5. ~~More worlds: paint shop, trapdoors, locks, portals, one-way arrows, then mixed rules and endless levels~~
6. ~~Phone apps (Capacitor, like Tenfold) with real gyroscope tilt~~ (see [TESTING.md](TESTING.md))

## Game ideas list
1. Tilt Tiles (this repo)
2. Word Ladder Trails
3. Pipe Garden
4. Balance Scales
5. Shade the Map

## Website
`website/` holds the public site: home page, help & support, and privacy policy. `npm run site` builds it into `site/` with the game at `/play/`. The **Website (GitHub Pages)** workflow publishes it to https://riot-agencyuk.github.io/tilt-tiles/ (one-time setup: Settings › Pages › Source: GitHub Actions). The contact email is set in `tools/build-site.js`.
