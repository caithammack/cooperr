export type RankingWeights = {
  preferredMerchant: number;
  priceSavings: number;
  budgetAffinity: number;
  recency: number;
};

export const defaultRankingWeights: RankingWeights = {
  preferredMerchant: 3.0,
  priceSavings: 2.0,
  budgetAffinity: 1.0,
  recency: 0.5,
};

export interface UserPreferences {
  preferred_merchants?: string[];
  max_budget_groceries?: number | null;
}

export interface RankableDeal {
  name: string;
  merchant: string;
  current_price: number;
  original_price?: number | null;
  valid_to?: string | null;
}

export interface ScoredDeal<T> {
  deal: T;
  score: number;
  rationale: string;
}

export function computeDealScore(
  deal: RankableDeal,
  prefs: UserPreferences,
  weights: RankingWeights = defaultRankingWeights
): ScoredDeal<RankableDeal> {
  const normalizeStore = (input: string): string => {
    return (input || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // strip diacritics
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const normalizedMerchant = normalizeStore(deal.merchant || '');
  const preferredList = (prefs.preferred_merchants || []).map(m => normalizeStore(m || ''));
  const isPreferredMerchant = preferredList.some(m => normalizedMerchant.includes(m) || m.includes(normalizedMerchant));

  const price = Number(deal.current_price || 0);
  const original = Number(deal.original_price || 0);
  const savingsAbs = Math.max(0, original - price);
  const savingsPct = original > 0 ? savingsAbs / original : 0;

  const budget = typeof prefs.max_budget_groceries === 'number' ? prefs.max_budget_groceries : null;
  let budgetAffinity = 0;
  if (budget && budget > 0) {
    // Reward items at or under budget threshold with smooth falloff
    const ratio = price / budget; // <= 1 is good
    budgetAffinity = ratio <= 1 ? 1 - ratio * 0.5 : Math.max(0, 1 - (ratio - 1) * 2);
  }

  // Recency: prefer items with later valid_to; fallback small constant
  let recencyScore = 0.1;
  if (deal.valid_to) {
    const daysAhead = (new Date(deal.valid_to).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    recencyScore = Math.max(0.05, Math.min(1, daysAhead / 14));
  }

  const components: Array<[string, number]> = [
    ['preferredMerchant', isPreferredMerchant ? 1 : 0],
    ['priceSavings', savingsPct],
    ['budgetAffinity', budgetAffinity],
    ['recency', recencyScore],
  ];

  const score =
    weights.preferredMerchant * components[0][1] +
    weights.priceSavings * components[1][1] +
    weights.budgetAffinity * components[2][1] +
    weights.recency * components[3][1];

  const rationaleParts: string[] = [];
  if (isPreferredMerchant) rationaleParts.push('at your preferred store');
  if (savingsPct > 0.05) rationaleParts.push(`${Math.round(savingsPct * 100)}% off`);
  if (budgetAffinity > 0.3 && budget) rationaleParts.push(`fits budget (~$${budget})`);

  return {
    deal,
    score: Number(score.toFixed(4)),
    rationale: rationaleParts.slice(0, 2).join(', '),
  };
}

export function rankDeals<T extends RankableDeal>(
  deals: T[],
  prefs: UserPreferences,
  weights: RankingWeights = defaultRankingWeights
): ScoredDeal<T>[] {
  return deals
    .map(d => {
      const scored = computeDealScore(d, prefs, weights);
      return { ...scored, deal: d } as ScoredDeal<T>;
    })
    .sort((a, b) => b.score - a.score);
}


