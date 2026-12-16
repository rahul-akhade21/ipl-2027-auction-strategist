import { useMemo, useState } from 'react';
import { ClipboardPaste, Check, Rss } from 'lucide-react';
import { fmtL } from '../lib/engine';
import { parseBulk } from '../lib/bulkImport';

const time = (iso) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '–');

/** Paste many results at once, and the auto-sync switch for the published live feed. */
export default function BulkImport({ allPool, sales, onBulk, feedOn, setFeedOn, feedInfo }) {
  const [text, setText] = useState('');
  const rows = useMemo(() => (text.trim() ? parseBulk(text, allPool, sales) : []), [text, allPool, sales]);
  const ok = rows.filter((r) => r.status === 'ok');

  const apply = () => {
    onBulk(ok.map((r) => ({ playerId: r.player.id, teamId: r.unsold ? null : r.teamId, priceL: r.unsold ? 0 : r.priceL })));
    setText('');
  };

  return (
    <section className="panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <ClipboardPaste size={16} className="text-pitch" /> Paste results in bulk
        </h2>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400" title="Checks the published results file every 30 seconds and adds new lots">
          <input type="checkbox" className="accent-[#22e39a]" checked={feedOn} onChange={(e) => setFeedOn(e.target.checked)} />
          <Rss size={14} className={feedOn && !feedInfo.error ? 'text-pitch' : 'text-slate-500'} />
          Live feed
          {feedOn && <span className="text-slate-500">{feedInfo.error ? '(not reachable)' : feedInfo.updatedAt ? `· ${feedInfo.count ?? 0} lots, updated ${time(feedInfo.updatedAt)}` : '· waiting for first results'}</span>}
        </label>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Copy lines from any live blog or results table and paste them here, one result per line. For example:
        <span className="stat text-slate-400"> Rishabh Pant sold to LSG for ₹27 crore</span>,
        <span className="stat text-slate-400"> Pant, LSG, 27</span> or
        <span className="stat text-slate-400"> Rahul Tripathi unsold</span>. Lines without a player are ignored.
      </p>
      <textarea className="field mt-2 h-28 font-mono text-xs" placeholder="Paste results here…" value={text} onChange={(e) => setText(e.target.value)} />
      {rows.length > 0 && (
        <>
          <ul className="mt-2 max-h-72 space-y-1 overflow-auto pr-1 text-xs">
            {rows.map((r, i) => (
              <li key={i} className="flex items-start justify-between gap-2 rounded-md bg-ink-850 px-2 py-1.5">
                <span className="min-w-0 flex-1 break-words">
                  {r.player ? <span className="font-semibold text-slate-100">{r.player.name}</span> : <span className="text-slate-500">{r.line}</span>}
                  {r.note && <span className={r.status === 'skip' ? 'text-flare' : 'text-amber'}> · {r.note}</span>}
                </span>
                <span className="stat shrink-0">
                  {r.status === 'dup' ? (
                    <span className="text-slate-500">Already logged</span>
                  ) : r.status === 'skip' ? (
                    <span className="text-flare">Skipped</span>
                  ) : r.unsold ? (
                    <span className="text-amber">Unsold</span>
                  ) : (
                    <span className="font-bold text-pitch">{r.teamId} {fmtL(r.priceL)}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button className="btn-primary" disabled={!ok.length} onClick={apply}>
              <Check size={16} /> Add {ok.length} lot{ok.length === 1 ? '' : 's'}
            </button>
            <span className="text-[11px] text-slate-500">{rows.length - ok.length} skipped or already logged. A new result for a logged player replaces the old one.</span>
          </div>
        </>
      )}
    </section>
  );
}
