import React from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
} from 'react-native';
import {
  TriangleAlert as AlertTriangle,
  CircleCheck as CheckCircle,
  CircleX as XCircle,
  CircleHelp as HelpCircle,
} from 'lucide-react-native';
import { Product, AllergenStatus } from '@/types/product';
import { AllergenPreference } from '@/types/allergen';
import { allergenService, Verdict } from '@/services/allergenService';
import { styles } from '@/styles/productCard.styles';

interface ProductCardProps {
  product: Product;
  preferences: AllergenPreference;
  strictMode?: boolean;
}

const formatName = (key: string) => key.replace('_', ' ');
const formatList = (keys: string[]) => keys.map(formatName).join(', ');

const VERDICT_STYLE = {
  warning: { bg: '#FEE2E2', title: '#DC2626', text: '#991B1B' },
  caution: { bg: '#FEF3C7', title: '#D97706', text: '#92400E' },
  safe: { bg: '#D1FAE5', title: '#059669', text: '#047857' },
} as const;

function describeVerdict(verdict: Verdict): { title: string; message: string } {
  switch (verdict.level) {
    case 'warning':
      return {
        title: 'Allergen Warning',
        message: `Contains or may contain: ${formatList(verdict.allergens.map(w => w.allergen))}`,
      };
    case 'caution': {
      const parts: string[] = [];
      if (verdict.mayContain.length) parts.push(`May contain: ${formatList(verdict.mayContain)}.`);
      if (verdict.unknown.length) parts.push(`No data for: ${formatList(verdict.unknown)}.`);
      return { title: 'Check the Label', message: parts.join(' ') };
    }
    case 'safe':
      return {
        title: 'No Tracked Allergens Found',
        message: 'None of your tracked allergens were found in the ingredients. Always check the label.',
      };
  }
}

export function ProductCard({ product, preferences, strictMode = false }: ProductCardProps) {

  const getAllergenIcon = (status: AllergenStatus) => {
    switch (status) {
      case 'present':
        return <XCircle size={16} color="#EF4444" strokeWidth={2} />;
      case 'may_contain':
        return <AlertTriangle size={16} color="#F59E0B" strokeWidth={2} />;
      case 'not_present':
        return <CheckCircle size={16} color="#10B981" strokeWidth={2} />;
      default:
        return <HelpCircle size={16} color="#6B7280" strokeWidth={2} />;
    }
  };

  const sortedAllergens = allergenService
    .getSortedAllergens(product)
    .filter(([allergen]) => preferences[allergen]);
  const verdict = allergenService.getVerdict(product, preferences, strictMode);
  const verdictStyle = VERDICT_STYLE[verdict.level];
  const { title: verdictTitle, message: verdictMessage } = describeVerdict(verdict);

  const getAllergenColor = (status: AllergenStatus) => {
    switch (status) {
      case 'present':
        return '#FEE2E2';
      case 'may_contain':
        return '#FEF3C7';
      case 'not_present':
        return '#D1FAE5';
      default:
        return '#F3F4F6';
    }
  };

  const getAllergenTextColor = (status: AllergenStatus) => {
    switch (status) {
      case 'present':
        return '#DC2626';
      case 'may_contain':
        return '#D97706';
      case 'not_present':
        return '#047857';
      default:
        return '#6B7280';
    }
  };

  const VerdictIcon =
    verdict.level === 'warning' ? XCircle : verdict.level === 'caution' ? AlertTriangle : CheckCircle;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {product.image && (
          <Image source={{ uri: product.image }} style={styles.productImage} />
        )}
        <View style={styles.productInfo}>
          <Text style={styles.productName}>{product.name}</Text>
          <Text style={styles.productBrand}>{product.brand}</Text>
          <Text style={styles.barcode}>Barcode: {product.barcode}</Text>
        </View>
      </View>

      <View style={[styles.alertSection, { backgroundColor: verdictStyle.bg }]}>
        <View style={styles.alertHeader}>
          <VerdictIcon size={20} color={verdictStyle.title} strokeWidth={2} />
          <Text style={[styles.alertTitle, { color: verdictStyle.title }]}>{verdictTitle}</Text>
        </View>
        <Text style={[styles.alertText, { color: verdictStyle.text }]}>{verdictMessage}</Text>
      </View>

      <View style={styles.allergensSection}>
        <Text style={styles.sectionTitle}>Allergen Analysis</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.allergensList}>
        {sortedAllergens.map(([allergen, status]) => (
        <View
          key={allergen}
          style={[
            styles.allergenBadge,
            { backgroundColor: getAllergenColor(status) },
          ]}
        >
          {getAllergenIcon(status)}

          <Text
            style={[
              styles.allergenText,
              { color: getAllergenTextColor(status) },
            ]}
          >
            {formatName(allergen)}
          </Text>
        </View>
      ))}
        </ScrollView>
      </View>

      {product.ingredients && product.ingredients.length > 0 && (
        <View style={styles.ingredientsSection}>
          <Text style={styles.sectionTitle}>Ingredients</Text>
          <Text style={styles.ingredientsText}>
            {product.ingredients.join(', ')}
          </Text>
        </View>
      )}

      {product.nutritionGrade && (
        <View style={styles.nutritionSection}>
          <Text style={styles.sectionTitle}>Nutrition Grade</Text>
          <View style={styles.nutritionGrade}>
            <Text style={styles.gradeText}>{product.nutritionGrade.toUpperCase()}</Text>
          </View>
        </View>
      )}
    </View>
  );
}
