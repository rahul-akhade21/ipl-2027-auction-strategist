import { useState } from 'react';
import { Crown, Gem, Plus, Sparkles, TrendingUp, Check, AlertTriangle, Columns3, GitBranch, MapPin, Users } from 'lucide-react';
import { fmtL, roleTags } from '../lib/engine';

const BADGE = {
  Marquee: { cls: 'border-amber/50 bg-amber/10 text-amber', Icon: Crown },
  'Smart Value': { cls: 'border-sky/50 bg-sky/10 text-sky', Icon: TrendingUp },
  'Uncapped Bargain': { cls: 'border-pitch/50 bg-pitch/10 text-pitch', Icon: Gem },
};

function Stat({ label, value, hi }) {
  return (
    <div className="min-w-0 rounded-lg bg-ink-850 px-2 py-1.5">
      <div className="text-[10px] uppercase leading-tight tracking-wider text-slate-500">{label}</div>
      <div className={`stat text-sm font-semibold ${hi ? 'text-pitch' : 'text-slate-100'}`}>{value ?? '—'}</div>
    </div>
  );
}

const SRC = {
  cricsheet: { text: 'IPL + T20I', cls: 'text-pitch' },
  smat: { text: 'SMAT career', cls: 'text-sky' },
  estimated: { text: 'No T20 data in Cricsheet (rated as role average)', cls: 'text-amber' },
};
function compLabel(c, unit) {
  const names = Object.keys(c);
  const shown = names.slice(0, 3).join(' + ');
  const more = names.length > 3 ? ` +${names.length - 3} more` : '';
  const title = names.map((n) => `${n}: ${c[n]} ${unit}`).join(' · ');
  return { text: shown + more, title };
}
function SourceTag({ s, unit }) {
  const src = SRC[s.source] || SRC.estimated;
  const comps = s.competitions && Object.keys(s.competitions).length ? compLabel(s.competitions, unit) : null;
  return (
    <span className={`normal-case tracking-normal ${src.cls}`} title={comps ? `Balls by competition: ${comps.title}` : undefined}>
      {' '}· {comps ? comps.text : src.text}
      {s.span ? ` ${s.span}` : ''}
    </span>
  );
}
function Recent({ r, kind }) {
  if (!r) return null;
  return (
    <div className="mt-1 text-[11px] text-slate-400">
      Recent (2025–26):{' '}
      <span className="stat text-slate-200">
        {kind === 'bat' ? `SR ${r.strikeRate} off ${r.balls} balls` : `econ ${r.economy}, ${r.wickets} wkts in ${Math.round(r.balls / 6)} overs`}
      </span>
    </div>
  );
}

export function BattingStats({ b }) {
  if (!b) return null;
  return (
    <div>
      <div className="label mb-1">
        Batting
        <SourceTag s={b} unit="balls faced" />
      </div>
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-7">
        <Stat label="Mat" value={b.matches} />
        <Stat label="Runs" value={b.runs} />
        <Stat label="Avg" value={b.average} hi={b.average >= 30} />
        <Stat label="SR" value={b.strikeRate} hi={b.strikeRate >= 145} />
        <Stat label="Bdry %" value={b.boundaryPct} />
        <Stat label="PP SR" value={b.powerplaySR} />
        <Stat label="Death SR" value={b.deathSR} hi={b.deathSR >= 180} />
      </div>
      <Recent r={b.recent} kind="bat" />
    </div>
  );
}

export function BowlingStats({ b }) {
  if (!b) return null;
  return (
    <div>
      <div className="label mb-1">
        Bowling
        <SourceTag s={b} unit="balls bowled" />
      </div>
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
        <Stat label="Mat" value={b.matches} />
        <Stat label="Wkts" value={b.wickets} />
        <Stat label="Econ" value={b.economy} hi={b.economy <= 7.8} />
        <Stat label="Bowl SR" value={b.strikeRate} hi={b.strikeRate <= 18} />
        <Stat label="Dot %" value={b.dotBallPct} />
      </div>
      <Recent r={b.recent} kind="bowl" />
    </div>
  );
}

export default function PlayerCard({ v, rank, onAdd, inCart, addError, rivals, onCompare, inCompare, getBackups, onAddBackup, onOpen }) {
  const p = v.player;
  const [showBackups, setShowBackups] = useState(false);
  const backups = showBackups && getBackups ? getBackups(p) : [];
  const badge = BADGE[v.badge];
  const showBat = p.batting && p.primaryRole !== 'Bowler';
  const showBowl = p.bowlingStats && (p.primaryRole === 'Bowler' || p.primaryRole === 'All-Rounder');
  return (
    <article className="panel group relative overflow-hidden p-3 transition hover:border-ink-600 sm:p-4">
      <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-pitch/80 to-sky/40 opacity-60" />
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2 sm:gap-3">
          {rank != null && (
            <div className="stat grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-ink-600 bg-ink-850 text-sm font-bold text-slate-300">
              {rank}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="text-base font-bold text-white">{onOpen ? <button className="hover:text-pitch hover:underline" onClick={() => onOpen(p.id)} title="Open full profile">{p.name}</button> : p.name}</h3>
              <span className={`chip ${badge.cls}`}>
                <badge.Icon size={12} /> {v.badge}
              </span>
              {v.hiddenGem && (
                <span className="chip border-pitch/40 text-pitch">
                  <Sparkles size={12} /> Hidden Gem
                </span>
              )}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              Age {p.age} · {p.country} · {p.primaryRole}{p.availability ? <span className="text-amber"> · {p.availability}</span> : null}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {roleTags(p).map((t) => (
                <span key={t} className="chip border-ink-600 bg-ink-850 text-slate-300">{t}</span>
              ))}
            </div>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="label">Impact</div>
          <div className="stat text-2xl font-black text-white">{v.impact}</div>
          <div className="hidden text-[10px] text-slate-500 sm:block">
            scarcity ×{v.scarcity} · need ×{v.need}
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {showBat && <BattingStats b={p.batting} />}
        {showBowl && <BowlingStats b={p.bowlingStats} />}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-ink-700 bg-ink-950/60 p-3 sm:grid-cols-3">
        <div>
          <div className="label">Base price</div>
          <div className="stat text-sm font-bold text-slate-100">{fmtL(p.basePriceLakh)}</div>
        </div>
        <div>
          <div className="label">Smart bid range</div>
          <div className="stat text-sm font-bold text-pitch">
            {fmtL(v.minL)} – {fmtL(v.maxL)}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <div className="label">% of purse (max)</div>
          <div className={`stat text-sm font-bold ${v.pctOfPurse > 40 ? 'text-flare' : v.pctOfPurse > 20 ? 'text-amber' : 'text-slate-100'}`}>
            {v.pctOfPurse.toFixed(1)}%
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <p className="max-w-2xl text-sm text-slate-300">
          <span className="font-semibold text-slate-100">Fit: </span>
          {v.rationale}
        </p>
        {onAdd && (
          <button
            className={`${inCart ? 'btn-ghost' : 'btn-primary'} max-sm:w-full`}
            disabled={inCart || !!addError}
            title={addError || ''}
            onClick={() => onAdd(v)}
          >
            {inCart ? <Check size={16} /> : <Plus size={16} />}
            {inCart ? 'In cart' : `Add at ${fmtL(v.expectedL)}`}
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        {v.venueNote && (
          <span className={`chip max-w-full whitespace-normal ${v.venueFactor >= 1 ? 'border-pitch/40 text-pitch' : 'border-amber/40 text-amber'}`} title={v.venueNote}>
            <MapPin size={12} /> Venue ×{v.venueFactor}: {v.venueNote}
          </span>
        )}
        {rivals && (
          <span className="flex flex-wrap items-center gap-1 text-slate-400">
            <Users size={13} className="text-amber" />
            {rivals.length ? (
              <>Likely rivals: {rivals.map((r) => <span key={r.team.id} className="stat font-semibold" style={{ color: r.team.color }} title={r.rationale}>{r.team.id} ≤{fmtL(r.ceilingL)}</span>).reduce((a, b) => [a, ', ', b])}</>
            ) : (
              'No other team looks keen'
            )}
          </span>
        )}
        <span className="flex w-full gap-1.5 sm:ml-auto sm:w-auto">
          {getBackups && (
            <button className="btn-ghost !px-2 !py-1 text-xs max-sm:flex-1" onClick={() => setShowBackups(!showBackups)}>
              <GitBranch size={13} /> {showBackups ? 'Hide backups' : 'Backup chain'}
            </button>
          )}
          {onCompare && (
            <button className={`btn-ghost !px-2 !py-1 text-xs max-sm:flex-1 ${inCompare ? '!border-sky text-sky' : ''}`} onClick={() => onCompare(p.id)}>
              <Columns3 size={13} /> {inCompare ? 'Comparing' : 'Compare'}
            </button>
          )}
        </span>
      </div>
      {showBackups && (
        <div className="mt-2 rounded-lg border border-ink-700 bg-ink-950/50 p-2">
          <div className="label mb-1">If {p.name} goes elsewhere, go for:</div>
          {backups.length ? (
            <ol className="space-y-1 text-xs">
              {backups.map((b, i) => (
                <li key={b.player.id} className="flex items-start justify-between gap-2 rounded-md bg-ink-850 px-2 py-1">
                  <span className="min-w-0 flex-1 break-words text-slate-200">
                    {i + 1}. {b.player.name} <span className="text-slate-500">({b.player.country}, age {b.player.age}, impact {b.impact})</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="stat text-pitch">{fmtL(b.minL)} – {fmtL(b.maxL)}</span>
                    {onAddBackup && <button className="text-slate-400 hover:text-pitch" title={`Add ${b.player.name} to cart`} onClick={() => onAddBackup(b)}><Plus size={14} /></button>}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-xs text-slate-500">No affordable like-for-like option left in the pool.</p>
          )}
        </div>
      )}
      {addError && !inCart && (
        <div className="mt-2 flex items-center gap-1.5 text-xs text-amber">
          <AlertTriangle size={13} /> {addError}
        </div>
      )}
    </article>
  );
}
