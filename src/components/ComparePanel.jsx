import { useState } from 'react';
import { X, Columns3, ChevronUp, ChevronDown } from 'lucide-react';
import { fmtL } from '../lib/engine';

const rowsDef = [
  ['Age', (v) => v.player.age],
  ['Country', (v) => v.player.country],
  ['Role', (v) => v.player.primaryRole],
  ['Bowling', (v) => (v.player.bowling ? [v.player.bowling.arm, v.player.bowling.variety || v.player.bowling.spinType || v.player.bowling.phase, v.player.bowling.type].filter(Boolean).join(' ') : '—')],
  ['Base price', (v) => fmtL(v.player.basePriceLakh)],
  ['Impact', (v) => v.impact, 'max'],
  ['Team need', (v) => `×${v.need}`],
  ['Venue fit', (v) => `×${v.venueFactor}`],
  ['Smart bid range', (v) => (v.affordable ? `${fmtL(v.minL)} – ${fmtL(v.maxL)}` : 'Out of reach')],
  ['Bat: runs', (v) => v.player.batting?.runs],
  ['Bat: average', (v) => v.player.batting?.average, 'max'],
  ['Bat: strike rate', (v) => v.player.batting?.strikeRate, 'max'],
  ['Bat: death SR', (v) => v.player.batting?.deathSR, 'max'],
  ['Bowl: wickets', (v) => v.player.bowlingStats?.wickets, 'max'],
  ['Bowl: economy', (v) => v.player.bowlingStats?.economy, 'min'],
  ['Bowl: strike rate', (v) => v.player.bowlingStats?.strikeRate, 'min'],
  ['Bowl: dot %', (v) => v.player.bowlingStats?.dotBallPct, 'max'],
  ['Data', (v) => (v.player.statsSource === 'estimated' ? 'No T20 data (role average)' : Object.keys({ ...(v.player.batting?.competitions || {}), ...(v.player.bowlingStats?.competitions || {}) }).slice(0, 4).join(', ') || 'Cricsheet')],
];

/** Side-by-side comparison of up to 3 players, valued for the selected franchise. */
export default function ComparePanel({ items, team, onRemove, onClear }) {
  const [open, setOpen] = useState(() => typeof window === 'undefined' || window.innerWidth >= 1024);
  if (!items.length) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-600 bg-ink-950/95 shadow-2xl backdrop-blur">
      <div className="mx-auto max-h-[60vh] max-w-[1600px] overflow-auto px-3 py-3 lg:max-h-[45vh] sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <button className="flex min-w-0 items-center gap-2 text-left text-sm font-bold text-white" onClick={() => setOpen(!open)} aria-expanded={open}>
            <Columns3 size={16} className="shrink-0 text-sky" />
            <span className="truncate">Compare ({items.length}/3) · for {team.id}{!open ? `: ${items.map((v) => v.player.name.split(' ').slice(-1)[0]).join(' vs ')}` : ''}</span>
            {open ? <ChevronDown size={16} className="shrink-0" /> : <ChevronUp size={16} className="shrink-0" />}
          </button>
          <button className="btn-ghost shrink-0 !px-2 !py-1 text-xs" onClick={onClear}>Close</button>
        </div>
        {open && <table className="mt-2 w-full min-w-[300px] text-xs">
          <thead>
            <tr>
              <th className="w-24 sm:w-36" />
              {items.map((v) => (
                <th key={v.player.id} className="px-2 py-1 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white sm:text-sm">{v.player.name}</span>
                    <button className="text-slate-500 hover:text-flare" onClick={() => onRemove(v.player.id)} aria-label={`Remove ${v.player.name}`}><X size={14} /></button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowsDef.map(([label, get, best]) => {
              const vals = items.map(get);
              const nums = vals.filter((x) => typeof x === 'number');
              const target = best && nums.length > 1 ? (best === 'max' ? Math.max(...nums) : Math.min(...nums)) : null;
              return (
                <tr key={label} className="border-t border-ink-700">
                  <td className="py-1 pr-2 align-top text-slate-500">{label}</td>
                  {vals.map((x, i) => (
                    <td key={i} className={`stat px-2 py-1 ${target != null && x === target ? 'font-bold text-pitch' : 'text-slate-200'}`}>{x ?? '—'}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>}
      </div>
    </div>
  );
}
