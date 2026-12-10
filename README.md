# Tilt Tiles

Tilt the wooden tray and every tile slides until it hits something. Two tiles of the same colour that bump together merge. Get each colour down to one tile before you run out of tilts.

## Play
Open `index.html` in a browser. Swipe, use the arrow keys / WASD, or the arrow buttons. `Z` undoes, `R` restarts. Progress is saved in the browser.

## What's inside
- **Worlds** (each adds one new piece; open with stars):
  - **Workshop** (30 levels): wooden pegs that never move, grey stones that slide but never merge.
  - **Ice rink** (30 levels, needs 60 stars and Workshop finished): ice blocks never slide; a matching tile that bumps one merges and thaws it.
- **Stars:** 3 for the fewest possible tilts, 2 for one extra, 1 otherwise. A hint caps the level at 2.
- **Daily tilt:** one board per date for everyone, gentle on Monday, toughest at the weekend (weekends use ice).
  Calendar for this month and last; missed days can be caught up but only on-the-day wins count toward the streak.
- **Streak rewards** (same model as Tenfold): milestones at 3, 7, 14, 30, 60, 100 and 365 days give badges, bonus hints, extra daily hints and streak freezes. A freeze covers a missed day automatically.
- **Weekly tray:** one big 6×6 board per week (Monday to Sunday) for everyone. Fewest tilts wins, like golf; replay as often as you like and your best counts. No hints. First finish of the week gives +2 bonus hints, matching par gives a streak freeze.
- **Leaderboard:** when opened on Claude while signed in, each player's best this week is stored at `lb/<player id>` in the artifact's shared database (everyone can read; each player writes only their own row) and shown under their profile name. Players can hide themselves.
- **Collection** (star button; everything is earned by playing, nothing is bought):
  - **Trays:** Walnut, Maple (15 stars), Candy stripe (3-day streak), Marble (45 stars), Neon (a weekly tray), Ice palace (30 Ice rink stars), Gold (all 90 stars in a world).
  - **Tile sets:** Candy, Gems (30 stars), Fruit (7-day streak), Planets (par on 3 weekly trays). Gems and Fruit also give each colour its own shape.
  - **Sticker book:** 18 stickers for worlds, dailies, weekly trays and streak milestones, each dated, plus a stamp for every weekly tray finished.
- **Hints:** 3 free a day (more with a long streak), expiring at midnight, plus banked bonus hints from rewards.

## Files
- `core.js` – rules, solver, worlds, level and daily generation (no DOM; runs in Node)
- `app.js` – screens, game loop, streak and rewards
- `index.html` – layout and styles
- `tools/simulate.js` – rule checks, then generates every level and two weeks of dailies and replays each solution: `node tools/simulate.js`

## Roadmap
1. ~~Daily streak and calendar~~
2. ~~World 2 (ice) and star gates~~
3. ~~Weekly tray and leaderboard (fewest tilts, like golf)~~
4. ~~Tray skins, tile sets and a sticker book~~
5. More worlds: paint shop, trapdoors, locks, portals, one-way arrows, then mixed rules and an endless workshop
6. Phone apps (Capacitor, like Tenfold) with real gyroscope tilt

## Game ideas list
1. Tilt Tiles (this repo)
2. Word Ladder Trails
3. Pipe Garden
4. Balance Scales
5. Shade the Map
