#!/usr/bin/env node
// Export the current src/data/auction_pool_2027.json to CSV (same columns csv-to-pool.mjs reads).
// Usage: node scripts/pool-to-csv.mjs > my_pool.csv
import fs from 'node:fs';
const { players } = JSON.parse(fs.readFileSync(new URL('../src/data/auction_pool_2027.json', import.meta.url)));
const cols = ['name','country','base_price_lakh','capped','primary_role','age','batting_hand','batting_order','bowl_type','bowl_arm','bowl_phase','spin_type','spin_variety','bat_matches','bat_balls','bat_runs','bat_avg','bat_sr','bat_boundary_pct','bat_pp_sr','bat_death_sr','bowl_matches','bowl_balls','bowl_wkts','bowl_econ','bowl_sr','bowl_dot_pct'];
const esc = (v) => (v == null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const rows = players.map((p) => [p.name, p.country, p.basePriceLakh, p.capped ? 1 : 0, p.primaryRole, p.age, p.battingHand, p.battingOrder, p.bowling?.type, p.bowling?.arm, p.bowling?.phase, p.bowling?.spinType, p.bowling?.variety,
  p.batting?.matches, p.batting?.balls, p.batting?.runs, p.batting?.average, p.batting?.strikeRate, p.batting?.boundaryPct, p.batting?.powerplaySR, p.batting?.deathSR,
  p.bowlingStats?.matches, p.bowlingStats?.balls, p.bowlingStats?.wickets, p.bowlingStats?.economy, p.bowlingStats?.strikeRate, p.bowlingStats?.dotBallPct]);
process.stdout.write([cols, ...rows].map((r) => r.map(esc).join(',')).join('\n') + '\n');
