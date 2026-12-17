import { describe, it, expect } from 'vitest';
import { parseBulk, findPricesL, findTeam } from '../bulkImport';
import { player } from './fixtures';

const pool = [
  player({ id: 'P1', name: 'Rishabh Pant', basePriceLakh: 200, primaryRole: 'Wicketkeeper-Batter' }),
  player({ id: 'P2', name: 'Rahul Tripathi', basePriceLakh: 75 }),
  player({ id: 'P3', name: 'Venkatesh Iyer', basePriceLakh: 200 }),
  player({ id: 'P4', name: 'Shreyas Iyer', basePriceLakh: 200 }),
  player({ id: 'P5', name: 'Mohammed Siraj', aka: ['Mohd Siraj', 'Md Siraj'], basePriceLakh: 200, primaryRole: 'Bowler' }),
];
const one = (line, sales = []) => parseBulk(line, pool, sales)[0];

describe('parseBulk formats', () => {
  it('reads a "Name, TEAM, crore" table row', () => {
    expect(one('Pant, LSG, 27')).toMatchObject({ player: { id: 'P1' }, teamId: 'LSG', priceL: 2700, unsold: false, status: 'ok' });
  });
  it('reads a live-blog sentence', () => {
    expect(one('Rishabh Pant sold to LSG for ₹27 crore')).toMatchObject({ player: { id: 'P1' }, teamId: 'LSG', priceL: 2700, status: 'ok' });
    expect(one('Rahul Tripathi goes to Chennai Super Kings for Rs 75 lakh')).toMatchObject({ player: { id: 'P2' }, teamId: 'CSK', priceL: 75 });
  });
  it('reads an unsold line', () => {
    expect(one('Rahul Tripathi unsold')).toMatchObject({ player: { id: 'P2' }, teamId: null, priceL: 0, unsold: true, status: 'ok' });
  });
  it('skips lines without a team or price, and flags a price below base', () => {
    expect(one('Rishabh Pant sold for 27 cr')).toMatchObject({ status: 'skip', note: 'No team found' });
    expect(one('Rishabh Pant to LSG')).toMatchObject({ status: 'skip', note: 'No price found' });
    expect(one('Rishabh Pant, LSG, 1.5').note).toMatch(/Below base/);
  });
});

describe('fuzzy and aka matching', () => {
  it('uses the initial to tell two players with the same surname apart', () => {
    expect(one('V Iyer to KKR 7 cr').player.id).toBe('P3');
    expect(one('S Iyer to PBKS 26.75 cr').player.id).toBe('P4');
  });
  it('ignores case and punctuation in full names', () => {
    expect(one('RISHABH-PANT | lsg | 27').player.id).toBe('P1');
  });
  it('matches an alternative spelling from aka', () => {
    expect(one('Mohd Siraj sold to GT for 12.25 cr')).toMatchObject({ player: { id: 'P5' }, teamId: 'GT', priceL: 1225 });
  });
  it('picks the buyer, not the previous team, when both appear', () => {
    expect(findTeam('Ex-Delhi Capitals star sold to Mumbai Indians')).toBe('MI');
  });
});

describe('duplicates', () => {
  it('marks a lot already logged the same way, and a repeat inside the paste', () => {
    const logged = [{ playerId: 'P1', teamId: 'LSG', priceL: 2700 }];
    expect(one('Pant, LSG, 27', logged).status).toBe('dup');
    const rows = parseBulk('Pant, LSG, 27\nRishabh Pant sold to LSG for ₹27 crore', pool, []);
    expect(rows.map((r) => r.status)).toEqual(['ok', 'dup']);
  });
  it('refuses to mark a sold player unsold', () => {
    expect(one('Rishabh Pant unsold', [{ playerId: 'P1', teamId: 'LSG', priceL: 2700 }])).toMatchObject({ status: 'skip' });
  });
});

describe('findPricesL', () => {
  it('handles crore, lakh and bare numbers', () => {
    expect(findPricesL('₹2.4 crore')).toEqual([240]);
    expect(findPricesL('Rs 75 lakh')).toEqual([75]);
    expect(findPricesL('Name SOLD MI 5.25')).toEqual([525]);
  });
});
