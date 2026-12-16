#!/usr/bin/env node
// Automatic live auction feed. Reads the latest completed lots of the IPL 2027 auction from Cricbuzz's
// public auction page (or ESPNcricinfo's sold/unsold lists with --source cricinfo, which only works
// from a home connection), matches each player to the auction pool and writes live_sales.json in the format the app
// polls ({updatedAt, current, status, sales:[{playerId, teamId|null, priceL, name}]}).
//
// Runs without Claude in two ways:
//   1. GitHub Actions (.github/workflows/live-feed.yml) commits the file to the `live-data` branch.
//   2. On any computer with Node 18+:  GITHUB_TOKEN=<token> node scripts/live-feed.mjs --push --every 30
//      (needs a fine-grained token with Contents read/write on this repository).
//
// Options:
//   --out <file>     write the merged feed to a file (default: print a summary only)
//   --base <file>    existing live_sales.json to merge into (default: fetched from the live-data branch)
//   --push           commit the result to the live-data branch through the GitHub API (needs GITHUB_TOKEN)
//   --every <sec>    keep running, refreshing every <sec> seconds
//
// Entries already in the feed for players Cricinfo doesn't list yet (e.g. typed in by hand) are kept.

import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const REPO = process.env.FEED_REPO || 'rahul-akhade21/ipl-2027-auction-strategist';
const BRANCH = process.env.FEED_BRANCH || 'live-data';
const AUCTION = process.env.FEED_AUCTION_URL || 'https://www.espncricinfo.com/auction/ipl-2027-auction-1565567';
const TEAMS = ['CSK', 'DC', 'GT', 'KKR', 'LSG', 'MI', 'PBKS', 'RR', 'RCB', 'SRH'];
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; ipl-auction-strategist-feed/1.0)', Accept: 'text/html,application/json' };

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const flag = (k) => args.includes(k);
const here = path.dirname(fileURLToPath(import.meta.url));

const norm = (s) => s.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');

async function loadPool() {
  const local = path.join(here, '..', 'src', 'data', 'auction_pool_2027.json');
  const j = existsSync(local)
    ? JSON.parse(await readFile(local, 'utf8'))
    : await (await fetch(`https://raw.githubusercontent.com/${REPO}/main/src/data/auction_pool_2027.json`)).json();
  return j.players || j;
}

async function loadNameMap() {
  const local = path.join(here, 'name_map.json');
  try { return existsSync(local) ? JSON.parse(await readFile(local, 'utf8')) : {}; } catch { return {}; }
}

function matcher(pool, nameMap) {
  const byFull = new Map();
  const bySur = new Map();
  for (const p of pool) {
    byFull.set(norm(p.name), p);
    const parts = p.name.trim().split(/\s+/);
    const sur = norm(parts[parts.length - 1]);
    if (!bySur.has(sur)) bySur.set(sur, []);
    bySur.get(sur).push(p);
  }
  // name_map.json maps pool names to Cricsheet short names ("Jakeem Pollard": "JJ Pollard"); use both directions.
  for (const [poolName, alias] of Object.entries(nameMap)) {
    const p = byFull.get(norm(poolName));
    const a = typeof alias === 'string' ? alias : alias?.cricsheet;
    if (p && a) byFull.set(norm(a), p);
  }
  return (pl) => {
    for (const n of [pl.longName, pl.name, pl.mobileName, pl.battingName, pl.fieldingName]) {
      if (n && byFull.has(norm(n))) return byFull.get(norm(n));
    }
    // Same words once initials are dropped, or one name's words all inside the other's
    // ("Manvanth Kumar L" = "Manvanth Kumar", "Arab Gul Momand" = "Arab Gul"); must be unique.
    const toks = (s) => s.normalize('NFD').toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter((t) => t.length > 1);
    const want = toks(pl.longName || pl.name || '');
    if (want.length >= 2) {
      const sub = pool.filter((p) => { const have = toks(p.name); return have.length >= 2 && (have.every((t) => want.includes(t)) || want.every((t) => have.includes(t))); });
      if (sub.length === 1) return sub[0];
    }
    // Surname + first initial, only when it picks out exactly one pool player.
    const long = (pl.longName || pl.name || '').trim().split(/\s+/);
    const cands = bySur.get(norm(long[long.length - 1] || '')) || [];
    const hit = cands.filter((p) => norm(p.name)[0] === norm(long[0] || '')[0]);
    return hit.length === 1 ? hit[0] : null;
  };
}

async function nextData(url) {
  const r = await fetch(url, { headers: HEADERS, redirect: 'follow' });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  const html = await r.text();
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error(`${url} -> no __NEXT_DATA__ in page`);
  return JSON.parse(m[1]).props.appPageProps.data;
}

// Cricbuzz's public "Completed" auction page. Its server-rendered payload carries the latest completed lots
// (sold and unsold, newest first). Polling it every 30 s and merging into the feed keeps every lot.
const CRICBUZZ = process.env.FEED_CRICBUZZ_URL || 'https://www.cricbuzz.com/cricket-series/ipl-2027/auction/completed';

function rscText(html) {
  // Next.js streams page data as self.__next_f.push([1,"<json string>"]) chunks.
  let out = '';
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m;
  while ((m = re.exec(html))) { try { out += JSON.parse(m[1]); } catch { /* skip */ } }
  return out;
}

function arrayAfter(text, key) {
  const lists = [];
  let from = 0;
  for (;;) {
    const k = text.indexOf(`"${key}":[`, from);
    if (k < 0) break;
    let i = text.indexOf('[', k), depth = 0, inStr = false;
    const start = i;
    for (; i < text.length; i++) {
      const ch = text[i];
      if (inStr) { if (ch === '\\') i++; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true;
      else if (ch === '[' || ch === '{') depth++;
      else if (ch === ']' || ch === '}') { depth--; if (!depth) break; }
    }
    try { lists.push(JSON.parse(text.slice(start, i + 1))); } catch { /* skip */ }
    from = i;
  }
  return lists.flat();
}

const priceToL = (s) => {
  const m = String(s || '').replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(cr|l)/i);
  if (!m) return 0;
  return Math.round(Number(m[1]) * (m[2].toLowerCase() === 'cr' ? 100 : 1));
};

async function scrapeCricbuzz(match) {
  const r = await fetch(CRICBUZZ, { headers: HEADERS, redirect: 'follow' });
  if (!r.ok) throw new Error(`${CRICBUZZ} -> HTTP ${r.status}`);
  const players = arrayAfter(rscText(await r.text()), 'playersList');
  if (!players.length) throw new Error('Cricbuzz page has no players list (layout changed?)');
  const out = [];
  const missed = [];
  const seen = new Set();
  for (const x of players) {
    const st = String(x.auctionStatus || '').toLowerCase();
    if (st !== 'sold' && st !== 'unsold') continue;
    if (seen.has(x.id)) continue;
    seen.add(x.id);
    const p = match({ longName: x.playerName, name: x.playerName });
    const team = String(x.playsForTeam || '').toUpperCase();
    if (!p) { missed.push(`${x.playerName} (${st}${team ? ' ' + team : ''})`); continue; }
    if (st === 'sold') {
      const priceL = priceToL(x.auctionPrice);
      if (!TEAMS.includes(team) || !priceL) { missed.push(`${x.playerName} (sold, team/price unreadable)`); continue; }
      out.push({ playerId: p.id, teamId: team, priceL, name: p.name, order: Number(x.updatedTime) || 0 });
    } else {
      out.push({ playerId: p.id, teamId: null, priceL: 0, name: p.name, order: Number(x.updatedTime) || 0 });
    }
  }
  return { sales: out, missed, state: 'LIVE', totals: { listed: players.length } };
}

async function scrapeCricinfo(match) {
  const [sold, unsold] = await Promise.all([nextData(`${AUCTION}/sold-players`), nextData(`${AUCTION}/unsold-players`)]);
  const out = [];
  const missed = [];
  for (const x of sold.content.players.results || []) {
    if (x.isRetained || x.isTransferred || x.stateType !== 'SOLD') continue;
    const team = String(x.teamAbbr || '').toUpperCase();
    const p = match(x.player);
    if (!p || !TEAMS.includes(team)) { missed.push(`${x.player.longName} (sold ${team})`); continue; }
    out.push({ playerId: p.id, teamId: team, priceL: Math.round(x.soldPrice / 1e5), name: p.name, order: x.auctionedOrder ?? 0 });
  }
  for (const x of unsold.content.players.results || []) {
    const p = match(x.player);
    if (!p) { missed.push(`${x.player.longName} (unsold)`); continue; }
    if (out.some((s) => s.playerId === p.id)) continue;
    out.push({ playerId: p.id, teamId: null, priceL: 0, name: p.name, order: x.auctionedOrder ?? 0 });
  }
  const totals = { soldInclRetained: sold.content.players.total, unsold: unsold.content.players.total };
  return { sales: out, missed, state: sold.auction?.state || null, totals };
}

function merge(base, scraped) {
  const fresh = new Map(scraped.sales.map((s) => [s.playerId, s]));
  const sales = [];
  for (const s of base.sales || []) {
    const f = fresh.get(s.playerId);
    if (f) { sales.push({ playerId: f.playerId, teamId: f.teamId, priceL: f.priceL, name: f.name }); fresh.delete(s.playerId); }
    else sales.push(s);
  }
  // New lots go on the end, oldest first (Cricbuzz gives a timestamp; Cricinfo only its auction order).
  for (const f of [...fresh.values()].sort((a, b) => a.order - b.order)) sales.push({ playerId: f.playerId, teamId: f.teamId, priceL: f.priceL, name: f.name });
  const live = scraped.state === 'LIVE';
  return {
    updatedAt: new Date().toISOString(),
    current: null,
    status: live ? `Auction underway. Results update automatically every 30 seconds (${SOURCE === 'cricinfo' ? 'ESPNcricinfo' : 'Cricbuzz'}).` : 'Auction finished.',
    source: `${SOURCE} (auto)`,
    sales,
  };
}

const same = (a, b) => JSON.stringify(a.sales) === JSON.stringify(b.sales) && a.status === b.status;

async function gh(pathname, init = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${pathname}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'ipl-auction-feed', ...(init.headers || {}) },
  });
  if (!r.ok) throw new Error(`GitHub ${pathname} -> HTTP ${r.status} ${await r.text()}`);
  return r.json();
}

async function loadBase() {
  const file = opt('--base');
  if (file) return existsSync(file) ? { json: JSON.parse(await readFile(file, 'utf8')) } : { json: { sales: [] } };
  if (flag('--push')) {
    const f = await gh(`contents/live_sales.json?ref=${BRANCH}`);
    return { json: JSON.parse(Buffer.from(f.content, 'base64').toString('utf8')), sha: f.sha };
  }
  const r = await fetch(`https://raw.githubusercontent.com/${REPO}/${BRANCH}/live_sales.json?t=${Date.now()}`);
  return { json: r.ok ? await r.json() : { sales: [] } };
}

const SOURCE = opt('--source') || process.env.FEED_SOURCE || 'cricbuzz';
const scrape = SOURCE === 'cricinfo' ? scrapeCricinfo : scrapeCricbuzz;

async function once(match) {
  const scraped = await scrape(match);
  const base = await loadBase();
  const next = merge(base.json, scraped);
  const changed = !same(base.json, next);
  const sold = next.sales.filter((s) => s.teamId).length;
  console.log(`${new Date().toISOString()} ${SOURCE}: ${JSON.stringify(scraped.totals)}; feed: ${next.sales.length} lots (${sold} sold)${changed ? ', changed' : ', no change'}`);
  if (scraped.missed.length) console.log(`  not in pool: ${scraped.missed.join('; ')}`);
  if (opt('--out')) await writeFile(opt('--out'), JSON.stringify(next, null, 1) + '\n');
  if (flag('--push') && changed) {
    await gh('contents/live_sales.json', {
      method: 'PUT',
      body: JSON.stringify({ message: `Live auction results ${next.updatedAt.slice(11, 16)} UTC (auto feed)`, content: Buffer.from(JSON.stringify(next, null, 1) + '\n').toString('base64'), sha: base.sha, branch: BRANCH }),
    });
    console.log('  pushed to', BRANCH);
  }
  return changed;
}

const match = matcher(await loadPool(), await loadNameMap());
const every = Number(opt('--every') || 0);
if (!every) {
  await once(match);
} else {
  for (;;) {
    try { await once(match); } catch (e) { console.error(`${new Date().toISOString()} ${e.message}`); }
    await new Promise((r) => setTimeout(r, every * 1000));
  }
}
