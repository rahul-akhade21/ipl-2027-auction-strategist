#!/usr/bin/env node
/**
 * Convert a flat CSV of auction entrants into src/data/auction_pool_2027.json.
 *
 * Usage:
 *   node scripts/csv-to-pool.mjs data-templates/auction_pool_template.csv            # writes src/data/auction_pool_2027.json
 *   node scripts/csv-to-pool.mjs my_full_282.csv --out src/data/auction_pool_2027.json --source "official"
 *
 * Required columns: name, country, base_price_lakh, capped, primary_role
 * Optional columns (blank = not applicable):
 *   age, batting_hand (Left|Right), batting_order (Top Order|Middle Order|Finisher)
 *   bowl_type (Pace|Spin), bowl_arm (Left-arm|Right-arm), bowl_phase (Powerplay|Middle overs|Death)
 *   spin_type (Wrist-spin|Finger-spin), spin_variety (Leg-break|Off-break|Left-arm orthodox|Left-arm wrist-spin)
 *   bat_matches, bat_balls, bat_runs, bat_avg, bat_sr, bat_boundary_pct, bat_pp_sr, bat_death_sr
 *   bowl_matches, bowl_balls, bowl_wkts, bowl_econ, bowl_sr, bowl_dot_pct
 */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (!args[0] || args[0] === '--help') {
  console.log('Usage: node scripts/csv-to-pool.mjs <input.csv> [--out <file.json>] [--source estimated|official]');
  process.exit(args[0] ? 0 : 1);
}
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i > -1 ? args[i + 1] : d;
};
const input = args[0];
const out = opt('--out', path.join('src', 'data', 'auction_pool_2027.json'));
const statsSource = opt('--source', 'official');

// Minimal RFC-4180 CSV parser (handles quotes, commas and newlines inside quotes)
function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const [header, ...body] = parseCsv(fs.readFileSync(input, 'utf8'));
const cols = header.map((h) => h.trim().toLowerCase());
const ROLES = ['Batter', 'Bowler', 'All-Rounder', 'Wicketkeeper-Batter'];
const num = (v) => (v === undefined || v === '' ? null : Number(v));
const str = (v) => (v === undefined || v.trim() === '' ? null : v.trim());
const errors = [];

const players = body.map((cells, idx) => {
  const r = Object.fromEntries(cols.map((c, i) => [c, cells[i] ?? '']));
  const line = idx + 2;
  for (const req of ['name', 'country', 'base_price_lakh', 'capped', 'primary_role']) if (!str(r[req])) errors.push(`line ${line}: missing ${req}`);
  if (r.primary_role && !ROLES.includes(r.primary_role.trim())) errors.push(`line ${line}: primary_role must be one of ${ROLES.join(', ')}`);
  const country = str(r.country) || '';
  const hasBat = str(r.bat_matches) !== null;
  const hasBowl = str(r.bowl_matches) !== null;
  return {
    id: `P${String(idx + 1).padStart(3, '0')}`,
    name: str(r.name),
    age: num(r.age),
    country,
    nationality: country.toLowerCase() === 'india' ? 'Indian' : 'Overseas',
    capped: /^(1|true|yes|y|capped)$/i.test(r.capped.trim()),
    basePriceLakh: num(r.base_price_lakh),
    primaryRole: str(r.primary_role),
    battingHand: str(r.batting_hand) || 'Right',
    battingOrder: str(r.batting_order),
    bowling: str(r.bowl_type)
      ? { type: str(r.bowl_type), arm: str(r.bowl_arm), phase: str(r.bowl_phase) || 'Middle overs', spinType: str(r.spin_type), variety: str(r.spin_variety) }
      : null,
    batting: hasBat
      ? { matches: num(r.bat_matches), balls: num(r.bat_balls), runs: num(r.bat_runs), average: num(r.bat_avg), strikeRate: num(r.bat_sr), boundaryPct: num(r.bat_boundary_pct), powerplaySR: num(r.bat_pp_sr), deathSR: num(r.bat_death_sr), source: statsSource }
      : null,
    bowlingStats: hasBowl
      ? { matches: num(r.bowl_matches), balls: num(r.bowl_balls), wickets: num(r.bowl_wkts), economy: num(r.bowl_econ), strikeRate: num(r.bowl_sr), dotBallPct: num(r.bowl_dot_pct), source: statsSource }
      : null,
    statsSource,
  };
});

if (errors.length) {
  console.error(`✗ ${errors.length} problem(s):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}

let meta = {};
try { meta = JSON.parse(fs.readFileSync(out, 'utf8'))._meta || {}; } catch { /* new file */ }
meta.statsDisclaimer = statsSource === 'official' ? 'Stats imported from user-supplied CSV.' : meta.statsDisclaimer;
meta.importedFrom = path.basename(input);
meta.importedAt = new Date().toISOString();
fs.writeFileSync(out, JSON.stringify({ _meta: meta, players }, null, 2));
console.log(`✓ Wrote ${players.length} players to ${out}`);
