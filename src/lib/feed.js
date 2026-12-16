// Published live feed: live_sales.json sits next to index.html and is republished during the auction.
// The app polls it and merges any lot it hasn't logged yet, so the hosted page updates without a reload.
export const FEED_URL = './live_sales.json';

export async function fetchFeed() {
  const r = await fetch(`${FEED_URL}?t=${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = await r.json();
  return { updatedAt: j.updatedAt || null, current: j.current || null, status: j.status || null, sales: Array.isArray(j.sales) ? j.sales : [] };
}

/** Lots in the feed that the local log doesn't have yet (same player + same outcome counts as logged). */
export function newFromFeed(feedSales, localSales, poolById) {
  const last = {};
  for (const s of localSales) last[s.playerId] = s;
  return feedSales.filter((f) => {
    if (!poolById[f.playerId]) return false;
    const l = last[f.playerId];
    if (!l) return true;
    return l.teamId !== (f.teamId || null) || (f.teamId && l.priceL !== f.priceL);
  }).map((f) => ({ playerId: f.playerId, teamId: f.teamId || null, priceL: f.teamId ? f.priceL : 0, src: 'feed' }));
}
