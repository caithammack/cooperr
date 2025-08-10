import { getDealsV2 } from '../app/api/generate-weekly-report/route';
import { DatabaseService } from '../lib/database';

jest.mock('../lib/database', () => ({
  DatabaseService: {
    getDedupedDealsByZip: jest.fn(),
    searchDeals: jest.fn(),
  }
}));

describe('Report Generation V2 (light filters, agent ranks)', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('fetches zip-scoped deals via RPC and applies only light filters', async () => {
    const preferences = {
      min_discount_percentage: 20,
      max_budget_groceries: 50.00,
    };
    const zipCode = '12345';

    (DatabaseService.getDedupedDealsByZip as jest.Mock).mockResolvedValue([
      { name: 'Milk', current_price: 3.99, discount_percentage: 25 },
      { name: 'Steak', current_price: 12.0, discount_percentage: 10 },
      { name: 'Eggs', current_price: 4.5, discount_percentage: 30 },
      { name: 'Detergent', current_price: 15.0, discount_percentage: 40 },
    ]);

    const results = await getDealsV2(preferences, zipCode, 3);

    expect(DatabaseService.getDedupedDealsByZip).toHaveBeenCalledWith(zipCode, expect.any(Number), 0);
    // Light filters: min discount 20%, max budget 50, then limit to 3
    expect(results.length).toBe(3);
    expect(results.every((d: any) => d.discount_percentage >= 20 && d.current_price <= 50)).toBe(true);
  });
});
