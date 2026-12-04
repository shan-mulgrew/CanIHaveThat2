import { AllergenPreference, AppSettings } from '@/types/allergen';
import { Product } from '@/types/product';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DEFAULT_SETTINGS: AppSettings = {
  strictMode: false,
  notifications: true,
};

class StorageService {
  private readonly SCAN_HISTORY_KEY = '@allergen_scanner:scan_history';
  private readonly MAX_HISTORY_ITEMS = 50;
  private readonly ALLERGEN_PREFERENCES_KEY = '@allergen_scanner:allergen_preferences';
  private readonly SETTINGS_KEY = '@allergen_scanner:settings';

  async getSettings(): Promise<AppSettings> {
    try {
      const stored = await AsyncStorage.getItem(this.SETTINGS_KEY);
      // Merge so settings added in later versions still get a default.
      return stored ? { ...DEFAULT_SETTINGS, ...JSON.parse(stored) } : DEFAULT_SETTINGS;
    } catch (error) {
      console.error('Failed to get settings:', error);
      return DEFAULT_SETTINGS;
    }
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    try {
      await AsyncStorage.setItem(this.SETTINGS_KEY, JSON.stringify(settings));
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  }

  async getScanHistory(): Promise<Product[]> {
    try {
      const stored = await AsyncStorage.getItem(this.SCAN_HISTORY_KEY);
      //console.log('...', stored);
      return stored ? JSON.parse(stored) : [];
  
    } catch (error) {
      console.error('Failed to get scan history:', error);
      return [];
    }
  }

  async addToScanHistory(product: Product): Promise<void> {
    try {
      const currentHistory = await this.getScanHistory();
  
      const filteredHistory = currentHistory.filter(
        item => item.barcode !== product.barcode
      );
  
      const newHistory = [
        product,
        ...filteredHistory
      ].slice(0, this.MAX_HISTORY_ITEMS);
  
      //console.log('New History:', newHistory);
  
      await AsyncStorage.setItem(
        this.SCAN_HISTORY_KEY,
        JSON.stringify(newHistory)
      );
  
    } catch (error) {
      console.error('Failed to add to scan history:', error);
    }
  }

  async clearScanHistory(): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.SCAN_HISTORY_KEY);
    } catch (error) {
      console.error('Failed to clear scan history:', error);
    }
  }
  async saveAllergenPreferences(
    preferences: AllergenPreference
  ): Promise<void> {
    try {
      await AsyncStorage.setItem(
        this.ALLERGEN_PREFERENCES_KEY,
        JSON.stringify(preferences)
      );
    } catch (error) {
      console.error('Failed to save allergen preferences:', error);
    }
  }

  async getAllergenPreferences(): Promise<AllergenPreference> {
    try {
      const stored = await AsyncStorage.getItem(
        this.ALLERGEN_PREFERENCES_KEY
      );

      if (stored) {
        return JSON.parse(stored);
      }

      return {
        milk: true,
        eggs: true,
        peanuts: true,
        tree_nuts: true,
        soy: true,
        wheat: true,
        fish: true,
        shellfish: true,
      };

    } catch (error) {
      console.error('Failed to get allergen preferences:', error);

      return {
        milk: true,
        eggs: true,
        peanuts: true,
        tree_nuts: true,
        soy: true,
        wheat: true,
        fish: true,
        shellfish: true,
      };
    }
  }
}


export const storageService = new StorageService();