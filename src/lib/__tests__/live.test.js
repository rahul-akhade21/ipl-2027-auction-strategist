import { describe, it, expect } from 'vitest';
import { applySales } from '../live';
import { newFromFeed } from '../feed';
import { player, overseasPacer, team } from './fixtures';

const pool = [player({ id: 'I1', name: 'Indian One' }), player({ id: 'I2', name: 'Indian Two' }), overseasPacer({ id: 'O1' })];
const byId = Object.fromEntries(pool.map((p) => [p.id, p]));
const teams = [team({ id: 'AAA', remainingPurseCr: 20, slotsLeft: 6, overseasSlotsLeft: 2, squadSize: 19, overseasInSquad: 6 }), team({ id: 'BBB', remainingPurseCr: 10, slotsLeft: 3, overseasSlotsLeft: 1 })];
const get = (ts, id) => ts.find((t) => t.id === id);

describe('applySales', () => {
  it('updates purse, slots, overseas slots and roster for the buyer only', () => {
    const out = applySales(teams, [{ playerId: 'O1', teamId: 'AAA', priceL: 525 }, { playerId: 'I1', teamId: 'AAA', priceL: 150 }], byId);
    const a = get(out, 'AAA');
    expect(a.remainingPurseCr).toBeCloseTo(20 - 6.75, 10);
    expect(a.startPurseCr).toBe(20);
    expect(a.slotsLeft).toBe(4);
    expect(a.overseasSlotsLeft).toBe(1);
    expect(a.squadSize).toBe(21);
    expect(a.overseasInSquad).toBe(7);
    expect(a.retained.map((r) => r.name)).toContain('Over Seas');
    expect(get(out, 'BBB')).toMatchObject({ remainingPurseCr: 10, slotsLeft: 3, overseasSlotsLeft: 1, bought: [] });
  });

  it('ignores unsold lots and unknown players', () => {
    const out = applySales(teams, [{ playerId: 'I1', teamId: null, priceL: 0 }, { playerId: 'NOPE', teamId: 'AAA', priceL: 900 }], byId);
    expect(get(out, 'AAA')).toMatchObject({ remainingPurseCr: 20, slotsLeft: 6, bought: [] });
  });

  it('never counts the same player twice: the latest outcome wins', () => {
    const dup = applySales(teams, [{ playerId: 'O1', teamId: 'AAA', priceL: 525 }, { playerId: 'O1', teamId: 'AAA', priceL: 525 }], byId);
    expect(get(dup, 'AAA')).toMatchObject({ remainingPurseCr: 14.75, slotsLeft: 5, overseasSlotsLeft: 1 });
    expect(get(dup, 'AAA').bought).toHaveLength(1);

    const corrected = applySales(teams, [{ playerId: 'O1', teamId: 'AAA', priceL: 525 }, { playerId: 'O1', teamId: 'BBB', priceL: 600 }], byId);
    expect(get(corrected, 'AAA')).toMatchObject({ remainingPurseCr: 20, slotsLeft: 6, overseasSlotsLeft: 2 });
    expect(get(corrected, 'BBB')).toMatchObject({ remainingPurseCr: 4, slotsLeft: 2, overseasSlotsLeft: 0 });
  });

  it('does not mutate the input teams', () => {
    applySales(teams, [{ playerId: 'I1', teamId: 'AAA', priceL: 100 }], byId);
    expect(teams[0]).toMatchObject({ remainingPurseCr: 20, slotsLeft: 6 });
    expect(teams[0].retained).toHaveLength(1);
  });
});

describe('newFromFeed', () => {
  it('only returns lots that are new or changed', () => {
    const local = [{ playerId: 'I1', teamId: 'AAA', priceL: 150 }];
    const feed = [{ playerId: 'I1', teamId: 'AAA', priceL: 150 }, { playerId: 'I2', teamId: null, priceL: 0 }, { playerId: 'NOPE', teamId: 'AAA', priceL: 30 }];
    expect(newFromFeed(feed, local, byId).map((l) => l.playerId)).toEqual(['I2']);
    expect(newFromFeed([{ playerId: 'I1', teamId: 'AAA', priceL: 175 }], local, byId)).toHaveLength(1);
  });
});
