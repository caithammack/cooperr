import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabaseClient';
import { SecureDatabaseService } from '@/lib/database-secure';
import { handleApiError } from '@/lib/error-handler';

/**
 * Secure user settings API endpoint that works with RLS enabled
 * This replaces the current user settings route
 */

export async function GET(req: NextRequest) {
  try {
    // Verify authentication
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError) {
      console.error('Session error:', sessionError);
      return NextResponse.json(
        { error: 'Authentication error' },
        { status: 401 }
      );
    }

    if (!session) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    // Get user information using secure method (RLS will automatically filter)
    const userData = await SecureDatabaseService.getUserInfoDirect();
    
    if (!userData) {
      return NextResponse.json(
        { error: 'Failed to fetch user data' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      user: {
        id: session.user.id,
        email: session.user.email,
        profile: userData.profile,
        locations: userData.locations,
        preferences: userData.preferences
      }
    });

  } catch (error) {
    console.error('Get user settings error:', error);
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    // Verify authentication
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError) {
      console.error('Session error:', sessionError);
      return NextResponse.json(
        { error: 'Authentication error' },
        { status: 401 }
      );
    }

    if (!session) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    const updates = await req.json();
    
    // Update profile if provided
    if (updates.profile) {
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          ...updates.profile,
          updated_at: new Date().toISOString()
        })
        .eq('id', session.user.id);

      if (profileError) {
        console.error('Profile update error:', profileError);
        return NextResponse.json(
          { error: 'Failed to update profile' },
          { status: 500 }
        );
      }
    }

    // Update locations if provided
    if (updates.locations && Array.isArray(updates.locations)) {
      // First, mark all existing locations as non-primary
      await supabase
        .from('user_locations')
        .update({ is_primary: false })
        .eq('user_id', session.user.id);

      // Then upsert the new locations
      for (const location of updates.locations) {
        const { error: locationError } = await supabase
          .from('user_locations')
          .upsert({
            user_id: session.user.id,
            zip_code: location.zip_code,
            city: location.city,
            state: location.state,
            country: location.country || 'US',
            is_primary: location.is_primary || false,
            label: location.label,
            created_at: location.created_at || new Date().toISOString()
          }, {
            onConflict: 'user_id,zip_code'
          });

        if (locationError) {
          console.error('Location update error:', locationError);
          return NextResponse.json(
            { error: 'Failed to update locations' },
            { status: 500 }
          );
        }
      }
    }

    // Update preferences using secure service
    if (updates.preferences) {
      const success = await SecureDatabaseService.updateUserPreferences(updates.preferences);
      
      if (!success) {
        return NextResponse.json(
          { error: 'Failed to update preferences' },
          { status: 500 }
        );
      }
    }

    // Return updated user data
    const userData = await SecureDatabaseService.getUserInfoDirect();
    
    return NextResponse.json({
      success: true,
      user: {
        id: session.user.id,
        email: session.user.email,
        profile: userData?.profile,
        locations: userData?.locations,
        preferences: userData?.preferences
      }
    });

  } catch (error) {
    console.error('Update user settings error:', error);
    return handleApiError(error);
  }
}