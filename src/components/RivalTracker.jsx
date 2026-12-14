import { Wallet } from 'lucide-react';
import { fmtL, teamState, crToL } from '../lib/engine';

/** Every franchise's live purse, slots and biggest possible single bid. */
export default function RivalTracker({ teams, currentId }) {
  const rows = teams.map((t) => ({ t, st: teamState(t, []) })).sort((a, b) => b.st.maxSingleBidL - a.st.maxSingleBidL);
  return (
    <section className="panel p-4">
      <h2 className="flex items-center gap-2 text-sm font-bold text-white">
        <Wallet size={16} className="text-pitch" /> Rival purse tracker
      </h2>
      <p className="mt-1 text-[11px] text-slate-500">Live after every logged sale. Max bid keeps ₹30 L back for each other open slot.</p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wider text-slate-500">
              <th className="py-1 pr-2">Team</th>
              <th className="py-1 pr-2 text-right">Purse</th>
              <th className="hidden py-1 pr-2 text-right sm:table-cell">Spent</th>
              <th className="py-1 pr-2 text-right">Slots</th>
              <th className="py-1 pr-2 text-right">OS</th>
              <th className="py-1 text-right">Max bid</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ t, st }) => {
              const startL = crToL(t.startPurseCr ?? t.remainingPurseCr);
              return (
                <tr key={t.id} className={`border-t border-ink-700 ${t.id === currentId ? 'bg-pitch/5' : ''}`}>
                  <td className="py-1.5 pr-2">
                    <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: t.color }} />
                    <span className={t.id === currentId ? 'font-bold text-pitch' : 'text-slate-200'}>{t.id}</span>
                    {t.bought?.length ? <span className="ml-1 text-slate-500">+{t.bought.length}</span> : null}
                  </td>
                  <td className="stat py-1.5 pr-2 text-right text-slate-100">{fmtL(st.purseL)}</td>
                  <td className="stat hidden py-1.5 pr-2 text-right text-slate-400 sm:table-cell">{fmtL(startL - st.purseL)}</td>
                  <td className={`stat py-1.5 pr-2 text-right ${st.slotsLeft === 0 ? 'text-flare' : 'text-slate-200'}`}>{st.slotsLeft}</td>
                  <td className={`stat py-1.5 pr-2 text-right ${st.ovsLeft === 0 ? 'text-flare' : 'text-slate-200'}`}>{st.ovsLeft}</td>
                  <td className="stat py-1.5 text-right font-bold text-pitch">{fmtL(st.maxSingleBidL)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
