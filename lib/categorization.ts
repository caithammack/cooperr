export type DbCategories = { cat_one?: string; cat_two?: string };

export type CanonicalCategory =
  | 'PRODUCE'
  | 'MEAT'
  | 'SEAFOOD'
  | 'DAIRY & EGGS'
  | 'BAKERY'
  | 'PANTRY'
  | 'FROZEN'
  | 'BEVERAGES'
  | 'SNACKS'
  | 'CLEANING SUPPLIES'
  | 'PAPER PRODUCTS'
  | 'LAUNDRY'
  | 'PERSONAL CARE'
  | 'KITCHEN GOODS'
  | 'PET SUPPLIES'
  | 'OTHER';

const emojiByCanonical: Record<CanonicalCategory, string> = {
  'PRODUCE': '🥬',
  'MEAT': '🥩',
  'SEAFOOD': '🐟',
  'DAIRY & EGGS': '🧀',
  'BAKERY': '🥖',
  'PANTRY': '🧂',
  'FROZEN': '❄️',
  'BEVERAGES': '🥤',
  'SNACKS': '🍿',
  'CLEANING SUPPLIES': '🧼',
  'PAPER PRODUCTS': '🧻',
  'LAUNDRY': '🧺',
  'PERSONAL CARE': '🧴',
  'KITCHEN GOODS': '🍽️',
  'PET SUPPLIES': '🐾',
  'OTHER': '🛒',
};

function normalizeCategoryInput(value?: string): string {
  return (value || '').toLowerCase();
}

export function mapDbToCanonicalCategory(db?: DbCategories): CanonicalCategory {
  const c1 = normalizeCategoryInput(db?.cat_one);
  const c2 = normalizeCategoryInput(db?.cat_two);
  const source = `${c1} ${c2}`.trim();

  if (!source) return 'OTHER';

  // Pets first to avoid misclassification
  if (source.includes('pet') || source.includes('animal')) return 'PET SUPPLIES';

  // Food categories
  if (source.includes('produce') || source.includes('fruit') || source.includes('vegetable')) return 'PRODUCE';
  if (source.includes('meat') || source.includes('beef') || source.includes('chicken') || source.includes('pork') || source.includes('turkey') || source.includes('deli')) return 'MEAT';
  if (source.includes('seafood') || source.includes('fish') || source.includes('salmon') || source.includes('tuna') || source.includes('shrimp')) return 'SEAFOOD';
  if (source.includes('dairy') || source.includes('milk') || source.includes('cheese') || source.includes('egg') || source.includes('butter') || source.includes('yogurt') || source.includes('cream')) return 'DAIRY & EGGS';
  if (source.includes('bakery') || source.includes('bread') || source.includes('pastry') || source.includes('donut') || source.includes('bagel') || source.includes('bun')) return 'BAKERY';
  if (
    source.includes('pantry') || source.includes('canned') || source.includes('sauce') || source.includes('oil') ||
    source.includes('spice') || source.includes('cereal') || source.includes('grain') ||
    source.includes('food items') || source.includes('food item') || source.includes('grocery') || source.includes('groceries') || source === 'food'
  ) return 'PANTRY';
  if (source.includes('frozen') || source.includes('ice cream')) return 'FROZEN';
  // Guard: tobacco products should never be beverages (match only on cat_two)
  if (c2.includes('tobacco')) return 'OTHER';
  // Potty/diaper/baby bathing to personal care
  if (c2.includes('potty') || c2.includes('diaper') || c2.includes('bathing') || c2.includes('bath')) return 'PERSONAL CARE';
  // Kitchen goods (require kitchen/dining context or explicit drinkware/cookware terms)
  const kitchenContext = c1.includes('kitchen') || c2.includes('kitchen') || c2.includes('dining');
  const drinkwareHit = ['drinkware','bottle','hydration','thermos','mug','tumbler','straw','cup'].some(k => source.includes(k));
  const cookwareHit = ['cookware','bakeware','utensil','cutlery','knife'].some(k => source.includes(k));
  if (kitchenContext && (drinkwareHit || cookwareHit)) return 'KITCHEN GOODS';
  // Kitchen & Dining broad bucket maps to KITCHEN GOODS
  if (c2.includes('kitchen') || c2.includes('dining')) return 'KITCHEN GOODS';
  // Beverages: map DB bucket "Beverages" and known beverage terms in cat_two
  if (
    c2 === 'beverages' ||
    c2.includes('beverage') || c2.includes('drink') || c2.includes('juice') ||
    c2.includes('coffee') || c2.includes('tea') || c2.includes('soda')
  ) return 'BEVERAGES';
  // Household Supplies defaults to Cleaning Supplies
  if (c2.includes('household supplies')) return 'CLEANING SUPPLIES';
  if (source.includes('snack') || source.includes('candy') || source.includes('cookie') || source.includes('cracker') || source.includes('nut')) return 'SNACKS';

  // Household essentials
  if (source.includes('cleaning') || source.includes('detergent') || source.includes('cleaner') || source.includes('bleach') || source.includes('dish')) return 'CLEANING SUPPLIES';
  if (source.includes('paper') || source.includes('tissue') || source.includes('napkin') || source.includes('toilet')) return 'PAPER PRODUCTS';
  if (source.includes('laundry')) return 'LAUNDRY';
  if (source.includes('personal care') || source.includes('shampoo') || source.includes('toothpaste') || source.includes('deodorant') || source.includes('lotion') || source.includes('soap')) return 'PERSONAL CARE';

  return 'OTHER';
}

export function canonicalCategoryEmoji(category: CanonicalCategory): string {
  return emojiByCanonical[category] || '🛒';
}

export function isGroceryCategory(category: CanonicalCategory): boolean {
  const food: CanonicalCategory[] = ['PRODUCE', 'MEAT', 'SEAFOOD', 'DAIRY & EGGS', 'BAKERY', 'PANTRY', 'FROZEN', 'BEVERAGES', 'SNACKS'];
  const household: CanonicalCategory[] = ['CLEANING SUPPLIES', 'PAPER PRODUCTS', 'LAUNDRY', 'PERSONAL CARE', 'KITCHEN GOODS'];
  return food.includes(category) || household.includes(category);
}

// Backwards-compatible helper: now DB-only; itemName ignored on purpose
export function categorizeItem(
  _itemName: string,
  dbCategories?: DbCategories
): { category: CanonicalCategory; emoji: string } {
  const nameLc = (_itemName || '').toLowerCase();
  const c2 = (dbCategories?.cat_two || '').toLowerCase();
  // Edge case: water bottles and similar drinkware mis-filed under beverages
  const drinkwareNameHit = (
    nameLc.includes('water bottle') ||
    nameLc.includes('hydration bottle') ||
    nameLc.includes('sports bottle') ||
    nameLc.includes('travel mug') ||
    nameLc.includes('tumbler') ||
    nameLc.includes('thermos')
  );
  if (drinkwareNameHit) {
    return { category: 'KITCHEN GOODS', emoji: canonicalCategoryEmoji('KITCHEN GOODS') };
  }

  const category = mapDbToCanonicalCategory(dbCategories);
  return { category, emoji: canonicalCategoryEmoji(category) };
}

