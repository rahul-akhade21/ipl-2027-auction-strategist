// Small hand-built players and teams so the tests don't depend on the real 301-player pool.
export const bat = (over = {}) => ({ matches: 60, balls: 900, runs: 1300, average: 28, strikeRate: 140, boundaryPct: 17, deathSR: 170, ...over });
export const bowl = (over = {}) => ({ matches: 50, balls: 1100, wickets: 55, economy: 8.2, strikeRate: 20, dotBallPct: 38, ...over });

export function player(over = {}) {
  return {
    id: 'X1', name: 'Test Batter', age: 27, country: 'India', nationality: 'Indian', capped: true,
    basePriceLakh: 100, primaryRole: 'Batter', battingHand: 'Right', battingOrder: 'Top Order',
    bowling: null, batting: bat(), bowlingStats: null, statsSource: 'cricsheet', ...over,
  };
}
export const overseasPacer = (over = {}) => player({
  id: 'O1', name: 'Over Seas', country: 'Australia', nationality: 'Overseas', primaryRole: 'Bowler', battingOrder: null,
  bowling: { type: 'Pace', arm: 'Right-arm', phase: 'Death' }, batting: null, bowlingStats: bowl(), basePriceLakh: 200, ...over,
});

export function team(over = {}) {
  return {
    id: 'AAA', name: 'Test XI', color: '#000', remainingPurseCr: 20, slotsLeft: 6, overseasSlotsLeft: 2,
    squadSize: 19, overseasInSquad: 6, retained: [{ name: 'Someone Retained', role: 'Batter', overseas: false, bowling: null }], ...over,
  };
}
