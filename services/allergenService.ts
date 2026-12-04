import { Product, AllergenStatus } from '@/types/product';
import { AllergenPreference } from '@/types/allergen';

type AllergenKey = keyof AllergenPreference;

export interface AllergenWarning {
  allergen: AllergenKey;
  status: AllergenStatus;
}

// warning: a tracked allergen is present (or "may contain" in strict mode)
// caution: no warnings, but some tracked allergens are "may contain" (non-strict)
//          or we have no data about them, so we can't say it's safe
// safe:    every tracked allergen is confirmed not present
export type Verdict =
  | { level: 'warning'; allergens: AllergenWarning[] }
  | { level: 'caution'; mayContain: AllergenKey[]; unknown: AllergenKey[] }
  | { level: 'safe' };

const PRIORITY: Record<AllergenStatus, number> = {
  present: 0,
  may_contain: 1,
  unknown: 2,
  not_present: 3,
};

class AllergenService {
  private trackedKeys(preferences: AllergenPreference): AllergenKey[] {
    return (Object.keys(preferences) as AllergenKey[]).filter(key => preferences[key]);
  }

  checkProduct(
    product: Product,
    preferences: AllergenPreference,
    strictMode: boolean
  ): AllergenWarning[] {
    const warnings: AllergenWarning[] = [];

    for (const allergen of this.trackedKeys(preferences)) {
      const status = product.allergens[allergen];
      if (status === 'present' || (status === 'may_contain' && strictMode)) {
        warnings.push({ allergen, status });
      }
    }

    return warnings;
  }

  getVerdict(
    product: Product,
    preferences: AllergenPreference,
    strictMode: boolean
  ): Verdict {
    const warnings = this.checkProduct(product, preferences, strictMode);
    if (warnings.length > 0) return { level: 'warning', allergens: warnings };

    const tracked = this.trackedKeys(preferences);
    const mayContain = tracked.filter(k => product.allergens[k] === 'may_contain');
    // Missing status (e.g. old history entries) is treated as unknown.
    const unknown = tracked.filter(k => (product.allergens[k] ?? 'unknown') === 'unknown');

    if (mayContain.length > 0 || unknown.length > 0) {
      return { level: 'caution', mayContain, unknown };
    }
    return { level: 'safe' };
  }

  getSortedAllergens(product: Product): [AllergenKey, AllergenStatus][] {
    return (Object.entries(product.allergens) as [AllergenKey, AllergenStatus][]).sort(
      ([, a], [, b]) => PRIORITY[a] - PRIORITY[b]
    );
  }
}

export const allergenService = new AllergenService();
