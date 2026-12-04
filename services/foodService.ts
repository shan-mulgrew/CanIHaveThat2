import { Product } from '@/types/product';
import { AllergenPreference } from '@/types/allergen';

type AllergenKey = keyof AllergenPreference;
type Allergens = Product['allergens'];

// ---------------------------------------------------------------------------
// Result type: lets the UI tell "not found" apart from "no internet" etc.
// ---------------------------------------------------------------------------

export type ProductLookupResult =
  | { status: 'found'; product: Product }
  | { status: 'not_found' }
  | { status: 'error'; reason: 'network' | 'timeout' | 'server' };

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const BASE_URL = 'https://world.openfoodfacts.org/api/v2/product';
const TIMEOUT_MS = 8000;

// Open Food Facts asks apps to identify themselves. Put a real contact here.
const USER_AGENT = 'CanIHaveThat/1.0 (your-email@example.com)';

// Only request what we use: much smaller payload than the full product.
const FIELDS = [
  'product_name',
  'brands',
  'image_front_url',
  'ingredients_text',
  'ingredients_text_en',
  'allergens_tags',
  'traces_tags',
  'nutrition_grades',
].join(',');

// ---------------------------------------------------------------------------
// Allergen matching tables (module level: built once, not per scan)
// ---------------------------------------------------------------------------

// Open Food Facts tags look like "en:milk". After stripping the language
// prefix these are matched EXACTLY, never as substrings.
const TAG_MAP: Record<AllergenKey, string[]> = {
  milk: ['milk', 'lactose'],
  eggs: ['eggs'],
  peanuts: ['peanuts'],
  tree_nuts: ['nuts'],
  soy: ['soybeans', 'soy', 'soya'],
  // OFF has no wheat tag; "gluten" is the closest. This is deliberately
  // conservative (gluten also covers rye/barley/oats).
  wheat: ['gluten', 'wheat'],
  fish: ['fish'],
  shellfish: ['crustaceans', 'molluscs'],
};

// Free-text fallback, with word boundaries so "fish" doesn't match
// "shellfish" and "egg" doesn't match "eggplant".
const TEXT_MAP: Record<AllergenKey, RegExp> = {
  milk: /\b(milk|lactose|whey|casein|caseinate|butter|cream|cheese|yoghurt|yogurt)\b/,
  eggs: /\b(eggs?|albumen|ovalbumin|lysozyme)\b/,
  peanuts: /\b(peanuts?|groundnuts?|arachis)\b/,
  tree_nuts:
    /\b(almonds?|walnuts?|cashews?|hazelnuts?|pecans?|pistachios?|macadamias?|brazil nuts?|pine nuts?)\b/,
  soy: /\b(soy|soya|soybeans?)\b/,
  wheat: /\b(wheat|spelt|semolina|durum|gluten)\b/,
  fish: /\b(fish|cod|salmon|tuna|anchov(y|ies)|haddock|pollock|trout|mackerel|sardines?)\b/,
  shellfish:
    /\b(shellfish|crustaceans?|molluscs?|prawns?|shrimps?|crab|lobster|mussels?|oysters?|squid|scallops?)\b/,
};

// Phrases that contain an allergen word but aren't that allergen.
const NOT_ALLERGENS = /\b(cocoa butter|cacao butter|shea butter|coconut milk|oat milk|rice milk)\b/g;

// "almond milk" should still flag almonds, just not milk.
const PLANT_MILKS = /\b(soy|soya|almond|hazelnut|cashew) milk\b/g;

const ALLERGEN_KEYS = Object.keys(TAG_MAP) as AllergenKey[];

// ---------------------------------------------------------------------------
// Pure helpers (exported so they can be unit tested)
// ---------------------------------------------------------------------------

const cleanTag = (tag: string) => tag.replace(/^[a-z]{2}:/, '').toLowerCase();

function normaliseText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/_/g, '') // OFF wraps allergens in _underscores_
    .replace(NOT_ALLERGENS, ' ')
    .replace(PLANT_MILKS, '$1');
}

function splitIngredientText(raw: string): { ingredients: string; mayContain: string } {
  const text = normaliseText(raw);

  // Everything before any advice / traces statement is the real ingredient list.
  const ingredients = text.split(
    /allergy advice|allergen advice|may also contain|may contain|traces of/
  )[0];

  const match = text.match(/(?:may also contain|may contain|traces of)\s+([^.]*)/);

  return { ingredients, mayContain: match?.[1] ?? '' };
}

export function parseAllergens(
  allergenTags: string[],
  traceTags: string[],
  ingredientsText: string
): Allergens {
  // With an ingredient list to check, an allergen that isn't mentioned
  // anywhere (tags, ingredients, may-contain) is 'not_present'. Without one
  // we have no evidence either way, so everything stays 'unknown'.
  const hasIngredients = ingredientsText.trim().length > 0;
  const result = {} as Allergens;
  for (const key of ALLERGEN_KEYS) result[key] = hasIngredients ? 'not_present' : 'unknown';

  const confirmed = new Set(allergenTags.map(cleanTag));
  const traces = new Set(traceTags.map(cleanTag));
  const { ingredients, mayContain } = splitIngredientText(ingredientsText);

  for (const key of ALLERGEN_KEYS) {
    const tags = TAG_MAP[key];

    if (tags.some(t => confirmed.has(t)) || TEXT_MAP[key].test(ingredients)) {
      // Explicit evidence always wins over "may contain".
      result[key] = 'present';
    } else if (tags.some(t => traces.has(t)) || TEXT_MAP[key].test(mayContain)) {
      result[key] = 'may_contain';
    }
  }

  return result;
}

// Splits on commas/semicolons but not inside brackets:
// "flour (wheat, barley), sugar" -> ["flour (wheat, barley)", "sugar"]
export function parseIngredients(text: string): string[] {
  if (!text) return [];

  const items: string[] = [];
  let depth = 0;
  let current = '';

  for (const ch of text.replace(/_/g, '')) {
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);

    if ((ch === ',' || ch === ';') && depth === 0) {
      items.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  items.push(current);

  return items.map(s => s.trim()).filter(Boolean);
}

// Digits only; pad UPC-A (12) to EAN-13 as OFF expects; reject nonsense.
function normaliseBarcode(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12) return `0${digits}`;
  if (digits.length >= 8 && digits.length <= 14) return digits;
  return null;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

class FoodService {
  async getProductByBarcode(rawBarcode: string): Promise<ProductLookupResult> {
    const barcode = normaliseBarcode(rawBarcode);
    if (!barcode) return { status: 'not_found' };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const response = await fetch(`${BASE_URL}/${barcode}.json?fields=${FIELDS}`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: controller.signal,
      });

      if (response.status === 404) return { status: 'not_found' };

      if (!response.ok) {
        if (__DEV__) console.warn(`Product lookup failed: ${response.status}`);
        return { status: 'error', reason: 'server' };
      }

      const data = await response.json();

      if (data.status !== 1 || !data.product) return { status: 'not_found' };

      return { status: 'found', product: this.toProduct(data.product, barcode) };
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'AbortError';
      if (__DEV__) console.warn('Product lookup error:', error);
      return { status: 'error', reason: timedOut ? 'timeout' : 'network' };
    } finally {
      clearTimeout(timer);
    }
  }

  private toProduct(raw: any, barcode: string): Product {
    // Prefer English text; fall back to whatever language the product has.
    const ingredientsText: string = raw.ingredients_text_en || raw.ingredients_text || '';

    const grade: string | undefined =
      typeof raw.nutrition_grades === 'string' ? raw.nutrition_grades.toLowerCase() : undefined;

    const product: Product = {
      barcode,
      name: raw.product_name || 'Unknown Product',
      brand: raw.brands || 'Unknown Brand',
      image: raw.image_front_url,
      ingredients: parseIngredients(ingredientsText),
      allergens: parseAllergens(
        raw.allergens_tags ?? [],
        raw.traces_tags ?? [],
        ingredientsText
      ),
      nutritionGrade: grade && /^[a-e]$/.test(grade) ? grade : undefined,
      // ISO string survives JSON round-trips in AsyncStorage (a Date doesn't).
      scanDate: new Date().toISOString(),
    };
    return product;
  }
}

export const foodService = new FoodService();
