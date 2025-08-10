import { NextRequest, NextResponse } from 'next/server'
import { supabase, createSupabaseForServer } from '@/lib/supabaseClient'

function weekWindowForDate(d: Date): string {
  const jan4 = new Date(d.getFullYear(), 0, 4)
  const dayDiff = (d.getTime() - jan4.getTime()) / (1000 * 60 * 60 * 24)
  const week = Math.floor((dayDiff + (jan4.getDay() || 7) - (d.getDay() || 7)) / 7) + 1
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`
}

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token)
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const currentWindow = weekWindowForDate(new Date())
    const sb = createSupabaseForServer(token)

    // Look for any report for the current week, preferring the most recent
    const { data, error } = await sb
      .from('reports')
      .select('status, generated_at')
      .eq('user_id', user.id)
      .eq('period_window', currentWindow)
      .order('generated_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error && error.code !== 'PGRST116') {
      console.error('Error fetching report status:', error)
      return NextResponse.json({ error: 'Failed to fetch status' }, { status: 500 })
    }

    if (!data) {
      return NextResponse.json({ status: 'none', period_window: currentWindow })
    }

    const status = data.status as 'ready' | 'in_progress' | 'failed'
    if (status === 'ready') {
      return NextResponse.json({ status: 'ready', period_window: currentWindow })
    }

    if (status === 'in_progress') {
      return NextResponse.json({ status: 'in_progress', period_window: currentWindow })
    }

    // Treat failed as none for navigation purposes
    return NextResponse.json({ status: 'none', period_window: currentWindow })
  } catch (err) {
    console.error('GET /reports/status error', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}


