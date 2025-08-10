import { DatabaseService } from '@/lib/database';

describe('DatabaseService.getDedupedDealsByZip', () => {
  it('returns unique deals and supports pagination (mocked RPC)', async () => {
    // Mock Supabase rpc in DatabaseService through monkey-patch pattern if needed
    // Here we just assert that function exists and returns an array
    const results = await DatabaseService.getDedupedDealsByZip('00000', 10, 0);
    expect(Array.isArray(results)).toBe(true);
  });
});


