import { NextRequest, NextResponse } from "next/server"
import { supabase, createSupabaseForServer } from "@/lib/supabaseClient"

export async function GET(request: NextRequest) {
  try {
    // Get the user from the auth header
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    
    // Verify the user session
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Use per-request client with Authorization so RLS can authorize queries
    const sb = createSupabaseForServer(token)

    // Get user profile
    const { data: profile, error: profileError } = await sb
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle()

    if (profileError) {
      console.error('Profile error:', profileError)
      return NextResponse.json({ error: 'Failed to fetch profile' }, { status: 500 })
    }

    // Get user location
    const { data: location, error: locationError } = await sb
      .from('user_locations')
      .select('*')
      .eq('user_id', user.id)
      .order('is_primary', { ascending: false })
      .limit(1)

    // Get user preferences
    const { data: preferences, error: preferencesError } = await sb
      .from('user_preferences')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle()

    return NextResponse.json({
      success: true,
      settings: {
        name: (profile as any)?.full_name || '',
        email: (profile as any)?.email || '',
        zipCode: (Array.isArray(location) ? location[0] : location)?.zip_code || '',
        favoriteStores: (preferences as any)?.preferred_merchants || [],
        watchList: ((preferences as any)?.dietary_restrictions || []).map((n: string, i: number) => ({ id: String(i), name: n })),
        useCurrentLocation: false
      }
    })

  } catch (error) {
    console.error('Settings fetch error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    // Get the user from the auth header
    const authHeader = request.headers.get('authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.substring(7)
    
    // Verify the user session
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { name, email, zipCode, favoriteStores, watchList } = await request.json()

    const sb = createSupabaseForServer(token)

    // Update profile
    const { error: profileError } = await sb
      .from('profiles')
      .upsert({
        id: user.id,
        full_name: name,
        email: email,
        updated_at: new Date().toISOString()
      })

    if (profileError) {
      console.error('Profile update error:', profileError)
    }

    // Update location
    const { error: locationError } = await sb
      .from('user_locations')
      .upsert({
        user_id: user.id,
        zip_code: zipCode,
        is_primary: true,
        updated_at: new Date().toISOString()
      })

    if (locationError) {
      console.error('Location update error:', locationError)
    }

    // Update preferences
    const { error: preferencesError } = await sb
      .from('user_preferences')
      .upsert({
        user_id: user.id,
        preferred_merchants: favoriteStores,
        dietary_restrictions: Array.isArray(watchList) ? watchList.map((w: any) => (typeof w === 'string' ? w : w?.name)).filter(Boolean) : [],
        updated_at: new Date().toISOString()
      })

    if (preferencesError) {
      console.error('Preferences update error:', preferencesError)
    }

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('Settings update error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
} 