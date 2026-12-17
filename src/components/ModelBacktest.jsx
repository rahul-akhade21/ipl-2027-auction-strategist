import { useState } from 'react';
import { ChevronDown, LineChart } from 'lucide-react';
import backtest from '../data/model_backtest_2027.json';

const BY_ID = Object.fromEntries(backtest.players.map((r) => [r.playerId, r]));
const cr = (x) => `₹${Math.abs(x).toFixed(1)}\u00a0Cr`;

/** Short "model vs price" chip for one sold player (null if the player wasn't in the backtest). */
export function ModelDelta({ playerId }) {
  const r = BY_ID[playerId];
  if (!r) return null;
  const d = r.deltaL / 100;
  const tone = r.verdict === 'steal' ? 'border-pitch/40 text-pitch' : r.verdict === 'overpay' ? 'border-flare/40 text-flare' : 'border-ink-600 text-slate-400';
  const text = r.verdict === 'steal' ? `Value steal · ${cr(d)} under model` : Math.abs(d) < 0.05 ? 'At model value' : `${d > 0 ? '+' : '−'}${cr(d)} vs model`;
  return <span className={`chip stat mt-1 border ${tone}`} title={`Model fair value for this buyer before the auction: ₹${(r.fairL / 100).toFixed(2)} Cr (bid range ₹${(r.minL / 100).toFixed(2)}–${(r.maxL / 100).toFixed(2)} Cr)`}>{text}</span>;
}

const Row = ({ r, onOpen }) => (
  <li>
    <button className="flex w-full items-start justify-between gap-2 rounded-md bg-ink-850 px-2 py-1 text-left hover:bg-ink-800" onClick={() => onOpen(r.playerId)}>
      <span className="min-w-0 flex-1 break-words text-slate-100">
        {r.name} <span className="text-slate-500">· {r.teamId}</span>
        <span className="block text-[11px] text-slate-500">paid ₹{r.priceCr.toFixed(2)}&nbsp;Cr · model ₹{r.fairCr.toFixed(2)}&nbsp;Cr</span>
      </span>
      <span className={`stat shrink-0 font-bold ${r.deltaCr < 0 ? 'text-pitch' : 'text-flare'}`}>{r.deltaCr < 0 ? '−' : '+'}{cr(r.deltaCr)}</span>
    </button>
  </li>
);

/** Collapsible "Model vs. actual" summary for the Auction Result tab. Collapsed by default to keep phones tidy. */
export default function ModelBacktest({ onOpen }) {
  const [open, setOpen] = useState(false);
  const s = backtest.summary;
  const pct = (x) => `${Math.round(x * 100)}%`;
  const tiles = [
    ['Rank corr. (fair value)', s.correlation.fairVsPrice.toFixed(2)],
    ['In Smart Bid Range', `${s.bidRange.hits}/${s.sold} (${pct(s.bidRange.hitRate)})`],
    ['Median abs. error', `₹${s.error.medianAbsErrorCr.toFixed(2)}\u00a0Cr`],
    ['Sold vs unsold AUC', s.separation.impactAuc.toFixed(2)],
  ];
  return (
    <section className="panel p-4">
      <button className="flex w-full items-center justify-between gap-2 text-left text-sm font-bold text-white" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="flex items-center gap-2"><LineChart size={16} className="text-sky" /> Model vs. actual</span>
        <ChevronDown size={16} className={`shrink-0 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-3 space-y-3 text-xs">
          <p className="text-slate-400">
            The pre-auction valuation engine, re-run on the pre-auction squads and purses, against the {s.sold} hammer prices. Each player is valued for the team that bought him.
          </p>
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            {tiles.map(([l, v]) => (
              <div key={l} className="rounded-xl border border-ink-700 bg-ink-950/60 p-2.5">
                <div className="label">{l}</div>
                <div className="stat mt-0.5 text-base font-black text-white">{v}</div>
              </div>
            ))}
          </div>
          <p className="text-slate-400">
            Spearman ρ: fair value {s.correlation.fairVsPrice.toFixed(2)}, impact score {s.correlation.impactVsPrice.toFixed(2)}, base price alone {s.correlation.basePriceVsPrice.toFixed(2)}.
            {' '}{s.bidRange.belowMin} went below the range, {s.bidRange.aboveMax} above it. Sold players averaged impact {s.separation.soldGroup.avgImpact.toFixed(1)} vs {s.separation.unsoldGroup.avgImpact.toFixed(1)} for the unsold.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="label mb-1">Value steals</div>
              <ul className="space-y-1">{s.valueSteals.map((r) => <Row key={r.playerId} r={r} onOpen={onOpen} />)}</ul>
            </div>
            <div>
              <div className="label mb-1">Overpays / bidding wars</div>
              <ul className="space-y-1">{s.overpays.map((r) => <Row key={r.playerId} r={r} onOpen={onOpen} />)}</ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
