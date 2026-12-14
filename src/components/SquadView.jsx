import { useMemo } from 'react';
import { Shirt, Zap, AlertTriangle, Search, CheckCircle2 } from 'lucide-react';
import { fmtL } from '../lib/engine';
import { buildRoster, scoreRoster, bestXI, depthChart } from '../lib/squad';
import { squadDoc } from '../lib/reports';
import ExportButtons from './ExportButtons';

const SRC = {
  retained: 'border-ink-600 text-slate-400',
  bought: 'border-pitch/50 text-pitch',
  plan: 'border-sky/50 text-sky',
};
const SRC_LABEL = { retained: 'Retained', bought: 'Bought', plan: 'Mock plan' };

function Row({ e, n }) {
  return (
    <li className="flex items-start justify-between gap-2 rounded-md bg-ink-850 px-2 py-1.5 text-xs">
      <span className="min-w-0 flex-1 break-words">
        <span className="stat mr-2 inline-block w-5 text-slate-500">{n}</span>
        <span className="font-semibold text-slate-100">{e.name}</span> {e.overseas && <span className="text-sky">✈</span>}
        <span className="text-slate-500"> · {e.role === 'Wicketkeeper-Batter' ? 'WK-Bat' : e.role}{e.bowling ? ` · ${e.bowling}` : ''}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        {e.priceL != null && <span className="stat text-slate-400">{fmtL(e.priceL)}</span>}
        <span className={`chip ${SRC[e.source]}`}>{SRC_LABEL[e.source]}</span>
      </span>
    </li>
  );
}

/** Best XI, Impact Player and depth chart from retained players + live buys + this team's mock cart. */
export default function SquadView({ team, cart, poolById, venue, onFind, onToast }) {
  const roster = useMemo(() => scoreRoster(buildRoster(team, cart), poolById), [team, cart, poolById]);
  const { xi, impact, overseas, bowlOptions, gaps } = useMemo(() => bestXI(roster), [roster]);
  const depth = useMemo(() => depthChart(roster), [roster]);
  const uniqGaps = [...new Map(gaps.map((g) => [g.text, g])).values()];

  return (
    <div className="space-y-5">
      <section className="panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Shirt size={16} className="text-pitch" /> Projected XI · {team.id}
          </h2>
          <ExportButtons basename={`${team.id}_squad_plan_2027`} onToast={onToast} makeDoc={() => squadDoc(team, roster, cart, venue)} />
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          Retained players are ranked in the order of the franchise's retention list (no stats in this app); auction buys and mock-cart picks use their impact score. Max 4 overseas. {overseas} overseas and {bowlOptions} bowling options in this XI.
        </p>
        <div className="mt-3 grid gap-4 2xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <ol className="space-y-1">
            {xi.map((e, i) => <Row key={e.name} e={e} n={i + 1} />)}
          </ol>
          <div className="space-y-3">
            <div>
              <div className="label mb-1 flex items-center gap-1"><Zap size={12} className="text-amber" /> Impact Player</div>
              {impact ? <ol><Row e={impact} n="IP" /></ol> : <p className="text-xs text-slate-500">No eligible bench player.</p>}
            </div>
            <div>
              <div className="label mb-1">Gaps in this XI</div>
              {uniqGaps.length ? (
                <ul className="space-y-1">
                  {uniqGaps.map((g) => (
                    <li key={g.text} className="flex items-center gap-1.5 text-xs text-amber"><AlertTriangle size={13} /> {g.text}</li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-1.5 text-xs text-pitch"><CheckCircle2 size={13} /> Balanced XI: keeper, 5+ bowling options, 3+ seam options.</p>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="text-sm font-bold text-white">Depth chart</h2>
        <p className="mt-1 text-[11px] text-slate-500">Targets are a typical 25-man IPL squad. "Find" jumps to Mode A with that filter.</p>
        <div className="mt-3 space-y-2">
          {depth.map((g) => (
            <div key={g.key} className={`rounded-lg border p-2 ${g.gap ? 'border-amber/40 bg-amber/5' : 'border-ink-700 bg-ink-850/60'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200">
                  {g.label} <span className={`stat ml-1 ${g.gap ? 'text-amber' : 'text-pitch'}`}>{g.players.length}/{g.target}</span>
                </span>
                {g.gap > 0 && (
                  <button className="btn-ghost !px-2 !py-0.5 text-[11px]" onClick={() => onFind(g.find)}>
                    <Search size={12} /> Find
                  </button>
                )}
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {g.players.map((e) => (
                  <span key={e.name} className={`chip ${SRC[e.source]}`}>{e.name}</span>
                ))}
                {!g.players.length && <span className="text-[11px] text-slate-500">None</span>}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
