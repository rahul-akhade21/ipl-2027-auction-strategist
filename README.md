# IPL 2027 Auction Squad & Scouting Strategist

**Live app: https://iplauctionsquad.netlify.app/**

A live scouting and valuation dashboard for the **TATA IPL 2027 Mini-Auction** (16 December 2026, ITC Grand Goa,
from 11:00 AM IST). It follows the auction as it happens: every sale updates purses, slots, squads, rankings and
each team's Best XI. Pick a franchise, see the gaps in its squad, and get a ranked shortlist with a
**Smart Bid Range** for every target.

Built with **React 19 + Vite + Tailwind CSS v4 + Lucide icons**. No backend: everything runs in the browser.
The sales log is saved to `localStorage`, and live results arrive through `live_sales.json` (see below).

## Final result (17 Dec 2026)

The auction is over and the app now opens on the **final result** instead of the live log:

- **Auction Result** tab: 68 players sold for ₹223.25 Cr, 62 unsold, the top 10 buys, every team's haul,
  final purse, squad size and overseas count, and the unsold list. Exports to CSV, PDF and PNG.
- **All Players** tab: every one of the 249 players in an IPL 2027 squad (166 retained, 15 traded in,
  68 bought), searchable by name, team or country and filterable by team, role, how they joined and
  nationality, with 2027 contract prices. The header search box covers all of them too, plus the unsold players.
- **Best XI** uses each team's final 25 (MI 24). **Unsold Scout** ranks the unsold players, who are the
  pool for injury replacements.
- Source: ESPNcricinfo's sold, unsold and squad lists for auction 1565567 (marked finished, 17 Dec 2026),
  kept in `data-sources/final_results_2027.txt`. `python3 scripts/finalise_results.py` turns that file into
  `src/data/auction_results_2027.json`. Every team's computed purse matches Cricinfo's to the lakh.
- Rosters were checked against Cricinfo's squad list: Rahul Chahar added to CSK, and Gurnoor Brar (PBKS) /
  Suryansh Shedge (GT) swapped to match the completed trade. Retained players now carry their contract
  price (`contractL`), `acquired: "traded"` for the 15 trades, and Cricinfo's spelling as `aka` where it differs.
- The live feed is switched off: the app ignores `live_sales.json` and the saved sales log while
  `_meta.final` is `true` in the results file, and the GitHub Actions feed no longer runs on a schedule.

## What changed on auction day (16 Dec 2026)

* **Auction board** at the top of the Live Auction tab: the player on the block (with the current bid when the
  source shows it), the last player sold, and a **Sold so far** table (player, team, price, base price).
* **Live feed.** The page checks `live_sales.json` (next to `index.html`) every 60 seconds and adds any new
  lot, so purses and rankings move without a reload. During the auction the file is refreshed from the
  ESPNcricinfo and MyKhel live pages every few minutes. On Netlify the app reads it from this repo's
  **`live-data` branch** (raw.githubusercontent.com, cached up to 5 minutes), so live results never trigger a
  Netlify build; `netlify.toml` also skips builds for any branch other than `main`. Expect a lag of a few minutes. The **Live feed** switch in the paste panel turns it off.
* **Paste results in bulk.** Copy lines from any live blog or results table (for example
  `Rishabh Pant sold to LSG for ₹27 crore`, `Pant, LSG, 27`, `Rahul Tripathi unsold`) and the app finds the
  player, team and price, shows a preview, and adds them in one go. A new result for a player replaces the old one.
* **Pool now 301 players, 297 shown.** 19 late additions named by ESPNcricinfo (15-16 Dec, incl. Tim Robinson and
  Towhid Hridoy) were added, with real Cricsheet stats for 18 of them (Ajay Kookana has none). Their base prices weren't published, so they are
  estimated (Set 1 ₹2 Cr, other capped ₹1 Cr, uncapped ₹30 L), except Nahid Rana ₹2 Cr and Taskin Ahmed,
  Hasan Mahmud and Shamim Hossain ₹75 L (MyKhel). Roles and ages for the additions are not from the official list.
* **Opted out, hidden:** Jake Fraser-McGurk, David Wiese, Michael Bracewell and Kusal Mendis carry a
  `withdrawn` note in the pool JSON and don't appear in any list (a sale is still logged if one comes up).
  Daryl Mitchell stays (BCCI: available after 7 May). Late availability shows on the cards of Mitchell,
  Nissanka (2 May), Hasaranga (4 May) and Jacobs (5 May).
* **Liam Livingstone retired from the IPL** on auction morning: CSK start on ₹34.05 Cr with 7 slots (3 overseas).
* **Auction-day purses** from MyKhel's table: LSG ₹50.85 Cr (Marsh's ₹3.4 Cr refunded), PBKS ₹24.60 Cr,
  GT ₹9.05 Cr. Total ₹305.30 Cr, 68 slots, 27 overseas.
* **Leaner app:** the Scenarios tab and the mock-auction cart were removed. The app opens on Live Auction, and the
  right column shows the selected team's **buys today** (players, spend, purse and slots left).

---

## Data status (read this first)

| Data | Status | Source |
|---|---|---|
| Retained / traded squads for all 10 teams | Real, as reported on 14 Dec 2026 | Team-wise retention wraps (newsdrum.in, crictracker.com, Dec 2026) |
| Remaining purse, slots and overseas slots | Real, auction-day figures (16 Dec 2026) | MyKhel's auction-day purse table |
| Auction pool: names, sets, countries, base prices, DOB/age, batting hand, bowling style, state, capped status | **Real for the 282 shortlisted players**; 17 late additions from ESPNcricinfo (base prices partly estimated) | Official TATA IPL 2027 Auction List PDF (iplt20.com, 3 Dec 2026), cross-checked with CricTracker's published table. Copies in `data-sources/` |
| **Batting & bowling stats (205 players)** | **Real** | Cricsheet ball-by-ball, pooled per player: men's **IPL** + **T20Is between ICC Full Members** (Kaggle "international-cricket-data-latest", to 12 Dec 2026) and Cricsheet's own league downloads: **SMAT, BBL, CPL, SA20, The Hundred, ILT20, MLC, T20 Blast, PSL, BPL, LPL** (latest matches: BBL/ILT20 12 Dec 2026, SMAT 6 Dec 2026) |
| **77 players with no ball in any Cricsheet source** | **No data**: rated as a T20 role average (×0.85), stats show “—”, tagged on every card | Mostly uncapped Indians with no recorded SMAT game, plus Tom Balkin, JJ Basson, Khairullah Nikmal, Matthew de Villiers. Full list: players with `statsSource: "estimated"` |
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
* **Pool coverage.** All 282 shortlisted players plus 17 late additions (4 who opted out are hidden). Roles follow the official set (BA/AL/WK/FA/SP), so a few players changed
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

## Quick start

```bash
# Node 18+ (tested on Node 22)
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run preview    # serve the production build
```

The zip also includes a prebuilt `dist/` folder. You can deploy it to any static host
(Netlify, Vercel, GitHub Pages, S3). It uses relative paths, so it works from a sub-folder too.

---

## Features

### Franchise selector
Picking any of the 10 teams loads its retained/traded roster, remaining purse, squad slots left
(max 25) and overseas slots left (max 8), plus a role count (keepers, pacers, spinners, all-rounders)
that drives the "fit" logic.

### Mode A: Single Role Deep-Dive
Filter by **primary role**, **batting order** (Top 1–3, Middle 4–5, Finisher 6–7), **bowling style**
(Pace → arm and phase: Powerplay / Middle / Death; Spin → wrist/finger and variety: leg-break,
off-break, left-arm orthodox, left-arm wrist-spin) and **nationality** (Indian capped / uncapped, or overseas).
You get the top 5, 8 or 10 ranked players for that exact spot.

### Works on any screen
The layout adapts at four sizes. Phones get one column (team, then the tools, then the team's buys, then settings), a sticky purse bar, three mode tabs, full-width buttons and a collapsed data note. Tablets get the same column order with wider cards. Laptops (1024 px and up) get a sidebar with the team and its buys beside the tools. Wide screens (1280 px and up) get three columns with the buys panel pinned on the right. The compare panel starts collapsed below 1024 px so it never covers the page. The layout grid lives in `src/index.css` (`.layout-grid`).

Fonts (Inter and JetBrains Mono) are bundled with the app via `@fontsource-variable`, so text measures the same on Windows, Mac and phones. Selects draw their own chevron with fixed padding, money values use a non-breaking space so `₹1.2 Cr` never splits, and list rows let names wrap instead of overlapping prices.

**UI audit** (`scripts/ui-audit.cjs`): opens every tab, compare, search and a player profile at 13 widths (320–1920 px) and reports page scroll, clipped or cut-off text, cut-off select/input text, ellipsis, text escaping its box, money values split over two lines and overlapping text. Run `npm run build && npm run preview`, then in another terminal `npm i -D playwright && npx playwright install chromium && node scripts/ui-audit.cjs`. `FONT=wide` repeats it with wide fallback fonts; `WIDTHS=360,1024` limits widths.

### Player search and full profiles
The search box in the header covers all 295 players still in the pool (type any part of a name, Enter opens the top match). Clicking a name on any player card opens the same profile. It shows date of birth, capped/uncapped status, state association, batting hand and order, bowling style, IPL caps, 2026 team, base price and auction set/lot number, plus every batting and bowling stat with the ball count per competition. It also shows live status (available, sold to whom and for how much, unsold, or opted out) and any late-availability date, the valuation for the selected franchise, who can bid and how high, and a backup chain. Escape closes it.

### Mode C: Live Auction (opens first)
The **Auction board**, **live feed** and **Paste results in bulk** are described above. You can also log each lot as it happens: pick the player (type-ahead over everyone still to come), the buying team and the price, then **Sold** or **Unsold**. Every sale is applied on top of the pre-auction data, so purses, slots, overseas slots, rosters, the eligible pool, scarcity, bid ranges and every team's XI update immediately. Each lot shows our bid range, a backup chain and a **who can bid** table (every franchise's likely ceiling, team need and venue fit, or why they're out). Undo any lot; the log is saved in the browser (`ipl2027-live-auction-v1`) and exports as CSV, PDF or PNG. A checkbox puts unsold players back in the pool for the accelerated round.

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
├── index.html
├── package.json
├── vite.config.js                 # React + Tailwind v4 plugin, relative base path
├── public/
│   ├── favicon.svg
│   └── live_sales.json            # live results: {updatedAt, current, sales:[{playerId, teamId|null, priceL}]}
├── scripts/
│   ├── import_shortlist.py        # official 282-player list (data-sources/) → pool JSON
│   ├── build_stats.py             # Cricsheet IPL/T20I parquet + league CSV zips → real stats in the pool JSON
│   ├── add_late_players.py        # the 17 late additions (run build_stats.py afterwards)
│   ├── import_shortlist_helpers.py
│   ├── ui-audit.cjs               # layout audit at 13 widths
│   ├── name_map.json              # pool name → Cricsheet name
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
    │   └── venues_2027.json       # home grounds: Cricsheet scoring + editorial pace/spin/size tags
    ├── lib/
    │   ├── engine.js              # scoring, scarcity, fit, bid range, scenarios, cart rules, venue fit, backups, rival bids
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
  "_meta": { "statsDisclaimer": "...", "auction": { "date": "2026-12-16", "shortlisted": 282, ... } },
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
* Data is as of 14 Dec 2026. Check the official BCCI/IPLT20 release before the auction.
