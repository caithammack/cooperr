import { NextRequest, NextResponse } from 'next/server';
// Temporarily disable direct categorization import; rely on LLM/db context

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const items: Array<{ name: string; cat_one?: string; cat_two?: string }> = body?.items || [];
    const results = items.map((it) => ({
      name: it.name,
      cat_one: it.cat_one,
      cat_two: it.cat_two,
      categorization: { category: (it.cat_one || it.cat_two || 'OTHER'), source: 'db_hint' },
    }));
    return NextResponse.json({ results });
  } catch (e) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }
}


