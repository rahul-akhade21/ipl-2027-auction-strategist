import { useMemo, useState } from 'react';
import { Search, X, Columns3, Plus, MapPin, GitBranch, Users } from 'lucide-react';
import { fmtL, roleTags, valuePlayer, rivalBids, backupChain, canAdd } from '../lib/engine';
import { BattingStats, BowlingStats } from './PlayerCard';
import RivalBids from './RivalBids';

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '');

/** Header search box over every player (squads + auction pool). Picking one opens their profile or directory entry. */
export function PlayerSearchBox({ players, onOpen }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const hits = useMemo(() => {
    const n = norm(q.trim());
    if (!n) return [];
    const words = n.split(/\s+/);
    return players
      .filter((p) => { const pn = norm(`${p.name} ${p.aka || ''}`); return words.every((w) => pn.includes(w)); })
      .sort((a, b) => (norm(a.name).startsWith(n) ? 0 : 1) - (norm(b.name).startsWith(n) ? 0 : 1) || a.name.localeCompare(b.name))
      .slice(0, 10);
  }, [q, players]);
  const pick = (p) => { onOpen(p.id, p); setQ(''); setOpen(false); };
  return (
    <div className="relative w-full min-w-0 xl:w-72">
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
      <input
        className="field !pl-9"
        placeholder="Search players…"
        title={`Search all ${players.length} players by name`}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) pick(hits[0]); if (e.key === 'Escape') setOpen(false); }}
        aria-label="Search players by name"
      />
      {open && q.trim() && (
        <ul className="absolute right-0 z-50 mt-1 max-h-96 w-full overflow-auto rounded-xl border border-ink-600 bg-ink-900 p-1 shadow-2xl">
          {hits.length ? hits.map((p) => (
            <li key={p.key || p.id}>
              <button className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-ink-800" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(p)}>
                <div className="text-sm font-semibold text-slate-100">{p.name} {p.nationality === 'Overseas' && <span className="text-sky">✈</span>}</div>
                <div className="text-[11px] text-slate-500">{p.sub || `${p.primaryRole} · ${p.country} · base ${fmtL(p.basePriceLakh)}`}</div>
              </button>
            </li>
          )) : <li className="px-2 py-1.5 text-xs text-slate-500">No player by that name.</li>}
        </ul>
      )}
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div className="rounded-lg bg-ink-850 px-2.5 py-1.5">
      <div className="text-[10px] uppercase tracking-wider text-slate-500">{label}</div>
      <div className="text-sm font-semibold text-slate-100">{value ?? '—'}</div>
    </div>
  );
}

/** Full profile: biodata, auction details, all stats, live status, valuation for the selected team, rivals and backups. */
export function PlayerProfile({ player: p, team, teams, pool, cart, ctx, status, onClose, onAdd, onCompare, inCompare, onOpen }) {
  const v = useMemo(() => valuePlayer(p, team, ctx), [p, team, ctx]);
  const rivals = useMemo(() => rivalBids(p, teams, ctx), [p, teams, ctx]);
  const backups = useMemo(() => backupChain(p, pool, team, ctx, 4), [p, pool, team, ctx]);
  const available = status.kind === 'available';
  const inCart = cart.some((c) => c.player.id === p.id);
  const addErr = available ? canAdd(team, cart, p, v.expectedL) : null;
  const b = p.bowling;
  const bowlDesc = b && (p.primaryRole === 'Bowler' || p.primaryRole === 'All-Rounder') ? [b.arm, b.type === 'Pace' ? b.phase && `${b.phase} specialist` : b.variety || b.spinType, b.type].filter(Boolean).join(' · ') : 'Not a bowling option';
  const comps = { ...(p.batting?.competitions || {}) };
  for (const [k, n] of Object.entries(p.bowlingStats?.competitions || {})) comps[k] = (comps[k] || 0) + n;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/70 p-2 backdrop-blur-sm sm:p-4" onClick={onClose}>
      <article className="panel relative my-2 w-full max-w-4xl p-4 sm:my-6 sm:p-5" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`${p.name} profile`}>
        <button className="absolute right-3 top-3 rounded-lg p-1 text-slate-400 hover:bg-ink-800 hover:text-white" onClick={onClose} aria-label="Close profile"><X size={20} /></button>
        <div className="flex flex-wrap items-start justify-between gap-3 pr-8">
          <div className="min-w-0">
            <h2 className="text-lg font-black text-white sm:text-xl">{p.name} {p.nationality === 'Overseas' && <span className="text-sky">✈</span>}</h2>
            <div className="mt-1 text-sm text-slate-400">{p.primaryRole} · {p.country} · age {p.age}{p.cricsheetName && p.cricsheetName !== p.name ? ` · Cricsheet: ${p.cricsheetName}` : ''}</div>
            {(p.availability || p.withdrawn) && <div className="mt-1 text-xs text-amber">{p.withdrawn ? `Opted out: ${p.withdrawn}` : p.availability}</div>}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {roleTags(p).map((t) => <span key={t} className="chip border-ink-600 bg-ink-850 text-slate-300">{t}</span>)}
              <span className={`chip ${status.tone}`}>{status.text}</span>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="text-right">
              <div className="label">Impact</div>
              <div className="stat text-3xl font-black text-white">{v.impact}</div>
              <div className="text-[10px] text-slate-500">{v.badge}{v.hiddenGem ? ' · Hidden Gem' : ''}</div>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2">
          <Field label="Date of birth" value={p.dob ? new Date(p.dob).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null} />
          <Field label="Status" value={p.nationality === 'Overseas' ? (p.capped ? 'Capped overseas' : 'Uncapped overseas') : p.capped ? 'Capped Indian' : 'Uncapped Indian'} />
          <Field label="State association" value={p.stateAssociation} />
          <Field label="Batting" value={`${p.battingHand || '?'}-handed${p.battingOrder ? ` · ${p.battingOrder}` : ''}`} />
          <Field label="Bowling style" value={p.bowlingStyle || 'None'} />
          <Field label="Bowling profile" value={bowlDesc} />
          <Field label="IPL caps" value={p.iplCaps ?? 0} />
          <Field label="IPL 2026 team" value={p.ipl2026Team || 'None'} />
          <Field label="Base price" value={fmtL(p.basePriceLakh)} />
          <Field label="Auction set" value={p.auctionSet ? `${p.auctionSet} · lot #${p.auctionSr}` : null} />
          <Field label="Data" value={p.statsSource === 'estimated' ? 'No T20 data (role average)' : `${Object.keys(comps).length || 1} competition${Object.keys(comps).length === 1 ? '' : 's'}`} />
          <Field label="Cricsheet ID" value={p.cricsheetId} />
        </div>

        <div className="mt-4 space-y-3">
          {p.batting && <BattingStats b={p.batting} />}
          {p.bowlingStats && Object.keys(p.bowlingStats).length > 0 && p.bowlingStats.balls > 0 && <BowlingStats b={p.bowlingStats} />}
          {p.statsSource === 'estimated' && <p className="text-xs text-amber">No ball-by-ball record found in IPL, T20Is, SMAT or the overseas leagues, so this player is rated as an average for their role.</p>}
          {Object.keys(comps).length > 0 && (
            <div>
              <div className="label mb-1">Balls by competition (batting + bowling)</div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(comps).sort((a, c) => c[1] - a[1]).map(([k, n]) => <span key={k} className="chip stat border-ink-600 text-slate-300">{k}: {n}</span>)}
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 rounded-xl border border-ink-700 bg-ink-950/60 p-3">
          <div className="label mb-2">Valued for {team.name}</div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2">
            <Field label="Smart bid range" value={v.affordable ? `${fmtL(v.minL)} – ${fmtL(v.maxL)}` : 'Out of reach'} />
            <Field label="Team need" value={`×${v.need}`} />
            <Field label="Scarcity" value={`×${v.scarcity}`} />
            <Field label="Venue fit" value={`×${v.venueFactor}`} />
          </div>
          <p className="mt-2 text-sm text-slate-300"><span className="font-semibold text-slate-100">Fit: </span>{v.rationale}</p>
          {v.venueNote && <p className="mt-1 flex items-center gap-1 text-xs text-slate-400"><MapPin size={12} /> {v.venueNote}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {available && onAdd && (
              <button className="btn-primary max-sm:w-full" disabled={inCart || !!addErr} title={addErr || ''} onClick={() => onAdd(v)}>
                <Plus size={16} /> {inCart ? 'In cart' : `Add to ${team.id} cart at ${fmtL(v.expectedL)}`}
              </button>
            )}
            <button className={`btn-ghost ${inCompare ? '!border-sky text-sky' : ''}`} onClick={() => onCompare(p.id)}>
              <Columns3 size={16} /> {inCompare ? 'In compare' : 'Compare'}
            </button>
          </div>
          {addErr && !inCart && <p className="mt-1 text-xs text-amber">{addErr}</p>}
        </div>

        <div className="mt-4 grid gap-4 [&>*]:min-w-0 lg:grid-cols-2">
          <div>
            <div className="label mb-1 flex items-center gap-1"><Users size={12} /> Who can bid, and how high</div>
            <div className="overflow-x-auto"><RivalBids rows={rivals} currentId={team.id} /></div>
          </div>
          <div>
            <div className="label mb-1 flex items-center gap-1"><GitBranch size={12} /> Backup chain for {team.id}</div>
            {backups.length ? (
              <ol className="space-y-1 text-xs">
                {backups.map((x, i) => (
                  <li key={x.player.id}>
                    <button className="flex items-start justify-between gap-2 w-full rounded-md bg-ink-850 px-2 py-1.5 text-left hover:bg-ink-800" onClick={() => onOpen(x.player.id)}>
                      <span className="min-w-0 flex-1 break-words text-slate-200">{i + 1}. {x.player.name} <span className="text-slate-500">({x.player.country}, impact {x.impact})</span></span>
                      <span className="stat shrink-0 text-pitch">{fmtL(x.minL)} – {fmtL(x.maxL)}</span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : <p className="text-xs text-slate-500">No affordable like-for-like option for {team.id}.</p>}
          </div>
        </div>
      </article>
    </div>
  );
}
