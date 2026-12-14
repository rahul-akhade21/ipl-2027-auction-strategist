// Projected Best XI, Impact Player and depth chart for a franchise.
// Retained players carry no stats in this app, so they are ranked in the order the franchise's retention list
// gives them (core players first) at a strong default level; auction buys and mock-cart picks use their impact score.
import { impactScore } from './engine';
import { rosterBowling } from './live';

const RETAINED_TOP = 74; // first-listed retained player
const RETAINED_STEP = 1.1; // each later name ranks a little lower

export function buildRoster(team, cart = []) {
  const out = [];
  let ri = 0;
  for (const r of team.retained) {
    const isBuy = r.boughtL != null;
    const player = null; // looked up from the pool in scoreRoster
    out.push({
      name: r.name, role: r.role, overseas: r.overseas, bowling: r.bowling,
      source: isBuy ? 'bought' : 'retained', priceL: r.boughtL ?? null, playerId: r.playerId ?? null,
      score: isBuy ? null : RETAINED_TOP - ri++ * RETAINED_STEP, player,
    });
  }
  for (const c of cart) {
    out.push({
      name: c.player.name, role: c.player.primaryRole, overseas: c.player.nationality === 'Overseas', bowling: rosterBowling(c.player),
      source: 'plan', priceL: c.bidL, playerId: c.player.id, score: null, player: c.player,
    });
  }
  return out;
}

/** Attach scores to auction buys / cart picks (needs the pool to look players up). */
export function scoreRoster(roster, poolById) {
  return roster.map((e) => {
    if (e.score != null) return e;
    const p = e.player || poolById[e.playerId];
    return { ...e, player: p, score: p ? impactScore(p) : 50 };
  });
}

const isWK = (e) => e.role === 'Wicketkeeper-Batter';
const isBat = (e) => e.role === 'Batter' || isWK(e);
const isAR = (e) => e.role === 'All-Rounder';
const isBowler = (e) => e.role === 'Bowler';
const isPace = (e) => !!e.bowling && e.bowling.startsWith('Pace');
const isSpin = (e) => !!e.bowling && !e.bowling.startsWith('Pace');
const bowlsInXI = (e) => (isBowler(e) || isAR(e)) && !!e.bowling;

export function bestXI(roster) {
  const sorted = [...roster].sort((a, b) => b.score - a.score);
  const xi = [];
  let ovs = 0;
  const take = (pred, n) => {
    for (const e of sorted) {
      if (n <= 0) break;
      if (xi.includes(e) || !pred(e)) continue;
      if (e.overseas && ovs >= 4) continue;
      xi.push(e);
      if (e.overseas) ovs++;
      n--;
    }
    return n;
  };
  const gaps = [];
  if (take(isWK, 1)) gaps.push({ key: 'wk', text: 'No wicketkeeper available for the XI.' });
  const batShort = take((e) => isBat(e), 4);
  take(isAR, 2);
  if (take((e) => isBowler(e) && isSpin(e), 1)) {
    if (!xi.some((e) => isAR(e) && isSpin(e))) gaps.push({ key: 'spin', text: 'No frontline spinner for the XI.' });
  }
  const paceShort = take((e) => isBowler(e) && isPace(e), 2);
  take(isBowler, 1);
  take(() => true, 11 - xi.length);
  if (batShort > 0) gaps.push({ key: 'bat', text: `Short of ${batShort} top-six batter${batShort === 1 ? '' : 's'}.` });
  if (paceShort > 0) gaps.push({ key: 'pace', text: 'Fewer than two frontline seamers.' });
  const bowlOptions = xi.filter(bowlsInXI).length;
  if (bowlOptions < 5) gaps.push({ key: 'bowl', text: `Only ${bowlOptions} bowling options in the XI (need 5+).` });
  if (xi.filter((e) => isBowlerOrAR(e) && isPace(e)).length < 3) gaps.push({ key: 'pace', text: 'Fewer than three seam options in the XI.' });
  if (xi.length < 11) gaps.push({ key: 'size', text: `Only ${xi.length} fit players for an XI.` });

  // Impact Player: best bench option, bowler if the XI is light on bowling, else a batter.
  const bench = sorted.filter((e) => !xi.includes(e) && (!e.overseas || ovs < 4));
  const wantBowler = bowlOptions < 6;
  const impact = bench.find((e) => (wantBowler ? bowlsInXI(e) : isBat(e))) || bench[0] || null;

  const order = (e) => (isWK(e) ? 1 : isBat(e) ? 0 : isAR(e) ? 2 : 3);
  xi.sort((a, b) => order(a) - order(b) || b.score - a.score);
  return { xi, impact, overseas: ovs, bowlOptions, gaps };
}
const isBowlerOrAR = (e) => isBowler(e) || isAR(e);

export const DEPTH_GROUPS = [
  { key: 'wk', label: 'Wicketkeepers', target: 2, pred: isWK, find: { role: 'Wicketkeeper-Batter' } },
  { key: 'bat', label: 'Specialist batters', target: 5, pred: (e) => e.role === 'Batter', find: { role: 'Batter' } },
  { key: 'arPace', label: 'Pace all-rounders', target: 2, pred: (e) => isAR(e) && isPace(e), find: { role: 'All-Rounder', bowlType: 'Pace' } },
  { key: 'arSpin', label: 'Spin all-rounders', target: 2, pred: (e) => isAR(e) && isSpin(e), find: { role: 'All-Rounder', bowlType: 'Spin' } },
  { key: 'pace', label: 'Seam bowlers', target: 5, pred: (e) => isBowler(e) && isPace(e), find: { role: 'Bowler', bowlType: 'Pace' } },
  { key: 'leftPace', label: '… of which left-arm', target: 1, pred: (e) => isBowlerOrAR(e) && e.bowling === 'Pace (Left-arm)', find: { bowlType: 'Pace', arm: 'Left-arm' } },
  { key: 'spin', label: 'Spinners', target: 3, pred: (e) => isBowler(e) && isSpin(e), find: { role: 'Bowler', bowlType: 'Spin' } },
  { key: 'wrist', label: '… of which wrist-spin', target: 1, pred: (e) => isBowlerOrAR(e) && e.bowling === 'Wrist-spin', find: { bowlType: 'Spin', spinType: 'Wrist-spin' } },
];

export function depthChart(roster) {
  const sorted = [...roster].sort((a, b) => b.score - a.score);
  return DEPTH_GROUPS.map((g) => {
    const players = sorted.filter(g.pred);
    return { ...g, players, gap: Math.max(0, g.target - players.length) };
  });
}
