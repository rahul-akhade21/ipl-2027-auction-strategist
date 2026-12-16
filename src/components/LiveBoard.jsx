import { Gavel, Radio } from 'lucide-react';
import { fmtL } from '../lib/engine';

const time = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');

/** Top of the Live Auction tab: who is on the block now, and every lot sold so far (newest first). */
export default function LiveBoard({ sales, poolById, teams, feedInfo, feedOn }) {
  const teamById = Object.fromEntries(teams.map((t) => [t.id, t]));
  const lots = [...sales].reverse();
  const last = lots.find((s) => s.teamId);
  const cur = feedInfo?.current;
  const curPlayer = cur?.playerId ? poolById[cur.playerId] : null;
  const soldL = sales.reduce((a, s) => a + (s.teamId ? s.priceL : 0), 0);

  return (
    <section className="panel border-flare/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <Radio size={16} className="animate-pulse text-flare" /> Auction board
        </h2>
        <span className="text-[11px] text-slate-500">
          {feedOn && feedInfo?.updatedAt ? `Live · updated ${time(feedInfo.updatedAt)}` : sales.length ? `Auction underway · ${sales.length} lot${sales.length > 1 ? 's' : ''} logged` : feedOn ? 'Live feed on · waiting for the first lot' : 'Live feed off'}
        </span>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-ink-700 bg-ink-950/60 p-3">
          <div className="label">On the block now</div>
          {cur?.name ? (
            <>
              <div className="mt-1 break-words text-lg font-bold text-white">{cur.name}</div>
              <div className="text-xs text-slate-400">
                {curPlayer ? `${curPlayer.primaryRole} · ${curPlayer.country} · base ${fmtL(curPlayer.basePriceLakh)}` : cur.note || ''}
              </div>
              {cur.bidL ? <div className="stat mt-1 text-sm text-amber">Bid {fmtL(cur.bidL)}{cur.teamId ? ` · ${cur.teamId}` : ''}</div> : null}
            </>
          ) : (
            <div className="mt-1 text-sm text-slate-500">{feedInfo?.status || (sales.length ? 'Between lots. The next player shows here when the feed reports one.' : 'Nobody yet. The auction starts at 11:00 AM IST.')}</div>
          )}
        </div>
        <div className="rounded-xl border border-ink-700 bg-ink-950/60 p-3">
          <div className="label">Last sold</div>
          {last ? (
            <>
              <div className="mt-1 break-words text-lg font-bold text-white">{poolById[last.playerId]?.name}</div>
              <div className="stat text-sm font-bold" style={{ color: teamById[last.teamId]?.color }}>
                {last.teamId} · {fmtL(last.priceL)}
              </div>
            </>
          ) : (
            <div className="mt-1 text-sm text-slate-500">No lots sold yet.</div>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="label flex items-center gap-1"><Gavel size={13} /> Sold so far</div>
        <span className="text-[11px] text-slate-500">{lots.filter((s) => s.teamId).length} sold · {lots.filter((s) => !s.teamId).length} unsold · {fmtL(soldL)} spent</span>
      </div>
      {lots.length ? (
        <div className="mt-1 max-h-80 overflow-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-ink-900 text-left text-slate-500">
              <tr><th className="py-1 pr-2 font-medium">Player</th><th className="py-1 pr-2 font-medium">Team</th><th className="py-1 pr-2 text-right font-medium">Price</th><th className="py-1 text-right font-medium">Base</th></tr>
            </thead>
            <tbody>
              {lots.map((s) => {
                const p = poolById[s.playerId];
                const t = s.teamId ? teamById[s.teamId] : null;
                return (
                  <tr key={s.id} className="border-t border-ink-800">
                    <td className="break-words py-1 pr-2 text-slate-100">{p?.name}<span className="text-slate-500"> · {p?.primaryRole}</span></td>
                    <td className="stat py-1 pr-2 font-bold" style={{ color: t?.color }}>{t ? t.id : <span className="font-normal text-slate-500">Unsold</span>}</td>
                    <td className="stat py-1 pr-2 text-right font-bold text-white">{t ? fmtL(s.priceL) : '–'}</td>
                    <td className="stat py-1 text-right text-slate-500">{p ? fmtL(p.basePriceLakh) : ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-1 text-xs text-slate-500">Sold players, their new team and price appear here as soon as they're logged. Team purses, slots, the rival tracker and every ranking update with them.</p>
      )}
    </section>
  );
}
