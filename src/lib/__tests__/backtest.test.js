import { describe, it, expect } from 'vitest';
import { rank, spearman, auc, runBacktest } from '../backtest';
import teamsData from '../../data/teams_2027.json';
import poolData from '../../data/auction_pool_2027.json';
import resultsData from '../../data/auction_results_2027.json';
import venuesData from '../../data/venues_2027.json';
import committed from '../../data/model_backtest_2027.json';

describe('statistics helpers', () => {
  it('averages tied ranks', () => {
    expect(rank([10, 20, 20, 30])).toEqual([1, 2.5, 2.5, 4]);
  });
  it('computes Spearman correlation', () => {
    expect(spearman([1, 2, 3, 4], [10, 20, 30, 40])).toBeCloseTo(1);
    expect(spearman([1, 2, 3, 4], [9, 7, 5, 1])).toBeCloseTo(-1);
    expect(spearman([1, 2, 3, 4, 5], [2, 1, 4, 3, 5])).toBeCloseTo(0.8);
  });
  it('computes AUC with ties counted as half', () => {
    expect(auc([3, 4], [1, 2])).toBe(1);
    expect(auc([1], [1])).toBe(0.5);
  });
});

describe('IPL 2027 backtest', () => {
  const { summary } = runBacktest({
    teams: teamsData.teams,
    pool: poolData.players.filter((p) => !p.withdrawn),
    results: resultsData,
    venues: venuesData.venues,
    venueWeight: 0.5,
  });
  it('covers every finalised lot', () => {
    expect(summary).toMatchObject({ sold: 68, unsold: 62, spentCr: 223.25 });
  });
  it('matches the committed summary (re-run scripts/evaluate_model.mjs after changing the engine or data)', () => {
    expect(summary).toEqual(committed.summary);
  });
});
