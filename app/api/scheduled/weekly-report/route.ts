import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabaseClient';

// This endpoint should be called by a cron job on Wednesdays and Sundays
// Example cron: 0 9 * * 0,3 (every Sunday and Wednesday at 9 AM)

export async function POST(req: NextRequest) {
  try {
    // Verify the request is authorized (you can add authentication here)
    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.substring(7);
    // Add your own token validation here
    if (token !== process.env.SCHEDULED_TASK_TOKEN) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const now = new Date();
    const dow = now.getUTCDay(); // 0=Sun, 3=Wed
    if (!(dow === 0 || dow === 3)) {
      return NextResponse.json({ success: true, status: 'skipped', reason: 'Not a scheduled day' });
    }
    const reportDate = now.toISOString().split('T')[0];
    
    // Get all users with preferences
    const { data: users, error: usersError } = await supabase
      .from('profiles')
      .select(`
        id,
        email,
        full_name,
        user_preferences (
          max_budget_groceries,
          dietary_restrictions,
          preferred_stores
        ),
        user_locations (
          zip_code,
          city,
          state
        )
      `);

    if (usersError) {
      console.error('Error fetching users:', usersError);
      return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
    }

    const generatedReports = [];
    const errors = [];

    // Generate reports for each user
    for (const user of users || []) {
      try {
        const primaryLocation = (user.user_locations as any[])?.find((loc: any) => loc.is_primary) || (user.user_locations as any[])?.[0];
        const preferences = user.user_preferences as any;

        // Trigger the generate weekly report API for this user
        const response = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/generate-weekly-report`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            reportDate,
            userId: user.id,
            userPreferences: {
              name: user.full_name,
              email: user.email,
              zipCode: primaryLocation?.zip_code,
              city: primaryLocation?.city,
              state: primaryLocation?.state,
              maxBudget: preferences?.max_budget_groceries,
              dietaryRestrictions: preferences?.dietary_restrictions || [],
              preferredStores: preferences?.preferred_stores || [],
            }
          }),
        });

        if (response.ok) {
          const data = await response.json();
          generatedReports.push({
            userId: user.id,
            email: user.email,
            reportDate,
            dealsFound: data.dealsFound,
          });
        } else {
          errors.push({
            userId: user.id,
            email: user.email,
            error: 'Failed to generate report',
          });
        }
      } catch (error) {
        console.error(`Error generating report for user ${user.id}:`, error);
        errors.push({
          userId: user.id,
          email: user.email,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return NextResponse.json({
      success: true,
      reportDate,
      totalUsers: users?.length || 0,
      generatedReports: generatedReports.length,
      errors: errors.length,
      details: {
        generatedReports,
        errors,
      },
    });

  } catch (error) {
    console.error('Error in scheduled weekly report generation:', error);
    return NextResponse.json({
      error: 'Failed to generate weekly reports',
      details: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}

 