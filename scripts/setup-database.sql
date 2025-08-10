-- Database setup script for Club Coop
-- This script ensures proper table structure and RLS policies

-- Enable RLS on user tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_saved_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_searches ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_deal_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_shopping_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_shopping_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_behavior_analytics ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for profiles table
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
CREATE POLICY "Users can view own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can insert own profile" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- Create RLS policies for user_locations table
DROP POLICY IF EXISTS "Users can view own locations" ON user_locations;
CREATE POLICY "Users can view own locations" ON user_locations
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own locations" ON user_locations;
CREATE POLICY "Users can insert own locations" ON user_locations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own locations" ON user_locations;
CREATE POLICY "Users can update own locations" ON user_locations
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own locations" ON user_locations;
CREATE POLICY "Users can delete own locations" ON user_locations
  FOR DELETE USING (auth.uid() = user_id);

-- Create RLS policies for user_preferences table
DROP POLICY IF EXISTS "Users can view own preferences" ON user_preferences;
CREATE POLICY "Users can view own preferences" ON user_preferences
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own preferences" ON user_preferences;
CREATE POLICY "Users can insert own preferences" ON user_preferences
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own preferences" ON user_preferences;
CREATE POLICY "Users can update own preferences" ON user_preferences
  FOR UPDATE USING (auth.uid() = user_id);

-- Create RLS policies for user_saved_items table
DROP POLICY IF EXISTS "Users can view own saved items" ON user_saved_items;
CREATE POLICY "Users can view own saved items" ON user_saved_items
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own saved items" ON user_saved_items;
CREATE POLICY "Users can insert own saved items" ON user_saved_items
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own saved items" ON user_saved_items;
CREATE POLICY "Users can update own saved items" ON user_saved_items
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own saved items" ON user_saved_items;
CREATE POLICY "Users can delete own saved items" ON user_saved_items
  FOR DELETE USING (auth.uid() = user_id);

-- Create RLS policies for user_conversations table
DROP POLICY IF EXISTS "Users can view own conversations" ON user_conversations;
CREATE POLICY "Users can view own conversations" ON user_conversations
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own conversations" ON user_conversations;
CREATE POLICY "Users can insert own conversations" ON user_conversations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Create RLS policies for user_searches table
DROP POLICY IF EXISTS "Users can view own searches" ON user_searches;
CREATE POLICY "Users can view own searches" ON user_searches
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own searches" ON user_searches;
CREATE POLICY "Users can insert own searches" ON user_searches
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Create RLS policies for user_deal_recommendations table
DROP POLICY IF EXISTS "Users can view own recommendations" ON user_deal_recommendations;
CREATE POLICY "Users can view own recommendations" ON user_deal_recommendations
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own recommendations" ON user_deal_recommendations;
CREATE POLICY "Users can insert own recommendations" ON user_deal_recommendations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own recommendations" ON user_deal_recommendations;
CREATE POLICY "Users can update own recommendations" ON user_deal_recommendations
  FOR UPDATE USING (auth.uid() = user_id);

-- Create RLS policies for user_shopping_lists table
DROP POLICY IF EXISTS "Users can view own shopping lists" ON user_shopping_lists;
CREATE POLICY "Users can view own shopping lists" ON user_shopping_lists
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own shopping lists" ON user_shopping_lists;
CREATE POLICY "Users can insert own shopping lists" ON user_shopping_lists
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own shopping lists" ON user_shopping_lists;
CREATE POLICY "Users can update own shopping lists" ON user_shopping_lists
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own shopping lists" ON user_shopping_lists;
CREATE POLICY "Users can delete own shopping lists" ON user_shopping_lists
  FOR DELETE USING (auth.uid() = user_id);

-- Create RLS policies for user_shopping_list_items table
DROP POLICY IF EXISTS "Users can view own shopping list items" ON user_shopping_list_items;
CREATE POLICY "Users can view own shopping list items" ON user_shopping_list_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_shopping_lists 
      WHERE user_shopping_lists.id = user_shopping_list_items.shopping_list_id 
      AND user_shopping_lists.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can insert own shopping list items" ON user_shopping_list_items;
CREATE POLICY "Users can insert own shopping list items" ON user_shopping_list_items
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_shopping_lists 
      WHERE user_shopping_lists.id = user_shopping_list_items.shopping_list_id 
      AND user_shopping_lists.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can update own shopping list items" ON user_shopping_list_items;
CREATE POLICY "Users can update own shopping list items" ON user_shopping_list_items
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM user_shopping_lists 
      WHERE user_shopping_lists.id = user_shopping_list_items.shopping_list_id 
      AND user_shopping_lists.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can delete own shopping list items" ON user_shopping_list_items;
CREATE POLICY "Users can delete own shopping list items" ON user_shopping_list_items
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM user_shopping_lists 
      WHERE user_shopping_lists.id = user_shopping_list_items.shopping_list_id 
      AND user_shopping_lists.user_id = auth.uid()
    )
  );

-- Create RLS policies for user_behavior_analytics table
DROP POLICY IF EXISTS "Users can view own analytics" ON user_behavior_analytics;
CREATE POLICY "Users can view own analytics" ON user_behavior_analytics
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own analytics" ON user_behavior_analytics;
CREATE POLICY "Users can insert own analytics" ON user_behavior_analytics
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_profiles_id ON profiles(id);
CREATE INDEX IF NOT EXISTS idx_user_locations_user_id ON user_locations(user_id);
CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_user_saved_items_user_id ON user_saved_items(user_id);
CREATE INDEX IF NOT EXISTS idx_user_conversations_user_id ON user_conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_user_searches_user_id ON user_searches(user_id);
CREATE INDEX IF NOT EXISTS idx_user_deal_recommendations_user_id ON user_deal_recommendations(user_id);
CREATE INDEX IF NOT EXISTS idx_user_shopping_lists_user_id ON user_shopping_lists(user_id);
CREATE INDEX IF NOT EXISTS idx_user_behavior_analytics_user_id ON user_behavior_analytics(user_id);

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated; 