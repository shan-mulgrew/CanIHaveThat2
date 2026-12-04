export type AllergenKey =
  | 'milk'
  | 'eggs'
  | 'peanuts'
  | 'tree_nuts'
  | 'soy'
  | 'wheat'
  | 'fish'
  | 'shellfish';

export interface AppSettings {
  // Treat "may contain" as a warning, not just informational.
  strictMode: boolean;
  notifications: boolean;
}

export interface AllergenPreference {
  milk: boolean;
  eggs: boolean;
  peanuts: boolean;
  tree_nuts: boolean;
  soy: boolean;
  wheat: boolean;
  fish: boolean;
  shellfish: boolean;
}