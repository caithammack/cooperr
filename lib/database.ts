import { supabase } from './supabaseClient';
import { supabaseAdmin } from './supabaseAdmin';

// Types for database operations
export interface UserInfo {
  profile: any;
  locations: any[];
  preferences: any;
}

export interface DealItem {
  id?: string; // legacy
  unique_key?: string;
  item_id?: string;
  name: string;
  current_price: number;
  original_price?: number;
  merchant: string;
  merchant_id?: number;
  source: 'item' | 'ecom_item';
  zip_code?: string;
  zip_codes?: string[];
  source_id?: number;
  cat_one?: string;
  cat_two?: string;
  canonical_category?: string;
  image_url?: string;
  description?: string;
  valid_from?: string;
  valid_to?: string;
  absolute_savings?: number;
}

// Database service class
export class DatabaseService {
  // Get user information
  static async getUserInfo(userId: string): Promise<UserInfo | null> {
    try {
      const client = (process.env.NODE_ENV === 'development' && process.env.SUPABASE_SERVICE_ROLE_KEY)
        ? supabaseAdmin
        : supabase;
      const [profileResult, locationsResult, preferencesResult] = await Promise.allSettled([
        client.from('profiles').select('*').eq('id', userId).maybeSingle(),
        client.from('user_locations').select('*').eq('user_id', userId).order('is_primary', { ascending: false }),
        client.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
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

  // Search deals
  static async searchDeals(query: string, limit: number = 10): Promise<DealItem[]> {
    try {
      // If no query provided, get some general deals
      if (!query || query.trim() === '') {
        if (process.env.NODE_ENV === 'development') {
          console.log('No search query provided, getting general deals');
        }
        const nowIso = new Date().toISOString();
        const { data, error } = await supabase
          .from('item')
          .select('id,name,merchant,current_price,original_price,valid_from,valid_to')
          .lt('valid_from', nowIso)
          .gt('valid_to', nowIso)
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
      
      const nowIsoSearch = new Date().toISOString();
      const { data, error } = await supabase
        .from('item')
        .select('id,name,merchant,current_price,original_price,cat_one,cat_two,description,valid_from,valid_to')
        .or(`name.ilike.${searchPattern}, description.ilike.${searchPattern}, cat_one.ilike.${searchPattern}, cat_two.ilike.${searchPattern}`)
        .lt('valid_from', nowIsoSearch)
        .gt('valid_to', nowIsoSearch)
        .limit(limit);

      if (error) {
        console.error('Error searching deals (item only):', error);
        return [];
      }

      const items = data || [];

      if (process.env.NODE_ENV === 'development') {
        console.log('Found items:', items.length);
      }

      return items.map(item => ({ ...item, source: 'item' as const }));
    } catch (error) {
      console.error('Error searching deals:', error);
      return [];
    }
  }

  // Get deals by category
  static async getDealsByCategory(category: string, limit: number = 10): Promise<DealItem[]> {
    try {
      const nowIsoCat = new Date().toISOString();
      const { data, error } = await supabase
        .from('item')
        .select('id,name,merchant,current_price,original_price,cat_one,cat_two,valid_from,valid_to')
        .or(`cat_one.ilike.%${category}%, cat_two.ilike.%${category}%`)
        .lt('valid_from', nowIsoCat)
        .gt('valid_to', nowIsoCat)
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

  // Get deals by merchant
  static async getDealsByMerchant(merchant: string, limit: number = 10): Promise<DealItem[]> {
    try {
      const nowIsoMerch = new Date().toISOString();
      const { data, error } = await supabase
        .from('item')
        .select('id,name,merchant,current_price,original_price,valid_from,valid_to')
        .ilike('merchant', `%${merchant}%`)
        .lt('valid_from', nowIsoMerch)
        .gt('valid_to', nowIsoMerch)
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

  // Get deduped deals by zip with pagination
  static async getDedupedDealsByZip(zip: string, limit: number = 50, offset: number = 0): Promise<DealItem[]> {
    try {
      const { data, error } = await supabase
        .rpc('get_deduped_deals_by_zip', { p_zip: zip, p_limit: limit, p_offset: offset });

      if (error) {
        console.error('RPC get_deduped_deals_by_zip error:', error);
        return [];
      }

      const now = new Date();
      const filtered = (data || []).filter((row: any) => {
        if (!row) return false;
        const vf = row.valid_from ? new Date(row.valid_from) : null;
        const vt = row.valid_to ? new Date(row.valid_to) : null;
        return !!(vf && vt && vf <= now && vt >= now);
      });

      const deals = filtered.map((row: any) => ({
        unique_key: row.unique_key,
        item_id: row.item_id,
        name: row.name,
        merchant: row.merchant,
        merchant_id: row.merchant_id,
        current_price: row.current_price,
        original_price: row.original_price,
        source: row.source,
        zip_code: row.zip_code,
        zip_codes: row.zip_codes,
        source_id: row.source_id,
        cat_one: row.cat_one,
        cat_two: row.cat_two,
        canonical_category: row.canonical_category,
        image_url: row.image_url,
        description: row.description,
        valid_from: row.valid_from,
        valid_to: row.valid_to,
        absolute_savings: row.absolute_savings,
      })) as DealItem[];

      // Defensive app-level dedup by unique_key
      const seen = new Set<string>();
      const deduped: DealItem[] = [];
      for (const deal of deals) {
        const key = deal.unique_key || `${deal.name}|${deal.merchant}|${deal.current_price}`;
        if (!seen.has(key)) {
          seen.add(key);
          deduped.push(deal);
        }
      }
      return deduped;
    } catch (error) {
      console.error('Error getting deduped deals by zip:', error);
      return [];
    }
  }

  // Enrich deals with category information
  static async enrichDealsWithCategories(deals: DealItem[]): Promise<DealItem[]> {
    try {
      // If deals already contain categories, skip enrichment
      if (deals.some(d => d.cat_one || d.cat_two)) {
        return deals;
      }
      const itemDeals = deals.filter(deal => deal.source === 'item' && deal.source_id);
      if (itemDeals.length === 0) return deals;

      const itemIds = itemDeals.map(deal => deal.source_id).filter(Boolean);
      if (itemIds.length === 0) return deals;

      const { data: items, error } = await supabase
        .from('item')
        .select('id, cat_one, cat_two')
        .in('id', itemIds);

      if (error) {
        console.error('Error enriching deals with categories:', error);
        return deals;
      }

      // Create a map of id -> categories
      const categoryMap = new Map();
      items?.forEach(item => {
        categoryMap.set(item.id, { cat_one: item.cat_one, cat_two: item.cat_two });
      });

      // Enrich deals with category information
      return deals.map(deal => {
        if (deal.source === 'item' && deal.source_id && categoryMap.has(deal.source_id)) {
          const categories = categoryMap.get(deal.source_id);
          return { ...deal, cat_one: categories.cat_one, cat_two: categories.cat_two };
        }
        return deal;
      });
    } catch (error) {
      console.error('Error enriching deals with categories:', error);
      return deals;
    }
  }
} 