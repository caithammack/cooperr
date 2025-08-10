import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { supabase, createSupabaseForServer } from '@/lib/supabaseClient';
import { DatabaseService } from '@/lib/database';
import { rankDeals } from '@/lib/ranking';
import { env, validateEnv } from '@/lib/env';
import { buildSystemPrompt, FOLLOW_UP_QUESTION } from '@/lib/prompts';
import { rateLimit } from '@/lib/rate-limit';
import { categorizeItem, mapDbToCanonicalCategory } from '@/lib/categorization';
// No category mapping in fallback; agent handles grouping when enabled

// Feature flags
// - NEXT_PUBLIC_REPORT_PREF_ONLY: when true, rely on preference-only selection (no ranker ordering)
// - NEXT_PUBLIC_REPORT_AGENT_FORMATTING: when true, agent builds final HTML; when false, use local HTML builder
// - NEXT_PUBLIC_REPORT_SELECTION_MODE: 'live' | 'rpc' (default 'live' for simpler agent involvement)
const reportPrefOnly = (process.env.NEXT_PUBLIC_REPORT_PREF_ONLY ?? 'true') !== 'false';
const reportAgentFormatting = (process.env.NEXT_PUBLIC_REPORT_AGENT_FORMATTING ?? 'true') !== 'false';
const reportSelectionMode = (process.env.NEXT_PUBLIC_REPORT_SELECTION_MODE ?? 'live').toString().toLowerCase();

function formatDateLong(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (isNaN(date.getTime())) {
    return String(input);
  }
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

// Validate environment variables on startup
validateEnv();

const openai = new OpenAI({
  apiKey: env.OPENAI_API_KEY,
});

// Consolidated Cooper system prompt (report mode)
const COOPER_WEEKLY_REPORT_PROMPT = buildSystemPrompt('report');
const MAX_DEALS_IN_PROMPT = 40;
const MAX_STORES_IN_REPORT = 5;
const MAX_DEALS_IN_REPORT = 20;

// Category listing removed; agent decides grouping when enabled

// Function to get user information
async function getUserInfo(userId: string) {
  try {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    const { data: locations, error: locationsError } = await supabase
      .from('user_locations')
      .select('*')
      .eq('user_id', userId)
      .order('is_primary', { ascending: false });

    const { data: preferences, error: preferencesError } = await supabase
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (profileError && locationsError && preferencesError) {
      console.error('Error fetching user info:', { profileError, locationsError, preferencesError });
      return null;
    }

    return {
      profile: profile || null,
      locations: locations || [],
      preferences: preferences || null,
    };
  } catch (error) {
    console.error('Error fetching user information:', error);
    return null;
  }
}

/**
 * V2: Simplified deal fetching driven entirely by user preferences.
 */
export async function getDealsV2(preferences: any, zipCode: string | null, limit: number = 50) {
  // Goal: minimize rules and let the agent handle ranking/grouping.
  // Strategy: fetch zip-scoped deduped deals via RPC, apply only light filters (budget/discount), and return.
  const lightFilters = (deals: any[]) => {
    let results = deals || [];
    const minDisc = Number(preferences?.min_discount_percentage || 0);
    const maxBudget = Number(preferences?.max_budget_groceries || 0);
    if (minDisc > 0) {
      results = results.filter((d: any) => Number(d.discount_percentage || 0) >= minDisc);
    }
    if (maxBudget > 0) {
      results = results.filter((d: any) => Number(d.current_price || 0) <= maxBudget);
    }
    return results;
  };

  // 1) Prefer zip-scoped, deduped deals from DB RPC
  if (zipCode) {
    try {
      const areaDeals = await DatabaseService.getDedupedDealsByZip(zipCode, Math.max(limit * 2, 50), 0);
      const filtered = lightFilters(areaDeals).slice(0, limit);
      if (filtered.length > 0) return filtered;
      if (areaDeals.length > 0) return areaDeals.slice(0, limit); // minimal rules fallback
    } catch (e) {
      console.error('RPC get_deduped_deals_by_zip failed, falling back to general search:', e);
    }
  }

  // 2) Fallback to general deals (lightly filtered) via simple search
  try {
    const general = await DatabaseService.searchDeals('', Math.max(limit * 2, 50));
    const filtered = lightFilters(general).slice(0, limit);
    if (filtered.length > 0) return filtered;
    return general.slice(0, limit);
  } catch (e) {
    console.error('General deals search failed:', e);
  }

  return [];
}

// Live-style selection: simple queries against 'item' with light grocery constraints
async function getDealsLive(preferences: any, limit: number = 50) {
  try {
    const results: any[] = [];
    const nowIso = new Date().toISOString();
    const preferred: string[] = Array.isArray(preferences?.preferred_merchants) ? preferences.preferred_merchants : [];
    const perStore = Math.max(1, Math.floor(limit / Math.max(1, preferred.length)));
    // Pull a few per preferred store first
    for (const store of preferred.slice(0, 4)) {
      const { data, error } = await supabase
        .from('item')
        .select('*')
        .ilike('merchant', `%${store}%`)
        .not('current_price', 'is', null)
        .lt('valid_from', nowIso)
        .gt('valid_to', nowIso)
        .limit(perStore);
      if (!error && Array.isArray(data)) {
        results.push(...data);
      }
    }
    // Fill remainder with top items by savings
    if (results.length < limit) {
      const { data, error } = await supabase
        .from('item')
        .select('*')
        .not('current_price', 'is', null)
        .lt('valid_from', nowIso)
        .gt('valid_to', nowIso)
        .order('original_price', { ascending: false })
        .limit(Math.max(10, limit));
      if (!error && Array.isArray(data)) {
        results.push(...data);
      }
    }
    // Dedup by name+merchant and apply light filters
    const seen = new Set<string>();
    const unique = results.filter((d: any) => {
      const key = `${(d.name||'').toLowerCase()}|${(d.merchant||'').toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const minDisc = Number(preferences?.min_discount_percentage || 0);
    const maxBudget = Number(preferences?.max_budget_groceries || 0);
    const filtered = unique.filter((d: any) => {
      const okDisc = minDisc > 0 ? Number(d.discount_percentage || 0) >= minDisc : true;
      const okBudget = maxBudget > 0 ? Number(d.current_price || 0) <= maxBudget : true;
      return okDisc && okBudget;
    });
    return filtered.slice(0, limit);
  } catch (e) {
    console.error('getDealsLive error:', e);
    return [];
  }
}

function extractHtmlFromReport(raw: string, preferredDate?: string | Date): string {
  // Remove Markdown code fences for HTML
  let cleaned = raw
    .replace(/^```html\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  
  // Check if the content contains HTML tags (AI generated proper HTML)
  const hasHtmlTags = cleaned.includes('<h1>') || cleaned.includes('<h2>') || cleaned.includes('<p>') || cleaned.includes('<div>') || cleaned.includes('<strong>') || cleaned.includes('<em>');
  
  if (hasHtmlTags) {
    // Normalize the H1 title date to Month D, YYYY format while preserving attributes
    const h1Regex = /<h1(\s[^>]*)?>([\s\S]*?)<\/h1>/i;
    const match = cleaned.match(h1Regex);
    if (match) {
      const attrs = match[1] || '';
      const inner = match[2] || '';
      // Try to find an ISO date in the existing title
      const isoMatch = inner.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
      let dateForTitle: string | Date | undefined = preferredDate;
      if (isoMatch) {
        dateForTitle = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
      }
      const titleDate = formatDateLong(dateForTitle || new Date());
      const replacement = `<h1${attrs}>Your ${titleDate} Coop Report Is Ready<\/h1>`;
      cleaned = cleaned.replace(h1Regex, replacement);
    }
    return cleaned;
  }
  
  // Check if content looks like a report title but is plain text
  const hasReportTitle = cleaned.includes('Your') && cleaned.includes('Coop Report Is Ready');
  
  if (hasReportTitle) {
    // Remove any existing title line more aggressively
    const contentWithoutTitle = cleaned.replace(/Your\s+.*?\s+Coop Report Is Ready\s*/i, '').trim();
    return `
      <h1>Your ${formatDateLong(new Date())} Coop Report Is Ready</h1>
      <p class="summary">Here are your weekly deals.</p>
      <div style="white-space:pre-wrap;">
        ${contentWithoutTitle}
      </div>
    `;
  }
  
  // If no HTML tags found and doesn't look like a report, wrap in basic HTML structure
  return `
    <h1>Your ${formatDateLong(new Date())} Coop Report Is Ready</h1>
    <p class="summary">Here are your weekly deals.</p>
    <div style="white-space:pre-wrap;">
      ${cleaned}
    </div>
  `;
}

function extractTextFromResponsesApi(response: any): string {
  try {
    if (!response) return '';
    if (typeof (response as any).output_text === 'string') {
      return (response as any).output_text as string;
    }
    const aggregated = (response as any).output
      ?.map((node: any) =>
        (node?.content || [])
          .map((part: any) => part?.text?.value ?? part?.text ?? '')
          .join('')
      )
      .join('');
    return typeof aggregated === 'string' ? aggregated : '';
  } catch {
    return '';
  }
}

function buildBasicReportHtml(
  deals: any[],
  zipCode: string | null,
  reportDate: string
): string {
  const byMerchantAndCategory: Record<string, Record<string, any[]>> = {};
  
  // Group deals by merchant and then by category
  deals.forEach(deal => {
    const merchantName = deal.merchant || 'UNKNOWN STORE';
    const categorization = categorizeItem(deal.name || '', { cat_one: deal.cat_one, cat_two: deal.cat_two });
    const { category, emoji } = categorization;
    
    if (!byMerchantAndCategory[merchantName]) {
      byMerchantAndCategory[merchantName] = {};
    }
    
    if (!byMerchantAndCategory[merchantName][category]) {
      byMerchantAndCategory[merchantName][category] = [];
    }
    
    byMerchantAndCategory[merchantName][category].push({ ...deal, emoji, _categorization: categorization });
  });

  const storeCount = Object.keys(byMerchantAndCategory).length;
  const dateStr = formatDateLong(reportDate);
  let html = '';
  html += `<h1>Your ${dateStr} Coop Report Is Ready</h1>`;
  html += `<p class="summary">Searched ${storeCount} stores in ${zipCode ?? 'your area'} for your deals.</p>`;
  
  for (const [merchant, categories] of Object.entries(byMerchantAndCategory)) {
      html += `<h2 class="store-name">${merchant.toUpperCase()}</h2>`;
    
    for (const [category, items] of Object.entries(categories)) {
      const emoji = items[0]?.emoji || '🛒';
      html += `<h3 class="category">${emoji} ${category} ${emoji}</h3>`;
      html += `<div class="items">`;
      
      for (const item of items) {
        const savings = item.original_price && item.current_price
          ? ` (Save $${(item.original_price - item.current_price).toFixed(2)})`
          : '';
        html += `– ${item.name} – $${item.current_price}${savings}<br>`;
        const dbCats = [item.cat_one, item.cat_two].filter(Boolean).join(' / ');
        const metaBits = [
          `Category: ${item._categorization?.category || category}`,
          dbCats ? `DB: ${dbCats}` : null,
        ].filter(Boolean);
        if (metaBits.length > 0) {
          html += `<small class="meta" style="color:#6b7280;">[${metaBits.join(' | ')}]</small><br>`;
        }
      }
      html += `</div>`;
    }
  }
  
  html += `<p class="outro">We've got ${storeCount} stores and ${deals.length} deals happening this week. ${FOLLOW_UP_QUESTION}</p>`;
  return html;
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : undefined;
    const sb = token ? createSupabaseForServer(token) : supabase;
    const body = await req.json();
    const { reportDate, userId, userPreferences } = body;
    // Enable debug tracing via body.debug, header X-Debug, query ?debug=1, or automatically in development
    const url = new URL(req.url);
    const debugHeader = (req.headers.get('x-debug') || req.headers.get('x-debug-trace') || '').toString();
    const debugQuery = (url.searchParams.get('debug') || url.searchParams.get('trace') || '').toString();
    const debugFromBody = Boolean((body as any)?.debug);
    const debugFromHeader = /^(1|true|yes)$/i.test(debugHeader);
    const debugFromQuery = /^(1|true|yes)$/i.test(debugQuery);
    const debug = debugFromBody || debugFromHeader || debugFromQuery || process.env.NODE_ENV === 'development';
    const trace: any[] = [];
    const record = (step: string, details: any = {}) => {
      try {
        trace.push({ step, timestamp: new Date().toISOString(), ...details });
      } catch {
        // swallow tracing failures
      }
    };
    record('request_received', {
      reportDate,
      userId: userId ?? null,
      userPreferences: userPreferences ?? null,
      featureFlags: { report_pref_only: reportPrefOnly },
    });
    
    // Rate limiting protection (more restrictive for report generation)
    const clientIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown';
    const identifier = userId || clientIp;
    
    if (!rateLimit(identifier, 5, 300000)) { // 5 requests per 5 minutes
      return NextResponse.json({
        error: 'Too many report generation requests. Please wait before requesting another report.',
        report: "Sorry, you've requested too many reports recently. Please wait a few minutes before trying again."
      }, { status: 429 });
    }
    
    if (process.env.NODE_ENV === 'development') {
      console.log('Generating weekly report for user:', userId || 'guest');
    }
    
    // Validate required fields
    if (!reportDate) {
      console.error('Missing reportDate in request');
      return NextResponse.json({
        error: 'Missing reportDate parameter',
        report: "Sorry, I'm having trouble generating your weekly report. Please try again."
      }, { status: 400 });
    }

    // Get user information
    let userInfo = null;
    let userContext = '';
    
    if (userId) {
      userInfo = await getUserInfo(userId);
      
      if (userInfo) {
        userContext = '\n\nUSER PROFILE:\n';
        
        if (userInfo.profile) {
          userContext += `- Name: ${userInfo.profile.full_name || 'Not provided'}\n`;
          userContext += `- Email: ${userInfo.profile.email || 'Not provided'}\n`;
        }
        
        if (userInfo.locations && userInfo.locations.length > 0) {
          const primaryLocation = userInfo.locations.find(loc => loc.is_primary) || userInfo.locations[0];
          userContext += `- zip_code: ${primaryLocation.zip_code}\n`;
          userContext += `- Location: ${primaryLocation.city || 'Unknown'}, ${primaryLocation.state || 'Unknown'}\n`;
        }
        
        if (userInfo.preferences) {
          if (userInfo.preferences.max_budget_groceries) {
            userContext += `- Grocery Budget: $${userInfo.preferences.max_budget_groceries}\n`;
          }
          if (userInfo.preferences.dietary_restrictions && userInfo.preferences.dietary_restrictions.length > 0) {
            userContext += `- Dietary Restrictions: ${userInfo.preferences.dietary_restrictions.join(', ')}\n`;
          }
          if (userInfo.preferences.preferred_stores && userInfo.preferences.preferred_stores.length > 0) {
            userContext += `- favorite_stores: ${userInfo.preferences.preferred_stores.join(', ')}\n`;
          }
        }
      }
    }

    // Normalize preferences from DB and request and include in context for AI
    const normalizedPrefs = {
      preferred_merchants: (
        userPreferences?.preferred_merchants ||
        userPreferences?.preferredStores ||
        userPreferences?.favoriteStores ||
        userInfo?.preferences?.preferred_merchants ||
        userInfo?.preferences?.preferred_stores ||
        userInfo?.preferences?.favorite_stores ||
        []
      ),
      max_budget_groceries: (
        userPreferences?.max_budget_groceries ??
        (userInfo?.preferences?.max_budget_groceries ?? null)
      ),
      dietary_restrictions: (
        userPreferences?.dietary_restrictions ||
        userPreferences?.watchList ||
        userInfo?.preferences?.dietary_restrictions ||
        []
      ),
      zipCode: userPreferences?.zipCode || (userInfo?.locations?.[0]?.zip_code ?? null),
      name: userPreferences?.name || (userInfo?.profile?.full_name || ''),
    } as any;
    if (normalizedPrefs.preferred_merchants && normalizedPrefs.preferred_merchants.length > 0) {
      userContext += `- favorite_stores: ${normalizedPrefs.preferred_merchants.join(', ')}\n`;
    }
    // Also check userPreferences passed directly for other metadata
    if (userPreferences) {
      if (userPreferences.zipCode) {
        userContext += `- zip_code: ${userPreferences.zipCode}\n`;
      }
      if (userPreferences.name) {
        userContext += `- Name: ${userPreferences.name}\n`;
      }
    }
    record('user_context_built', {
      hasProfile: Boolean(userInfo?.profile),
      hasLocations: (userInfo?.locations?.length ?? 0) > 0,
      hasPreferences: Boolean(userInfo?.preferences),
      userContextPreview: userContext.slice(0, 1200),
    });

    let deals: any[] = [];
    const zip = normalizedPrefs.zipCode || (userInfo?.locations?.[0]?.zip_code ?? null);
    if (reportSelectionMode === 'rpc') {
      deals = await getDealsV2(normalizedPrefs, zip, MAX_DEALS_IN_REPORT);
      record('deals_selected', { mode: 'rpc', zip: zip ?? null, dealCount: deals.length });
    } else {
      deals = await getDealsLive(normalizedPrefs, MAX_DEALS_IN_REPORT);
      record('deals_selected', { mode: 'live', zip: zip ?? null, dealCount: deals.length });
    }

    // Optionally apply ranker ordering when flag disabled
    if (!reportPrefOnly && deals.length > 0) {
      const scored = rankDeals(
        deals.map(d => ({
          name: d.name,
          merchant: d.merchant,
          current_price: Number(d.current_price || 0),
          original_price: d.original_price ?? null,
          valid_to: d.valid_to ?? null,
        })),
        {
          preferred_merchants: normalizedPrefs.preferred_merchants || [],
          max_budget_groceries: normalizedPrefs.max_budget_groceries || null,
        }
      );
      const orderedKeys = new Set(scored.map(s => s.deal.name + '|' + s.deal.merchant + '|' + s.deal.current_price));
      const dealKey = (d: any) => (d?.name || '') + '|' + (d?.merchant || '') + '|' + String(d?.current_price || 0);
      const scoredMap = new Map(scored.map(s => [dealKey(s.deal), s.score]));
      deals = [...deals].sort((a, b) => (scoredMap.get(dealKey(b)) || 0) - (scoredMap.get(dealKey(a)) || 0));
      record('ranking_applied', {
        enabled: true,
        topSample: deals.slice(0, 5).map((d: any) => ({ name: d.name, merchant: d.merchant, price: d.current_price, score: scoredMap.get(dealKey(d)) || null })),
      });
    } else {
      record('ranking_applied', { enabled: false });
    }

    console.log('Found', deals.length, 'deals for report');
    record('deals_selected', {
      source: 'getDealsV2',
      zip: zip ?? null,
      dealsCount: deals.length,
      sampleDeals: deals.slice(0, 5).map((d: any) => ({
        name: d?.name ?? null,
        merchant: d?.merchant ?? null,
        current_price: d?.current_price ?? null,
        original_price: d?.original_price ?? null,
        cat_one: d?.cat_one ?? null,
        cat_two: d?.cat_two ?? null,
      })),
    });
    
    // Prepare deals context for AI (no category hints)
    let dealsContext = '';
    if (deals.length > 0) {
      dealsContext = '\n\nDEALS DATA:\n';
      
      // Limit number of deals included in the prompt to keep tokens under control
      const dealsForPrompt = deals.slice(0, Math.min(MAX_DEALS_IN_REPORT, MAX_DEALS_IN_PROMPT));

      // Group deals by merchant but provide raw items for AI to categorize
      const dealsByMerchant = dealsForPrompt.reduce((acc, deal) => {
        const merchant = deal.merchant || 'Unknown Store';
        if (!acc[merchant]) acc[merchant] = [];
        acc[merchant].push(deal);
        return acc;
      }, {} as Record<string, any[]>);

      Object.entries(dealsByMerchant).forEach(([merchant, merchantDeals]) => {
        dealsContext += `\n${merchant.toUpperCase()} ITEMS:\n`;
        
        (merchantDeals as any[]).forEach((deal: any) => {
          const savings = deal.original_price && deal.current_price 
            ? ` (Save $${(deal.original_price - deal.current_price).toFixed(2)})`
            : '';
          
          // Include category information if available
          const categoryInfo = [] as string[];
          if (deal.cat_one) categoryInfo.push(`cat1: ${deal.cat_one}`);
          if (deal.cat_two) categoryInfo.push(`cat2: ${deal.cat_two}`);
          const canonical = mapDbToCanonicalCategory({ cat_one: deal.cat_one, cat_two: deal.cat_two });
          categoryInfo.push(`canonical: ${canonical}`);
          const categoryStr = ` [${categoryInfo.join(', ')}]`;
          
          dealsContext += `• ${deal.name} - $${deal.current_price}${savings}${categoryStr}\n`;
        });
        dealsContext += '\n';
      });
      
      dealsContext += 'INSTRUCTION: Group these items into logical categories prioritizing:\n' +
                     '• FOOD: Fresh Produce, Dairy & Eggs, Meat & Seafood, Pantry Staples, Frozen Foods, Snacks & Treats, Beverages\n' +
                     '• HOUSEHOLD ESSENTIALS: Cleaning Supplies, Paper Products, Personal Care, Laundry\n' +
                     '• Use the database categories shown in brackets as additional context for grouping decisions\n' +
                     '• Transparency: After each item line, include <small class="meta">[Category: <your category> | DB: cat1 / cat2 if present | Why: brief rationale]</small>. Keep rationale to 3–8 words.\n';
        
    } else {
      dealsContext = '\n\nDEALS DATA:\nNo deals found in database.';
    }
    record('ai_context_prepared', {
      userContextPreview: userContext.slice(0, 1200),
      dealsContextPreview: dealsContext.slice(0, 2000),
    });

    // Call OpenAI to generate the report using Cooper system prompt (agent formatting optional)
    let completion, reportContentRaw: string | undefined;
    try {
      const systemContent = `${COOPER_WEEKLY_REPORT_PROMPT}\n<plan>minimal</plan>\n<verbosity>medium</verbosity>${userContext}${dealsContext}`;
      const userMessageContent = `Generate a weekly coop report for ${reportDate} with the available deals and user preferences.`;
      const messages: any[] = [
        { role: 'system', content: systemContent },
        { role: 'user', content: userMessageContent },
      ];
      record('openai_chat_request', {
        model: 'gpt-5',
        max_completion_tokens: 900,
        messagesPreview: messages.map((m) => ({ role: m.role, contentPreview: String(m.content).slice(0, 2000) })),
      });
      if (reportAgentFormatting) {
        completion = await openai.chat.completions.create({
          model: 'gpt-5',
          messages,
          max_completion_tokens: 900,
        });
        reportContentRaw = completion.choices[0]?.message?.content ?? '';
      } else {
        reportContentRaw = '';
      }
      record('openai_chat_response', {
        choice0Preview: (reportContentRaw || '').slice(0, 2000),
      });
      if (!reportContentRaw || reportContentRaw.trim().length === 0) {
        // Fallback to Responses API
        const responsesResult = await openai.responses.create({
          model: 'gpt-5',
          max_output_tokens: 900,
          instructions: COOPER_WEEKLY_REPORT_PROMPT,
          input: `User Context:\n${userContext}\n\n${dealsContext}\n\nTask: Generate a weekly coop report for ${reportDate} with the available deals and user preferences.`,
        } as any);
        const maybeText = extractTextFromResponsesApi(responsesResult);
        reportContentRaw = (maybeText && maybeText.trim().length > 0) ? maybeText : '';
        record('openai_responses_fallback', {
          inputPreview: `User Context:\n${userContext}\n\n${dealsContext}`.slice(0, 2000),
          outputPreview: (reportContentRaw || '').slice(0, 2000),
        });
        if (!reportContentRaw) {
      // Final fallback or when agent formatting is disabled: build a simple HTML report locally
      reportContentRaw = buildBasicReportHtml(deals, zip || null, reportDate);
          record('local_basic_report_fallback', {
            htmlPreview: (reportContentRaw || '').slice(0, 2000),
          });
        }
      }
    } catch (err) {
      console.error('Error calling OpenAI:', err, 'Context size:', { userContextLen: userContext.length, dealsContextLen: dealsContext.length });
      // Graceful fallback to basic HTML report so the user still gets value
      const zip = userPreferences?.zipCode || (userInfo?.locations?.[0]?.zip_code ?? null);
      reportContentRaw = buildBasicReportHtml(deals, zip || null, reportDate);
      record('openai_error', { error: err instanceof Error ? err.message : String(err) });
      record('local_basic_report_fallback', {
        htmlPreview: (reportContentRaw || '').slice(0, 2000),
      });
    }

    const reportContent = extractHtmlFromReport(reportContentRaw, reportDate);
    record('final_report_html', {
      length: reportContent.length,
      preview: reportContent.slice(0, 2000),
    });

    // Persist report row for lifecycle (ready state) if authenticated
    if (userId) {
      const periodWindow = (() => {
        const d = new Date(reportDate);
        const jan4 = new Date(d.getFullYear(), 0, 4);
        const dayDiff = (d.getTime() - jan4.getTime()) / (1000 * 60 * 60 * 24);
        const week = Math.floor((dayDiff + (jan4.getDay() || 7) - (d.getDay() || 7)) / 7) + 1;
        return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
      })();

      const encoder = new TextEncoder();
      const digest = await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(userPreferences || userInfo?.preferences || {})));
      const preferencesHashHex = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');

      const { error: upsertErr } = await sb
        .from('reports')
        .upsert({
          user_id: userId,
          generated_at: new Date().toISOString(),
          period_window: periodWindow,
          preferences_hash: preferencesHashHex,
          status: 'ready',
          version_id: 'v1',
          content_html: reportContent,
          summary: `Weekly report for ${periodWindow}`,
          metadata: { deals_count: deals.length }
        }, { onConflict: 'user_id,period_window,preferences_hash,version_id' })
        .select('id')
        .single();

      if (upsertErr) {
        console.error('Failed to persist report row:', upsertErr);
      }
    }

    const responsePayload: any = {
      report: reportContent,
      reportDate,
      dealsFound: deals.length,
      userInfo: userInfo ? {
        hasProfile: !!userInfo.profile,
        hasLocations: userInfo.locations.length > 0,
        hasPreferences: !!userInfo.preferences,
      } : null,
      featureFlags: { report_pref_only: reportPrefOnly },
    };
    if (debug) {
      responsePayload.trace = trace;
    }
    return NextResponse.json(responsePayload);

  } catch (error) {
    console.error('Error generating weekly report:', error);
    
    // Check if it's a JSON parsing error
    if (error instanceof SyntaxError) {
      return NextResponse.json({
        error: 'Invalid JSON in request body',
        report: "Sorry, I'm having trouble processing your request. Please try again."
      }, { status: 400 });
    }
    
    // Check if it's an OpenAI API error
    if (error instanceof Error && error.message.includes('OpenAI')) {
      return NextResponse.json({
        error: 'OpenAI API error',
        report: "Sorry, I'm having trouble connecting to our AI service. Please try again later."
      }, { status: 500 });
    }
    
    return NextResponse.json({
      report: "Sorry, I'm having trouble generating your weekly report right now. Please try again later.",
      error: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
} 