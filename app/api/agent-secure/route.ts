import { NextRequest, NextResponse } from 'next/server';
import { validateEnv } from '@/lib/env';
import { SecureDatabaseService } from '@/lib/database-secure';
import { AIService } from '@/lib/ai-service';
import { rateLimit } from '@/lib/rate-limit';
import { handleApiError, validateRequired } from '@/lib/error-handler';
import { supabase } from '@/lib/supabaseClient';

// Validate environment variables on startup
validateEnv();

/**
 * Secure Agent API endpoint that works with RLS enabled
 * This replaces the current agent route
 */
export async function POST(req: NextRequest) {
  try {
    const { message, userId, userInfo, context } = await req.json();

    // Validate required inputs
    validateRequired(message, 'message');

    // Rate limiting protection
    const clientIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const identifier = userId || clientIp;
    
    if (!rateLimit(identifier, 30, 60000)) { // 30 requests per minute
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      );
    }

    if (process.env.NODE_ENV === 'development') {
      console.log('Secure Agent API called with:', { message, userId: !!userId, hasUserInfo: !!userInfo });
    }

    // Verify user authentication if userId is provided
    let userData = null;
    let isAuthenticated = false;
    
    if (userId) {
      // Get the current session to verify the user
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) {
        console.error('Session error:', sessionError);
        return NextResponse.json(
          { error: 'Authentication error' },
          { status: 401 }
        );
      }

      if (!session || session.user.id !== userId) {
        return NextResponse.json(
          { error: 'Unauthorized: User ID mismatch' },
          { status: 401 }
        );
      }

      isAuthenticated = true;

      // Get user information using secure method (RLS will filter automatically)
      userData = await SecureDatabaseService.getUserInfoDirect();
      
      if (process.env.NODE_ENV === 'development') {
        console.log('User data fetched:', userData ? {
          hasProfile: !!userData.profile,
          hasLocations: (userData.locations?.length || 0) > 0,
          hasPreferences: !!userData.preferences,
          locationCount: userData.locations?.length || 0
        } : 'failed');
      }
    }

    // Search for deals based on the message (public data, no auth required)
    let deals = [];
    try {
      deals = await AIService.searchDealsFromMessage(message);
      console.log('Deals found:', deals.length);
      if (deals.length > 0) {
        console.log('Sample deals:', deals.slice(0, 2).map(d => ({ 
          name: d.name, 
          merchant: d.merchant, 
          price: d.current_price 
        })));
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

    // Save conversation if user is authenticated
    if (isAuthenticated && userId) {
      try {
        await SecureDatabaseService.saveConversation(
          userId,
          context?.sessionId || 'default',
          'user_question',
          message,
          context?.intent,
          context?.mentionedCategories,
          context?.mentionedMerchants,
          context?.mentionedItems,
          context?.locationContext
        );

        await SecureDatabaseService.saveConversation(
          userId,
          context?.sessionId || 'default',
          'agent_response',
          response.reply
        );
      } catch (conversationError) {
        console.error('Error saving conversation:', conversationError);
        // Don't fail the request if conversation saving fails
      }
    }

    console.log('AI response generated successfully');

    return NextResponse.json({
      reply: response.reply,
      agentThoughts: `Found ${deals.length} deals, generated response with ${userData ? 'user context' : 'no user context'}. User has ${userData?.preferences?.preferred_merchants?.length || 0} preferred stores.`,
      deals: response.deals,
      userInfo: response.userInfo,
      debug: {
        userDataAvailable: !!userData,
        dealsFound: deals.length,
        userProfile: userData?.profile ? 'Yes' : 'No',
        userLocations: userData?.locations?.length || 0,
        userPreferences: userData?.preferences ? 'Yes' : 'No',
        preferredStores: userData?.preferences?.preferred_merchants || userData?.preferences?.favorite_stores || [],
        isAuthenticated: isAuthenticated
      }
    });

  } catch (error) {
    console.error('Agent API error:', error);
    return handleApiError(error);
  }
}