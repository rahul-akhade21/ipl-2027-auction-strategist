import { useMemo, useState } from 'react';
import { Trophy, ChevronDown, Ban, Users } from 'lucide-react';
import { fmtL, teamState } from '../lib/engine';
import { salesDoc, toCsv } from '../lib/reports';
import ExportButtons from './ExportButtons';
import ModelBacktest, { ModelDelta } from './ModelBacktest';

/** Final auction result: headline numbers, the top buys, every team's haul and purse, and the unsold list. */
export default function AuctionResults({ teams, sales, poolById, meta, onOpen, onTeam, onToast }) {
  const [showUnsold, setShowUnsold] = useState(false);
  const sold = useMemo(() => sales.filter((s) => s.teamId), [sales]);
  const unsold = useMemo(() => sales.filter((s) => !s.teamId).map((s) => poolById[s.playerId]).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)), [sales, poolById]);
  const spentL = sold.reduce((a, s) => a + s.priceL, 0);
  const top = [...sold].sort((a, b) => b.priceL - a.priceL).slice(0, 10);
  const teamById = Object.fromEntries(teams.map((t) => [t.id, t]));
  const ovs = sold.filter((s) => poolById[s.playerId]?.nationality === 'Overseas').length;

  return (
    <div className="space-y-5">
      <section className="panel border-pitch/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Trophy size={16} className="text-amber" /> IPL 2027 auction: final result
          </h2>
          <ExportButtons
            basename="ipl2027_auction_results"
            onToast={onToast}
            makeDoc={() => salesDoc(sales, poolById, teams, 'IPL 2027 auction: final result')}
            makeCsv={() => toCsv([['Player', 'Role', 'Country', 'Base (L)', 'Team', 'Price (L)'], ...sold.map((s) => { const p = poolById[s.playerId]; return [p?.name, p?.primaryRole, p?.country, p?.basePriceLakh, s.teamId, s.priceL]; }), ...unsold.map((p) => [p.name, p.primaryRole, p.country, p.basePriceLakh, 'Unsold', ''])])}
          />
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          Auction held 16 Dec 2026{meta?.venue ? `, ${meta.venue}` : ''}. Source: {meta?.source || 'official sold / unsold lists'}.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          {[
            ['Players sold', sold.length],
            ['Overseas sold', ovs],
            ['Total spent', fmtL(spentL)],
            ['Unsold', unsold.length],
          ].map(([l, v]) => (
            <div key={l} className="rounded-xl border border-ink-700 bg-ink-950/60 p-2.5">
              <div className="label">{l}</div>
              <div className="stat mt-0.5 text-lg font-black text-white">{v}</div>
            </div>
          ))}
        </div>

        <div className="label mb-1 mt-4">Most expensive buys</div>
        <ol className="grid gap-1 text-xs sm:grid-cols-2">
          {top.map((s, i) => {
            const p = poolById[s.playerId];
            const t = teamById[s.teamId];
            return (
              <li key={s.playerId}>
                <button className="flex w-full items-start justify-between gap-2 rounded-md bg-ink-850 px-2 py-1.5 text-left hover:bg-ink-800" onClick={() => onOpen(s.playerId)}>
                  <span className="min-w-0 flex-1 break-words">
                    <span className="stat mr-1.5 text-slate-500">{i + 1}</span>
                    <span className="font-semibold text-slate-100">{p?.name}</span>
                    <span className="text-slate-500"> · {p?.primaryRole}</span>
                    <span className="block"><ModelDelta playerId={s.playerId} /></span>
                  </span>
                  <span className="stat flex shrink-0 items-center gap-1.5 font-bold text-white"><span className="h-2.5 w-2.5 rounded-full" style={{ background: t?.color }} />{s.teamId} {fmtL(s.priceL)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <ModelBacktest onOpen={onOpen} />

      <section className="panel p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <Users size={16} className="text-pitch" /> Team by team
        </h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {teams.map((t) => {
            const st = teamState(t, []);
            const bought = [...(t.bought || [])].sort((a, b) => b.priceL - a.priceL);
            const tSpent = bought.reduce((a, b) => a + b.priceL, 0);
            const official = meta?.officialPurses?.[t.id];
            return (
              <div key={t.id} className="min-w-0 rounded-xl border border-ink-700 bg-ink-950/50 p-3">
                <button className="flex w-full items-center gap-2 text-left" onClick={() => onTeam(t.id)} title={`Open ${t.name}'s squad`}>
                  <span className="h-6 w-1.5 shrink-0 rounded-full" style={{ background: t.color }} />
                  <span className="min-w-0 flex-1 break-words text-sm font-bold text-white">{t.name}</span>
                </button>
                <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px]">
                  <div className="rounded-md bg-ink-850 py-1"><div className="text-slate-500">Spent</div><div className="stat font-bold text-white">{fmtL(tSpent)}</div></div>
                  <div className="rounded-md bg-ink-850 py-1"><div className="text-slate-500">Purse left</div><div className="stat font-bold text-pitch">{fmtL(official ? Math.round(official.purseLeftCr * 100) : st.purseL)}</div></div>
                  <div className="rounded-md bg-ink-850 py-1"><div className="text-slate-500">Squad</div><div className="stat font-bold text-white">{t.squadSize} · {t.overseasInSquad} OS</div></div>
                </div>
                {bought.length ? (
                  <ul className="mt-2 space-y-1 text-xs">
                    {bought.map((b) => (
                      <li key={b.playerId}>
                        <button className="flex w-full items-start justify-between gap-2 rounded-md bg-ink-850 px-2 py-1 text-left hover:bg-ink-800" onClick={() => onOpen(b.playerId)}>
                          <span className="min-w-0 flex-1 break-words text-slate-100">
                            {b.player.name} {b.player.nationality === 'Overseas' && <span className="text-sky">✈</span>}
                            <span className="text-slate-500"> · {b.player.primaryRole}</span>
                          </span>
                          <span className="stat shrink-0 font-bold text-white">{fmtL(b.priceL)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-slate-500">No buys at the auction.</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel p-4">
        <button className="flex w-full items-center justify-between text-left text-sm font-bold text-white" onClick={() => setShowUnsold(!showUnsold)}>
          <span className="flex items-center gap-2"><Ban size={16} className="text-slate-400" /> Unsold players ({unsold.length})</span>
          <ChevronDown size={16} className={`transition ${showUnsold ? 'rotate-180' : ''}`} />
        </button>
        {showUnsold && (
          <ul className="mt-3 grid gap-1 text-xs sm:grid-cols-2">
            {unsold.map((p) => (
              <li key={p.id}>
                <button className="flex w-full items-start justify-between gap-2 rounded-md bg-ink-850 px-2 py-1 text-left hover:bg-ink-800" onClick={() => onOpen(p.id)}>
                  <span className="min-w-0 flex-1 break-words text-slate-200">{p.name} {p.nationality === 'Overseas' && <span className="text-sky">✈</span>}</span>
                  <span className="shrink-0 text-slate-500">base {fmtL(p.basePriceLakh)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
