import { supabase } from './supabaseClient';

/**
 * Secure Database Service that works with RLS enabled
 * This replaces the current database.ts service
 */

// Types for database operations
export interface UserInfo {
  profile: any;
  locations: any[];
  preferences: any;
}

export interface DealItem {
  id: string;
  name: string;
  current_price: number;
  original_price?: number;
  merchant: string;
  source: 'item' | 'ecom_item';
}

// Database service class with RLS support
export class SecureDatabaseService {
  
  /**
   * Get user information using secure function
   * This will automatically respect RLS policies
   */
  static async getUserInfo(userId: string): Promise<UserInfo | null> {
    try {
      // Use secure function that validates user ownership
      const { data, error } = await supabase.rpc('get_user_info', {
        user_id: userId
      });

      if (error) {
        console.error('Error fetching user information:', error);
        return null;
      }

      if (!data?.success) {
        console.error('Failed to fetch user info:', data?.error);
        return null;
      }

      return {
        profile: data.profile,
        locations: data.locations || [],
        preferences: data.preferences,
      };
    } catch (error) {
      console.error('Error fetching user information:', error);
      return null;
    }
  }

  /**
   * Alternative method using direct queries (RLS will filter automatically)
   */
  static async getUserInfoDirect(): Promise<UserInfo | null> {
    try {
      // These queries will automatically be filtered by RLS policies
      // Only the authenticated user's data will be returned
      const [profileResult, locationsResult, preferencesResult] = await Promise.allSettled([
        supabase.from('profiles').select('*').single(),
        supabase.from('user_locations').select('*').order('is_primary', { ascending: false }),
        supabase.from('user_preferences').select('*').single(),
      ]);

      return {
        profile: profileResult.status === 'fulfilled' ? profileResult.value.data : null,
        locations: locationsResult.status === 'fulfilled' ? locationsResult.value.data || [] : [],
        preferences: preferencesResult.status === 'fulfilled' ? preferencesResult.value.data : null,
      };
    } catch (error) {
      console.error('Error fetching user information:', error);
      return null;
    }
  }

  /**
   * Search deals - public data, no RLS restrictions
   */
  static async searchDeals(query: string, limit: number = 10): Promise<DealItem[]> {
    try {
      // If no query provided, get some general deals
      if (!query || query.trim() === '') {
        if (process.env.NODE_ENV === 'development') {
          console.log('No search query provided, getting general deals');
        }
        const { data, error } = await supabase
          .from('item')
          .select('*')
          .not('current_price', 'is', null)
          .order('current_price', { ascending: true })
          .limit(limit);
        
        if (error) {
          console.error('Error getting general deals:', error);
          return [];
        }
        
        return (data || []).map(item => ({ ...item, source: 'item' as const }));
      }

      const searchPattern = `%${query}%`;
      if (process.env.NODE_ENV === 'development') {
        console.log('Searching with pattern:', searchPattern);
      }
      
      const [itemsResult, ecomItemsResult] = await Promise.allSettled([
        supabase
          .from('item')
          .select('*')
          .or(`name.ilike.${searchPattern}, description.ilike.${searchPattern}, cat_one.ilike.${searchPattern}, cat_two.ilike.${searchPattern}`)
          .limit(limit),
        supabase
          .from('ecom_item')
          .select('*')
          .or(`name.ilike.${searchPattern}, description.ilike.${searchPattern}`)
          .limit(limit),
      ]);

      const items = itemsResult.status === 'fulfilled' ? itemsResult.value.data || [] : [];
      const ecomItems = ecomItemsResult.status === 'fulfilled' ? ecomItemsResult.value.data || [] : [];

      if (process.env.NODE_ENV === 'development') {
        console.log('Found items:', items.length, 'ecom items:', ecomItems.length);
      }

      return [
        ...items.map(item => ({ ...item, source: 'item' as const })),
        ...ecomItems.map(item => ({ ...item, source: 'ecom_item' as const })),
      ];
    } catch (error) {
      console.error('Error searching deals:', error);
      return [];
    }
  }

  /**
   * Get deals by category - public data, no RLS restrictions
   */
  static async getDealsByCategory(category: string, limit: number = 10): Promise<DealItem[]> {
    try {
      const { data, error } = await supabase
        .from('item')
        .select('*')
        .or(`cat_one.ilike.%${category}%, cat_two.ilike.%${category}%`)
        .limit(limit);

      if (error) {
        console.error('Database category search error:', error);
        return [];
      }

      return (data || []).map(item => ({ ...item, source: 'item' as const }));
    } catch (error) {
      console.error('Error searching deals by category:', error);
      return [];
    }
  }

  /**
   * Get deals by merchant - public data, no RLS restrictions
   */
  static async getDealsByMerchant(merchant: string, limit: number = 10): Promise<DealItem[]> {
    try {
      const { data, error } = await supabase
        .from('item')
        .select('*')
        .ilike('merchant', `%${merchant}%`)
        .limit(limit);

      if (error) {
        console.error('Database merchant search error:', error);
        return [];
      }

      return (data || []).map(item => ({ ...item, source: 'item' as const }));
    } catch (error) {
      console.error('Error searching deals by merchant:', error);
      return [];
    }
  }

  /**
   * Save user conversation - will be automatically filtered by RLS
   */
  static async saveConversation(
    userId: string,
    sessionId: string,
    messageType: 'user_question' | 'agent_response',
    content: string,
    intent?: string,
    mentionedCategories?: string[],
    mentionedMerchants?: string[],
    mentionedItems?: string[],
    locationContext?: string
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('user_conversations')
        .insert({
          user_id: userId,
          session_id: sessionId,
          message_type: messageType,
          content: content,
          intent: intent,
          mentioned_categories: mentionedCategories,
          mentioned_merchants: mentionedMerchants,
          mentioned_items: mentionedItems,
          location_context: locationContext,
          created_at: new Date().toISOString()
        });

      if (error) {
        console.error('Error saving conversation:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Error saving conversation:', error);
      return false;
    }
  }

  /**
   * Save user search - will be automatically filtered by RLS
   */
  static async saveUserSearch(
    userId: string,
    searchQuery: string,
    searchType?: string,
    filtersApplied?: any,
    resultsCount?: number,
    clickedItems?: string[],
    searchLocation?: string
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('user_searches')
        .insert({
          user_id: userId,
          search_query: searchQuery,
          search_type: searchType,
          filters_applied: filtersApplied,
          results_count: resultsCount,
          clicked_items: clickedItems,
          search_location: searchLocation,
          created_at: new Date().toISOString()
        });

      if (error) {
        console.error('Error saving user search:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Error saving user search:', error);
      return false;
    }
  }

  /**
   * Update user preferences - will be automatically filtered by RLS
   */
  static async updateUserPreferences(
    preferences: Partial<{
      max_budget_groceries: number;
      max_budget_electronics: number;
      max_budget_clothing: number;
      max_budget_other: number;
      preferred_merchants: string[];
      excluded_merchants: string[];
      preferred_categories: string[];
      excluded_categories: string[];
      min_discount_percentage: number;
      prefer_brand_names: boolean;
      prefer_local_deals: boolean;
      dietary_restrictions: string[];
      allergies: string[];
      email_notifications: boolean;
      push_notifications: boolean;
      deal_alert_frequency: string;
    }>
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('user_preferences')
        .update({
          ...preferences,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', (await supabase.auth.getUser()).data.user?.id);

      if (error) {
        console.error('Error updating user preferences:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Error updating user preferences:', error);
      return false;
    }
  }

  /**
   * Get user's saved items - will be automatically filtered by RLS
   */
  static async getUserSavedItems(): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('user_saved_items')
        .select(`
          *,
          item:item_id(name, current_price, merchant, image_url),
          ecom_item:ecom_item_id(name, current_price, merchant, image_url)
        `)
        .order('saved_at', { ascending: false });

      if (error) {
        console.error('Error fetching saved items:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('Error fetching saved items:', error);
      return [];
    }
  }

  /**
   * Save an item for user - will be automatically filtered by RLS
   */
  static async saveItemForUser(
    itemId?: number,
    ecomItemId?: number,
    notes?: string,
    targetPrice?: number,
    priority: number = 3
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('user_saved_items')
        .insert({
          user_id: (await supabase.auth.getUser()).data.user?.id,
          item_id: itemId,
          ecom_item_id: ecomItemId,
          notes: notes,
          target_price: targetPrice,
          priority: priority,
          saved_at: new Date().toISOString()
        });

      if (error) {
        console.error('Error saving item:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Error saving item:', error);
      return false;
    }
  }
}