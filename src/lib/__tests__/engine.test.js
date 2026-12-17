import { describe, it, expect } from 'vitest';
import { teamState, valuePlayer, canAdd, computeScarcity, rankForFilter, teamFit, adjBatting, adjBowling, battingScore, impactScore, MIN_BASE_L } from '../engine';
import { player, overseasPacer, team, bat, bowl } from './fixtures';

const ctxFor = (pool, teams) => ({ scarcity: computeScarcity(pool, teams), cart: [] });

describe('purse guard', () => {
  it('reserves ₹30 L for every other open slot and never goes negative', () => {
    expect(teamState(team({ remainingPurseCr: 5, slotsLeft: 6 }), []).maxSingleBidL).toBe(500 - 5 * MIN_BASE_L);
    for (const purse of [0, 0.3, 0.9, 1.2, 2, 10, 50]) {
      for (const slots of [0, 1, 2, 5, 10, 25]) {
        const st = teamState(team({ remainingPurseCr: purse, slotsLeft: slots }), []);
        expect(st.maxSingleBidL).toBeGreaterThanOrEqual(0);
        if (slots === 0) expect(st.maxSingleBidL).toBe(0);
      }
    }
  });

  it('caps the Smart Bid Range at the guard and flags players a team cannot afford', () => {
    const p = player({ basePriceLakh: 30, batting: bat({ strikeRate: 165, balls: 2500, average: 34 }) });
    const rich = team({ remainingPurseCr: 3, slotsLeft: 5 });
    const v = valuePlayer(p, rich, ctxFor([p], [rich]));
    expect(v.maxL).toBeLessThanOrEqual(teamState(rich, []).maxSingleBidL);
    expect(v.minL).toBeLessThanOrEqual(v.maxL);

    const broke = team({ remainingPurseCr: 1.2, slotsLeft: 5 }); // 120 L − 4 × 30 L = 0 for one bid
    const big = player({ basePriceLakh: 200 });
    expect(valuePlayer(big, broke, ctxFor([big], [broke])).affordable).toBe(false);
    expect(canAdd(broke, [], big, 200)).toMatch(/too little/);
  });

  it('accounts for cart spend when computing the remaining purse', () => {
    const t = team({ remainingPurseCr: 10, slotsLeft: 4 });
    const cart = [{ player: player({ id: 'C1' }), bidL: 400 }];
    const st = teamState(t, cart);
    expect(st.purseL).toBe(600);
    expect(st.slotsLeft).toBe(3);
    expect(st.maxSingleBidL).toBe(600 - 2 * MIN_BASE_L);
  });
});

describe('overseas slots', () => {
  it('blocks an overseas buy when no overseas slot is left', () => {
    const p = overseasPacer();
    expect(canAdd(team({ overseasSlotsLeft: 0 }), [], p, 200)).toMatch(/overseas/i);
    expect(canAdd(team({ overseasSlotsLeft: 1 }), [], p, 200)).toBeNull();
    // an Indian player is unaffected
    expect(canAdd(team({ overseasSlotsLeft: 0 }), [], player(), 100)).toBeNull();
  });

  it('counts overseas players already in the cart', () => {
    const t = team({ overseasSlotsLeft: 1 });
    const cart = [{ player: overseasPacer({ id: 'O2' }), bidL: 200 }];
    expect(teamState(t, cart).ovsLeft).toBe(0);
    expect(canAdd(t, cart, overseasPacer(), 200)).toMatch(/overseas/i);
  });

  it('drops overseas players from rankings when the slots are gone and marks down the last slot', () => {
    const pool = [overseasPacer(), player({ id: 'I1', name: 'Indian Pacer', primaryRole: 'Bowler', battingOrder: null, bowling: { type: 'Pace', arm: 'Right-arm', phase: 'Death' }, batting: null, bowlingStats: bowl() })];
    const full = team({ overseasSlotsLeft: 0 });
    const ranked = rankForFilter(pool, full, ctxFor(pool, [full]), { role: 'Bowler' });
    expect(ranked.map((v) => v.player.id)).toEqual(['I1']);

    const two = teamFit(overseasPacer(), team({ overseasSlotsLeft: 2 })).need;
    const one = teamFit(overseasPacer(), team({ overseasSlotsLeft: 1 })).need;
    expect(one).toBeCloseTo(two - 0.08, 5);
  });
});

describe('sample-size shrinkage', () => {
  const samples = [12, 30, 60, 120, 300, 600, 1200, 3000];
  it('moves a hot strike rate toward its raw value as the sample grows', () => {
    const srs = samples.map((balls) => adjBatting(bat({ balls, strikeRate: 190 })).sr);
    for (let i = 1; i < srs.length; i++) expect(srs[i]).toBeGreaterThan(srs[i - 1]);
    expect(srs[0]).toBeLessThan(140); // a 12-ball cameo stays near the 128 prior
    expect(srs.at(-1)).toBeLessThan(190);
  });
  it('moves a poor strike rate down, and economy the right way, with more evidence', () => {
    const srs = samples.map((balls) => adjBatting(bat({ balls, strikeRate: 105 })).sr);
    for (let i = 1; i < srs.length; i++) expect(srs[i]).toBeLessThan(srs[i - 1]);
    const econ = samples.map((balls) => adjBowling(bowl({ balls, economy: 7.0 })).econ);
    for (let i = 1; i < econ.length; i++) expect(econ[i]).toBeLessThan(econ[i - 1]);
  });
  it('never lowers the batting score of a proven hitter when he faces more balls', () => {
    const scores = samples.map((balls) => battingScore(bat({ balls, matches: 40, strikeRate: 175, average: 35, boundaryPct: 22 })));
    for (let i = 1; i < scores.length; i++) expect(scores[i]).toBeGreaterThanOrEqual(scores[i - 1]);
  });
});

describe('estimated players', () => {
  it('get exactly a 0.85× impact discount', () => {
    const real = player();
    const est = player({ statsSource: 'estimated' });
    const raw = battingScore(real.batting);
    expect(impactScore(real)).toBe(Math.round(raw));
    expect(impactScore(est)).toBe(Math.round(raw * 0.85));
    expect(impactScore(est)).toBeLessThan(impactScore(real));
  });
});
