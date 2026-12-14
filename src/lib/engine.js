// ---------------------------------------------------------------------------
// IPL 2027 Scouting & Valuation Engine
// Pure functions only: no React, so the logic can be unit-tested or reused.
// Money is handled in LAKH internally (1 Cr = 100 L) to avoid float drift.
// ---------------------------------------------------------------------------

export const MIN_BASE_L = 30; // ₹30 lakh minimum base price
export const MAX_SQUAD = 25;
export const MAX_OVERSEAS = 8;

export const crToL = (cr) => Math.round(cr * 100);
export const fmtL = (l) => {
  if (l == null || Number.isNaN(l)) return '—';
  // non-breaking space keeps '₹1.2 Cr' on one line
  if (l >= 100) return `₹${(l / 100).toFixed(2).replace(/\.?0+$/, '')}\u00a0Cr`;
  return `₹${Math.round(l)}\u00a0L`;
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const norm = (v, lo, hi) => clamp((v - lo) / (hi - lo), 0, 1);

// ---------- Role taxonomy ----------
export function isBowlingContributor(p) {
  return !!p.bowlingStats && (p.primaryRole === 'Bowler' || p.primaryRole === 'All-Rounder');
}
export function isBattingContributor(p) {
  return !!p.batting && p.primaryRole !== 'Bowler';
}

/** A coarse "slot key" used for scarcity: what kind of spot does this player fill? */
export function slotKey(p) {
  const b = p.bowling;
  if (p.primaryRole === 'Wicketkeeper-Batter') return 'WK';
  if (p.primaryRole === 'Batter') return `BAT-${p.battingOrder || 'Middle Order'}`;
  if (p.primaryRole === 'All-Rounder') return b?.type === 'Spin' ? 'AR-Spin' : 'AR-Pace';
  if (b?.type === 'Spin') return b.spinType === 'Wrist-spin' ? 'BOWL-WristSpin' : 'BOWL-FingerSpin';
  return b?.phase === 'Death' ? 'BOWL-DeathPace' : 'BOWL-NewBallPace';
}

export function roleTags(p) {
  const tags = [p.nationality === 'Overseas' ? 'Overseas' : p.capped ? 'Indian • Capped' : 'Indian • Uncapped'];
  const b = p.bowling;
  if (p.primaryRole === 'Wicketkeeper-Batter') tags.push(`WK • ${p.battingOrder || 'Batter'}`);
  else if (p.primaryRole === 'Batter') tags.push(`${p.battingHand}-hand ${p.battingOrder || 'Batter'}`);
  if (b && (p.primaryRole === 'Bowler' || p.primaryRole === 'All-Rounder')) {
    if (b.type === 'Pace') tags.push(`${b.arm} ${b.phase === 'Death' ? 'Death' : b.phase === 'Powerplay' ? 'Powerplay' : 'Middle-overs'} Pace`);
    else tags.push(b.variety);
  }
  if (p.primaryRole === 'All-Rounder') tags.push(`All-Rounder${p.battingOrder ? ` • ${p.battingOrder}` : ''}`);
  return tags;
}

// ---------- Impact score (0-100) from stats ----------
// Real data has very different sample sizes (a 12-ball cameo vs 3,000 balls), so every rate
// is shrunk toward a T20 role average in proportion to how many balls it is based on.
const shrink = (v, n, prior, k) => (v == null || !n ? prior : (v * n + prior * k) / (n + k));
const PRIOR = { sr: 128, avg: 22, bnd: 14, econ: 8.9, bsr: 24, dot: 35 };

// League strength (IPL / Full-Member T20I = 1). Numbers from weaker competitions count as less evidence
// and are nudged toward average: rate × (1 − 0.5 × (1 − strength)), sample × strength.
export const LEAGUE_STRENGTH = {
  IPL: 1, T20I: 1, BBL: 0.95, SA20: 0.95, PSL: 0.93, Hundred: 0.92, Blast: 0.9, ILT20: 0.9, MLC: 0.9,
  CPL: 0.88, BPL: 0.85, LPL: 0.85, SMAT: 0.85,
};
export function leagueStrength(s) {
  const c = s?.competitions;
  if (!c) return 1;
  let w = 0, t = 0;
  for (const [k, n] of Object.entries(c)) {
    w += n * (LEAGUE_STRENGTH[k] ?? 0.85);
    t += n;
  }
  return t ? w / t : 1;
}

/** Sample-adjusted batting numbers used by the scoring model (raw stats stay on the card). */
export function adjBatting(bat) {
  if (!bat) return null;
  const f = leagueStrength(bat);
  const m = 1 - 0.5 * (1 - f);
  const n = (bat.balls ?? bat.matches * 12) * f;
  let sr = shrink(bat.strikeRate == null ? null : bat.strikeRate * m, n, PRIOR.sr, 120);
  // recent form (2025-) gets a 30% say when the recent sample is meaningful
  if (bat.recent?.balls >= 60) sr = 0.7 * sr + 0.3 * shrink(bat.recent.strikeRate * m, bat.recent.balls * f, sr, 120);
  return {
    sr,
    avg: shrink(bat.average == null ? PRIOR.avg : bat.average * m, n, PRIOR.avg, 150),
    bnd: shrink(bat.boundaryPct == null ? null : bat.boundaryPct * m, n, PRIOR.bnd, 120),
    death: bat.deathSR != null ? bat.deathSR * m : sr + 25,
    matches: bat.matches ?? 0,
  };
}
export function adjBowling(bw) {
  if (!bw) return null;
  const f = leagueStrength(bw);
  const m = 1 - 0.5 * (1 - f);
  const n = (bw.balls ?? bw.matches * 20) * f;
  let econ = shrink(bw.economy == null ? null : bw.economy / m, n, PRIOR.econ, 180);
  if (bw.recent?.balls >= 120) econ = 0.7 * econ + 0.3 * shrink(bw.recent.economy / m, bw.recent.balls * f, econ, 180);
  return {
    econ,
    bsr: shrink((bw.strikeRate ?? 40) / m, n, PRIOR.bsr, 180),
    dot: shrink(bw.dotBallPct == null ? null : bw.dotBallPct * m, n, PRIOR.dot, 180),
    matches: bw.matches ?? 0,
  };
}
export function battingScore(bat) {
  const a = adjBatting(bat);
  if (!a) return 0;
  return 100 * (0.36 * norm(a.sr, 115, 170) + 0.22 * norm(a.avg, 15, 38) + 0.14 * norm(a.bnd, 10, 24) + 0.14 * norm(a.death, 130, 210) + 0.14 * norm(a.matches, 5, 120));
}
export function bowlingScore(bw) {
  const a = adjBowling(bw);
  if (!a) return 0;
  return 100 * (0.36 * (1 - norm(a.econ, 7.0, 10.2)) + 0.3 * (1 - norm(a.bsr, 14, 30)) + 0.2 * norm(a.dot, 30, 46) + 0.14 * norm(a.matches, 5, 120));
}
export function impactScore(p) {
  const bat = battingScore(p.batting);
  const bowl = bowlingScore(p.bowlingStats);
  let s;
  if (p.primaryRole === 'Bowler') s = bowl;
  else if (p.primaryRole === 'All-Rounder') s = Math.max(bat, bowl) * 0.72 + Math.min(bat, bowl) * 0.45;
  else s = bat;
  // no real data found: discount made-up sample numbers so they never outrank proven players
  if (p.statsSource === 'estimated') s *= 0.85;
  // age curve: peak 25-31, gentle decline after 33, youth upside before 23
  if (p.age >= 34) s -= (p.age - 33) * 1.6;
  if (p.age <= 23) s += (24 - p.age) * 0.8;
  return clamp(Math.round(s), 0, 100);
}

// ---------- Hidden gem ----------
export function isHiddenGem(p) {
  if (p.nationality !== 'Indian' || p.capped) return false;
  if (p.basePriceLakh < 30 || p.basePriceLakh > 50) return false;
  const ab = p.primaryRole !== 'Bowler' ? adjBatting(p.batting) : null;
  const aw = adjBowling(p.bowlingStats);
  const hotBat = ab && ab.sr >= 140;
  const tightBowl = aw && aw.econ <= 8.2;
  return (hotBat || tightBowl) && p.age <= 28;
}

// ---------- Scarcity ----------
/**
 * Scarcity of a slot key = league-wide demand / supply of quality options.
 * Demand is approximated as open slots spread across slot keys by typical T20 squad mix.
 */
const SQUAD_MIX = {
  'BAT-Top Order': 0.13, 'BAT-Middle Order': 0.11, 'BAT-Finisher': 0.09, WK: 0.08,
  'AR-Pace': 0.12, 'AR-Spin': 0.1, 'BOWL-NewBallPace': 0.13, 'BOWL-DeathPace': 0.11,
  'BOWL-WristSpin': 0.07, 'BOWL-FingerSpin': 0.06,
};
export function computeScarcity(pool, teams) {
  const totalSlots = teams.reduce((s, t) => s + t.slotsLeft, 0);
  const supply = {};
  for (const p of pool) {
    const k = slotKey(p);
    const q = impactScore(p) >= 55 ? 1 : 0.35; // quality-weighted supply
    supply[k] = (supply[k] || 0) + q;
  }
  const out = {};
  for (const k of Object.keys(SQUAD_MIX)) {
    const demand = totalSlots * SQUAD_MIX[k];
    const ratio = demand / Math.max(supply[k] || 0.5, 0.5);
    // ratio ~0.5 (plenty) -> ~0.98x ; ratio ~2+ (scarce) -> up to 1.35x
    out[k] = { demand: +demand.toFixed(1), supply: +(supply[k] || 0).toFixed(1), multiplier: +clamp(0.85 + ratio * 0.25, 0.85, 1.35).toFixed(2) };
  }
  return out;
}

// ---------- Team analysis ----------
export function teamProfile(team, cart = []) {
  const roster = [...team.retained, ...cart.map((c) => ({ name: c.player.name, role: c.player.primaryRole, overseas: c.player.nationality === 'Overseas', bowling: bowlingLabel(c.player) }))];
  const c = (fn) => roster.filter(fn).length;
  return {
    size: roster.length,
    wk: c((r) => r.role === 'Wicketkeeper-Batter'),
    batters: c((r) => r.role === 'Batter' || r.role === 'Wicketkeeper-Batter'),
    allRounders: c((r) => r.role === 'All-Rounder'),
    pace: c((r) => r.bowling?.startsWith('Pace')),
    leftPace: c((r) => r.bowling === 'Pace (Left-arm)'),
    wrist: c((r) => r.bowling === 'Wrist-spin'),
    finger: c((r) => r.bowling === 'Finger-spin (Off-break)' || r.bowling === 'Left-arm orthodox'),
    spin: c((r) => r.bowling && !r.bowling.startsWith('Pace')),
    overseas: c((r) => r.overseas),
  };
}
function bowlingLabel(p) {
  const b = p.bowling;
  if (!b || p.primaryRole === 'Batter' || p.primaryRole === 'Wicketkeeper-Batter') return null;
  if (b.type === 'Pace') return `Pace (${b.arm})`;
  if (b.spinType === 'Wrist-spin') return 'Wrist-spin';
  return b.variety === 'Left-arm orthodox' ? 'Left-arm orthodox' : 'Finger-spin (Off-break)';
}

/** Team-need multiplier (0.85 – 1.25) and the one-line fit rationale. */
export function teamFit(p, team, cart = []) {
  const tp = teamProfile(team, cart);
  const b = p.bowling;
  const short = team.id;
  let need = 1;
  let why = '';
  const role = p.primaryRole;
  if (role === 'Wicketkeeper-Batter') {
    if (tp.wk <= 2) { need = 1.2; why = `${short} carry only ${tp.wk} keeper option${tp.wk === 1 ? '' : 's'}; ${p.name.split(' ').pop()} adds gloves plus ${p.battingOrder?.toLowerCase() || 'batting'} cover.`; }
    else { need = 0.9; why = `${short} already have ${tp.wk} keepers, so this is a pure ${p.battingOrder?.toLowerCase() || 'batting'} buy, not a gloves need.`; }
  } else if (role === 'Batter') {
    const ord = p.battingOrder;
    if (ord === 'Finisher') { need = tp.batters < 8 ? 1.15 : 1.0; why = `Adds a ${p.battingHand.toLowerCase()}-handed death-overs hitter (${p.batting?.deathSR ? `death SR ${p.batting.deathSR}` : (p.batting?.strikeRate != null ? `SR ${p.batting.strikeRate}` : 'no T20 data yet')}) to finish behind ${short}'s retained top order.`; }
    else if (ord === 'Top Order') { need = tp.batters < 7 ? 1.15 : 0.95; why = `Powerplay option (${p.batting?.powerplaySR ? `PP SR ${p.batting.powerplaySR}` : (p.batting?.strikeRate != null ? `SR ${p.batting.strikeRate}` : 'no T20 data yet')}) that gives ${short} ${tp.batters < 7 ? 'much-needed opening depth' : 'an injury/rotation back-up up top'}.`; }
    else { need = tp.batters < 7 ? 1.1 : 0.95; why = `Middle-order anchor (${p.batting?.average ? `avg ${p.batting.average}` : (p.batting?.strikeRate != null ? `SR ${p.batting.strikeRate}` : 'no T20 data yet')}) to stabilise ${short} through overs 7-15${p.battingHand === 'Left' ? ' and break up right-handed match-ups' : ''}.`; }
  } else if (b?.type === 'Pace') {
    if (b.arm === 'Left-arm' && tp.leftPace <= 1) { need = 1.22; why = `${short} have ${tp.leftPace} left-arm seamer${tp.leftPace === 1 ? '' : 's'} retained; ${p.name.split(' ').pop()} brings left-arm angle in the ${b.phase.toLowerCase()}.`; }
    else if (b.phase === 'Death') { need = tp.pace <= 5 ? 1.18 : 1.05; why = `Specialist death bowler (${p.bowlingStats?.economy != null ? `econ ${p.bowlingStats.economy}` : 'no T20 data yet'}) to close out overs 16-20 for a ${tp.pace}-seamer ${short} attack.`; }
    else if (tp.pace <= 4) { need = 1.15; why = `${short} are thin on pace (${tp.pace} retained); adds a ${b.phase.toLowerCase()} seamer (${p.bowlingStats?.economy != null ? `econ ${p.bowlingStats.economy}` : 'no T20 data yet'}).`; }
    else { need = 0.95; why = `Rotation seamer behind ${short}'s ${tp.pace} retained quicks; ${b.phase.toLowerCase()} control (${p.bowlingStats?.economy != null ? `econ ${p.bowlingStats.economy}` : 'no T20 data yet'}).`; }
    if (role === 'All-Rounder') { need += 0.05; why = why.replace(/\.$/, '') + ', with lower-order runs.'; }
  } else if (b?.type === 'Spin') {
    if (b.spinType === 'Wrist-spin' && tp.wrist === 0) { need = 1.25; why = `${short} have no wrist-spinner retained; ${b.variety.toLowerCase()} adds a middle-overs wicket-taker.`; }
    else if (tp.spin <= 2) { need = 1.15; why = `Only ${tp.spin} spin option${tp.spin === 1 ? '' : 's'} retained; ${b.variety.toLowerCase()} gives ${short} control in overs 7-15.`; }
    else { need = 0.92; why = `Depth for ${short}'s ${tp.spin}-strong spin unit; ${b.variety.toLowerCase()} variety (${p.bowlingStats?.economy != null ? `econ ${p.bowlingStats.economy}` : 'no T20 data yet'}).`; }
    if (role === 'All-Rounder') { need += 0.05; why = why.replace(/\.$/, '') + ' and a genuine batting option.'; }
  } else {
    why = `Balances ${short}'s XI as a ${role.toLowerCase()}.`;
  }
  if (p.nationality === 'Overseas') {
    const ovsLeft = team.overseasSlotsLeft - cart.filter((c) => c.player.nationality === 'Overseas').length;
    if (ovsLeft <= 1) need -= 0.08; // a precious overseas slot must be worth it
  }
  return { need: +clamp(need, 0.8, 1.3).toFixed(2), rationale: why };
}

// ---------- Purse guard ----------
export function teamState(team, cart = []) {
  const spent = cart.reduce((s, c) => s + c.bidL, 0);
  const purseL = crToL(team.remainingPurseCr) - spent;
  const slotsLeft = team.slotsLeft - cart.length;
  const ovsLeft = team.overseasSlotsLeft - cart.filter((c) => c.player.nationality === 'Overseas').length;
  // Must reserve ₹30L for every other open slot so the squad can still be completed.
  const maxSingleBidL = slotsLeft > 0 ? Math.max(0, purseL - (slotsLeft - 1) * MIN_BASE_L) : 0;
  const perSlotL = slotsLeft > 0 ? purseL / slotsLeft : 0;
  return { spentL: spent, purseL, slotsLeft, ovsLeft, maxSingleBidL, perSlotL };
}

// ---------- Valuation ----------
/**
 * Smart Bid Range.
 *  fair = base + market premium(impact^2) × scarcity × team need
 *  max  = min(fair × 1.15, purse-guard cap, per-slot stretch cap, user budget cap)
 *  min  = max(base, fair × 0.7)
 */
export function valuePlayer(p, team, ctx) {
  const { scarcity, cart = [], budgetCapL = null, venues = null, venueWeight = 0.5 } = ctx;
  const st = teamState(team, cart);
  const imp = impactScore(p);
  const key = slotKey(p);
  const sc = scarcity[key]?.multiplier ?? 1;
  const fit = teamFit(p, team, cart);
  const vf = venueFit(p, venues?.[team.id]);
  const vfac = 1 + (vf.factor - 1) * venueWeight;
  const overseasPremium = p.nationality === 'Overseas' ? 1.05 : p.capped ? 1.12 : 0.5;
  // Market ceiling ~₹16 Cr for an elite (100) profile in a mini auction
  const premium = Math.pow(imp / 100, 2.4) * 1600 * overseasPremium;
  const fairL = p.basePriceLakh + premium * sc * fit.need * vfac;

  // A team can stretch above its average per-slot budget on one priority buy; teams with
  // few slots/thin purses get less stretch so they can still complete the squad sensibly.
  const stretchL = Math.max(MIN_BASE_L, st.perSlotL * (1 + 1.5 * Math.min(1, st.slotsLeft / 6)));
  const caps = [fairL * 1.15, st.maxSingleBidL, stretchL];
  if (budgetCapL) caps.push(budgetCapL);
  let maxL = Math.min(...caps);
  let minL = Math.max(p.basePriceLakh, Math.min(fairL * 0.7, maxL * 0.75));
  const affordable = maxL >= p.basePriceLakh;
  if (minL > maxL) minL = Math.max(p.basePriceLakh, maxL);
  maxL = Math.max(maxL, p.basePriceLakh);
  const roundL = (l) => (l < 100 ? Math.round(l / 5) * 5 : Math.round(l / 25) * 25);
  minL = roundL(minL);
  maxL = roundL(maxL);
  if (minL > maxL) minL = maxL;
  const expectedL = roundL((minL + maxL) / 2);

  const gem = isHiddenGem(p);
  let badge = 'Smart Value';
  if (gem) badge = 'Uncapped Bargain';
  else if (imp >= 68 || (p.basePriceLakh >= 200 && imp >= 62)) badge = 'Marquee';

  return {
    player: p,
    impact: imp,
    slotKey: key,
    scarcity: sc,
    need: fit.need,
    rationale: fit.rationale,
    venueFactor: +vfac.toFixed(3),
    venueNote: vf.note,
    fairL: Math.round(fairL),
    minL,
    maxL,
    expectedL,
    pctOfPurse: st.purseL > 0 ? (maxL / st.purseL) * 100 : 0,
    affordable,
    hiddenGem: gem,
    badge,
    // ranking score: impact × fit × scarcity, nudged by value-for-money
    score: imp * fit.need * vfac * (0.85 + sc * 0.15) + (gem ? 6 : 0) - (maxL / Math.max(st.purseL, 1)) * (10 + 30 * (1 - Math.min(1, st.perSlotL / 500))),
  };
}

// ---------- Filtering ----------
export const ROLES = ['Batter', 'Bowler', 'All-Rounder', 'Wicketkeeper-Batter'];
export const BAT_ORDERS = ['Top Order', 'Middle Order', 'Finisher'];

/**
 * filter = { role, battingOrder, bowlType('Pace'|'Spin'), arm, phase, spinType, variety,
 *            nationality('Indian'|'Overseas'), capped('Capped'|'Uncapped'), bargainsOnly, budgetCapL }
 */
export function matchesFilter(p, f) {
  if (f.role && p.primaryRole !== f.role) return false;
  if (f.battingOrder && p.battingOrder !== f.battingOrder) return false;
  const b = p.bowling;
  const bowlsRole = p.primaryRole === 'Bowler' || p.primaryRole === 'All-Rounder';
  if (f.bowlType && (!b || !bowlsRole || b.type !== f.bowlType)) return false;
  if (f.arm && (!b || b.arm !== f.arm)) return false;
  if (f.phase && (!b || b.phase !== f.phase)) return false;
  if (f.spinType && (!b || b.spinType !== f.spinType)) return false;
  if (f.variety && (!b || b.variety !== f.variety)) return false;
  if (f.nationality && p.nationality !== f.nationality) return false;
  if (f.capped === 'Capped' && !p.capped) return false;
  if (f.capped === 'Uncapped' && p.capped) return false;
  if (f.bargainsOnly && !(p.nationality === 'Indian' && !p.capped && p.basePriceLakh <= 50)) return false;
  if (f.budgetCapL && p.basePriceLakh > f.budgetCapL) return false;
  return true;
}

/** Every player retained/traded by ANY franchise is excluded, by normalised name. */
export function buildExclusionSet(teams) {
  const s = new Set();
  for (const t of teams) for (const r of t.retained) s.add(normName(r.name));
  return s;
}
export const normName = (n) => n.toLowerCase().replace(/[^a-z]/g, '');

export function eligiblePool(pool, teams, cart) {
  const excl = buildExclusionSet(teams);
  const inCart = new Set(cart.map((c) => c.player.id));
  return pool.filter((p) => !excl.has(normName(p.name)) && !inCart.has(p.id));
}

export function rankForFilter(pool, team, ctx, filter, limit = 10) {
  const st = teamState(team, ctx.cart);
  return pool
    .filter((p) => matchesFilter(p, filter))
    .filter((p) => p.nationality !== 'Overseas' || st.ovsLeft > 0)
    .map((p) => valuePlayer(p, team, { ...ctx, budgetCapL: filter.budgetCapL }))
    .filter((v) => v.affordable)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// ---------- Mode B: Multi-role scenario builder ----------
const STRATEGIES = {
  Balanced: {
    blurb: 'Best overall impact per rupee while keeping a healthy reserve.',
    pick: (v) => v.impact * v.need - v.expectedL / 40,
  },
  'Star-Heavy': {
    blurb: 'Maximises raw impact: go big on proven match-winners.',
    pick: (v) => v.impact * 1.4 * v.need,
    price: (v) => v.maxL,
  },
  'Moneyball/Youth': {
    blurb: 'Under-priced, young and uncapped profiles: impact per crore.',
    pick: (v) => (v.impact / Math.max(v.expectedL, 30)) * 100 - (v.impact < 45 ? 25 : 0) + (v.player.age <= 25 ? 12 : 0) + (v.hiddenGem ? 15 : 0) + (!v.player.capped ? 6 : 0),
    price: (v) => v.minL,
  },
};

export function buildScenarios(pool, team, ctx, requirements) {
  const st = teamState(team, ctx.cart);
  if (!requirements.length) return [];
  const reqOverseasCount = (combo) => combo.filter((v) => v.player.nationality === 'Overseas').length;
  // Money that must stay back for slots NOT covered by this scenario
  const reserveL = Math.max(0, st.slotsLeft - requirements.length) * MIN_BASE_L;
  const budgetL = st.purseL - reserveL;

  return Object.entries(STRATEGIES).map(([name, strat]) => {
    const priceOf = strat.price || ((v) => v.expectedL);
    const candidates = requirements.map((req) =>
      pool
        .filter((p) => matchesFilter(p, req))
        .map((p) => valuePlayer(p, team, ctx))
        .filter((v) => v.affordable),
    ).map((vals) => {
      // top 8 for this strategy + the 4 cheapest, so a feasible combo always exists when one can
      const top = [...vals].sort((a, b) => strat.pick(b) - strat.pick(a)).slice(0, 8);
      const cheap = [...vals].sort((a, b) => priceOf(a) - priceOf(b)).slice(0, 4);
      return [...new Map([...top, ...cheap].map((v) => [v.player.id, v])).values()];
    });
    let best = null;
    const walk = (i, chosen, spent, val) => {
      if (spent > budgetL) return;
      if (i === candidates.length) {
        if (reqOverseasCount(chosen) > st.ovsLeft) return;
        if (!best || val > best.val) best = { combo: [...chosen], spent, val };
        return;
      }
      for (const v of candidates[i]) {
        if (chosen.some((c) => c.player.id === v.player.id)) continue;
        const price = Math.min(priceOf(v), v.maxL);
        chosen.push({ ...v, bidL: price });
        walk(i + 1, chosen, spent + price, val + strat.pick(v));
        chosen.pop();
      }
    };
    if (requirements.length > st.slotsLeft) {
      return { name, blurb: strat.blurb, error: `Only ${st.slotsLeft} squad slot(s) left.` };
    }
    walk(0, [], 0, 0);
    if (!best) return { name, blurb: strat.blurb, error: 'No combination fits the purse, overseas limit and slot reserve.' };
    return {
      name,
      blurb: strat.blurb,
      picks: best.combo,
      totalL: best.spent,
      leftL: st.purseL - best.spent,
      reserveL,
      avgImpact: Math.round(best.combo.reduce((s, v) => s + v.impact, 0) / best.combo.length),
    };
  });
}

// ---------- Cart validation ----------
export function canAdd(team, cart, player, bidL) {
  const st = teamState(team, cart);
  if (st.slotsLeft <= 0) return 'No squad slots left (max 25).';
  if (player.nationality === 'Overseas' && st.ovsLeft <= 0) return 'No overseas slots left (max 8).';
  if (bidL < player.basePriceLakh) return `Bid is below base price (${fmtL(player.basePriceLakh)}).`;
  if (bidL > st.maxSingleBidL) return `Bid would leave too little to fill the other ${st.slotsLeft - 1} slot(s) at ₹30 L each (max ${fmtL(st.maxSingleBidL)}).`;
  return null;
}

// ---------- Venue fit ----------
/**
 * How well a player suits a team's home ground (0.88 – 1.15). Uses the venue's real IPL scoring rate
 * (Cricsheet 2023-26) plus an editorial pace/spin/size tag. valuePlayer blends it in by ctx.venueWeight (0 – 1).
 */
export function venueFit(p, venue) {
  if (!venue) return { factor: 1, note: '' };
  let f = 1;
  const notes = [];
  const b = p.bowling;
  const ground = venue.name.split(',')[0];
  if (b && (p.primaryRole === 'Bowler' || p.primaryRole === 'All-Rounder')) {
    const kind = b.type === 'Spin' ? 'spin' : 'pace';
    if (venue.assist === kind) { f += 0.07; notes.push(`${kind} suits ${ground} (${venue.note})`); }
    else if (venue.assist !== 'neutral') { f -= 0.04; notes.push(`${ground} favours ${venue.assist}, not ${kind}`); }
    const a = adjBowling(p.bowlingStats);
    if (venue.rpo >= 9.7 && a && p.bowlingStats?.balls > 0 && a.econ <= 8.4) { f += 0.04; notes.push(`economy holds up at a ${venue.rpo} RPO ground`); }
  }
  if (p.primaryRole !== 'Bowler' && p.batting?.balls > 0) {
    const ab = adjBatting(p.batting);
    const power = ab.bnd >= 17 || ab.sr >= 145;
    if (power && venue.size === 'small') { f += 0.06; notes.push('power hitter on a small ground'); }
    else if (power && venue.size === 'medium') f += 0.03;
    if (venue.rpo <= 8.9 && ab.avg >= 27) { f += 0.04; notes.push(`anchor for a slow ${venue.rpo} RPO deck`); }
    if (venue.size === 'large' && ab.bnd < 13) { f -= 0.03; notes.push('few boundaries for a big ground'); }
  }
  return { factor: +clamp(f, 0.88, 1.15).toFixed(3), note: notes.join('; ') };
}

// ---------- Backup chains ----------
/** Ranked fallback options if the target goes elsewhere: same slot type, affordable, most similar first. */
export function backupChain(target, pool, team, ctx, n = 4) {
  const st = teamState(team, ctx.cart);
  const key = slotKey(target);
  return pool
    .filter((p) => p.id !== target.id && slotKey(p) === key && (p.nationality !== 'Overseas' || st.ovsLeft > 0))
    .map((p) => valuePlayer(p, team, ctx))
    .filter((v) => v.affordable)
    .map((v) => {
      const q = v.player;
      let sim = v.score;
      if (q.bowling && target.bowling && q.bowling.arm === target.bowling.arm) sim += 3;
      if (q.bowling && target.bowling && q.bowling.variety && q.bowling.variety === target.bowling.variety) sim += 3;
      if (q.battingHand === target.battingHand) sim += 1;
      if (q.nationality === target.nationality) sim += 2;
      return { ...v, sim };
    })
    .sort((a, b) => b.sim - a.sim)
    .slice(0, n);
}

// ---------- Rival bidders ----------
/** For one player: every franchise's live bid ceiling and whether it looks like a real bidder. */
export function rivalBids(p, teams, ctx) {
  return teams
    .map((t) => {
      const st = teamState(t, []);
      const blocked = st.slotsLeft <= 0 ? 'squad full' : p.nationality === 'Overseas' && st.ovsLeft <= 0 ? 'no overseas slot' : st.maxSingleBidL < p.basePriceLakh ? 'cannot afford base' : null;
      const v = valuePlayer(p, t, { ...ctx, cart: [] });
      const likely = !blocked && v.need >= 1.05 && v.affordable;
      return { team: t, st, ceilingL: blocked ? 0 : v.maxL, need: v.need, venueFactor: v.venueFactor, blocked, likely, rationale: v.rationale };
    })
    .sort((a, b) => (b.likely - a.likely) || b.ceilingL * b.need - a.ceilingL * a.need);
}
