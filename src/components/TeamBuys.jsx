import { Gavel } from 'lucide-react';
import { fmtL, teamState } from '../lib/engine';

/** Right column: the selected team's auction buys so far and what's left to spend. */
export default function TeamBuys({ team }) {
  const st = teamState(team, []);
  const bought = team.bought || [];
  const spentL = bought.reduce((a, b) => a + b.priceL, 0);
  return (
    <section className="panel p-4">
      <h2 className="flex items-center gap-2 text-sm font-bold text-white">
        <Gavel size={16} className="text-pitch" /> {team.id} buys today
      </h2>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-ink-850 p-2"><div className="label">Spent</div><div className="stat font-bold text-white">{fmtL(spentL)}</div></div>
        <div className="rounded-lg bg-ink-850 p-2"><div className="label">Left</div><div className="stat font-bold text-pitch">{fmtL(st.purseL)}</div></div>
        <div className="rounded-lg bg-ink-850 p-2"><div className="label">Slots</div><div className="stat font-bold text-white">{st.slotsLeft} · {st.ovsLeft} OS</div></div>
      </div>
      {bought.length ? (
        <ul className="mt-3 space-y-1 text-xs">
          {bought.map((b) => (
            <li key={b.id} className="flex items-start justify-between gap-2 rounded-md bg-ink-850 px-2 py-1.5">
              <span className="min-w-0 flex-1 break-words text-slate-100">{b.player.name}<span className="text-slate-500"> · {b.player.primaryRole}{b.player.nationality === 'Overseas' ? ' · OS' : ''}</span></span>
              <span className="stat shrink-0 font-bold text-white">{fmtL(b.priceL)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-slate-500">No buys yet. Players {team.id} win at the auction appear here.</p>
      )}
    </section>
  );
}
