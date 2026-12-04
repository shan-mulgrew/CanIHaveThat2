import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Linking,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Pencil,
  Check,
  X,
  ScanLine,
  TriangleAlert as AlertTriangle,
  CircleHelp as HelpCircle,
  ChevronRight,
  Phone,
  Syringe,
  HeartPulse,
} from 'lucide-react-native';
import { storageService } from '@/services/storageService';
import { allergenService } from '@/services/allergenService';
import { AllergenPreference } from '@/types/allergen';
import { DEFAULT_PROFILE, UserProfile } from '@/types/profile';

const ALLERGEN_NAMES: Record<keyof AllergenPreference, string> = {
  milk: 'Milk',
  eggs: 'Eggs',
  peanuts: 'Peanuts',
  tree_nuts: 'Tree Nuts',
  soy: 'Soy',
  wheat: 'Wheat',
  fish: 'Fish',
  shellfish: 'Shellfish',
};

interface ScanStats {
  total: number;
  warnings: number;
  caution: number;
}

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('') || '?';

export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [draft, setDraft] = useState<UserProfile>(DEFAULT_PROFILE);
  const [isEditing, setIsEditing] = useState(false);
  const [trackedAllergens, setTrackedAllergens] = useState<(keyof AllergenPreference)[]>([]);
  const [stats, setStats] = useState<ScanStats>({ total: 0, warnings: 0, caution: 0 });

  // Reload on focus: history, preferences and strict mode can all change in
  // other tabs while this one stays mounted.
  useFocusEffect(
    useCallback(() => {
      let active = true;

      (async () => {
        const [savedProfile, preferences, settings, history] = await Promise.all([
          storageService.getProfile(),
          storageService.getAllergenPreferences(),
          storageService.getSettings(),
          storageService.getScanHistory(),
        ]);
        if (!active) return;

        const tracked = (Object.keys(preferences) as (keyof AllergenPreference)[]).filter(
          key => preferences[key]
        );

        const nextStats: ScanStats = { total: history.length, warnings: 0, caution: 0 };
        for (const product of history) {
          const { level } = allergenService.getVerdict(product, preferences, settings.strictMode);
          if (level === 'warning') nextStats.warnings++;
          else if (level === 'caution') nextStats.caution++;
        }

        setProfile(savedProfile);
        setTrackedAllergens(tracked);
        setStats(nextStats);
      })();

      return () => {
        active = false;
      };
    }, [])
  );

  const startEditing = () => {
    setDraft(profile);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setDraft(profile);
    setIsEditing(false);
  };

  const saveProfile = async () => {
    const cleaned: UserProfile = {
      ...draft,
      name: draft.name.trim(),
      emergencyContactName: draft.emergencyContactName.trim(),
      emergencyContactPhone: draft.emergencyContactPhone.trim(),
      medicalNotes: draft.medicalNotes.trim(),
    };
    await storageService.saveProfile(cleaned);
    setProfile(cleaned);
    setIsEditing(false);
  };

  const callEmergencyContact = async () => {
    const phone = profile.emergencyContactPhone.replace(/[^\d+]/g, '');
    if (!phone) return;

    const url = `tel:${phone}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Unable to call', `Please dial ${profile.emergencyContactPhone} manually.`);
    }
  };

  const updateDraft = <K extends keyof UserProfile>(key: K, value: UserProfile[K]) =>
    setDraft(current => ({ ...current, [key]: value }));

  const shown = isEditing ? draft : profile;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
        {isEditing ? (
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.headerButton} onPress={cancelEditing}>
              <X size={18} color="#6B7280" strokeWidth={2} />
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.headerButton, styles.saveButton]} onPress={saveProfile}>
              <Check size={18} color="#FFFFFF" strokeWidth={2} />
              <Text style={styles.saveText}>Save</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.headerButton} onPress={startEditing}>
            <Pencil size={18} color="#2563EB" strokeWidth={2} />
            <Text style={styles.editText}>Edit</Text>
          </TouchableOpacity>
        )}
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          {/* Identity */}
          <View style={styles.identity}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(shown.name)}</Text>
            </View>
            {isEditing ? (
              <TextInput
                style={[styles.input, styles.nameInput]}
                value={draft.name}
                onChangeText={value => updateDraft('name', value)}
                placeholder="Your name"
                placeholderTextColor="#9CA3AF"
                autoCapitalize="words"
                returnKeyType="done"
              />
            ) : (
              <Text style={[styles.name, !profile.name && styles.placeholderName]}>
                {profile.name || 'Add your name'}
              </Text>
            )}
          </View>

          {/* Stats */}
          <View style={styles.statsRow}>
            <StatTile
              icon={<ScanLine size={20} color="#2563EB" strokeWidth={2} />}
              value={stats.total}
              label="Scanned"
            />
            <StatTile
              icon={<AlertTriangle size={20} color="#DC2626" strokeWidth={2} />}
              value={stats.warnings}
              label="Warnings"
            />
            <StatTile
              icon={<HelpCircle size={20} color="#D97706" strokeWidth={2} />}
              value={stats.caution}
              label="Check label"
            />
          </View>

          {/* Allergens */}
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.sectionHeaderRow}
              onPress={() => router.navigate('/settings')}>
              <Text style={styles.sectionTitle}>My Allergens</Text>
              <View style={styles.linkRow}>
                <Text style={styles.linkText}>Manage</Text>
                <ChevronRight size={18} color="#2563EB" strokeWidth={2} />
              </View>
            </TouchableOpacity>
            {trackedAllergens.length > 0 ? (
              <View style={styles.chips}>
                {trackedAllergens.map(key => (
                  <View key={key} style={styles.chip}>
                    <Text style={styles.chipText}>{ALLERGEN_NAMES[key]}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.emptyText}>
                You aren't tracking any allergens. Turn some on in Settings.
              </Text>
            )}
          </View>

          {/* Emergency info */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, styles.sectionTitleSpaced]}>Emergency Info</Text>

            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <View style={styles.rowIcon}>
                  <Syringe size={20} color="#DC2626" strokeWidth={2} />
                </View>
                <Text style={styles.rowTitle}>I carry an EpiPen</Text>
              </View>
              <Switch
                value={shown.carriesEpiPen}
                disabled={!isEditing}
                onValueChange={value => updateDraft('carriesEpiPen', value)}
                trackColor={{ false: '#D1D5DB', true: '#FCA5A5' }}
                thumbColor={shown.carriesEpiPen ? '#DC2626' : '#F3F4F6'}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.row}>
              <View style={[styles.rowLeft, styles.flex]}>
                <View style={styles.rowIcon}>
                  <Phone size={20} color="#2563EB" strokeWidth={2} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.fieldLabel}>Emergency contact</Text>
                  {isEditing ? (
                    <>
                      <TextInput
                        style={styles.input}
                        value={draft.emergencyContactName}
                        onChangeText={value => updateDraft('emergencyContactName', value)}
                        placeholder="Name"
                        placeholderTextColor="#9CA3AF"
                        autoCapitalize="words"
                      />
                      <TextInput
                        style={styles.input}
                        value={draft.emergencyContactPhone}
                        onChangeText={value => updateDraft('emergencyContactPhone', value)}
                        placeholder="Phone number"
                        placeholderTextColor="#9CA3AF"
                        keyboardType="phone-pad"
                      />
                    </>
                  ) : profile.emergencyContactName || profile.emergencyContactPhone ? (
                    <>
                      {!!profile.emergencyContactName && (
                        <Text style={styles.fieldValue}>{profile.emergencyContactName}</Text>
                      )}
                      {!!profile.emergencyContactPhone && (
                        <Text style={styles.fieldSubValue}>{profile.emergencyContactPhone}</Text>
                      )}
                    </>
                  ) : (
                    <Text style={styles.emptyText}>Not set</Text>
                  )}
                </View>
              </View>
              {!isEditing && !!profile.emergencyContactPhone && (
                <TouchableOpacity style={styles.callButton} onPress={callEmergencyContact}>
                  <Phone size={16} color="#FFFFFF" strokeWidth={2} />
                  <Text style={styles.callText}>Call</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.divider} />

            <View style={[styles.row, styles.rowTop]}>
              <View style={[styles.rowLeft, styles.flex]}>
                <View style={styles.rowIcon}>
                  <HeartPulse size={20} color="#DB2777" strokeWidth={2} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.fieldLabel}>Medical notes</Text>
                  {isEditing ? (
                    <TextInput
                      style={[styles.input, styles.notesInput]}
                      value={draft.medicalNotes}
                      onChangeText={value => updateDraft('medicalNotes', value)}
                      placeholder="e.g. severe peanut allergy, anaphylaxis risk"
                      placeholderTextColor="#9CA3AF"
                      multiline
                      textAlignVertical="top"
                    />
                  ) : (
                    <Text style={profile.medicalNotes ? styles.fieldValue : styles.emptyText}>
                      {profile.medicalNotes || 'Not set'}
                    </Text>
                  )}
                </View>
              </View>
            </View>
          </View>

          <Text style={styles.footnote}>
            Your profile is stored only on this device.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function StatTile({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <View style={styles.statTile}>
      {icon}
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111827',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 4,
  },
  saveButton: {
    backgroundColor: '#2563EB',
  },
  editText: {
    color: '#2563EB',
    fontSize: 14,
    fontWeight: '500',
  },
  cancelText: {
    color: '#6B7280',
    fontSize: 14,
    fontWeight: '500',
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  scrollContent: {
    paddingBottom: 32,
  },
  identity: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: '700',
    color: '#2563EB',
  },
  name: {
    fontSize: 22,
    fontWeight: '600',
    color: '#111827',
  },
  placeholderName: {
    color: '#9CA3AF',
  },
  nameInput: {
    alignSelf: 'stretch',
    textAlign: 'center',
    fontSize: 18,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
  },
  statTile: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  section: {
    backgroundColor: '#FFFFFF',
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  sectionTitleSpaced: {
    marginBottom: 12,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  linkText: {
    color: '#2563EB',
    fontSize: 14,
    fontWeight: '500',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: '#FEF3C7',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: {
    color: '#92400E',
    fontSize: 14,
    fontWeight: '500',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  rowTop: {
    alignItems: 'flex-start',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#111827',
  },
  divider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 8,
  },
  fieldLabel: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 2,
  },
  fieldValue: {
    fontSize: 16,
    color: '#111827',
  },
  fieldSubValue: {
    fontSize: 14,
    color: '#4B5563',
    marginTop: 2,
  },
  emptyText: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  input: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    color: '#111827',
    backgroundColor: '#FFFFFF',
    marginTop: 6,
  },
  notesInput: {
    minHeight: 80,
  },
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B981',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 4,
    marginLeft: 12,
  },
  callText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  footnote: {
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 20,
    paddingHorizontal: 20,
  },
});
