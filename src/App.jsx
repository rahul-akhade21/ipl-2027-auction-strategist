import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Target, SlidersHorizontal, Gem, AlertTriangle, Database, Gavel, Radio, Shirt, MapPin, ChevronDown, Trophy, BookUser } from 'lucide-react';
import teamsData from './data/teams_2027.json';
import poolData from './data/auction_pool_2027.json';
import venuesData from './data/venues_2027.json';
import resultsData from './data/auction_results_2027.json';
import TeamPanel from './components/TeamPanel';
import TeamBuys from './components/TeamBuys';
import PlayerCard from './components/PlayerCard';
import FilterFields from './components/FilterFields';
import LiveAuction from './components/LiveAuction';
import SquadView from './components/SquadView';
import ComparePanel from './components/ComparePanel';
import AuctionResults from './components/AuctionResults';
import PlayersDirectory, { squadRows } from './components/PlayersDirectory';
import { PlayerSearchBox, PlayerProfile } from './components/PlayerSearch';
import { emptyFilter, toEngineFilter } from './lib/filters';
import { computeScarcity, eligiblePool, rankForFilter, fmtL, teamState, valuePlayer, rivalBids, backupChain } from './lib/engine';
import { loadSales, saveSales, applySales, rivalSummary } from './lib/live';
import { fetchFeed, newFromFeed } from './lib/feed';

const TEAMS = teamsData.teams;
const ALL_PLAYERS = poolData.players;
// Players who opted out are hidden everywhere, but stay findable for the sales log and live feed.
const POOL = ALL_PLAYERS.filter((p) => !p.withdrawn);
const WITHDRAWN = ALL_PLAYERS.length - POOL.length;
const ESTIMATED = POOL.filter((p) => p.statsSource === 'estimated').length;
const POOL_BY_ID = Object.fromEntries(ALL_PLAYERS.map((p) => [p.id, p]));
const VENUES = venuesData.venues;
const UI_KEY = 'ipl2027-ui-v1';
const NO_CART = [];
// The auction is over: the final result is baked in (src/data/auction_results_2027.json) and replaces the
// live sales log, so every visitor sees the same final squads. Set _meta.final to false to log lots again.
const FINAL = !!resultsData._meta?.final;
const FINAL_SALES = [...resultsData.sales, ...resultsData.unsold].map((s, i) => ({ playerId: s.playerId, teamId: s.teamId || null, priceL: s.teamId ? s.priceL : 0, id: `final-${i}`, src: 'final' }));
const loadUi = () => {
  try {
    return JSON.parse(localStorage.getItem(UI_KEY) || '{}');
  } catch {
    return {};
  }
};

export default function App() {
  const [teamId, setTeamId] = useState('GT');
  const [mode, setMode] = useState(FINAL ? 'R' : 'C');
  const [dirQuery, setDirQuery] = useState('');
  const [filter, setFilter] = useState({ ...emptyFilter(), role: 'Bowler', bowlType: 'Pace' });
  const [limit, setLimit] = useState(8);
  const [toast, setToast] = useState(null);
  const [sales, setSales] = useState(() => (FINAL ? FINAL_SALES : loadSales()));
  const [budgetCapCr, setBudgetCapCr] = useState(0); // 0 = off
  const [bargainsOnly, setBargainsOnly] = useState(false);
  const [includeUnsold, setIncludeUnsold] = useState(FINAL); // after the auction, unsold players are the replacement pool
  const [feedOn, setFeedOn] = useState(() => !FINAL && (loadUi().feedOn ?? true));
  const [feedInfo, setFeedInfo] = useState({});
  const [venueWeight, setVenueWeight] = useState(() => loadUi().venueWeight ?? 0.5);
  const [compareIds, setCompareIds] = useState([]);
  const [profileId, setProfileId] = useState(null);
  const [showNote, setShowNote] = useState(() => typeof window === 'undefined' || window.innerWidth >= 768);

  // Live auction: apply every logged sale to purses, slots and rosters. Everything downstream uses liveTeams.
  const liveTeams = useMemo(() => applySales(TEAMS, sales, POOL_BY_ID), [sales]);
  const unsoldSet = useMemo(() => {
    const last = {};
    for (const s of sales) last[s.playerId] = s.teamId;
    return new Set(Object.entries(last).filter(([, t]) => !t).map(([id]) => id));
  }, [sales]);

  const team = useMemo(() => liveTeams.find((t) => t.id === teamId), [liveTeams, teamId]);
  const cart = NO_CART; // the mock-auction cart was removed; live sales drive everything
  const st = teamState(team, cart);

  useEffect(() => { if (!FINAL) saveSales(sales); }, [sales]);
  useEffect(() => {
    if (!profileId) return;
    const onKey = (e) => e.key === 'Escape' && setProfileId(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [profileId]);
  useEffect(() => {
    try {
      localStorage.setItem(UI_KEY, JSON.stringify({ venueWeight, feedOn }));
    } catch {
      /* ignore */
    }
  }, [venueWeight, feedOn]);


  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Players retained/traded by ANY franchise never appear. Players in ANY team's mock cart are also removed.
  // Sold players join their buyer's roster (so they drop out via the retained list); unsold ones are parked unless re-opened.
  const pool = useMemo(() => eligiblePool(POOL, liveTeams, []).filter((p) => includeUnsold || !unsoldSet.has(p.id)), [liveTeams, unsoldSet, includeUnsold]);
  const lotPool = useMemo(() => eligiblePool(POOL, liveTeams, []).filter((p) => includeUnsold || !unsoldSet.has(p.id)), [liveTeams, unsoldSet, includeUnsold]);
  const scarcity = useMemo(() => computeScarcity(pool, liveTeams), [pool, liveTeams]);
  const ctx = useMemo(() => ({ scarcity, cart, venues: VENUES, venueWeight }), [scarcity, cart, venueWeight]);
  const venue = VENUES[teamId];

  const logSale = (s) => {
    const p = POOL_BY_ID[s.playerId];
    setSales((prev) => [...prev, { ...s, id: `${Date.now()}-${prev.length}`, at: new Date().toISOString() }]);
    setToast({ tone: 'ok', msg: s.teamId ? `${p.name} sold to ${s.teamId} for ${fmtL(s.priceL)}` : `${p.name} unsold` });
  };
  // Bulk lots (paste import or the published feed). A new outcome for a player replaces any earlier entry for them.
  const addLots = (lots, quiet = false) => {
    if (!lots.length) return;
    const ids = new Set(lots.map((l) => l.playerId));
    const stamp = Date.now();
    setSales((prev) => [...prev.filter((s) => !ids.has(s.playerId)), ...lots.map((l, i) => ({ ...l, id: `${stamp}-b${i}`, at: new Date().toISOString() }))]);
    if (!quiet || lots.length) setToast({ tone: 'ok', msg: `${lots.length} lot${lots.length > 1 ? 's' : ''} added${quiet ? ' from the live feed' : ''}` });
  };
  const salesRef = useRef(sales);
  salesRef.current = sales;
  useEffect(() => {
    if (!feedOn || FINAL) return;
    let stop = false;
    const tick = async () => {
      try {
        const f = await fetchFeed();
        if (stop) return;
        const fresh = newFromFeed(f.sales, salesRef.current, POOL_BY_ID);
        setFeedInfo({ updatedAt: f.updatedAt, current: f.current, status: f.status, checkedAt: new Date().toISOString(), count: f.sales.length, error: null });
        if (fresh.length) addLots(fresh, true);
      } catch (e) {
        if (!stop) setFeedInfo((x) => ({ ...x, checkedAt: new Date().toISOString(), error: String(e.message || e) }));
      }
    };
    tick();
    const t = setInterval(tick, 30000);
    return () => { stop = true; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedOn]);
  const undoSale = (id) => setSales((prev) => prev.filter((s) => s.id !== id));
  const toggleCompare = (id) => {
    if (compareIds.includes(id)) return setCompareIds(compareIds.filter((x) => x !== id));
    if (compareIds.length >= 3) return setToast({ tone: 'warn', msg: 'Compare holds 3 players. Remove one first.' });
    setCompareIds([...compareIds, id]);
  };
  const compareItems = useMemo(() => compareIds.map((id) => POOL_BY_ID[id]).filter(Boolean).map((p) => valuePlayer(p, team, ctx)), [compareIds, team, ctx]);
  const getBackups = (p) => backupChain(p, pool, team, ctx, 4);
  const findFor = (find) => {
    setFilter({ ...emptyFilter(), ...find });
    setMode('A');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const profileStatus = (p) => {
    const last = [...sales].reverse().find((x) => x.playerId === p.id);
    if (last?.teamId) return { kind: 'sold', text: `Sold to ${last.teamId} for ${fmtL(last.priceL)}`, tone: 'border-pitch/50 text-pitch' };
    if (last) return { kind: includeUnsold ? 'available' : 'unsold', text: FINAL ? 'Unsold at the auction (available as a replacement)' : includeUnsold ? 'Unsold, back in the pool' : 'Unsold', tone: 'border-amber/50 text-amber' };
    if (TEAMS.some((t) => t.retained.some((r) => r.name.toLowerCase().replace(/[^a-z]/g, '') === p.name.toLowerCase().replace(/[^a-z]/g, '')))) return { kind: 'retained', text: 'Already on a franchise roster', tone: 'border-ink-600 text-slate-400' };
    return { kind: 'available', text: 'Available', tone: 'border-pitch/50 text-pitch' };
  };

  // Every player in an IPL 2027 squad, plus the auction players who went unsold, for search and the directory.
  const dirRows = useMemo(() => squadRows(liveTeams, POOL_BY_ID), [liveTeams]);
  const searchItems = useMemo(() => {
    const inSquad = new Set(dirRows.filter((r) => r.playerId).map((r) => r.playerId));
    return [
      ...dirRows.map((r) => ({ key: r.key, id: r.playerId, name: r.name, nationality: r.overseas ? 'Overseas' : 'Indian', aka: r.aka, sub: `${r.teamId} · ${r.role} · ${r.how === 'bought' ? `bought ${fmtL(r.priceL)}` : r.how}` })),
      ...POOL.filter((p) => !inSquad.has(p.id)).map((p) => ({ ...p, sub: `${unsoldSet.has(p.id) ? 'Unsold' : 'Auction pool'} · ${p.primaryRole} · ${p.country}` })),
    ];
  }, [dirRows, unsoldSet]);
  const openSearch = (id, item) => {
    if (id && POOL_BY_ID[id]) return setProfileId(id);
    setDirQuery(item.name);
    setMode('P');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const openTeam = (id) => { setTeamId(id); setMode('D'); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const globalFilter = useMemo(() => {
    const g = {};
    if (bargainsOnly) g.bargainsOnly = true;
    if (budgetCapCr > 0) g.budgetCapL = Math.round(budgetCapCr * 100);
    return g;
  }, [bargainsOnly, budgetCapCr]);
  const budgetMax = Math.max(1, Math.ceil(st.maxSingleBidL / 100));

  const results = useMemo(
    () => (mode === 'A' ? rankForFilter(pool, team, ctx, { ...toEngineFilter(filter), ...globalFilter }, limit) : []),
    [mode, pool, team, ctx, filter, globalFilter, limit],
  );



  return (
    <div className="mx-auto max-w-[1600px] px-3 pb-16 pt-4 sm:px-5 sm:pt-5 lg:px-6">
      {/* Header */}
      <header className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center sm:h-11 sm:w-11 rounded-xl border border-pitch/40 bg-pitch/10">
            <Gavel className="text-pitch" size={22} />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-black leading-tight tracking-tight text-white sm:text-xl">
              IPL 2027 Auction Squad &amp; Scouting Strategist
            </h1>
            <p className="mt-0.5 text-[11px] text-slate-400 sm:text-xs">
              TATA IPL 2027 Mini-Auction · 16 Dec 2026 · {poolData._meta.auction.venue} · {FINAL ? `Final: ${resultsData._meta.sold} sold, ${resultsData._meta.unsold} unsold · ${dirRows.length} players in 10 squads` : `${pool.length} eligible of ${poolData._meta.auction.shortlisted} shortlisted · data as of ${teamsData._meta.asOf}`}
            </p>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:flex xl:items-center xl:gap-3">
        <PlayerSearchBox players={searchItems} onOpen={openSearch} />
        <label className="flex min-w-0 items-center gap-2">
          <span className="label hidden sm:inline">Franchise</span>
          <select className="field min-w-0 font-semibold xl:!w-80" aria-label="Franchise" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            {liveTeams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id} · {t.name}
              </option>
            ))}
          </select>
        </label>
        </div>
      </header>

      <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber/30 bg-amber/5 px-3 py-2 text-xs text-amber/90">
        <Database size={14} className="mt-0.5 shrink-0" />
        {!showNote ? (
          <button className="flex flex-1 items-center justify-between text-left" onClick={() => setShowNote(true)}>
            <span>{FINAL ? 'Final squads (ESPNcricinfo, 17 Dec) · ' : ''}Data: Cricsheet ball-by-ball to Dec 2026 · {ESTIMATED} of {POOL.length} players have no T20 data</span>
            <ChevronDown size={14} />
          </button>
        ) : (
        <span>
          {FINAL && <b>The auction is over. Squads, prices and purses are the final result from ESPNcricinfo's sold, unsold and squad lists (17 Dec 2026). </b>}
          Rosters, purses and base prices reflect published Dec 2026 reports. Stats are real men's ball-by-ball numbers from Cricsheet (to Dec 2026), pooled across IPL, Full-Member T20Is, SMAT and the BBL, CPL, SA20, Hundred, ILT20, MLC, Blast, PSL, BPL and LPL. Hover a card's source tag for the per-league split.{' '}
          {POOL.length} players are in the pool{WITHDRAWN ? ` (${WITHDRAWN} who opted out are hidden)` : ''}. <b>{ESTIMATED} have no match in any of these sources</b> and are rated as a T20 role average, tagged on each card. Rates from small samples are shrunk toward a T20 average before ranking.
        </span>
        )}
      </div>

      {/* Phone / tablet: sticky purse summary */}
      <div className="sticky top-0 z-30 -mx-3 mt-3 border-b border-ink-700 bg-ink-950/90 px-3 py-2 backdrop-blur sm:-mx-5 sm:px-5 lg:hidden">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="flex min-w-0 items-center gap-2">
            <span className="h-3 w-1.5 shrink-0 rounded-full" style={{ background: team.color }} />
            <b className="text-white">{team.id}</b>
            <span className="stat text-pitch">{fmtL(st.purseL)}</span>
            <span className="text-slate-400">· {st.slotsLeft} slots · {st.ovsLeft} OS</span>
          </span>
        </div>
      </div>

      {/* Phones/tablets: one column (team, main, cart, settings). Laptops: sidebar + main. Wide screens: three columns. */}
      <div className="layout-grid mt-4 grid items-start gap-4 sm:gap-5 lg:mt-5">
        <div className="min-w-0 [grid-area:team]">
          <TeamPanel team={team} cart={cart} />
        </div>
        <aside className="min-w-0 space-y-5 [grid-area:side]">
          <section className="panel p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <SlidersHorizontal size={16} className="text-pitch" /> Global constraints
            </h2>
            <label className="mt-3 block">
              <div className="flex justify-between">
                <span className="label">Max budget cap per player</span>
                <span className="stat text-xs font-bold text-pitch">{budgetCapCr ? `₹${budgetCapCr} Cr` : 'Off'}</span>
              </div>
              <input type="range" className="mt-2 w-full" min={0} max={budgetMax} step={0.25} value={Math.min(budgetCapCr, budgetMax)} onChange={(e) => setBudgetCapCr(Number(e.target.value))} />
            </label>
            <label className="mt-4 block">
              <div className="flex justify-between">
                <span className="label flex items-center gap-1"><MapPin size={12} /> Home-venue weighting</span>
                <span className="stat text-xs font-bold text-pitch">{venueWeight ? `${Math.round(venueWeight * 100)}%` : 'Off'}</span>
              </div>
              <input type="range" className="mt-2 w-full" min={0} max={1} step={0.05} value={venueWeight} onChange={(e) => setVenueWeight(Number(e.target.value))} />
              {venue && (
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  {venue.name}: {venue.rpo} runs/over, {venue.boundaryPct}% boundaries ({venue.matches} IPL games 2023–26) · {venue.assist === 'neutral' ? 'neutral' : `${venue.assist}-friendly`}, {venue.size} ground · {venue.note}
                </p>
              )}
            </label>
            <label className="mt-3 flex cursor-pointer items-center justify-between rounded-lg border border-ink-700 bg-ink-850 px-3 py-2">
              <span className="flex items-center gap-2 text-sm text-slate-200">
                <Gem size={15} className="text-pitch" /> Scout young/uncapped bargains only
              </span>
              <input type="checkbox" className="h-4 w-4 accent-[#22e39a]" checked={bargainsOnly} onChange={(e) => setBargainsOnly(e.target.checked)} />
            </label>
          </section>
          <ScarcityPanel scarcity={scarcity} />
        </aside>

        {/* Main column */}
        <main className="min-w-0 space-y-4 [grid-area:main] sm:space-y-5">
          <div className={`panel grid gap-1 p-1 ${FINAL ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
            {(FINAL
              ? [
                ['R', Trophy, 'Auction Result'],
                ['P', BookUser, `All Players (${dirRows.length})`],
                ['D', Shirt, 'Best XI'],
                ['A', Target, 'Unsold Scout'],
              ]
              : [
                ['A', Target, 'Role Deep-Dive'],
                ['C', Radio, `Live Auction${sales.length ? ` (${sales.length})` : ''}`],
                ['D', Shirt, 'Best XI'],
              ]
            ).map(([m, Icon, label]) => (
              <button key={m} onClick={() => setMode(m)} className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[13px] font-semibold transition sm:text-sm ${mode === m ? 'bg-pitch text-ink-950' : 'text-slate-400 hover:text-white'}`}>
                <Icon size={16} className="shrink-0" /> <span className="min-w-0 text-center leading-tight">{label}</span>
              </button>
            ))}
          </div>

          {mode === 'A' ? (
            <>
              <section className="panel p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                    <Target size={16} className="text-pitch" /> Requirement filters
                  </h2>
                  <label className="flex shrink-0 items-center gap-2 whitespace-nowrap text-xs text-slate-400">
                    Show top
                    <select className="field !w-16 !py-1" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
                      {[5, 8, 10].map((n) => <option key={n}>{n}</option>)}
                    </select>
                  </label>
                </div>
                <FilterFields f={filter} set={setFilter} compact />
              </section>

              {st.slotsLeft === 0 ? (
                <Empty msg={`${team.id} have no squad slots left `} />
              ) : results.length === 0 ? (
                <Empty msg="No affordable players match these filters. Loosen a filter or raise the budget cap." />
              ) : (
                <div className="space-y-3">
                  {results.map((v, i) => (
                    <PlayerCard
                      key={v.player.id}
                      v={v}
                      rank={i + 1}
                      rivals={rivalSummary(rivalBids(v.player, liveTeams, ctx), team.id)}
                      onCompare={toggleCompare}
                      inCompare={compareIds.includes(v.player.id)}
                      getBackups={getBackups}
                      onOpen={setProfileId}
                    />
                  ))}
                </div>
              )}
            </>
          ) : mode === 'R' ? (
            <AuctionResults teams={liveTeams} sales={sales} poolById={POOL_BY_ID} meta={{ ...resultsData._meta, venue: poolData._meta.auction.venue }} onOpen={setProfileId} onTeam={openTeam} onToast={setToast} />
          ) : mode === 'P' ? (
            <PlayersDirectory rows={dirRows} teams={liveTeams} query={dirQuery} setQuery={setDirQuery} onOpen={setProfileId} onToast={setToast} />
          ) : mode === 'C' ? (
            <LiveAuction
              teams={liveTeams}
              team={team}
              lotPool={lotPool}
              pool={pool}
              poolById={POOL_BY_ID}
              ctx={ctx}
              sales={sales}
              onSell={logSale}
              onBulk={addLots}
              allPool={ALL_PLAYERS}
              feedOn={feedOn}
              setFeedOn={setFeedOn}
              feedInfo={feedInfo}
              onUndo={undoSale}
              onReset={() => setSales([])}
              includeUnsold={includeUnsold}
              setIncludeUnsold={setIncludeUnsold}
              onCompare={toggleCompare}
              onToast={setToast}
            />
          ) : (
            <SquadView team={team} cart={cart} poolById={POOL_BY_ID} venue={venue} onFind={findFor} onToast={setToast} />
          )}
        </main>

        {/* Right column */}
        <aside id="cart" className="min-w-0 scroll-mt-14 [grid-area:cart]">
          <div className="xl:sticky xl:top-5">
            <TeamBuys team={team} />
          </div>
        </aside>
      </div>

      {profileId && POOL_BY_ID[profileId] && (
        <PlayerProfile
          player={POOL_BY_ID[profileId]}
          team={team}
          teams={liveTeams}
          pool={pool}
          cart={cart}
          ctx={ctx}
          status={profileStatus(POOL_BY_ID[profileId])}
          onClose={() => setProfileId(null)}
          onCompare={toggleCompare}
          inCompare={compareIds.includes(profileId)}
          onOpen={setProfileId}
        />
      )}
      <ComparePanel items={compareItems} team={team} onRemove={toggleCompare} onClear={() => setCompareIds([])} />
      {compareItems.length > 0 && <div className="h-16 lg:h-72" />}

      {toast && (
        <div className={`fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-xl border px-4 py-2.5 text-sm font-semibold shadow-2xl ${toast.tone === 'ok' ? 'border-pitch/40 bg-ink-900 text-pitch' : 'border-amber/40 bg-ink-900 text-amber'}`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function Empty({ msg }) {
  return (
    <div className="panel flex items-center gap-2 p-6 text-sm text-slate-400">
      <AlertTriangle size={16} className="text-amber" /> {msg}
    </div>
  );
}

const SCARCITY_LABEL = {
  'BAT-Top Order': 'Top-order bat', 'BAT-Middle Order': 'Middle-order bat', 'BAT-Finisher': 'Finisher', WK: 'Keeper',
  'AR-Pace': 'Pace all-rounder', 'AR-Spin': 'Spin all-rounder', 'BOWL-NewBallPace': 'New-ball pace', 'BOWL-DeathPace': 'Death pace',
  'BOWL-WristSpin': 'Wrist-spin', 'BOWL-FingerSpin': 'Finger-spin',
};
function ScarcityPanel({ scarcity }) {
  const rows = Object.entries(scarcity).sort((a, b) => b[1].multiplier - a[1].multiplier);
  return (
    <section className="panel p-4">
      <h2 className="flex items-center gap-2 text-sm font-bold text-white">
        <Activity size={16} className="text-pitch" /> Pool scarcity index
      </h2>
      <p className="mt-1 text-[11px] text-slate-500">League-wide demand (open slots across all teams) vs quality supply. Higher = pricier.</p>
      <ul className="mt-3 space-y-1.5">
        {rows.map(([k, s]) => (
          <li key={k} className="text-xs">
            <div className="flex justify-between">
              <span className="text-slate-300">{SCARCITY_LABEL[k]}</span>
              <span className={`stat font-bold ${s.multiplier >= 1.15 ? 'text-flare' : s.multiplier >= 1 ? 'text-amber' : 'text-pitch'}`}>×{s.multiplier}</span>
            </div>
            <div className="mt-0.5 h-1.5 rounded-full bg-ink-800">
              <div className={`h-full rounded-full ${s.multiplier >= 1.15 ? 'bg-flare' : s.multiplier >= 1 ? 'bg-amber' : 'bg-pitch'}`} style={{ width: `${((s.multiplier - 0.8) / 0.6) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
