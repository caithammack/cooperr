# Fixes Summary - Simplification, Preferences, Chat Isolation

## Issues Identified and Fixed

### 1. User Info Not Being Saved to Supabase Tables

**Problems:**
- Schema mismatches between code and database
- Wrong field names in database inserts
- Missing required fields

**Fixes Applied:**

#### `cooper/app/api/auth/signup/route.ts`
- ✅ Fixed `name` → `full_name` in auth metadata
- ✅ Fixed `name` → `full_name` in profiles table
- ✅ Added `is_primary: true` to user_locations
- ✅ Fixed `favorite_stores` → `preferred_merchants`
- ✅ Fixed `watch_list` → `dietary_restrictions`
- ✅ Added required fields for user_preferences

#### `cooper/lib/settings-store.ts`
- ✅ Fixed profile loading to use `full_name`
- ✅ Fixed preferences loading to use `preferred_merchants`
- ✅ Fixed watch list mapping from `dietary_restrictions`
- ✅ Updated save operations to match schema

### 2. Agent Not Referencing Supabase Tables / Chat UX

**Problems:**
- User ID not being passed to agent API
- User context not being properly retrieved
- Fallback user info not working

**Fixes Applied:**

#### `cooper/app/api/agent/route.ts`
- ✅ Added support for both `userId` and `userInfo` parameters
- ✅ Fixed user data retrieval from Supabase
- ✅ Added fallback to passed userInfo when userId not available
- ✅ Fixed field name references (`preferred_stores` → `preferred_merchants`)

#### `cooper/app/(app)/weekly-coop-report/page.tsx`
- ✅ Pinned active session to the created report session to prevent chat from overwriting report view
- ✅ Chat input now creates/uses a dedicated conversation session

#### `cooper/components/AgentChat.tsx`
- ✅ Auto-creates and activates a conversation session if none exists so chat reliably renders responses

### 3. Database Schema Alignment

**Database Tables Used:**
- `profiles` - User profile information
- `user_locations` - User location data
- `user_preferences` - User preferences and settings
- `item` - Deal items from stores
- `ecom_item` - E-commerce deal items

**Key Schema Fields:**
- `profiles.full_name` (not `name`)
- `user_locations.is_primary` (boolean)
- `user_preferences.preferred_merchants` (array)
- `user_preferences.dietary_restrictions` (array)

## Testing Instructions

### 1. Environment Setup
Ensure you have the following environment variables in `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
OPENAI_API_KEY=your_openai_api_key
```

### 2. Database Connection Test
Visit `/api/test-db` to verify database connectivity and table access.

### 3. User Registration Flow
1. Go to `/onboarding/step-1`
2. Complete the 4-step onboarding process
3. Verify user data is saved to Supabase tables:
   - `profiles` table should have user record
   - `user_locations` table should have zip code
   - `user_preferences` table should have preferences

### 4. Agent Testing
1. After registration, go to `/weekly-coop-report`
2. Ask Cooper questions like:
   - "Find deals on steak"
   - "Show me Target deals"
   - "What produce deals are available?"
3. Verify agent responds with real data from database

### 4. Report Generation Simplification and Flags

#### `cooper/app/api/generate-weekly-report/route.ts`
- ✅ Preferences are normalized and propagated to deal selection
- ✅ Zip filtering fixed to use `contains('zip_codes',[zip])` with fallback
- ✅ Optional application of ranker behind feature flag
- ✅ Exported `getDealsV2` for tests; added tracing
- ✅ Removed unused `DatabaseService` import

### Files Modified

1. `cooper/app/api/auth/signup/route.ts` - Fixed user registration
2. `cooper/app/api/agent/route.ts` - Fixed agent database access
3. `cooper/app/(app)/weekly-coop-report/page.tsx` - Chat/report session isolation
4. `cooper/lib/settings-store.ts` - Fixed schema alignment
5. `cooper/components/AgentChat.tsx` - Ensure conversation session exists
6. `cooper/app/api/generate-weekly-report/route.ts` - Preference propagation, zip fix, flag
5. `cooper/app/api/test-db/route.ts` - Added database test endpoint

## Feature Flag

- `NEXT_PUBLIC_REPORT_PREF_ONLY` (default true):
  - true → preference-only filtering and deterministic ordering (no ranker)
  - false → apply ranker ordering with clear precedence

## Expected Behavior After Fixes

1. **User Registration**: User data should be properly saved to all Supabase tables
2. **Agent Responses**: Cooper renders replies in chat sessions; report remains intact
3. **User Context**: Agent should have access to user preferences and location
4. **Database Queries**: All database operations should work without errors

## Troubleshooting

If issues persist:

1. Check browser console for errors
2. Verify environment variables are set correctly
3. Test database connection at `/api/test-db`
4. Check Supabase dashboard for table structure
5. Verify RLS policies allow proper access 