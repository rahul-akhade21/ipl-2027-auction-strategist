// Bulk import of auction results pasted from a live blog, a results table or a chat message.
// One result per line. Each line needs a player name; a team and a price make it a sale, "unsold" makes it unsold.
import { normName } from './engine';

const TEAM_ALIASES = {
  CSK: ['csk', 'chennai superkings', 'chennai super kings', 'chennai'],
  DC: ['dc', 'delhi capitals', 'delhi'],
  GT: ['gt', 'gujarat titans', 'gujarat'],
  KKR: ['kkr', 'kolkata knight riders', 'kolkata'],
  LSG: ['lsg', 'lucknow super giants', 'lucknow'],
  MI: ['mi', 'mumbai indians', 'mumbai'],
  PBKS: ['pbks', 'punjab kings', 'kings xi punjab', 'punjab', 'kxip'],
  RR: ['rr', 'rajasthan royals', 'rajasthan'],
  RCB: ['rcb', 'royal challengers bengaluru', 'royal challengers bangalore', 'bengaluru', 'bangalore'],
  SRH: ['srh', 'sunrisers hyderabad', 'sunrisers', 'hyderabad'],
};

const words = (s) => s.toLowerCase().replace(/[^a-z0-9.]+/g, ' ').trim();

export function findTeam(line) {
  const w = ` ${words(line)} `;
  let best = null;
  for (const [id, aliases] of Object.entries(TEAM_ALIASES)) {
    for (const a of aliases) {
      let i = w.indexOf(` ${a} `);
      if (i < 0) continue;
      // A team right after "to"/"by"/"-" is the buyer; otherwise earliest, then longest alias wins.
      if (/ (to|by|joins|-) $/.test(w.slice(0, i + 1)) || / (to|by|joins) $/.test(w.slice(0, i + 1))) i -= 1000;
      if (!best || i < best.i || (i === best.i && a.length > best.len)) best = { id, i, len: a.length };
    }
  }
  return best?.id || null;
}

/** All money amounts in the line, in lakh. Bare numbers: under 30 = crore, 30+ = lakh. */
export function findPricesL(line) {
  const out = [];
  const re = /(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(crores?|cr\.?|lakhs?|lacs?|l\b)?/gi;
  let m;
  while ((m = re.exec(line))) {
    const n = Number(m[1]);
    const unit = (m[2] || '').toLowerCase();
    const hasCur = /₹|rs|inr/i.test(m[0]);
    if (!unit && !hasCur) continue;
    if (unit.startsWith('cr')) out.push(Math.round(n * 100));
    else if (unit.startsWith('la') || unit === 'l') out.push(Math.round(n));
    else out.push(n < 30 ? Math.round(n * 100) : Math.round(n));
  }
  // A plain number column in a pasted table ("Name, MI, 2.4")
  if (!out.length) {
    const cells = line.split(/[\t,|;]+/).map((c) => c.trim());
    for (const c of cells) if (/^\d+(\.\d+)?$/.test(c)) { const n = Number(c); out.push(n < 30 ? Math.round(n * 100) : Math.round(n)); }
  }
  // Last resort: a trailing bare number ("Name SOLD MI 5.25")
  if (!out.length) {
    const m = line.match(/(\d+(?:\.\d+)?)\s*$/);
    if (m) { const n = Number(m[1]); out.push(n < 30 ? Math.round(n * 100) : Math.round(n)); }
  }
  return out.filter((x) => x >= 20 && x <= 5000);
}

function buildIndex(pool) {
  // Full names plus any alternative spelling in `aka` (string or list), longest first so "Abhishek Sharma" beats "Sharma".
  const full = pool
    .flatMap((p) => [p.name, ...[].concat(p.aka || [])].map((n) => ({ p, key: normName(n) })))
    .filter((x) => x.key.length >= 5)
    .sort((a, b) => b.key.length - a.key.length);
  // Surname index for "V Iyer" / "Iyer, Venkatesh" style lines
  const bySurname = {};
  for (const p of pool) {
    const parts = p.name.trim().split(/\s+/);
    const sur = normName(parts[parts.length - 1]);
    (bySurname[sur] ||= []).push({ p, initial: normName(parts[0])[0] });
  }
  return { full, bySurname };
}

export function findPlayer(line, index) {
  const n = normName(line);
  for (const x of index.full) if (n.includes(x.key)) return x.p;
  const toks = line.split(/[^A-Za-z]+/).filter(Boolean);
  for (let i = 0; i < toks.length; i++) {
    const c = index.bySurname[normName(toks[i])];
    if (!c) continue;
    if (c.length === 1 && toks[i].length >= 4) return c[0].p;
    const prev = toks[i - 1] ? normName(toks[i - 1])[0] : null;
    const hit = c.filter((x) => x.initial === prev);
    if (hit.length === 1) return hit[0].p;
  }
  return null;
}

/**
 * Parse pasted text. Returns rows: { line, player, teamId, priceL, unsold, status, note }.
 * status: 'ok' (ready to apply), 'dup' (already logged the same way), 'skip' (problem, see note).
 */
export function parseBulk(text, pool, sales) {
  const index = buildIndex(pool);
  const last = {};
  for (const s of sales) last[s.playerId] = s;
  const seen = new Set();
  const rows = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.length < 4) continue;
    const player = findPlayer(line, index);
    const unsold = /\bun-?sold\b|\bunsold\b|goes unsold|remains unsold/i.test(line);
    const teamId = unsold ? null : findTeam(line.replace(player ? new RegExp(player.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : /$^/, ''));
    const prices = findPricesL(line);
    const priceL = prices.length ? Math.max(...prices) : 0;
    const row = { line, player, teamId, priceL: unsold ? 0 : priceL, unsold, status: 'ok', note: '' };
    if (!player) { if (prices.length && (teamId || /\bsold\b/i.test(line))) rows.push({ ...row, status: 'skip', note: 'No auction-list player found in this line' }); continue; }
    if (!unsold && !teamId) { rows.push({ ...row, status: 'skip', note: 'No team found' }); continue; }
    if (!unsold && !priceL) { rows.push({ ...row, status: 'skip', note: 'No price found' }); continue; }
    if (!unsold && priceL < player.basePriceLakh) row.note = `Below base price (${player.basePriceLakh} L): check it`;
    const prev = last[player.id];
    if (prev && prev.teamId === row.teamId && (row.unsold || prev.priceL === row.priceL)) row.status = 'dup';
    else if (prev?.teamId && row.unsold) { row.status = 'skip'; row.note = `Already logged as sold to ${prev.teamId}`; }
    if (seen.has(player.id) && row.status === 'ok') { row.status = 'dup'; row.note = 'Repeated in the pasted text'; }
    if (row.status === 'ok') seen.add(player.id);
    rows.push(row);
  }
  return rows;
}
