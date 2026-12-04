import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, Shield, Info, ChevronRight, TriangleAlert as AlertTriangle } from 'lucide-react-native';
import { AllergenPreference, AppSettings } from '@/types/allergen';
import { storageService } from '@/services/storageService';
import { styles } from '@/styles/settings.styles';

export default function SettingsScreen() {
  const [settings, setSettings] = useState<AppSettings>({
    strictMode: false,
    notifications: true,
  });
  const [allergens, setAllergens] = useState<AllergenPreference>({
    milk: true,
    eggs: true,
    peanuts: true,
    tree_nuts: true,
    soy: true,
    wheat: true,
    fish: true,
    shellfish: true,
  });

  useEffect(() => {
    const load = async () => {
      const [savedPreferences, savedSettings] = await Promise.all([
        storageService.getAllergenPreferences(),
        storageService.getSettings(),
      ]);
      setAllergens(savedPreferences);
      setSettings(savedSettings);
    };

    load();
  }, []);

  const updateSetting = async <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    await storageService.saveSettings(newSettings);
  };

  const allergenList: {
    key: keyof AllergenPreference;
    name: string;
  }[] = [
    { key: 'milk', name: 'Milk' },
    { key: 'eggs', name: 'Eggs' },
    { key: 'peanuts', name: 'Peanuts' },
    { key: 'tree_nuts', name: 'Tree Nuts' },
    { key: 'soy', name: 'Soy' },
    { key: 'wheat', name: 'Wheat' },
    { key: 'fish', name: 'Fish' },
    { key: 'shellfish', name: 'Shellfish' },
  ];

  const toggleAllergen = async (
    allergen: keyof AllergenPreference,
    enabled: boolean
  ) => {
    const newAllergens = {
      ...allergens,
      [allergen]: enabled,
    };
  
    setAllergens(newAllergens);
  
    await storageService.saveAllergenPreferences(newAllergens);
  };
  

  const SettingItem = ({
    icon,
    title,
    subtitle,
    onPress,
    showChevron = true,
    rightContent,
  }: {
    icon: React.ReactNode;
    title: string;
    subtitle?: string;
    onPress?: () => void;
    showChevron?: boolean;
    rightContent?: React.ReactNode;
  }) => (
    <TouchableOpacity
      style={styles.settingItem}
      onPress={onPress}
      disabled={!onPress}>
      <View style={styles.settingLeft}>
        <View style={styles.settingIcon}>{icon}</View>
        <View style={styles.settingText}>
          <Text style={styles.settingTitle}>{title}</Text>
          {subtitle && <Text style={styles.settingSubtitle}>{subtitle}</Text>}
        </View>
      </View>
      <View style={styles.settingRight}>
        {rightContent}
        {showChevron && onPress && (
          <ChevronRight size={20} color="#9CA3AF" strokeWidth={2} />
        )}
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView style={styles.scrollContainer}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notifications</Text>
          <SettingItem
            icon={<Bell size={20} color="#2563EB" strokeWidth={2} />}
            title="Allergen Alerts"
            subtitle="Get notified about potential allergens"
            showChevron={false}
            rightContent={
              <Switch
                value={settings.notifications}
                onValueChange={value => updateSetting('notifications', value)}
                trackColor={{ false: '#D1D5DB', true: '#93C5FD' }}
                thumbColor={settings.notifications ? '#2563EB' : '#F3F4F6'}
              />
            }
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Allergen Detection</Text>
          <SettingItem
            icon={<Shield size={20} color="#10B981" strokeWidth={2} />}
            title="Strict Mode"
            subtitle="Show warnings for 'may contain' ingredients"
            showChevron={false}
            rightContent={
              <Switch
                value={settings.strictMode}
                onValueChange={value => updateSetting('strictMode', value)}
                trackColor={{ false: '#D1D5DB', true: '#86EFAC' }}
                thumbColor={settings.strictMode ? '#10B981' : '#F3F4F6'}
              />
            }
          />

          <View style={styles.allergenList}>
            <Text style={styles.allergenTitle}>Track These Allergens:</Text>
            {allergenList.map(allergen => (
  <View key={allergen.key} style={styles.allergenItem}>
    <Text
      style={[
        styles.allergenName,
        allergens[allergen.key] && styles.allergenEnabled,
      ]}
    >
      {allergen.name}
    </Text>

    <Switch
      value={allergens[allergen.key]}
      onValueChange={(value) =>
        toggleAllergen(allergen.key, value)
      }
      trackColor={{
        false: '#D1D5DB',
        true: '#FEF3C7',
      }}
      thumbColor={
        allergens[allergen.key]
          ? '#F59E0B'
          : '#F3F4F6'
      }
    />
  </View>
))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <SettingItem
            icon={<Info size={20} color="#6B7280" strokeWidth={2} />}
            title="App Information"
            subtitle="Version 1.0.0"
            onPress={() => {}}
          />
          <SettingItem
            icon={<AlertTriangle size={20} color="#F59E0B" strokeWidth={2} />}
            title="Disclaimer"
            subtitle="Always verify allergen information"
            onPress={() => {}}
          />
        </View>

        <View style={styles.disclaimer}>
          <Text style={styles.disclaimerText}>
            This app is for informational purposes only. Always check product
            labels and consult healthcare professionals for severe allergies.
            We are not responsible for any adverse reactions.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
