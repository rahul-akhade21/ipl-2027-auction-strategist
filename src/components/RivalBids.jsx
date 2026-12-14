import { fmtL } from '../lib/engine';

/** Per-player table: which franchises can afford this player and how keen each is likely to be. */
export default function RivalBids({ rows, currentId, max = 10 }) {
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="text-left text-[10px] uppercase tracking-wider text-slate-500">
          <th className="py-1 pr-2">Team</th>
          <th className="py-1 pr-2">Status</th>
          <th className="py-1 pr-2 text-right">Need</th>
          <th className="hidden py-1 pr-2 text-right sm:table-cell">Venue</th>
          <th className="py-1 text-right">Ceiling</th>
        </tr>
      </thead>
      <tbody>
        {rows.slice(0, max).map((r) => (
          <tr key={r.team.id} className={`border-t border-ink-700 ${r.team.id === currentId ? 'bg-pitch/5' : ''}`} title={r.rationale}>
            <td className="py-1.5 pr-2">
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: r.team.color }} />
              <span className={r.team.id === currentId ? 'font-bold text-pitch' : 'text-slate-200'}>{r.team.id}</span>
            </td>
            <td className="py-1.5 pr-2">
              {r.blocked ? <span className="text-slate-500">Out: {r.blocked}</span> : r.likely ? <span className="font-semibold text-amber">Likely bidder</span> : <span className="text-slate-400">Can afford</span>}
            </td>
            <td className="stat py-1.5 pr-2 text-right text-slate-300">×{r.need}</td>
            <td className="stat hidden py-1.5 pr-2 text-right text-slate-400 sm:table-cell">×{r.venueFactor}</td>
            <td className="stat py-1.5 text-right font-bold text-slate-100">{r.blocked ? '—' : fmtL(r.ceilingL)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

