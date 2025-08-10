import OpenAI from 'openai';
import { env, validateEnv } from './env';
import { buildSystemPrompt, FOLLOW_UP_QUESTION } from './prompts';
import { DatabaseService, DealItem } from './database';
import { rankDeals } from './ranking';
import { mapDbToCanonicalCategory, isGroceryCategory } from './categorization';

// Validate environment variables on startup
validateEnv();

// Types for AI service
export interface UserContext {
  profile?: any;
  locations?: any[];
  preferences?: any;
}

export interface AIResponse {
  reply: string;
  deals: DealItem[] | null;
  userInfo: {
    hasProfile: boolean;
    hasLocations: boolean;
    hasPreferences: boolean;
  } | null;
}

export class AIService {
  private static openai = new OpenAI({
    apiKey: env.OPENAI_API_KEY,
  });

  // Cooper Agent System Prompt is now centralized
  private static COOPER_SYSTEM_PROMPT = buildSystemPrompt('chat');

  // Build user context string
  static buildUserContext(userData: UserContext | null, fallbackUserInfo?: any): string {
    if (!userData && !fallbackUserInfo) return '';

    let context = '\n\nUser Information:\n';
    
    if (userData) {
      if (userData.profile) {
        context += `- Name: ${userData.profile.full_name || 'Not provided'}\n`;
        context += `- Email: ${userData.profile.email || 'Not provided'}\n`;
      }
      
      if (userData.locations && userData.locations.length > 0) {
        const primaryLocation = userData.locations.find(loc => loc.is_primary) || userData.locations[0];
        context += `- Location: ${primaryLocation.city || 'Unknown'}, ${primaryLocation.state || 'Unknown'} (${primaryLocation.zip_code})\n`;
      }
      
      if (userData.preferences) {
        if (userData.preferences.max_budget_groceries) {
          context += `- Grocery Budget: $${userData.preferences.max_budget_groceries}\n`;
        }
        if (userData.preferences.dietary_restrictions && userData.preferences.dietary_restrictions.length > 0) {
          context += `- Dietary Restrictions: ${userData.preferences.dietary_restrictions.join(', ')}\n`;
        }
        if (userData.preferences.preferred_merchants && userData.preferences.preferred_merchants.length > 0) {
          context += `- Preferred Stores: ${userData.preferences.preferred_merchants.join(', ')}\n`;
        }
        if (Array.isArray((userData as any).preferences?.favorite_items) && (userData as any).preferences.favorite_items.length > 0) {
          context += `- Favorite Items: ${(userData as any).preferences.favorite_items.join(', ')}\n`;
        }
      }
    } else if (fallbackUserInfo) {
      if (fallbackUserInfo.name) context += `- Name: ${fallbackUserInfo.name}\n`;
      if (fallbackUserInfo.email) context += `- Email: ${fallbackUserInfo.email}\n`;
      if (fallbackUserInfo.zipCode) context += `- Location: ${fallbackUserInfo.zipCode}\n`;
      if (fallbackUserInfo.favoriteStores && fallbackUserInfo.favoriteStores.length > 0) {
        context += `- Preferred Stores: ${fallbackUserInfo.favoriteStores.join(', ')}\n`;
      }
      const favItems = Array.isArray(fallbackUserInfo.favoriteItems) ? fallbackUserInfo.favoriteItems : Array.isArray(fallbackUserInfo.watchList) ? fallbackUserInfo.watchList : [];
      if (favItems.length > 0) {
        context += `- Favorite Items: ${favItems.join(', ')}\n`;
      }
    }

    return context;
  }

  // Build ad-hoc dealContext string for the model (not user-visible)
  static buildDealsContext(deals: DealItem[]): string {
    if (deals.length === 0) return '';

    let context = '\n\ndealContext:\n';
    deals.forEach((deal) => {
      const price = typeof deal.current_price === 'number' ? `$${deal.current_price}` : 'N/A';
      const savingsText = deal.original_price && deal.current_price
        ? ` | savings: Save $${(deal.original_price - deal.current_price).toFixed(2)}`
        : '';
      const cat1 = deal.cat_one ? ` | cat1: ${deal.cat_one}` : '';
      const cat2 = deal.cat_two ? ` | cat2: ${deal.cat_two}` : '';
      context += `store: ${deal.merchant} | item: ${deal.name} | price: ${price}${savingsText}${cat1}${cat2}\n`;
    });

    return context;
  }

  // Extract search terms from message
  static extractSearchTerms(message: string): string[] {
    const searchTerms = message.toLowerCase().split(' ');
    return searchTerms.filter(word => 
      word.length > 2 && 
      !['the', 'and', 'for', 'with', 'find', 'search', 'deal', 'deals', 'show', 'me', 'what', 'where', 'when', 'how', 'can', 'you', 'help'].includes(word)
    );
  }

  // Search for deals based on message content
  static async searchDealsFromMessage(message: string, userData?: UserContext | null, fallbackUserInfo?: any): Promise<DealItem[]> {
    const searchTerms = this.extractSearchTerms(message);
    const categories = ['produce', 'meat', 'dairy', 'bakery', 'frozen', 'pantry', 'beverages', 'snacks', 'organic', 'fresh'];
    const merchants = ['target', 'schnucks', 'meijer', 'walmart', 'kroger', 'aldi', 'costco'];

    if (process.env.NODE_ENV === 'development') {
      console.log('Searching deals for message:', message);
      console.log('Extracted search terms:', searchTerms);
    }

    // Prefer full zip-scoped, deduped deals if we have a zip
    const zipFromDb = (userData?.locations && userData.locations.length > 0)
      ? (userData.locations.find((loc: any) => loc.is_primary) || userData.locations[0])?.zip_code
      : undefined;
    const zipFromFallback = fallbackUserInfo?.zipCode || fallbackUserInfo?.zip_code;
    const zip = zipFromDb || zipFromFallback;

    if (zip) {
      try {
        const areaDeals = await DatabaseService.getDedupedDealsByZip(zip, 200, 0);
        // Rank and prioritize per preferences and grocery/household focus
        const prefs = (userData?.preferences || fallbackUserInfo || {}) as any;
        const ranked = rankDeals(areaDeals as any, {
          preferred_merchants: prefs.preferred_merchants || prefs.preferred_stores || prefs.favoriteStores || [],
          max_budget_groceries: prefs.max_budget_groceries || null,
        } as any);

        const isGroceryOrHousehold = (d: DealItem) => {
          const cat = mapDbToCanonicalCategory({ cat_one: d.cat_one, cat_two: d.cat_two });
          return isGroceryCategory(cat);
        }

        let rankedDeals = ranked.map(r => r.deal) as DealItem[];

        // Boost deals that match user's favorite items/watch list terms
        const favoriteItemTerms: string[] = [
          ...(Array.isArray((userData as any)?.preferences?.favorite_items) ? (userData as any).preferences.favorite_items : []),
          ...(Array.isArray((fallbackUserInfo || {}).favoriteItems) ? (fallbackUserInfo || {}).favoriteItems : []),
          ...(Array.isArray((fallbackUserInfo || {}).watchList) ? (fallbackUserInfo || {}).watchList : []),
        ]
          .filter(Boolean)
          .map((s: any) => String(s).toLowerCase());

        if (favoriteItemTerms.length > 0) {
          const scoreBoost = (deal: DealItem) => {
            const name = (deal.name || '').toLowerCase();
            return favoriteItemTerms.some(term => term.length > 1 && name.includes(term)) ? 1 : 0;
          };
          rankedDeals = rankedDeals
            .map(d => ({ d, boost: scoreBoost(d) }))
            .sort((a, b) => b.boost - a.boost)
            .map(x => x.d);
        }

        const groceries = rankedDeals.filter(isGroceryOrHousehold);
        const others = rankedDeals.filter(d => !isGroceryOrHousehold(d));
        const prioritized = [...groceries, ...others];
        if (prioritized.length > 0) {
          return prioritized.slice(0, 50);
        }
      } catch (e) {
        console.error('Zip-scoped deal search failed; falling back:', e);
      }
    }

    // Helper to normalize store names
    const normalizeStore = (input: string): string => {
      return (input || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    };

    const preferenceStores: string[] = [
      ...(((userData as any)?.preferences?.preferred_merchants) || []),
      ...(((userData as any)?.preferences?.preferred_stores) || []),
      ...(((fallbackUserInfo || {}).favoriteStores) || []),
      ...(((fallbackUserInfo || {}).preferred_stores) || []),
      ...(((fallbackUserInfo || {}).preferred_merchants) || []),
    ].filter(Boolean);
    const normalizedPreferenceStores = preferenceStores.map(normalizeStore);

    const favoriteItemTermsAll: string[] = [
      ...(Array.isArray((userData as any)?.preferences?.favorite_items) ? (userData as any).preferences.favorite_items : []),
      ...(Array.isArray((fallbackUserInfo || {}).favoriteItems) ? (fallbackUserInfo || {}).favoriteItems : []),
      ...(Array.isArray((fallbackUserInfo || {}).watchList) ? (fallbackUserInfo || {}).watchList : []),
    ]
      .filter(Boolean)
      .map((s: any) => String(s).toLowerCase());

    const applyPreferenceRanking = (deals: DealItem[]): DealItem[] => {
      if (!deals || deals.length === 0) return deals;
      const ranked = rankDeals(deals as any, {
        preferred_merchants: preferenceStores,
        max_budget_groceries: (userData as any)?.preferences?.max_budget_groceries || null,
      } as any);
      let rankedDeals = ranked.map(r => r.deal) as DealItem[];
      if (favoriteItemTermsAll.length > 0) {
        const scoreBoost = (deal: DealItem) => {
          const name = (deal.name || '').toLowerCase();
          return favoriteItemTermsAll.some(term => term.length > 1 && name.includes(term)) ? 1 : 0;
        };
        rankedDeals = rankedDeals
          .map(d => ({ d, boost: scoreBoost(d) }))
          .sort((a, b) => b.boost - a.boost)
          .map(x => x.d);
      }
      return rankedDeals;
    };

    // Check for specific search terms
    if (searchTerms.length > 0) {
      const searchQuery = searchTerms.join(' ');
      const results = await DatabaseService.searchDeals(searchQuery, 25);
      if (results.length > 0) {
        if (process.env.NODE_ENV === 'development') {
          console.log('Found deals with search terms:', results.length);
        }
        return applyPreferenceRanking(results).slice(0, 25);
      }
    }

    // Check for category searches
    const mentionedCategory = categories.find(cat => message.toLowerCase().includes(cat));
    if (mentionedCategory) {
      const results = await DatabaseService.getDealsByCategory(mentionedCategory, 25);
      if (results.length > 0) {
        if (process.env.NODE_ENV === 'development') {
          console.log('Found deals by category:', results.length);
        }
        return applyPreferenceRanking(results).slice(0, 25);
      }
    }

    // Check for merchant searches
    const mentionedMerchant = merchants.find(merchant => message.toLowerCase().includes(merchant));
    if (mentionedMerchant) {
      const results = await DatabaseService.getDealsByMerchant(mentionedMerchant, 25);
      if (results.length > 0) {
        if (process.env.NODE_ENV === 'development') {
          console.log('Found deals by merchant:', results.length);
        }
        return applyPreferenceRanking(results).slice(0, 25);
      }
    }

    // If no specific search found, get some general deals
    try {
      const results = await DatabaseService.searchDeals('', 25);
      if (process.env.NODE_ENV === 'development') {
        console.log('Found general deals:', results.length);
      }
      return applyPreferenceRanking(results).slice(0, 25);
    } catch (error) {
      console.error('Error getting general deals:', error);
      return [];
    }
  }

  // Generate AI response
  static async generateResponse(
    message: string, 
    userData: UserContext | null, 
    fallbackUserInfo?: any,
    customContext?: string
  ): Promise<AIResponse> {
    try {
      // Search for relevant deals with user context for zip prioritization
      const deals = await this.searchDealsFromMessage(message, userData, fallbackUserInfo);
      
      // Build context strings
      const userContext = this.buildUserContext(userData, fallbackUserInfo);
      const dealsContext = this.buildDealsContext(deals);
      const mustHaveDbContext = !!(userData?.profile && (userData?.locations?.length || 0) > 0 && userData?.preferences);
      const hasFallbackContext = !!(fallbackUserInfo && (
        (typeof fallbackUserInfo.zipCode === 'string' && fallbackUserInfo.zipCode.trim().length > 0) ||
        (typeof fallbackUserInfo.zip_code === 'string' && fallbackUserInfo.zip_code.trim().length > 0) ||
        (Array.isArray(fallbackUserInfo.favoriteStores) && fallbackUserInfo.favoriteStores.length > 0) ||
        (Array.isArray(fallbackUserInfo.favorite_stores) && fallbackUserInfo.favorite_stores.length > 0) ||
        (Array.isArray(fallbackUserInfo.preferred_stores) && fallbackUserInfo.preferred_stores.length > 0) ||
        (Array.isArray(fallbackUserInfo.preferred_merchants) && fallbackUserInfo.preferred_merchants.length > 0)
      ));
      if (!mustHaveDbContext && !hasFallbackContext) {
        throw new Error('Missing required user context (profile, area, or preferences). Provide zip_code and/or favorite stores.');
      }
      
      // Use Cooper system prompt
      const systemPrompt = customContext || this.COOPER_SYSTEM_PROMPT;

      // Generate AI response
      const completion = await this.openai.chat.completions.create({
        model: 'gpt-5',
        messages: [
          { role: 'system', content: `${systemPrompt}\n<plan>minimal</plan>\n<verbosity>medium</verbosity>\n${userContext}${dealsContext}\n\nInstruction: Prioritize groceries and household essentials unless the user explicitly requests otherwise. Use item names along with cat_one/cat_two hints to self-categorize; do not rely on hardwired rules.` },
          { role: 'user', content: message },
        ],
        max_completion_tokens: 300,
      });

      let reply = completion.choices[0]?.message?.content ?? 'Sorry, I could not generate a response.';
      if (reply && !reply.trim().endsWith(FOLLOW_UP_QUESTION)) {
        // Ensure follow-up prompt is present even if the model forgets
        reply = `${reply.trim()}\n\n${FOLLOW_UP_QUESTION}`;
      }

      return {
        reply,
        deals: deals.length > 0 ? deals : null,
        userInfo: userData ? {
          hasProfile: !!userData.profile,
          hasLocations: (userData.locations?.length || 0) > 0,
          hasPreferences: !!userData.preferences,
        } : null,
      };
    } catch (error) {
      console.error('Error generating AI response:', error);
      throw new Error('Failed to generate response');
    }
  }
} 