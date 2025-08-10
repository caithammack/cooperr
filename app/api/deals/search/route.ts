import { NextRequest, NextResponse } from 'next/server';
import { DatabaseService } from '@/lib/database';
import { rankDeals } from '@/lib/ranking';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const zip = searchParams.get('zip');
    const limit = Math.min(Number(searchParams.get('limit') || 50), 200);
    const offset = Math.max(Number(searchParams.get('offset') || 0), 0);
    const preferredMerchants = searchParams.get('preferredMerchants')?.split(',').filter(Boolean) || [];
    const maxBudget = searchParams.get('maxBudget') ? Number(searchParams.get('maxBudget')) : null;

    if (!zip) {
      return NextResponse.json({ error: 'zip is required' }, { status: 400 });
    }

    const deals = await DatabaseService.getDedupedDealsByZip(zip, limit, offset);
    const ranked = rankDeals(deals as any, {
      preferred_merchants: preferredMerchants,
      max_budget_groceries: maxBudget,
    });

    return NextResponse.json({
      total: ranked.length,
      items: ranked.slice(0, limit).map(r => ({
        ...r.deal,
        score: r.score,
        rationale: r.rationale,
      })),
    });
  } catch (err) {
    console.error('GET /api/deals/search error', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}


