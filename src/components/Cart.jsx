import { ShoppingCart, Trash2, RotateCcw } from 'lucide-react';
import { fmtL, teamState, MIN_BASE_L } from '../lib/engine';
import { toCsv } from '../lib/reports';
import ExportButtons from './ExportButtons';

export default function Cart({ team, cart, onRemove, onBidChange, onClear, makeDoc, onToast }) {
  const st = teamState(team, cart);
  const makeCsv = () => toCsv([['Player', 'Nationality', 'Role', 'Base (L)', 'Bid (L)'], ...cart.map((c) => [c.player.name, c.player.nationality, c.player.primaryRole, c.player.basePriceLakh, c.bidL])]);

  return (
    <section className="panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <ShoppingCart size={16} className="text-pitch" /> Mock Auction Cart
        </h2>
        <div className="flex flex-wrap justify-end gap-1">
          <ExportButtons basename={`${team.id}_mock_auction_2027`} disabled={!cart.length} makeCsv={makeCsv} makeDoc={makeDoc} onToast={onToast} />
          <button className="btn-ghost !px-2 !py-1 text-xs" onClick={onClear} disabled={!cart.length} title="Reset cart">
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {!cart.length ? (
        <p className="mt-3 text-sm text-slate-500">Lock players in from the recommendations. Purse, squad slots and overseas slots update in real time.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {cart.map((c) => {
            // max this bid can go to = current bid + purse still free after reserving ₹30L per open slot
            const maxL = c.bidL + Math.max(0, st.purseL - st.slotsLeft * MIN_BASE_L);
            return (
              <li key={c.player.id} className="rounded-lg border border-ink-700 bg-ink-850 p-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold leading-tight text-slate-100">
                      {c.player.name} {c.player.nationality === 'Overseas' && <span className="text-sky">✈</span>}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {c.player.primaryRole} · base {fmtL(c.player.basePriceLakh)}
                    </div>
                  </div>
                  <button className="text-slate-500 hover:text-flare" onClick={() => onRemove(c.player.id)} aria-label={`Remove ${c.player.name}`}>
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="range"
                    className="flex-1"
                    min={c.player.basePriceLakh}
                    max={Math.max(c.player.basePriceLakh, Math.floor(maxL / 5) * 5)}
                    step={5}
                    value={c.bidL}
                    onChange={(e) => onBidChange(c.player.id, Number(e.target.value))}
                  />
                  <span className="stat w-20 text-right text-sm font-bold text-pitch">{fmtL(c.bidL)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-4 space-y-1.5 border-t border-ink-700 pt-3 text-sm">
        <Row label="Committed" value={fmtL(st.spentL)} />
        <Row label="Purse remaining" value={fmtL(st.purseL)} tone="text-pitch" />
        <Row label="Slots / overseas left" value={`${st.slotsLeft} / ${st.ovsLeft}`} />
        <Row label={`Reserve for other slots (${MIN_BASE_L}L each)`} value={fmtL(Math.max(0, st.slotsLeft - 1) * MIN_BASE_L)} />
      </div>
    </section>
  );
}

function Row({ label, value, tone = 'text-slate-100' }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-400">{label}</span>
      <span className={`stat font-bold ${tone}`}>{value}</span>
    </div>
  );
}
