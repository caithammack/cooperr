import { NextRequest, NextResponse } from "next/server"
import { supabase } from "@/lib/supabaseClient"
import { handleApiError, validateRequired, validateEmail, validateZipCode } from '@/lib/error-handler'

/**
 * Secure signup endpoint that works with RLS enabled
 * This replaces the current signup route that uses admin client
 */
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
      console.log("Starting secure signup process for:", email);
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
      console.log("User created successfully, ID:", userId)
    }

    // Wait for auth user to be fully created and session established
    await new Promise(resolve => setTimeout(resolve, 1000))

    // Use secure function to create user profile
    // This function has SECURITY DEFINER and will work even with RLS enabled
    const { data: profileResult, error: profileError } = await supabase.rpc('create_user_profile', {
      user_id: userId,
      user_email: email,
      full_name: name,
      zip_code: zipCode,
      favorite_stores: favoriteStores || [],
      watch_list: watchList || []
    })

    if (profileError) {
      console.error("Profile creation error:", profileError)
      
      // If profile creation fails, we should clean up the auth user
      try {
        await supabase.auth.admin.deleteUser(userId)
      } catch (cleanupError) {
        console.error("Failed to cleanup auth user:", cleanupError)
      }
      
      return NextResponse.json(
        { 
          error: "Failed to create user profile", 
          details: profileError.message 
        },
        { status: 500 }
      )
    }

    if (!profileResult?.success) {
      console.error("Profile creation failed:", profileResult)
      return NextResponse.json(
        { 
          error: "Failed to create user profile", 
          details: profileResult?.error || "Unknown error"
        },
        { status: 500 }
      )
    }

    if (process.env.NODE_ENV === 'development') {
      console.log("User profile created successfully:", profileResult)
    }

    return NextResponse.json({
      success: true,
      user: {
        id: userId,
        email: email,
        name: name
      },
      profile: profileResult
    })

  } catch (error) {
    console.error("Signup error:", error)
    return handleApiError(error);
  }
}