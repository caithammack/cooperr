import { NextRequest, NextResponse } from 'next/server';
import { supabase, createSupabaseForServer } from '@/lib/supabaseClient';
import { rateLimit } from '@/lib/rate-limit';

function weekWindowForDate(d: Date): string {
  const jan4 = new Date(d.getFullYear(), 0, 4);
  const dayDiff = (d.getTime() - jan4.getTime()) / (1000 * 60 * 60 * 24);
  const week = Math.floor((dayDiff + (jan4.getDay() || 7) - (d.getDay() || 7)) / 7) + 1;
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    // Basic rate limiting per user
    const clientIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const identifier = user.id || clientIp;
    if (!rateLimit(identifier, 3, 300000)) { // 3 per 5 minutes
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }
    const overrides = body?.userPreferences || {};
    const versionId = 'v1';
    const periodWindow = weekWindowForDate(new Date());

    // Compute preferences hash deterministically
    const encoder = new TextEncoder();
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(overrides)));
    const hashHex = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');

    // Idempotency: if a ready report already exists for same window+hash+version, return it
    const sb = createSupabaseForServer(token);
    const { data: existing } = await sb
      .from('reports')
      .select('id, generated_at, content_html, version_id')
      .eq('user_id', user.id)
      .eq('period_window', periodWindow)
      .eq('preferences_hash', hashHex)
      .eq('version_id', versionId)
      .eq('status', 'ready')
      .maybeSingle();

    if (existing) {
      return NextResponse.json({
        status: 'exists',
        report: existing.content_html,
        generated_at: existing.generated_at,
        version_id: existing.version_id,
      });
    }

    // Fire-and-forget: trigger generation endpoint; do not await
    const triggerUrl = `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/generate-weekly-report`;
    fetch(triggerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'authorization': `Bearer ${token}` },
      body: JSON.stringify({ reportDate: new Date().toISOString().split('T')[0], userId: user.id, userPreferences: overrides })
    }).catch(() => {});

    // Mark in_progress row to avoid duplicates (best-effort)
    await sb
      .from('reports')
      .upsert({
        user_id: user.id,
        generated_at: new Date().toISOString(),
        period_window: periodWindow,
        preferences_hash: hashHex,
        status: 'in_progress',
        version_id: versionId,
        content_html: null,
      })
      .select('id')
      .maybeSingle();

    return NextResponse.json({ status: 'accepted' }, { status: 202 });
  } catch (err) {
    console.error('POST /reports/generate error', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}


