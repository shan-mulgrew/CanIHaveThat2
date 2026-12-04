import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Clock, Trash2 } from 'lucide-react-native';
import { ProductCard } from '@/components/ProductCard';
import { storageService } from '@/services/storageService';
import { Product } from '@/types/product';
import { AllergenPreference } from '@/types/allergen';
import { styles } from '@/styles/history.styles';

export default function HistoryScreen() {
  const [scanHistory, setScanHistory] = useState<Product[]>([]);
  const [allergenPreferences, setAllergenPreferences] = useState<AllergenPreference | null>(null);
  const [strictMode, setStrictMode] = useState(false);

  // Tabs stay mounted, so reload every time this tab is focused to pick up
  // new scans and any preference changes made in Settings.
  useFocusEffect(
    useCallback(() => {
      let active = true;

      (async () => {
        try {
          const [history, preferences, settings] = await Promise.all([
            storageService.getScanHistory(),
            storageService.getAllergenPreferences(),
            storageService.getSettings(),
          ]);
          if (!active) return;
          setScanHistory(history);
          setAllergenPreferences(preferences);
          setStrictMode(settings.strictMode);
        } catch (error) {
          console.error('Failed to load scan history:', error);
        }
      })();

      return () => {
        active = false;
      };
    }, [])
  );

  const clearHistory = async () => {
    try {
      await storageService.clearScanHistory();
      setScanHistory([]);
    } catch (error) {
      console.error('Failed to clear scan history:', error);
    }
  };

  if (scanHistory.length === 0) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Scan History</Text>
        </View>
        <View style={styles.emptyContainer}>
          <Clock size={80} color="#D1D5DB" strokeWidth={1.5} />
          <Text style={styles.emptyTitle}>No scans yet</Text>
          <Text style={styles.emptyText}>
            Start scanning food products to see your history here....
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Scan History</Text>
        <TouchableOpacity style={styles.clearButton} onPress={clearHistory}>
          <Trash2 size={20} color="#EF4444" strokeWidth={2} />
          <Text style={styles.clearButtonText}>Clear</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollContainer}>
        {allergenPreferences && scanHistory.map((product, index) => (
          <ProductCard
            key={`${product.barcode}-${index}`}
            product={product}
            preferences={allergenPreferences}
            strictMode={strictMode}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
