import { useMemo, useState } from 'react';
import { Plus, X, Layers, Star, Scale, Sprout, ShoppingCart, AlertTriangle } from 'lucide-react';
import FilterFields from './FilterFields';
import { emptyFilter, toEngineFilter, describeFilter } from '../lib/filters';
import { buildScenarios, fmtL, roleTags } from '../lib/engine';

const ICON = { Balanced: Scale, 'Star-Heavy': Star, 'Moneyball/Youth': Sprout };
const PRESETS = [
  { label: 'Overseas Pace Bowler', f: { ...emptyFilter(), role: 'Bowler', bowlType: 'Pace', nationality: 'Overseas' } },
  { label: 'Indian Top-Order Batter', f: { ...emptyFilter(), role: 'Batter', battingOrder: 'Top Order', nationality: 'Indian' } },
  { label: 'Uncapped Spin All-Rounder', f: { ...emptyFilter(), role: 'All-Rounder', bowlType: 'Spin', nationality: 'Indian', capped: 'Uncapped' } },
  { label: 'Death Pacer (any)', f: { ...emptyFilter(), role: 'Bowler', bowlType: 'Pace', phase: 'Death' } },
  { label: 'Wicketkeeper', f: { ...emptyFilter(), role: 'Wicketkeeper-Batter' } },
];

export default function ScenarioBuilder({ pool, team, ctx, globalFilter, onAddCombo }) {
  const [reqs, setReqs] = useState([PRESETS[0].f, PRESETS[1].f, PRESETS[2].f]);
  const [draft, setDraft] = useState(emptyFilter());

  const scenarios = useMemo(() => {
    const engineReqs = reqs.map((r) => ({ ...toEngineFilter(r), ...globalFilter }));
    return buildScenarios(pool, team, ctx, engineReqs);
  }, [reqs, pool, team, ctx, globalFilter]);

  return (
    <div className="space-y-4">
      <section className="panel p-4">
        <div className="flex items-center gap-2">
          <Layers size={16} className="text-pitch" />
          <h2 className="text-sm font-bold text-white">Requirements ({reqs.length})</h2>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {reqs.map((r, i) => (
            <span key={i} className="chip border-pitch/40 bg-pitch/10 py-1 text-xs text-pitch">
              {i + 1}. {describeFilter(r)}
              <button onClick={() => setReqs(reqs.filter((_, j) => j !== i))} aria-label="Remove requirement">
                <X size={13} />
              </button>
            </span>
          ))}
          {!reqs.length && <span className="text-sm text-slate-500">Add at least one requirement.</span>}
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <span className="label mr-1 self-center">Quick add</span>
          {PRESETS.map((p) => (
            <button key={p.label} className="chip border-ink-600 bg-ink-850 py-1 text-slate-300 hover:border-pitch hover:text-pitch" onClick={() => setReqs([...reqs, p.f])}>
              <Plus size={12} /> {p.label}
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-ink-700 bg-ink-950/40 p-3">
          <div className="label mb-2">Custom requirement</div>
          <FilterFields f={draft} set={setDraft} compact />
          <button className="btn-primary mt-3" onClick={() => { setReqs([...reqs, draft]); setDraft(emptyFilter()); }} disabled={reqs.length >= 6}>
            <Plus size={16} /> Add requirement
          </button>
          {reqs.length >= 6 && <span className="ml-2 text-xs text-slate-500">Max 6 per scenario.</span>}
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {scenarios.map((s) => {
          const Icon = ICON[s.name];
          return (
            <section key={s.name} className="panel flex flex-col p-4">
              <div className="flex items-center gap-2">
                <Icon size={18} className="text-amber" />
                <h3 className="text-base font-bold text-white">{s.name}</h3>
              </div>
              <p className="mt-1 text-xs text-slate-400">{s.blurb}</p>
              {s.error ? (
                <p className="mt-4 flex gap-1.5 text-sm text-amber">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {s.error}
                </p>
              ) : (
                <>
                  <ul className="mt-3 flex-1 space-y-2">
                    {s.picks.map((v, i) => (
                      <li key={v.player.id} className="rounded-lg border border-ink-700 bg-ink-850 p-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[10px] uppercase tracking-wider text-slate-500">{describeFilter(reqs[i])}</div>
                            <div className="text-sm font-semibold text-slate-100">{v.player.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {v.player.age}y · {roleTags(v.player).slice(0, 2).join(' · ')}
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="stat text-sm font-bold text-pitch">{fmtL(v.bidL)}</div>
                            <div className="text-[10px] text-slate-500">impact {v.impact}</div>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 space-y-1 border-t border-ink-700 pt-3 text-xs">
                    <div className="flex justify-between"><span className="text-slate-400">Combo cost</span><span className="stat font-bold text-white">{fmtL(s.totalL)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Purse left after</span><span className="stat font-bold text-pitch">{fmtL(s.leftL)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Held for other slots</span><span className="stat text-slate-200">{fmtL(s.reserveL)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Avg impact</span><span className="stat text-slate-200">{s.avgImpact}</span></div>
                  </div>
                  <button className="btn-primary mt-3" onClick={() => onAddCombo(s.picks)}>
                    <ShoppingCart size={16} /> Lock combo into cart
                  </button>
                </>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
