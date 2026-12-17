import { useMemo, useState } from 'react';
import { Search, BookUser } from 'lucide-react';
import { fmtL } from '../lib/engine';
import { toCsv } from '../lib/reports';
import ExportButtons from './ExportButtons';

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '');
const ROLES = ['Batter', 'Wicketkeeper-Batter', 'All-Rounder', 'Bowler'];
const HOW_LABEL = { bought: 'Auction', traded: 'Traded', retained: 'Retained' };
const ROLE_LABEL = { Batter: 'Batters', 'Wicketkeeper-Batter': 'Keepers', 'All-Rounder': 'All-rounders', Bowler: 'Bowlers' };

/** Every player in an IPL 2027 squad (retained, traded and bought at the auction), searchable and filterable. */
export function squadRows(teams, poolById) {
  const rows = [];
  for (const t of teams) {
    for (const r of t.retained) {
      const p = r.playerId ? poolById[r.playerId] : null;
      rows.push({
        key: `${t.id}:${r.name}`,
        name: r.name,
        teamId: t.id,
        teamName: t.name,
        color: t.color,
        role: r.role,
        overseas: !!r.overseas,
        bowling: r.bowling || null,
        aka: r.aka || null,
        how: r.boughtL != null ? 'bought' : r.acquired === 'traded' ? 'traded' : 'retained',
        priceL: r.boughtL ?? r.contractL ?? null,
        country: p?.country ?? null,
        age: p?.age ?? null,
        playerId: r.playerId ?? null,
      });
    }
  }
  return rows;
}

export default function PlayersDirectory({ rows, teams, query, setQuery, onOpen, onToast }) {
  const [teamF, setTeamF] = useState('');
  const [roleF, setRoleF] = useState('');
  const [howF, setHowF] = useState('');
  const [osF, setOsF] = useState('');
  const [sort, setSort] = useState('team');

  const list = useMemo(() => {
    const words = norm(query.trim()).split(/\s+/).filter(Boolean);
    const out = rows.filter((r) => {
      if (teamF && r.teamId !== teamF) return false;
      if (roleF && r.role !== roleF) return false;
      if (howF && r.how !== howF) return false;
      if (osF === 'os' && !r.overseas) return false;
      if (osF === 'ind' && r.overseas) return false;
      if (words.length) {
        const hay = norm(`${r.name} ${r.aka || ''} ${r.teamId} ${r.teamName} ${r.country || ''}`);
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    const order = Object.fromEntries(teams.map((t, i) => [t.id, i]));
    const roleOrder = Object.fromEntries(ROLES.map((r, i) => [r, i]));
    out.sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name)
        : sort === 'price' ? (b.priceL ?? -1) - (a.priceL ?? -1) || a.name.localeCompare(b.name)
          : order[a.teamId] - order[b.teamId] || (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9) || a.name.localeCompare(b.name));
    return out;
  }, [rows, teams, query, teamF, roleF, howF, osF, sort]);

  const overseas = rows.filter((r) => r.overseas).length;
  const bought = rows.filter((r) => r.how === 'bought').length;
  const traded = rows.filter((r) => r.how === 'traded').length;

  return (
    <section className="panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <BookUser size={16} className="text-pitch" /> Every IPL 2027 player
        </h2>
        <ExportButtons
          basename="ipl2027_all_squads"
          onToast={onToast}
          makeDoc={() => ({
            title: 'IPL 2027 squads',
            subtitle: `${rows.length} players | ${overseas} overseas | ${bought} bought at the auction | exported ${new Date().toLocaleString()}`,
            sections: teams.map((t) => ({
              heading: t.name,
              columns: [{ label: 'Player', width: 230 }, { label: 'Role', width: 270 }, { label: 'How', width: 110 }, { label: 'Price', width: 80 }, { label: 'OS', width: 40 }],
              rows: rows.filter((r) => r.teamId === t.id).map((r) => [r.name, r.role + (r.bowling ? ` | ${r.bowling}` : ''), HOW_LABEL[r.how], r.priceL != null ? fmtL(r.priceL) : '', r.overseas ? 'Yes' : '']),
            })),
          })}
          makeCsv={() => toCsv([['Player', 'Team', 'Role', 'Bowling', 'Overseas', 'Joined via', 'Price (L)'], ...rows.map((r) => [r.name, r.teamId, r.role, r.bowling || '', r.overseas ? 'Yes' : 'No', HOW_LABEL[r.how], r.priceL ?? ''])])}
        />
      </div>
      <p className="mt-1 text-[11px] text-slate-500">
        {rows.length} players across 10 squads · {overseas} overseas · {rows.length - bought - traded} retained · {traded} traded · {bought} bought at the auction. Prices are 2027 contract fees. Tap an auction buy for the full profile.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2 2xl:grid-cols-4">
        <label className="relative col-span-2 block 2xl:col-span-4">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input className="field !pl-9" placeholder="Search players…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search IPL 2027 players" />
        </label>
        <select className="field" aria-label="Team" value={teamF} onChange={(e) => setTeamF(e.target.value)}>
          <option value="">All teams</option>
          {teams.map((t) => <option key={t.id} value={t.id}>{t.id} · {t.name}</option>)}
        </select>
        <select className="field" aria-label="Role" value={roleF} onChange={(e) => setRoleF(e.target.value)}>
          <option value="">All roles</option>
          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
        <select className="field" aria-label="How they joined" value={howF} onChange={(e) => setHowF(e.target.value)}>
          <option value="">Any route</option>
          <option value="retained">Retained</option>
          <option value="traded">Traded in</option>
          <option value="bought">Bought at auction</option>
        </select>
        <select className="field" aria-label="Sort and nationality" value={`${osF}|${sort}`} onChange={(e) => { const [o, s] = e.target.value.split('|'); setOsF(o); setSort(s); }}>
          <option value="|team">By team</option>
          <option value="|name">A to Z</option>
          <option value="|price">Auction price</option>
          <option value="os|team">Overseas</option>
          <option value="ind|team">Indian</option>
        </select>
      </div>

      <div className="mt-2 text-[11px] text-slate-500">{list.length === rows.length ? `Showing all ${rows.length}` : `${list.length} of ${rows.length} match`}</div>
      {list.length ? (
        <ul className="mt-2 grid gap-1 text-xs xl:grid-cols-2">
          {list.map((r) => {
            const body = (
              <>
                <span className="min-w-0 flex-1 break-words">
                  <span className="font-semibold text-slate-100">{r.name}</span> {r.overseas && <span className="text-sky" title="Overseas">✈</span>}
                  {r.aka && <span className="text-slate-500"> ({r.aka})</span>}
                  <span className="block text-[11px] text-slate-500">{r.role}{r.bowling ? ` · ${r.bowling}` : ''}{r.country ? ` · ${r.country}` : ''}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="stat flex items-center justify-end gap-1.5 font-bold text-white"><span className="h-2.5 w-2.5 rounded-full" style={{ background: r.color }} />{r.teamId}</span>
                  <span className={`stat block text-[11px] ${r.how === 'bought' ? 'text-pitch' : r.how === 'traded' ? 'text-amber' : 'text-slate-500'}`}>{HOW_LABEL[r.how]}{r.priceL != null ? ` ${fmtL(r.priceL)}` : ''}</span>
                </span>
              </>
            );
            return (
              <li key={r.key}>
                {r.playerId ? (
                  <button className="flex w-full items-start justify-between gap-2 rounded-md bg-ink-850 px-2 py-1.5 text-left hover:bg-ink-800" onClick={() => onOpen(r.playerId)}>{body}</button>
                ) : (
                  <div className="flex items-start justify-between gap-2 rounded-md bg-ink-850 px-2 py-1.5">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-slate-500">No IPL 2027 player matches. Clear a filter or check the spelling.</p>
      )}
    </section>
  );
}
