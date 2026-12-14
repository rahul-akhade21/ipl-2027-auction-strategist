import { useState } from 'react';
import { Wallet, Users, Globe2, ChevronDown, Info } from 'lucide-react';
import { fmtL, teamState, teamProfile } from '../lib/engine';

function Kpi({ Icon, label, value, sub, tone = 'text-white', wide = false }) {
  return (
    <div className={`min-w-0 rounded-xl border border-ink-700 bg-ink-850/70 p-2.5 sm:p-3 ${wide ? 'col-span-2 sm:col-span-1 lg:col-span-2' : ''}`}>
      <div className="flex items-center gap-1.5 text-slate-400">
        <Icon size={14} className="shrink-0" />
        <span className="label leading-tight">{label}</span>
      </div>
      <div className={`stat mt-1 whitespace-nowrap text-base font-black ${tone}`}>{value}</div>
      {sub && <div className="text-[11px] text-slate-500">{sub}</div>}
    </div>
  );
}

export default function TeamPanel({ team, cart }) {
  const [open, setOpen] = useState(false);
  const st = teamState(team, cart);
  const tp = teamProfile(team, cart);
  const startL = Math.round((team.startPurseCr ?? team.remainingPurseCr) * 100);
  const usedPct = startL ? ((startL - st.purseL) / startL) * 100 : 0;

  return (
    <section className="panel p-4">
      <div className="flex items-center gap-3">
        <div className="h-10 w-1.5 rounded-full" style={{ background: team.color }} />
        <div className="min-w-0 flex-1">
          <div className="label">Target franchise</div>
          <h2 className="text-lg font-bold leading-tight text-white">{team.name}</h2>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
        <Kpi wide Icon={Wallet} label="Purse left" value={fmtL(st.purseL)} sub={`of ${fmtL(startL)}`} tone={st.purseL < 100 ? 'text-flare' : 'text-pitch'} />
        <Kpi Icon={Users} label="Slots" value={st.slotsLeft} sub={`squad ${tp.size}/25`} />
        <Kpi Icon={Globe2} label="Overseas" value={st.ovsLeft} sub={`${tp.overseas}/8 used`} tone={st.ovsLeft === 0 ? 'text-flare' : 'text-white'} />
      </div>

      <div className="mt-3">
        <div className="h-2 overflow-hidden rounded-full bg-ink-800">
          <div className="h-full rounded-full bg-gradient-to-r from-pitch to-sky transition-all" style={{ width: `${Math.min(usedPct, 100)}%` }} />
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-slate-500">
          <span>{usedPct.toFixed(0)}% of purse spent or planned</span>
          <span>Max single bid {fmtL(st.maxSingleBidL)}</span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1.5 text-center text-[11px] min-[380px]:grid-cols-4">
        {[
          ['Keepers', tp.wk],
          ['Pacers', tp.pace],
          ['Spinners', tp.spin],
          ['All-rdrs', tp.allRounders],
        ].map(([l, n]) => (
          <div key={l} className="rounded-lg bg-ink-850 py-1.5">
            <div className="stat text-sm font-bold text-slate-100">{n}</div>
            <div className="text-slate-500">{l}</div>
          </div>
        ))}
      </div>

      {team.notes && (
        <p className="mt-3 flex gap-1.5 rounded-lg border border-ink-700 bg-ink-950/50 p-2 text-[11px] leading-relaxed text-slate-400">
          <Info size={13} className="mt-0.5 shrink-0 text-sky" /> {team.notes}
        </p>
      )}

      <button className="mt-3 flex w-full items-center justify-between text-left text-sm font-semibold text-slate-300 hover:text-white" onClick={() => setOpen(!open)}>
        Squad so far ({team.retained.length})
        <ChevronDown size={16} className={`transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="mt-2 grid max-h-72 grid-cols-1 gap-1 overflow-auto pr-1 text-xs">
          {team.retained.map((r) => (
            <li key={r.name} className="flex items-start justify-between gap-2 rounded-md bg-ink-850 px-2 py-1">
              <span className="min-w-0 flex-1 break-words text-slate-200">
                {r.name} {r.overseas && <span className="text-sky">✈</span>}
              </span>
              <span className="max-w-[55%] text-right text-slate-500">{r.boughtL != null ? <span className="stat text-pitch">bought {fmtL(r.boughtL)}</span> : r.bowling || r.role}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
