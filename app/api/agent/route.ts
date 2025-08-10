import { NextRequest, NextResponse } from 'next/server';
import { validateEnv } from '@/lib/env';
import { DatabaseService } from '@/lib/database';
import { supabase } from '@/lib/supabaseClient';
import { createClient } from '@supabase/supabase-js';
import { AIService } from '@/lib/ai-service';
import { rateLimit } from '@/lib/rate-limit';
import { handleApiError, validateRequired } from '@/lib/error-handler';

// Validate environment variables on startup
validateEnv();

export async function POST(req: NextRequest) {
  try {
    const { message, userId: userIdFromBody, userInfo, context } = await req.json();

    // Validate required inputs
    validateRequired(message, 'message');

    // Rate limiting protection
    const clientIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const identifier = userIdFromBody || clientIp;
    
    if (!rateLimit(identifier, 30, 60000)) { // 30 requests per minute
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      );
    }

    if (process.env.NODE_ENV === 'development') {
      console.log('Agent API called with:', { message, userId: !!userIdFromBody, hasUserInfo: !!userInfo });
    }

    // Get user information; require full context before Cooper is invoked
    // Prefer token-based auth; fall back to body userId in dev
    let effectiveUserId: string | null = null;
    const authHeader = req.headers.get('authorization');
    let token: string | null = null;
    if (authHeader?.startsWith('Bearer ')) {
      token = authHeader.substring(7);
      const { data: { user }, error } = await supabase.auth.getUser(token);
      if (!error && user) {
        effectiveUserId = user.id;
      }
    }
    if (!effectiveUserId && userIdFromBody) {
      effectiveUserId = userIdFromBody;
    }
    // If no authenticated user, proceed with fallback userInfo context
    // Do not hard fail here; downstream will gracefully handle limited context

    // If we have a token, create a per-request client that carries the user's auth for RLS
    let userData = null as any;
    if (token) {
      const supabaseWithAuth = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { global: { headers: { Authorization: `Bearer ${token}` } } }
      );
      try {
        const [profileRes, locationsRes, prefsRes] = await Promise.all([
          supabaseWithAuth.from('profiles').select('*').eq('id', effectiveUserId).maybeSingle(),
          supabaseWithAuth.from('user_locations').select('*').eq('user_id', effectiveUserId).order('is_primary', { ascending: false }),
          supabaseWithAuth.from('user_preferences').select('*').eq('user_id', effectiveUserId).maybeSingle(),
        ]);
        userData = {
          profile: profileRes.data || null,
          locations: locationsRes.data || [],
          preferences: prefsRes.data || null,
        };
      } catch (e) {
        console.error('Per-request supabase client user fetch failed, falling back to service:', e);
      }
    }
    if (!userData && effectiveUserId) {
      userData = await DatabaseService.getUserInfo(effectiveUserId);
    }
    // Consider DB context present if we have any relevant user context
    const hasDbContext = !!(userData?.profile || (userData?.locations?.length || 0) > 0 || userData?.preferences);
    const hasFallbackContext = !!(userInfo && (
      (typeof userInfo.zipCode === 'string' && userInfo.zipCode.trim().length > 0) ||
      (Array.isArray(userInfo.favoriteStores) && userInfo.favoriteStores.length > 0) ||
      (Array.isArray((userInfo as any).preferredStores) && (userInfo as any).preferredStores.length > 0)
    ));
    // If missing context entirely, continue with a basic flow rather than failing
    const missingContext = !hasDbContext && !hasFallbackContext;

    // Search for deals based on the message
    let deals = [];
    try {
      deals = await AIService.searchDealsFromMessage(message, userData, userInfo);
      console.log('Deals found:', deals.length);
      if (deals.length > 0) {
        console.log('Sample deals:', deals.slice(0, 2).map(d => ({ name: d.name, merchant: d.merchant, price: d.current_price })));
      }
    } catch (dealError) {
      console.error('Error searching deals:', dealError);
    }

    // Generate AI response using the service layer
    const response = await AIService.generateResponse(
      message,
      userData,
      userInfo,
      context
    );

    console.log('AI response generated successfully');

    return NextResponse.json({
      reply: response.reply,
      agentThoughts: `Found ${deals.length} deals, generated response with ${hasDbContext ? 'DB user context' : hasFallbackContext ? 'fallback user context' : 'no user context'}. User has ${userData?.preferences?.preferred_merchants?.length || 0} preferred stores.`,
      deals: response.deals,
      userInfo: response.userInfo,
      debug: {
        userDataAvailable: !!userData,
        dealsFound: deals.length,
        userProfile: userData?.profile ? 'Yes' : 'No',
        userLocations: userData?.locations?.length || 0,
        userPreferences: userData?.preferences ? 'Yes' : 'No',
        preferredStores: userData?.preferences?.preferred_merchants || userData?.preferences?.favorite_stores || [],
        missingContext
      }
    });

  } catch (error) {
    return handleApiError(error);
  }
}
