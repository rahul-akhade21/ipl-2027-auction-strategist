# Changelog

Dated notes from the IPL 2027 auction week. The [README](README.md) describes the app as it stands now.

## 17 Dec 2026: resume-ready upgrades

* **Model vs. actual backtest.** `scripts/evaluate_model.mjs` (`npm run backtest`) re-runs the pre-auction
  valuation on the pre-auction squads and purses and compares it with the 68 hammer prices. Output:
  `src/data/model_backtest_2027.json`, shown in a collapsible **Model vs. actual** card and a delta chip on the
  top buys in the Auction Result tab.
* **Unit tests and CI.** Vitest suites for `engine.js`, `bulkImport.js`, `live.js`/`feed.js` and the backtest
  (`npm test`), and `.github/workflows/ci.yml` runs `npm ci`, `npm test` and `npm run build` on pushes and PRs to `main`.
* **Fixes found by the tests.** `applySales` now keeps one outcome per player (the latest), so a player logged
  twice is never charged twice against a purse. The paste parser also matches a player's `aka` spellings.
* README rewritten; these dated notes moved here.

## 17 Dec 2026: final result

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

## 16 Dec 2026: auction day (live updates, late additions, opt-outs)

* **Auction board** at the top of the Live Auction tab: the player on the block (with the current bid when the
  source shows it), the last player sold, and a **Sold so far** table (player, team, price, base price).
* **Live feed.** The page checks `live_sales.json` (next to `index.html`) every 30 seconds and adds any new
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
