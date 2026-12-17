// Live auction state: every lot that has been called, sold or unsold.
// Sales are applied on top of the pre-auction team data, so purses, slots, rosters and the eligible
// pool all move in real time and every other feature (rankings, scenarios, XI, rivals) follows.
import { crToL, normName } from './engine';

export const LIVE_KEY = 'ipl2027-live-auction-v1';

export function loadSales() {
  try {
    const s = JSON.parse(localStorage.getItem(LIVE_KEY) || '[]');
    return Array.isArray(s) ? s : [];
  } catch {
    return [];
  }
}
export function saveSales(sales) {
  try {
    localStorage.setItem(LIVE_KEY, JSON.stringify(sales));
  } catch {
    /* storage unavailable */
  }
}

/** sales: [{ id, playerId, teamId|null (null = unsold), priceL, at }] */
export function applySales(teams, sales, poolById) {
  // One outcome per player: a later entry (re-logged lot, correction, feed update) replaces an earlier one,
  // so a player logged twice is never counted twice against a purse.
  const latest = new Map();
  for (const s of sales) latest.set(s.playerId, s);
  const outcomes = [...latest.values()];
  return teams.map((t) => {
    const mine = outcomes.filter((s) => s.teamId === t.id && poolById[s.playerId]);
    if (!mine.length) return { ...t, bought: [] };
    const spentL = mine.reduce((a, s) => a + s.priceL, 0);
    const bought = mine.map((s) => ({ ...s, player: poolById[s.playerId] }));
    const ovs = bought.filter((b) => b.player.nationality === 'Overseas').length;
    return {
      ...t,
      startPurseCr: t.remainingPurseCr,
      remainingPurseCr: (crToL(t.remainingPurseCr) - spentL) / 100,
      slotsLeft: t.slotsLeft - bought.length,
      overseasSlotsLeft: t.overseasSlotsLeft - ovs,
      squadSize: t.squadSize + bought.length,
      overseasInSquad: t.overseasInSquad + ovs,
      bought,
      retained: [
        ...t.retained,
        ...bought.map((b) => ({ name: b.player.name, role: b.player.primaryRole, overseas: b.player.nationality === 'Overseas', bowling: rosterBowling(b.player), boughtL: b.priceL, playerId: b.player.id })),
      ],
    };
  });
}

export function rosterBowling(p) {
  const b = p.bowling;
  if (!b || p.primaryRole === 'Batter' || p.primaryRole === 'Wicketkeeper-Batter') return null;
  if (b.type === 'Pace') return `Pace (${b.arm})`;
  if (b.spinType === 'Wrist-spin') return 'Wrist-spin';
  return b.variety === 'Left-arm orthodox' ? 'Left-arm orthodox' : 'Finger-spin (Off-break)';
}

export const soldIds = (sales) => new Set(sales.map((s) => s.playerId));
export const isRetainedName = (teams, name) => teams.some((t) => t.retained.some((r) => normName(r.name) === normName(name)));

/** The keenest rivals for a player, excluding the team being planned for. */
export const rivalSummary = (rows, currentId, n = 3) => rows.filter((r) => r.team.id !== currentId && r.likely).slice(0, n);
