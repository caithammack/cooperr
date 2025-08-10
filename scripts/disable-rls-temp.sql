-- Temporarily disable RLS for testing purposes
-- WARNING: This should only be used for testing, not in production

-- Disable RLS on user tables
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_locations DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_saved_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_conversations DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_searches DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_deal_recommendations DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_shopping_lists DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_shopping_list_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_behavior_analytics DISABLE ROW LEVEL SECURITY;

-- To re-enable RLS later, run:
-- ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE user_locations ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
-- etc. 