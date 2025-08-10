import { computeDealScore, rankDeals, defaultRankingWeights } from '@/lib/ranking';

describe('ranking', () => {
  it('prefers preferred merchants and higher savings', () => {
    const prefs = { preferred_merchants: ['target'], max_budget_groceries: 50 };
    const deals = [
      { name: 'Paper Towels', merchant: 'Target', current_price: 10, original_price: 20 },
      { name: 'Paper Towels', merchant: 'Other', current_price: 8, original_price: 10 },
    ];

    const ranked = rankDeals(deals as any, prefs, defaultRankingWeights);
    expect(ranked[0].deal.merchant.toLowerCase()).toContain('target');
    expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
  });

  it('produces rationale', () => {
    const prefs = { preferred_merchants: ['target'], max_budget_groceries: 50 };
    const deal = { name: 'Milk', merchant: 'Target', current_price: 3, original_price: 4 } as any;
    const scored = computeDealScore(deal, prefs, defaultRankingWeights);
    expect(scored.rationale.length).toBeGreaterThan(0);
  });
});


