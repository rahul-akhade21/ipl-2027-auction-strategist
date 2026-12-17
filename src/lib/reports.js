// Builds the export documents (PDF / PNG / CSV) for the squad plan and the live auction log.
import { fmtL, teamState } from './engine';
import { bestXI, depthChart } from './squad';

const srcLabel = { retained: 'Retained', bought: 'Bought', plan: 'Mock plan' };
const roleShort = (e) => (e.role === 'Wicketkeeper-Batter' ? 'WK-Bat' : e.role) + (e.bowling ? ` | ${e.bowling}` : '');

export function squadDoc(team, roster, cart, venue) {
  const { xi, impact, overseas, bowlOptions, gaps } = bestXI(roster);
  const depth = depthChart(roster);
  const st = teamState(team, cart);
  const uniqGaps = [...new Set(gaps.map((g) => g.text))];
  const sections = [
    {
      heading: 'Projected XI + Impact Player',
      note: `${overseas} overseas, ${bowlOptions} bowling options${uniqGaps.length ? ` | Gaps: ${uniqGaps.join(' ')}` : ' | No gaps'}`,
      columns: [{ label: '#', width: 30 }, { label: 'Player', width: 220 }, { label: 'Role', width: 260 }, { label: 'Source', width: 110 }, { label: 'Price', width: 80 }, { label: 'OS', width: 40 }],
      rows: [...xi, ...(impact ? [impact] : [])].map((e, i) => [i < xi.length ? String(i + 1) : 'IP', e.name, roleShort(e), srcLabel[e.source], e.priceL != null ? fmtL(e.priceL) : '', e.overseas ? 'Yes' : '']),
    },
    {
      heading: 'Depth chart',
      columns: [{ label: 'Group', width: 170 }, { label: 'Have / target', width: 90 }, { label: 'Players (best first)', width: 480 }],
      rows: depth.map((g) => [g.label, `${g.players.length} / ${g.target}${g.gap ? ' (gap)' : ''}`, g.players.map((p) => p.name).join(', ') || '-']),
    },
  ];
  if (cart.length) {
    sections.push({
      heading: 'Mock auction plan (shortlist)',
      note: `Committed ${fmtL(st.spentL)} | purse left after plan ${fmtL(st.purseL)} | slots left ${st.slotsLeft} | overseas left ${st.ovsLeft}`,
      columns: [{ label: 'Player', width: 220 }, { label: 'Role', width: 260 }, { label: 'Base', width: 90 }, { label: 'Planned bid', width: 100 }, { label: 'OS', width: 60 }],
      rows: cart.map((c) => [c.player.name, roleShort({ role: c.player.primaryRole, bowling: null }), fmtL(c.player.basePriceLakh), fmtL(c.bidL), c.player.nationality === 'Overseas' ? 'Yes' : '']),
    });
  }
  return {
    title: `${team.name} | IPL 2027 squad plan`,
    subtitle: `Purse left ${fmtL(Math.round(team.remainingPurseCr * 100))} | slots ${team.slotsLeft} | overseas slots ${team.overseasSlotsLeft}${venue ? ` | home: ${venue.name}` : ''} | exported ${new Date().toLocaleString()}`,
    sections,
  };
}

export function salesDoc(sales, poolById, teams, title = 'IPL 2027 auction log') {
  const byId = Object.fromEntries(teams.map((t) => [t.id, t]));
  return {
    title,
    subtitle: `${sales.filter((s) => s.teamId).length} sold, ${sales.filter((s) => !s.teamId).length} unsold | exported ${new Date().toLocaleString()}`,
    sections: [
      {
        heading: 'Lots',
        columns: [{ label: '#', width: 40 }, { label: 'Player', width: 220 }, { label: 'Role', width: 160 }, { label: 'Base', width: 90 }, { label: 'Result', width: 120 }, { label: 'Price', width: 90 }],
        rows: sales.map((s, i) => {
          const p = poolById[s.playerId];
          return [String(i + 1), p?.name ?? s.playerId, p?.primaryRole ?? '', p ? fmtL(p.basePriceLakh) : '', s.teamId ? byId[s.teamId]?.id ?? s.teamId : 'Unsold', s.teamId ? fmtL(s.priceL) : ''];
        }),
      },
      {
        heading: 'Purses after the auction',
        columns: [{ label: 'Team', width: 220 }, { label: 'Purse left', width: 120 }, { label: 'Slots left', width: 100 }, { label: 'Overseas left', width: 120 }, { label: 'Bought', width: 100 }],
        rows: teams.map((t) => [t.name, fmtL(Math.round(t.remainingPurseCr * 100)), String(t.slotsLeft), String(t.overseasSlotsLeft), String(t.bought?.length ?? 0)]),
      },
    ],
  };
}

export function toCsv(rows) {
  return new Blob([rows.map((r) => r.map((x) => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' });
}
