import { NextRequest, NextResponse } from "next/server"
import { supabase } from "@/lib/supabaseClient"
import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { handleApiError, validateRequired, validateEmail, validateZipCode } from '@/lib/error-handler'

export async function POST(request: NextRequest) {
  try {
    const { name, email, password, zipCode, favoriteStores, watchList } = await request.json()

    // Validate required fields
    validateRequired(name, 'name');
    validateRequired(email, 'email');
    validateRequired(password, 'password');
    validateRequired(zipCode, 'zipCode');
    
    // Validate field formats
    validateEmail(email);
    validateZipCode(zipCode);

    if (process.env.NODE_ENV === 'development') {
      console.log("Starting signup process for:", email);
    }

    // Create user account in Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
        }
      }
    })

    if (authError) {
      console.error("Auth error:", authError)
      return NextResponse.json(
        { error: authError.message },
        { status: 400 }
      )
    }

    if (!authData.user) {
      return NextResponse.json(
        { error: "Failed to create user account" },
        { status: 500 }
      )
    }

    const userId = authData.user.id
    if (process.env.NODE_ENV === 'development') {
      console.log("User created successfully")
    }

    // Wait a moment for the auth user to be fully created
    await new Promise(resolve => setTimeout(resolve, 1000))

    // Try to insert user profile with upsert to handle duplicates
    const profileData = {
      id: userId,
      email: email,
      full_name: name,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }

    console.log("Upserting profile data:", profileData)
    const { data: profileResult, error: profileError } = await supabaseAdmin
      .from('profiles')
      .upsert(profileData, { onConflict: 'id' })
      .select()

    if (profileError) {
      console.error("Profile error:", profileError)
      console.error("Profile error details:", {
        code: profileError.code,
        message: profileError.message,
        details: profileError.details,
        hint: profileError.hint
      })
    } else {
      console.log("Profile created/updated successfully:", profileResult)
    }

    // Try to insert user location with upsert to handle duplicates
    const locationData = {
      user_id: userId,
      zip_code: zipCode,
      is_primary: true,
      created_at: new Date().toISOString()
    }

    console.log("Upserting location data:", locationData)
    const { data: locationResult, error: locationError } = await supabaseAdmin
      .from('user_locations')
      .upsert(locationData, { onConflict: 'user_id,zip_code' })
      .select()

    if (locationError) {
      console.error("Location error:", locationError)
      console.error("Location error details:", {
        code: locationError.code,
        message: locationError.message,
        details: locationError.details,
        hint: locationError.hint
      })
    } else {
      console.log("Location created/updated successfully:", locationResult)
    }

    // Try to insert user preferences with upsert to handle duplicates
    const preferencesData = {
      user_id: userId,
      preferred_merchants: favoriteStores || [],
      dietary_restrictions: watchList || [], // Using watch list as dietary restrictions for now
      prefer_local_deals: true,
      email_notifications: true,
      push_notifications: true,
      deal_alert_frequency: 'daily',
      updated_at: new Date().toISOString()
    }

    console.log("Upserting preferences data:", preferencesData)
    // First delete existing preferences, then insert new ones
    const { error: deleteError } = await supabaseAdmin
      .from('user_preferences')
      .delete()
      .eq('user_id', userId)

    if (deleteError) {
      console.error("Delete existing preferences error:", deleteError)
    }

    const { data: preferencesResult, error: preferencesError } = await supabaseAdmin
      .from('user_preferences')
      .insert(preferencesData)
      .select()

    if (preferencesError) {
      console.error("Preferences error:", preferencesError)
      console.error("Preferences error details:", {
        code: preferencesError.code,
        message: preferencesError.message,
        details: preferencesError.details,
        hint: preferencesError.hint
      })
    } else {
      console.log("Preferences created/updated successfully:", preferencesResult)
    }

    // Verify the data was actually saved by trying to read it back
    const { data: verifyProfile, error: verifyProfileError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    const { data: verifyLocation, error: verifyLocationError } = await supabaseAdmin
      .from('user_locations')
      .select('*')
      .eq('user_id', userId)
      .single()

    const { data: verifyPreferences, error: verifyPreferencesError } = await supabaseAdmin
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId)
      .single()

    return NextResponse.json({
      success: true,
      user: {
        id: userId,
        email: email,
        name: name
      },
      database: {
        profile: profileError ? "Error" : "Created",
        location: locationError ? "Error" : "Created", 
        preferences: preferencesError ? "Error" : "Created"
      },
      verification: {
        profile: verifyProfile ? "Found" : "Not found",
        location: verifyLocation ? "Found" : "Not found",
        preferences: verifyPreferences ? "Found" : "Not found"
      },
      errors: {
        profile: profileError?.message,
        location: locationError?.message,
        preferences: preferencesError?.message,
        verifyProfile: verifyProfileError?.message,
        verifyLocation: verifyLocationError?.message,
        verifyPreferences: verifyPreferencesError?.message
      }
    })

  } catch (error) {
    return handleApiError(error);
  }
} 