// Model vs. actual auction backtest.
// Re-runs the pre-auction valuation (engine.js) on the pre-auction state of every team, then compares the
// model's numbers with the final hammer prices. Pure functions: used by scripts/evaluate_model.mjs and the tests.
import { computeScarcity, eligiblePool, impactScore, teamState, valuePlayer } from './engine.js';

/** Average ranks (1-based), ties share the mean of their positions. */
export function rank(values) {
  const idx = values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const out = new Array(values.length);
  for (let i = 0; i < idx.length; ) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const r = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) out[idx[k][1]] = r;
    i = j + 1;
  }
  return out;
}

function pearson(x, y) {
  const n = x.length;
  const mx = x.reduce((a, b) => a + b, 0) / n;
  const my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}

/** Spearman rank correlation (Pearson on tie-averaged ranks). */
export const spearman = (x, y) => pearson(rank(x), rank(y));

/** Probability that a random sold player scores higher than a random unsold one (ROC AUC, ties = 0.5). */
export function auc(pos, neg) {
  if (!pos.length || !neg.length) return null;
  let w = 0;
  for (const a of pos) for (const b of neg) w += a > b ? 1 : a === b ? 0.5 : 0;
  return w / (pos.length * neg.length);
}

const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r2 = (v) => (v == null ? null : Math.round(v * 100) / 100);
const r3 = (v) => (v == null ? null : Math.round(v * 1000) / 1000);
const cr = (l) => r2(l / 100);

/** Teams that could legally bid at the base price before the auction started. */
function canBid(p, team) {
  const st = teamState(team, []);
  if (st.slotsLeft <= 0) return false;
  if (p.nationality === 'Overseas' && st.ovsLeft <= 0) return false;
  return st.maxSingleBidL >= p.basePriceLakh;
}

/**
 * teams: pre-auction teams (teams_2027.json), pool: auction pool players (withdrawn removed),
 * results: { sales:[{playerId, teamId, priceL}], unsold:[{playerId}] }.
 * Returns { summary, players } where players has one row per called lot.
 */
export function runBacktest({ teams, pool, results, venues = null, venueWeight = 0.5, deltaThreshold = 0.25 }) {
  const byId = Object.fromEntries(pool.map((p) => [p.id, p]));
  const eligible = eligiblePool(pool, teams, []);
  const scarcity = computeScarcity(eligible, teams);
  const ctx = { scarcity, cart: [], venues, venueWeight };

  const evaluate = (p) => {
    const vals = teams.filter((t) => canBid(p, t)).map((t) => ({ teamId: t.id, v: valuePlayer(p, t, ctx) }));
    // Market value = the keenest legal bidder's fair value (the price is set by the team that values him most).
    const top = vals.reduce((b, x) => (!b || x.v.fairL > b.v.fairL ? x : b), null);
    return { vals, marketFairL: top ? top.v.fairL : p.basePriceLakh, marketTeam: top?.teamId ?? null };
  };

  const rows = [];
  for (const s of results.sales) {
    const p = byId[s.playerId];
    if (!p) continue;
    const { vals, marketFairL, marketTeam } = evaluate(p);
    const buyer = teams.find((t) => t.id === s.teamId);
    const bv = valuePlayer(p, buyer, ctx); // buyer's own pre-auction view of the player
    const deltaL = s.priceL - bv.fairL;
    const ratio = s.priceL / Math.max(bv.fairL, 1);
    rows.push({
      playerId: p.id, name: p.name, teamId: s.teamId, sold: true,
      impact: impactScore(p), basePriceL: p.basePriceLakh, priceL: s.priceL,
      fairL: bv.fairL, minL: bv.minL, maxL: bv.maxL, marketFairL, marketTeam,
      inRange: s.priceL >= bv.minL && s.priceL <= bv.maxL,
      deltaL, ratio: r2(ratio),
      verdict: ratio <= 1 - deltaThreshold ? 'steal' : ratio >= 1 + deltaThreshold ? 'overpay' : 'fair',
      bidders: vals.length,
    });
  }
  for (const u of results.unsold) {
    const p = byId[u.playerId];
    if (!p) continue;
    const { vals, marketFairL, marketTeam } = evaluate(p);
    rows.push({ playerId: p.id, name: p.name, teamId: null, sold: false, impact: impactScore(p), basePriceL: p.basePriceLakh, priceL: 0, marketFairL, marketTeam, bidders: vals.length });
  }

  const sold = rows.filter((r) => r.sold);
  const unsold = rows.filter((r) => !r.sold);
  const price = sold.map((r) => r.priceL);
  const absErr = sold.map((r) => Math.abs(r.priceL - r.fairL));
  const midErr = sold.map((r) => Math.abs(r.priceL - (r.minL + r.maxL) / 2));
  const below = sold.filter((r) => r.priceL < r.minL).length;
  const above = sold.filter((r) => r.priceL > r.maxL).length;
  const byDelta = [...sold].sort((a, b) => a.deltaL - b.deltaL);
  const brief = (r) => ({ playerId: r.playerId, name: r.name, teamId: r.teamId, priceCr: cr(r.priceL), fairCr: cr(r.fairL), deltaCr: cr(r.deltaL), ratio: r.ratio, impact: r.impact });
  const group = (rs) => ({ n: rs.length, avgImpact: r2(mean(rs.map((r) => r.impact))), avgMarketFairCr: cr(mean(rs.map((r) => r.marketFairL))), medianMarketFairCr: cr(median(rs.map((r) => r.marketFairL))), avgBaseCr: cr(mean(rs.map((r) => r.basePriceL))) });

  const summary = {
    lots: rows.length,
    sold: sold.length,
    unsold: unsold.length,
    spentCr: cr(price.reduce((a, b) => a + b, 0)),
    correlation: {
      fairVsPrice: r3(spearman(sold.map((r) => r.fairL), price)),
      marketFairVsPrice: r3(spearman(sold.map((r) => r.marketFairL), price)),
      impactVsPrice: r3(spearman(sold.map((r) => r.impact), price)),
      basePriceVsPrice: r3(spearman(sold.map((r) => r.basePriceL), price)),
    },
    bidRange: {
      hits: sold.filter((r) => r.inRange).length,
      hitRate: r3(sold.filter((r) => r.inRange).length / sold.length),
      belowMin: below,
      aboveMax: above,
    },
    error: {
      maeCr: cr(mean(absErr)),
      medianAbsErrorCr: cr(median(absErr)),
      midpointMaeCr: cr(mean(midErr)),
      medianPriceCr: cr(median(price)),
    },
    verdicts: {
      threshold: deltaThreshold,
      steals: sold.filter((r) => r.verdict === 'steal').length,
      fair: sold.filter((r) => r.verdict === 'fair').length,
      overpays: sold.filter((r) => r.verdict === 'overpay').length,
    },
    valueSteals: byDelta.slice(0, 5).map(brief),
    overpays: byDelta.slice(-5).reverse().map(brief),
    separation: {
      soldGroup: group(sold),
      unsoldGroup: group(unsold),
      impactAuc: r3(auc(sold.map((r) => r.impact), unsold.map((r) => r.impact))),
      marketFairAuc: r3(auc(sold.map((r) => r.marketFairL), unsold.map((r) => r.marketFairL))),
    },
  };
  return { summary, players: rows };
}
