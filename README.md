# IPL 2027 Auction Strategist

A scouting and valuation dashboard for the TATA IPL 2027 mini-auction: it priced all 297 available players for each
of the 10 franchises before the auction, then followed the 16 Dec 2026 auction live and now shows the final result.

**Live app: https://iplauctionsquad.netlify.app/** · [Changelog](CHANGELOG.md)

React 19 · Vite · Tailwind CSS v4 · no backend (everything runs in the browser).

## Engineering highlights

* **Stats pipeline over 13 T20 competitions.** `scripts/build_stats.py` uses **DuckDB** to pool Cricsheet
  ball-by-ball data per player (by Cricsheet registry ID) across men's IPL, Full-Member T20Is and 11 leagues
  (BBL, BPL, CPL, Hundred, ILT20, LPL, MLC, Blast, PSL, SA20, SMAT). 219 of the 297 players have real data;
  rates are adjusted for league strength and shrunk toward a role average by sample size.
* **Valuation engine as pure functions** (`src/lib/engine.js`): impact score, scarcity, team need, venue fit and a
  purse-guarded **Smart Bid Range** for every player and team. No React inside, so it is unit-tested and reused by the backtest.
* **Live feed decoupled from deploys.** During the auction a GitHub Actions job scraped the sold/unsold lists into
  `live_sales.json` on a separate `live-data` branch. The deployed app polled it every 30 s through
  raw.githubusercontent.com, so live results never triggered a Netlify build.
* **Layout audit at 13 viewports.** `scripts/ui-audit.cjs` drives Playwright across 13 widths (320 to 1920 px), plus
  a wide-fallback-font pass, and reports page scroll, clipped or escaping text, split money values and overlaps.
* **Dependency-free PDF and PNG export** (`src/lib/export.js`): a hand-written PDF writer and canvas renderer for squad plans and results.
* **Vitest + GitHub Actions CI.** Unit tests cover the purse guard, overseas slots, sample-size shrinkage, the paste
  parser and live purse updates; CI runs tests and a production build on every push and PR to `main`.

## Backtest: model vs. actual auction

`npm run backtest` (`scripts/evaluate_model.mjs`) values each of the 68 sold players for the team that bought him,
using the pre-auction purses and squads, and compares that with the hammer price. Full output in
`src/data/model_backtest_2027.json`; the app shows it under **Model vs. actual** in the Auction Result tab.

| Metric (68 sold, 62 unsold) | Result |
|---|---|
| Spearman ρ, model fair value vs. price | **0.63** |
| Spearman ρ, impact score vs. price | 0.55 |
| Spearman ρ, base price alone vs. price (naive baseline) | 0.66 |
| Price inside the Smart Bid Range | 9 / 68 (13%): 46 below the range, 13 above |
| Mean / median absolute error, fair value | ₹3.12 Cr / ₹1.14 Cr (median price ₹0.90 Cr) |
| Sold vs. unsold, average impact score | 46.2 vs. 41.0 (AUC 0.61) |
| Sold vs. unsold, average market fair value | ₹3.35 Cr vs. ₹2.82 Cr (AUC 0.55) |

* **Biggest value steals:** Shimron Hetmyer (SRH, ₹2 Cr vs. model ₹9.8 Cr), Rachin Ravindra (SRH, ₹2 Cr vs. ₹9.8 Cr),
  Anrich Nortje (GT, ₹3.2 Cr vs. ₹10.8 Cr), Jaydev Unadkat (DC, ₹1 Cr vs. ₹8.0 Cr), Spencer Johnson (LSG, ₹2 Cr vs. ₹7.9 Cr).
* **Biggest bidding wars:** Matheesha Pathirana (MI, ₹28 Cr vs. ₹6.7 Cr), Siddharth Joon (LSG, ₹19.75 Cr vs. ₹0.6 Cr),
  Sonny Baker (DC, ₹24 Cr vs. ₹6.5 Cr), Bailapudi Yeswanth (SRH, ₹15.25 Cr vs. ₹2.3 Cr), Nahid Rana (RR, ₹15 Cr vs. ₹6.0 Cr).
* **What it says:** the model ranks players about as well as the base-price tiers do, but its ranges are too narrow
  and too high for the many players who went at or near base, and it cannot foresee bidding wars for young
  uncapped players. It is a decision-support tool, not a price predictor.

## Quick start

```bash
# Node 18+ (CI uses Node 22)
npm ci
npm run dev        # http://localhost:5173
npm test           # Vitest unit tests
npm run backtest   # model vs. actual report, rewrites src/data/model_backtest_2027.json
npm run build      # production build in dist/
npm run preview    # serve the production build
```

## The app today

The auction is over, so the app opens on the final result (`_meta.final: true` in
`src/data/auction_results_2027.json` makes it ignore the live feed and any saved sales log):

* **Auction Result:** 68 players sold for ₹223.25 Cr, 62 unsold, the top 10 buys with their model delta, the
  Model vs. actual card, every team's haul, final purse, squad size and overseas count, and the unsold list. Exports to CSV, PDF and PNG.
* **All Players:** all 249 players in an IPL 2027 squad (166 retained, 15 traded in, 68 bought), searchable and
  filterable, with 2027 contract prices.
* **Best XI** for each team's final squad, and **Unsold Scout**, which ranks the unsold players as the injury-replacement pool.
* Source: ESPNcricinfo's sold, unsold and squad lists (auction 1565567), kept in `data-sources/final_results_2027.txt`
  and converted by `python3 scripts/finalise_results.py`. Every team's computed purse matches Cricinfo's to the lakh.

Auction-week history (live feed, late additions, opt-outs, purse changes) is in the [changelog](CHANGELOG.md).

---

## Data status (read this first)

| Data | Status | Source |
|---|---|---|
| Retained / traded squads for all 10 teams | Real, as reported on 14 Dec 2026 | Team-wise retention wraps (newsdrum.in, crictracker.com, Dec 2026) |
| Remaining purse, slots and overseas slots | Real, auction-day figures (16 Dec 2026) | MyKhel's auction-day purse table |
| Auction pool: names, sets, countries, base prices, DOB/age, batting hand, bowling style, state, capped status | **Real for the 282 shortlisted players**; 19 late additions from ESPNcricinfo (base prices estimated where unpublished). 301 in the JSON, 297 shown after 4 opt-outs | Official TATA IPL 2027 Auction List PDF (iplt20.com, 3 Dec 2026), cross-checked with CricTracker's published table. Copies in `data-sources/` |
| **Batting & bowling stats (223 of 301 players; 219 of the 297 shown)** | **Real** | Cricsheet ball-by-ball, pooled per player: men's **IPL** + **T20Is between ICC Full Members** (Kaggle "international-cricket-data-latest", to 12 Dec 2026) and Cricsheet's own league downloads: **SMAT, BBL, CPL, SA20, The Hundred, ILT20, MLC, T20 Blast, PSL, BPL, LPL** (latest matches: BBL/ILT20 12 Dec 2026, SMAT 6 Dec 2026) |
| **78 players with no ball in any Cricsheet source** | **No data**: rated as a T20 role average (×0.85), stats show “—”, tagged on every card | Mostly uncapped Indians with no recorded SMAT game, plus Tom Balkin, JJ Basson, Khairullah Nikmal, Matthew de Villiers. Full list: players with `statsSource: "estimated"` |
| Batting order (Top / Middle / Finisher) and pace phase (Powerplay / Middle / Death) | Derived | For the 108 originally published names: hand-tagged. For the other 174: from Cricsheet (share of balls faced in overs 1-6 / 16-20; share of balls bowled in the powerplay / at the death), default Middle when there's too little data |

* Each `batting` / `bowlingStats` block carries `"source": "cricsheet" | "estimated"` plus a `competitions` map of
  balls per league (shown on the card's source tag; hover for the full split). The player has an overall `statsSource`
  (`mixed` when the two disciplines come from different places). Estimated players get a 15% impact discount so
  made-up numbers never outrank proven ones.
* **League strength:** for the rating only (cards show raw numbers), each league has a strength factor in
  `LEAGUE_STRENGTH` in `engine.js` (IPL / T20I 1.0, BBL & SA20 0.95, PSL 0.93, Hundred 0.92, Blast / ILT20 / MLC 0.9,
  CPL 0.88, BPL / LPL / SMAT 0.85). Rates from weaker leagues are nudged toward average and count as a smaller sample,
  so 120 SMAT balls at SR 190 don't outrank an IPL regular.
* **SMAT coverage:** Cricsheet has SMAT ball-by-ball for 2015-16 onwards with gaps in early seasons, and the full
  2026-27 edition (to 6 Dec 2026). The older Kaggle SMAT career totals (to 2023-24) are no longer used, so a few domestic players show
  fewer career balls than before but current-season form.
* **Not covered:** 50-over cricket, associate T20Is, and T20 leagues Cricsheet doesn't publish.
* **Recent form:** a 2025–26 window is shown on cards and gets a 30% weight in the rating when the sample is big enough.
* **Small samples:** every rate is shrunk toward a T20 role average in proportion to balls faced/bowled, so a
  30-ball cameo at SR 200 doesn't outrank a 2,000-ball career.
* **Retired players.** Marco Jansen (PBKS) and Mitchell Marsh (LSG) have retired from the IPL and are on no roster. LSG's squad drops to 17 with 4 overseas, opening an 8th slot and a 4th overseas slot. Marsh's ₹3.4 Cr was refunded: LSG start the auction on ₹50.85 Cr. Duan Jansen in the auction pool is Marco's twin brother and stays.
* **PBKS purse.** ₹24.60 Cr on auction day (MyKhel). Jansen is off the roster, which frees 1 squad slot and 1 overseas slot.
* **MI purse.** ₹32.60 Cr at the deadline, later reported as ₹30.25 Cr. The app uses ₹30.25 Cr.
* **Pending swap.** Gurnoor Brar (to GT) and Suryansh Shedge (to PBKS) await BCCI approval and are shown on their new teams.
* **Pool coverage.** All 282 shortlisted players plus 19 late additions = 301 in the pool JSON; the 4 who opted out are hidden, so 297 are shown. Roles follow the official set (BA/AL/WK/FA/SP), so a few players changed
  role versus the earlier hand tagging (e.g. Paul Walter is listed as a batter, Divansh Rawat and Jakeem Pollard as bowlers).
  The official list also marks Ishant Sharma and Nitish Rana as uncapped, and the app follows it.
* **Name matching for domestic players** uses the player's state association from the auction list, so a Cricsheet
  "K Yadav" only counts if he played for the right state. A few names were deliberately left unmatched because the
  only Cricsheet candidate played for a different state (e.g. the shortlisted Lalit Yadav is an Odisha quick, not Delhi's
  off-spinner). Fix or add matches in `scripts/name_map.json`.

---

## Refreshing the real stats (`scripts/build_stats.py`)

```bash
pip install duckdb pyarrow
# 1. IPL + T20I: download & unzip the Kaggle dataset kalilurrahman/international-cricket-data-latest
#    (needs ball_by_ball.parquet, match_info.parquet, match_players.parquet)
# 2. Leagues: download the CSV v2 zips from https://cricsheet.org/downloads/ into one folder (don't unzip):
mkdir -p leagues && cd leagues
for l in bbl cpl sat hnd sma ilt mlc ntb psl bpl lpl; do curl -sSLO https://cricsheet.org/downloads/${l}_csv2.zip; done
cd ..
# 3. (only when the shortlist changes) refresh names, base prices, DOB, hand and style from data-sources/:
python3 scripts/import_shortlist.py
# 4. Run (takes ~15 s):
python3 scripts/build_stats.py --cricsheet path/to/archive --leagues leagues
npm run build
```

* Name matching lives in `scripts/name_map.json` (pool name → Cricsheet name such as `BA Stokes`; the same name is used
  in every Cricsheet file). Players are then matched by Cricsheet registry ID, so two people with the same short name
  in different leagues don't get merged. If the script warns that a name matches several IDs, add `"id"` for that player.
* Any zip you leave out is simply skipped; drop in a new `<code>_csv2.zip` and add its code to `LEAGUES` in the script.
* The script rewrites `src/data/auction_pool_2027.json` in place and prints which players still have no data.
* New players added by `import_shortlist.py` carry `"autoTag": true`; for them the stats builder also sets batting order and pace phase from Cricsheet.

---

## Deploying

`npm run build` writes a static site to `dist/`. It uses relative paths, so it works on any static host
(Netlify, Vercel, GitHub Pages, S3) and from a sub-folder. Netlify builds only `main` (`netlify.toml`).

---

## Features

### Franchise selector
Picking any of the 10 teams loads its retained/traded roster, remaining purse, squad slots left
(max 25) and overseas slots left (max 8), plus a role count (keepers, pacers, spinners, all-rounders)
that drives the "fit" logic.

### Mode A: Single Role Deep-Dive (the Unsold Scout tab after the auction)
Filter by **primary role**, **batting order** (Top 1–3, Middle 4–5, Finisher 6–7), **bowling style**
(Pace → arm and phase: Powerplay / Middle / Death; Spin → wrist/finger and variety: leg-break,
off-break, left-arm orthodox, left-arm wrist-spin) and **nationality** (Indian capped / uncapped, or overseas).
You get the top 5, 8 or 10 ranked players for that exact spot.

### Works on any screen
The layout adapts at four sizes. Phones get one column (team, then the tools, then the team's buys, then settings), a sticky purse bar, three mode tabs, full-width buttons and a collapsed data note. Tablets get the same column order with wider cards. Laptops (1024 px and up) get a sidebar with the team and its buys beside the tools. Wide screens (1280 px and up) get three columns with the buys panel pinned on the right. The compare panel starts collapsed below 1024 px so it never covers the page. The layout grid lives in `src/index.css` (`.layout-grid`).

Fonts (Inter and JetBrains Mono) are bundled with the app via `@fontsource-variable`, so text measures the same on Windows, Mac and phones. Selects draw their own chevron with fixed padding, money values use a non-breaking space so `₹1.2 Cr` never splits, and list rows let names wrap instead of overlapping prices.

**UI audit** (`scripts/ui-audit.cjs`): opens every tab, compare, search and a player profile at 13 widths (320–1920 px) and reports page scroll, clipped or cut-off text, cut-off select/input text, ellipsis, text escaping its box, money values split over two lines and overlapping text. Run `npm run build && npm run preview`, then in another terminal `npm i -D playwright && npx playwright install chromium && node scripts/ui-audit.cjs`. `FONT=wide` repeats it with wide fallback fonts; `WIDTHS=360,1024` limits widths.

### Player search and full profiles
The search box in the header covers all 249 squad players plus the 229 pool players who were not bought (unsold or never called) (type any part of a name, Enter opens the top match). Clicking a name on any player card opens the same profile. It shows date of birth, capped/uncapped status, state association, batting hand and order, bowling style, IPL caps, 2026 team, base price and auction set/lot number, plus every batting and bowling stat with the ball count per competition. It also shows live status (available, sold to whom and for how much, unsold, or opted out) and any late-availability date, the valuation for the selected franchise, who can bid and how high, and a backup chain. Escape closes it.

### Mode C: Live Auction (auction day only)
Shown while `_meta.final` is `false`. The **Auction board**, **live feed** and **Paste results in bulk** are described in the [changelog](CHANGELOG.md). You can also log each lot as it happens: pick the player (type-ahead over everyone still to come), the buying team and the price, then **Sold** or **Unsold**. Every sale is applied on top of the pre-auction data, so purses, slots, overseas slots, rosters, the eligible pool, scarcity, bid ranges and every team's XI update immediately. Each lot shows our bid range, a backup chain and a **who can bid** table (every franchise's likely ceiling, team need and venue fit, or why they're out). Undo any lot; the log is saved in the browser (`ipl2027-live-auction-v1`) and exports as CSV, PDF or PNG. A checkbox puts unsold players back in the pool for the accelerated round.

### Rival purse tracker
In the Live tab: all 10 teams' purse left, auction spend, slots, overseas slots and maximum single bid (purse minus ₹30 L for each other open slot), sorted by firepower.

### Mode D: Best XI & Depth
Projected XI (max 4 overseas, keeper, 4 batters, 2 all-rounders, spin and seam), an Impact Player and highlighted gaps, built from retained players + live buys. Retained players have no stats in the app, so they're ranked by the order of the retention list; buys use their impact score. The depth chart compares each group with a typical 25-man squad, and **Find** jumps to Mode A with the right filter.

### Backup chains, rival line, venue chip, compare
Every player card has a **Backup chain** (the 4 most similar affordable players in the same slot type), a **Likely rivals** line (other teams that need and can afford the player, with their ceiling), a **venue chip**, and **Compare** (up to 3 players side by side in a bottom panel, best value per row highlighted).

### Venue fit
`src/data/venues_2027.json` holds each team's home ground with real IPL 2023–26 scoring (runs per over, boundary %, balls per wicket from Cricsheet) plus editorial pace/spin and size tags you can edit. `venueFit()` gives a 0.88–1.15 factor (spinners at Chepauk, power hitters on small grounds, economical bowlers at high-scoring venues, anchors on slow decks). The **Home-venue weighting** slider (default 50%) controls how much it moves bid ranges and rankings; 0 turns it off.

### Export
The Best XI view exports the squad plan (XI, Impact Player, depth chart) as **PDF** or **PNG**, and the sales log exports as CSV, PDF or PNG. The PDF writer is dependency-free (`src/lib/export.js`). Inside the Claude artifact the file goes through the artifact's download prompt; run locally it's a normal browser download.

### Global constraints
* **Max budget cap** slider (per player). It excludes players whose base price is above the cap and caps the recommended max bid.
* **Scout young/uncapped bargains only**: limits results to uncapped Indians at ₹50 L base or less.

### Player cards
Name, age, nationality, role tags (for example `Overseas • Right-arm Death Pace`), a value badge
(**Marquee / Smart Value / Uncapped Bargain**), a Hidden Gem flag, batting stats (Mat, Runs, Avg, SR,
Boundary %, PP SR, Death SR) or bowling stats (Mat, Wkts, Econ, Bowl SR, Dot %), base price, Smart Bid
Range, max bid as a % of the remaining purse, and a one-line fit rationale against the retained squad.


---

## How the valuation engine works (`src/lib/engine.js`)

All money is handled in **lakh** internally (1 Cr = 100 L).

1. **Impact score (0–100).** Rates are first adjusted for league strength, then shrunk toward a T20 average by sample size, and 2025–26 form gets 30% weight.
   * Batting = 36% strike rate + 24% average + 14% boundary % + 14% death SR + 12% experience.
   * Bowling = 36% economy + 30% bowling SR + 20% dot % + 14% experience.
   * All-rounders blend the two (stronger skill × 0.72 + weaker × 0.45).
   * Age curve: −1.6 a year after 33, +0.8 a year under 24. Players with no data are rated as a T20 role average ×0.85.
2. **Scarcity multiplier (0.85–1.35)** per slot type (top-order bat, finisher, keeper, pace AR, spin AR,
   new-ball pace, death pace, wrist-spin, finger-spin). League-wide demand is the 66 open slots × a typical
   squad mix. Supply is the quality-weighted number of eligible pool players of that type.
3. **Team need (0.8–1.3)** from the selected team's retained roster. For example, no wrist-spinner retained gives ×1.25 for wrist-spinners, and only one left-arm seamer gives ×1.22 for left-arm pace. Overseas players are marked down when only one overseas slot is left.
4. **Fair value** = `base + (impact/100)^2.4 × ₹16 Cr × nationality factor × scarcity × need`.
   The nationality factor is 1.05 for overseas, 1.12 for capped Indians and 0.5 for uncapped players.
5. **Smart Bid Range**
   * **Max** = the lowest of:
     * fair × 1.15
     * the purse guard: purse − (open slots − 1) × ₹30 L
     * the per-slot stretch: (purse ÷ slots) × (1 + 1.5 × min(1, slots/6)), which gives thin-purse teams like GT less room to splurge
     * the user's budget cap
   * **Min** = max(base, min(fair × 0.7, max × 0.75)).
6. **Badges.** A **Hidden Gem** is an uncapped Indian aged 28 or under with a base of ₹30–50 L and a sample-adjusted SR ≥ 140 or economy ≤ 8.2; Hidden Gems get the Uncapped Bargain badge. Impact ≥ 68 (or a ₹2 Cr base with impact ≥ 62) is **Marquee**. Everyone else is Smart Value.
7. **Exclusion.** Every name in any franchise's retained list is removed from the pool (by normalised name), so retained and traded players can never be recommended.

Every weight is a plain constant in `engine.js`, so tune them freely.

---

## File structure

```
ipl-2027-auction-strategist/
├── .github/workflows/
│   ├── ci.yml                     # npm ci → npm test → npm run build on push/PR to main
│   └── live-feed.yml              # auction-day live feed (manual dispatch only now)
├── CHANGELOG.md
├── index.html
├── package.json
├── vite.config.js                 # React + Tailwind v4 plugin, relative base path
├── public/
│   ├── favicon.svg
│   └── live_sales.json            # live results: {updatedAt, current, sales:[{playerId, teamId|null, priceL}]}
├── scripts/
│   ├── import_shortlist.py        # official 282-player list (data-sources/) → pool JSON
│   ├── build_stats.py             # Cricsheet IPL/T20I parquet + league CSV zips → real stats in the pool JSON
│   ├── add_late_players.py        # late additions (run build_stats.py afterwards)
│   ├── import_shortlist_helpers.py
│   ├── ui-audit.cjs               # layout audit at 13 widths
│   ├── name_map.json              # pool name → Cricsheet name
│   ├── evaluate_model.mjs         # model vs. actual backtest → src/data/model_backtest_2027.json
│   ├── finalise_results.py        # Cricinfo final lists → src/data/auction_results_2027.json
│   ├── live-feed.mjs              # auction-day scraper used by .github/workflows/live-feed.yml
│   ├── csv-to-pool.mjs            # CSV → src/data/auction_pool_2027.json (validates columns)
│   └── pool-to-csv.mjs            # current JSON → CSV
├── data-sources/                  # official auction list extract + CricTracker table
├── data-templates/
│   ├── auction_pool_template.csv  # header + 2 example rows
│   └── auction_pool_2027_sample.csv  # the full current pool as CSV
└── src/
    ├── main.jsx
    ├── App.jsx                    # layout, state, mode toggle, live feed polling, global constraints, scarcity panel
    ├── index.css                  # Tailwind v4 theme + component utilities
    ├── data/
    │   ├── teams_2027.json
    │   ├── auction_pool_2027.json
    │   ├── venues_2027.json       # home grounds: Cricsheet scoring + editorial pace/spin/size tags
    │   ├── auction_results_2027.json   # final 68 sold + 62 unsold
    │   └── model_backtest_2027.json    # backtest summary + per-player deltas
    ├── lib/
    │   ├── engine.js              # scoring, scarcity, fit, bid range, scenarios, cart rules, venue fit, backups, rival bids
    │   ├── backtest.js            # Spearman, AUC and the model-vs-actual comparison
    │   ├── __tests__/             # Vitest unit tests
    │   ├── filters.js             # filter helpers shared by the modes
    │   ├── live.js                # live auction sales log -> live purses/slots/rosters
    │   ├── bulkImport.js          # parses pasted results (player, team, price, unsold)
    │   ├── feed.js                # reads live_sales.json and finds lots not yet logged
    │   ├── squad.js               # Best XI, Impact Player, depth chart
    │   ├── reports.js             # export documents (squad plan, auction log, CSV)
    │   └── export.js              # PDF writer, PNG renderer, save/download
    └── components/
        ├── TeamPanel.jsx
        ├── FilterFields.jsx
        ├── PlayerCard.jsx
        ├── LiveAuction.jsx
        ├── LiveBoard.jsx          # auction board: on the block, last sold, sold so far
        ├── BulkImport.jsx         # paste results + live feed switch
        ├── TeamBuys.jsx           # selected team's buys today
        ├── RivalTracker.jsx / RivalBids.jsx
        ├── SquadView.jsx
        ├── AuctionResults.jsx     # final result tab
        ├── ModelBacktest.jsx      # Model vs. actual card + per-player delta chip
        ├── ComparePanel.jsx
        ├── PlayerSearch.jsx       # header search + full player profile
        └── ExportButtons.jsx
```

---

## Data schemas

### `src/data/teams_2027.json`
```jsonc
{
  "_meta": { "asOf": "2026-12-14", "source": "...", "rules": { "maxSquad": 25, "maxOverseas": 8, "minBasePriceLakh": 30 } },
  "teams": [{
    "id": "GT",                       // short code used everywhere
    "name": "Gujarat Titans",
    "color": "#1B2133",
    "remainingPurseCr": 8.75,         // ₹ crore
    "slotsLeft": 3,                   // open squad slots (25 − squad)
    "overseasSlotsLeft": 2,           // 8 − overseas in squad
    "squadSize": 22, "overseasInSquad": 6,
    "notes": "free text shown in the team panel",
    "retained": [
      { "name": "Rashid Khan", "role": "Bowler", "overseas": true, "bowling": "Wrist-spin" }
      // role: Batter | Bowler | All-Rounder | Wicketkeeper-Batter
      // bowling: null | "Pace (Right-arm)" | "Pace (Left-arm)" | "Wrist-spin" | "Finger-spin (Off-break)" | "Left-arm orthodox"
    ]
  }]
}
```
`slotsLeft` and `overseasSlotsLeft` are the official figures. They are not recomputed from `retained`, so a
roster summary that misses a name cannot skew the purse math.

### `src/data/auction_pool_2027.json`
```jsonc
{
  "_meta": { "statsDisclaimer": "...", "auction": { "date": "2026-12-16", "shortlisted": 301, ... } },
  "players": [{
    "id": "P001",
    "name": "Ben Stokes", "age": 35, "country": "England",
    "nationality": "Overseas",            // Indian | Overseas  (derived from country == India)
    "capped": true,
    "basePriceLakh": 200,                 // 30 … 200
    "primaryRole": "All-Rounder",         // Batter | Bowler | All-Rounder | Wicketkeeper-Batter
    "battingHand": "Left",
    "battingOrder": "Middle Order",       // Top Order | Middle Order | Finisher | null
    "bowling": {                          // null for non-bowlers
      "type": "Pace",                     // Pace | Spin
      "arm": "Right-arm",                 // Right-arm | Left-arm
      "phase": "Middle overs",            // Powerplay | Middle overs | Death
      "spinType": null,                   // Wrist-spin | Finger-spin (spin only)
      "variety": null                     // Leg-break | Off-break | Left-arm orthodox | Left-arm wrist-spin
    },
    "batting": { "matches": 86, "balls": 1143, "runs": 1511, "average": 24.0, "strikeRate": 132.2, "boundaryPct": 15.4,
                 "powerplaySR": 123.8, "deathSR": 151.2,             // null when the sample is too small or source lacks it
                 "recent": { "balls": 120, "strikeRate": 140.0 },    // 2025 onwards, null if < 30 balls
                 "source": "cricsheet",                              // cricsheet | estimated | official
                 "competitions": { "IPL": 698, "T20I": 445, "Blast": 403 } },  // balls per league, biggest first
    "bowlingStats": { "matches": 72, "balls": 1259, "wickets": 51, "economy": 8.58, "strikeRate": 24.7, "dotBallPct": 35.3,
                      "recent": null, "source": "cricsheet" },
    "statsSource": "cricsheet",           // cricsheet | mixed | estimated | official
    "cricsheetName": "BA Stokes",
    "cricsheetId": "…"
  }]
}
```

---

## Swapping in a full CSV dataset

1. Start from `data-templates/auction_pool_template.csv`, or export the current pool with
   `npm run export:csv > my_pool.csv` and edit it in Excel or Google Sheets.
2. Required columns: `name, country, base_price_lakh, capped, primary_role`. Optional columns:
   `age, batting_hand, batting_order, bowl_type, bowl_arm, bowl_phase, spin_type, spin_variety,
   bat_matches, bat_balls, bat_runs, bat_avg, bat_sr, bat_boundary_pct, bat_pp_sr, bat_death_sr,
   bowl_matches, bowl_balls, bowl_wkts, bowl_econ, bowl_sr, bowl_dot_pct`.
   * `capped` accepts 1/0, true/false or yes/no.
   * Leave the stat columns blank for skills a player doesn't have.
3. Import:
   ```bash
   npm run import:csv -- path/to/full_282.csv               # marks stats as "official"
   npm run import:csv -- path/to/file.csv --source estimated
   ```
   The script validates required fields and allowed roles, assigns ids, and keeps the `_meta` block.
4. Restart `npm run dev`. Retained players are filtered out automatically, even if they appear in your CSV.

To update purses or rosters after a BCCI ruling, edit `src/data/teams_2027.json` directly.

---

## Notes and limits

* This is a decision-support tool, not a prediction of real auction prices. Accelerated rounds and bidding-war
  dynamics are not modelled.
* Prices are rounded to ₹5 L steps below ₹1 Cr and ₹25 L steps above it.
* Data is final as of 17 Dec 2026: pre-auction squads, purses and stats from 14-16 Dec 2026, and the completed auction result from ESPNcricinfo (finalised 17 Dec 2026).
