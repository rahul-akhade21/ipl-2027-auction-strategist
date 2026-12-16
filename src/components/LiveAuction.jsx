import { useMemo, useState } from 'react';
import { Radio, Gavel, Ban, Undo2, RotateCcw, Columns3 } from 'lucide-react';
import { fmtL, teamState, valuePlayer, rivalBids, backupChain, crToL } from '../lib/engine';
import { salesDoc, toCsv } from '../lib/reports';
import RivalBids from './RivalBids';
import RivalTracker from './RivalTracker';
import ExportButtons from './ExportButtons';
import BulkImport from './BulkImport';
import LiveBoard from './LiveBoard';

/** Mode C: log the real auction lot by lot. Everything else in the app re-computes from the sales log. */
export default function LiveAuction({ teams, team, lotPool, pool, poolById, ctx, sales, onSell, onBulk, allPool, feedOn, setFeedOn, feedInfo, onUndo, onReset, includeUnsold, setIncludeUnsold, onCompare, onToast }) {
  const [query, setQuery] = useState('');
  const [buyer, setBuyer] = useState('');
  const [priceCr, setPriceCr] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const byName = useMemo(() => Object.fromEntries(lotPool.map((p) => [p.name.toLowerCase(), p])), [lotPool]);
  const player = byName[query.trim().toLowerCase()] || null;
  const mine = player ? valuePlayer(player, team, ctx) : null;
  const rivals = useMemo(() => (player ? rivalBids(player, teams, ctx) : []), [player, teams, ctx]);
  const backups = useMemo(() => (player ? backupChain(player, pool.filter((p) => p.id !== player.id), team, ctx, 4) : []), [player, pool, team, ctx]);

  const priceL = Math.round(Number(priceCr || 0) * 100);
  const buyerTeam = teams.find((t) => t.id === buyer);
  let err = null;
  let warn = null;
  if (player && buyerTeam) {
    const st = teamState(buyerTeam, []);
    if (st.slotsLeft <= 0) err = `${buyer} have no squad slots left.`;
    else if (player.nationality === 'Overseas' && st.ovsLeft <= 0) err = `${buyer} have no overseas slots left.`;
    else if (!priceL || priceL < player.basePriceLakh) err = `Price must be at least the base price (${fmtL(player.basePriceLakh)}).`;
    else if (priceL > st.purseL) err = `${buyer} only have ${fmtL(st.purseL)} left.`;
    else if (priceL > st.maxSingleBidL) warn = `Above ${buyer}'s safe max (${fmtL(st.maxSingleBidL)}); they'll have under ₹30 L per remaining slot.`;
  }

  const pick = (name) => {
    setQuery(name);
    const p = byName[name.trim().toLowerCase()];
    if (p) setPriceCr(String(p.basePriceLakh / 100));
  };
  const reset = () => { setQuery(''); setBuyer(''); setPriceCr(''); };
  const sell = () => { if (!player || !buyerTeam || err) return; onSell({ playerId: player.id, teamId: buyer, priceL }); reset(); };
  const unsold = () => { if (!player) return; onSell({ playerId: player.id, teamId: null, priceL: 0 }); reset(); };

  const teamById = Object.fromEntries(teams.map((t) => [t.id, t]));
  const soldCount = sales.filter((s) => s.teamId).length;
  const spentL = sales.reduce((a, s) => a + (s.teamId ? s.priceL : 0), 0);

  return (
    <div className="space-y-5">
      <LiveBoard sales={sales} poolById={poolById} teams={teams} feedInfo={feedInfo} feedOn={feedOn} />

      <section className="panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Radio size={16} className="text-flare" /> Live auction: log a lot
          </h2>
          <span className="text-[11px] text-slate-500">
            {soldCount} sold · {sales.length - soldCount} unsold · {fmtL(spentL)} spent · {lotPool.length} still to come
          </span>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem] lg:grid-cols-[minmax(0,1fr)_minmax(11rem,13rem)_7.5rem]">
          <label className="block sm:col-span-2 lg:col-span-1">
            <span className="label">Player on the block</span>
            <input className="field mt-1" list="lot-players" placeholder="Start typing a name…" value={query} onChange={(e) => pick(e.target.value)} />
            <datalist id="lot-players">
              {lotPool.map((p) => <option key={p.id} value={p.name}>{`${p.primaryRole} · ${p.country} · base ${fmtL(p.basePriceLakh)}`}</option>)}
            </datalist>
          </label>
          <label className="block">
            <span className="label">Bought by</span>
            <select className="field mt-1" value={buyer} onChange={(e) => setBuyer(e.target.value)}>
              <option value="">Choose team…</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.id} · {fmtL(teamState(t, []).purseL)}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">Price (₹ Cr)</span>
            <input className="field stat mt-1" type="number" min={0.3} step={0.05} value={priceCr} onChange={(e) => setPriceCr(e.target.value)} />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button className="btn-primary" disabled={!player || !buyerTeam || !!err} onClick={sell}>
            <Gavel size={16} /> Sold{buyerTeam && priceL ? ` to ${buyer} for ${fmtL(priceL)}` : ''}
          </button>
          <button className="btn-ghost" disabled={!player} onClick={unsold}>
            <Ban size={16} /> Unsold
          </button>
          {player && (
            <button className="btn-ghost" onClick={() => onCompare(player.id)}>
              <Columns3 size={16} /> Compare
            </button>
          )}
          <label className="flex w-full cursor-pointer items-center gap-2 text-xs text-slate-400 sm:ml-auto sm:w-auto">
            <input type="checkbox" className="accent-[#22e39a]" checked={includeUnsold} onChange={(e) => setIncludeUnsold(e.target.checked)} />
            Unsold players back in the pool (accelerated round)
          </label>
        </div>
        {err && player && buyerTeam && <p className="mt-2 text-xs text-flare">{err}</p>}
        {warn && <p className="mt-2 text-xs text-amber">{warn}</p>}
        {query && !player && <p className="mt-2 text-xs text-slate-500">Pick a name from the list. Players already sold or retained aren't offered.</p>}

        {player && mine && (
          <div className="mt-4 grid gap-4 [&>*]:min-w-0 2xl:grid-cols-[1fr_1fr]">
            <div>
              <div className="label mb-1">{player.name} · for {team.id}</div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2 rounded-xl border border-ink-700 bg-ink-950/60 p-3 text-sm">
                <div><div className="label">Base</div><div className="stat font-bold">{fmtL(player.basePriceLakh)}</div></div>
                <div><div className="label">Our range</div><div className="stat font-bold text-pitch">{mine.affordable ? `${fmtL(mine.minL)} – ${fmtL(mine.maxL)}` : 'Out of reach'}</div></div>
                <div><div className="label">Impact</div><div className="stat font-bold">{mine.impact}</div></div>
              </div>
              <p className="mt-2 text-xs text-slate-400">{mine.rationale}{mine.venueNote ? ` · Venue: ${mine.venueNote}` : ''}</p>
              {backups.length > 0 && (
                <div className="mt-3">
                  <div className="label mb-1">If we miss out: backup chain</div>
                  <ol className="space-y-1 text-xs">
                    {backups.map((b, i) => (
                      <li key={b.player.id} className="flex items-start justify-between gap-2 rounded-md bg-ink-850 px-2 py-1">
                        <span className="min-w-0 flex-1 break-words text-slate-200">{i + 1}. {b.player.name} <span className="text-slate-500">({b.player.country}, impact {b.impact})</span></span>
                        <span className="stat shrink-0 text-pitch">{fmtL(b.minL)} – {fmtL(b.maxL)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
            <div>
              <div className="label mb-1">Who can bid, and how high</div>
              <div className="overflow-x-auto"><RivalBids rows={rivals} currentId={team.id} /></div>
            </div>
          </div>
        )}
      </section>

      <BulkImport allPool={allPool} sales={sales} onBulk={onBulk} feedOn={feedOn} setFeedOn={setFeedOn} feedInfo={feedInfo} />

      <RivalTracker teams={teams} currentId={team.id} />

      <section className="panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">Sales log</h2>
          <div className="flex items-center gap-2">
            <ExportButtons
              basename="ipl2027_auction_log"
              disabled={!sales.length}
              onToast={onToast}
              makeDoc={() => salesDoc(sales, poolById, teams)}
              makeCsv={() => toCsv([['#', 'Player', 'Role', 'Base (L)', 'Team', 'Price (L)'], ...sales.map((s, i) => [i + 1, poolById[s.playerId]?.name, poolById[s.playerId]?.primaryRole, poolById[s.playerId]?.basePriceLakh, s.teamId || 'Unsold', s.teamId ? s.priceL : ''])])}
            />
            {confirmReset ? (
              <button className="btn-ghost !border-flare/60 !px-2 !py-1 text-xs text-flare" onClick={() => { onReset(); setConfirmReset(false); }} onMouseLeave={() => setConfirmReset(false)}>
                Clear all {sales.length} lots?
              </button>
            ) : (
              <button className="btn-ghost !px-2 !py-1 text-xs" disabled={!sales.length} onClick={() => setConfirmReset(true)} title="Clear the sales log">
                <RotateCcw size={14} />
              </button>
            )}
          </div>
        </div>
        {!sales.length ? (
          <p className="mt-3 text-sm text-slate-500">No lots logged yet. Purses, slots, the eligible pool, bid ranges and every team's XI update as soon as you log one.</p>
        ) : (
          <ul className="mt-3 max-h-96 space-y-1 overflow-auto pr-1 text-xs">
            {[...sales].reverse().map((s, i) => {
              const p = poolById[s.playerId];
              const t = s.teamId ? teamById[s.teamId] : null;
              return (
                <li key={s.id} className="flex items-start justify-between gap-2 rounded-md bg-ink-850 px-2 py-1.5">
                  <span className="min-w-0 flex-1 break-words">
                    <span className="stat mr-2 text-slate-500">{sales.length - i}</span>
                    <span className="font-semibold text-slate-100">{p?.name}</span>
                    <span className="text-slate-500"> · {p?.primaryRole}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {t ? (
                      <span className="stat font-bold" style={{ color: t.color }}>{t.id} {fmtL(s.priceL)}</span>
                    ) : (
                      <span className="text-slate-500">Unsold</span>
                    )}
                    <button className="text-slate-500 hover:text-amber" title="Undo this lot" onClick={() => onUndo(s.id)}>
                      <Undo2 size={14} />
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-2 text-[11px] text-slate-500">Purses shown start from the pre-auction figures ({fmtL(crToL(teams.reduce((a, t) => a + (t.startPurseCr ?? t.remainingPurseCr), 0)))} across all 10 teams).</p>
      </section>
    </div>
  );
}
