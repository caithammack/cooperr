import { NextRequest, NextResponse } from 'next/server';
import { supabase, createSupabaseForServer } from '@/lib/supabaseClient';

function weekWindowForDate(d: Date): string {
  const jan4 = new Date(d.getFullYear(), 0, 4);
  const dayDiff = (d.getTime() - jan4.getTime()) / (1000 * 60 * 60 * 24);
  const week = Math.floor((dayDiff + (jan4.getDay() || 7) - (d.getDay() || 7)) / 7) + 1;
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export async function GET(req: NextRequest) {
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

    const currentWindow = weekWindowForDate(new Date());
    const sb = createSupabaseForServer(token);
    const { data, error } = await sb
      .from('reports')
      .select('id, generated_at, period_window, preferences_hash, status, version_id, content_html, metadata')
      .eq('user_id', user.id)
      .eq('status', 'ready')
      .order('generated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error && error.code !== 'PGRST116') { // no rows: ok
      console.error('Error fetching current report:', error);
      return NextResponse.json({ error: 'Failed to fetch report' }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({
        report: null,
        newerAvailable: false,
        period_window: currentWindow,
      });
    }

    return NextResponse.json({
      report: data.content_html,
      generated_at: data.generated_at,
      period_window: data.period_window,
      version_id: data.version_id,
      preferences_hash: data.preferences_hash,
      metadata: data.metadata || {},
    });
  } catch (err) {
    console.error('GET /reports/current error', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}


