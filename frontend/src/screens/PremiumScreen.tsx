import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTheme } from '../context/ThemeContext';
import { useApp } from '../context/AppContext';
import { premiumService, PremiumProduct } from '../services/premiumService';

const { width } = Dimensions.get('window');

const PremiumScreen: React.FC = () => {
  const { theme } = useTheme();
  const { state } = useApp();
  const [products, setProducts] = useState<PremiumProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState<string | null>(null);

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    try {
      setLoading(true);
      await premiumService.initialize();
      const availableProducts = premiumService.getProducts();
      setProducts(availableProducts);
    } catch (error) {
      console.error('Error loading products:', error);
      Alert.alert('Error', 'Unable to load premium options');
    } finally {
      setLoading(false);
    }
  };

  const handlePurchase = async (productId: string) => {
    if (!state.user) {
      Alert.alert('Error', 'Please log in to purchase premium');
      return;
    }

    try {
      setPurchasing(productId);
      const success = await premiumService.purchasePremium(productId, state.user.id);
      if (success) {
        // Navigate back on successful purchase
        setTimeout(() => {
          router.back();
        }, 2000);
      }
    } catch (error) {
      console.error('Purchase error:', error);
      Alert.alert('Error', 'Purchase failed. Please try again.');
    } finally {
      setPurchasing(null);
    }
  };

  const handleRestore = async () => {
    try {
      setLoading(true);
      const success = await premiumService.restorePurchases();
      if (success) {
        Alert.alert('Success', 'Purchases restored successfully!');
      } else {
        Alert.alert('No Purchases', 'No previous purchases found to restore.');
      }
    } catch (error) {
      Alert.alert('Error', 'Unable to restore purchases');
    } finally {
      setLoading(false);
    }
  };

  const handleTestPurchase = () => {
    if (__DEV__) {
      Alert.alert(
        'Test Purchase',
        'Activate premium features for testing?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Activate',
            onPress: () => premiumService.simulatePremiumPurchase(),
          },
        ]
      );
    }
  };

  const renderFeature = (feature: string, index: number) => (
    <View key={index} style={[styles.featureItem, { borderBottomColor: theme.colors.border }]}>
      <View style={styles.featureContent}>
        <Text style={[styles.featureText, { color: theme.colors.text }]}>
          {feature}
        </Text>
        <Ionicons name="checkmark-circle" size={24} color={theme.colors.success} />
      </View>
    </View>
  );

  const renderProduct = (product: PremiumProduct) => {
    const isPopular = product.productId.includes('yearly');
    const isPurchasing = purchasing === product.productId;

    return (
      <TouchableOpacity
        key={product.productId}
        style={[
          styles.productCard,
          {
            backgroundColor: theme.colors.surface,
            borderColor: isPopular ? theme.colors.primary : theme.colors.border,
            borderWidth: isPopular ? 2 : 1,
          },
        ]}
        onPress={() => handlePurchase(product.productId)}
        disabled={isPurchasing || loading}
        activeOpacity={0.8}
      >
        {isPopular && (
          <View style={[styles.popularBadge, { backgroundColor: theme.colors.primary }]}>
            <Text style={styles.popularText}>Most Popular</Text>
          </View>
        )}
        
        <View style={styles.productContent}>
          <Text style={[styles.productTitle, { color: theme.colors.text }]}>
            {product.title}
          </Text>
          <Text style={[styles.productPrice, { color: theme.colors.primary }]}>
            {product.price}
          </Text>
          <Text style={[styles.productDescription, { color: theme.colors.textSecondary }]}>
            {product.description}
          </Text>
          
          <View style={[
            styles.purchaseButton,
            {
              backgroundColor: isPurchasing ? theme.colors.border : theme.colors.primary,
            }
          ]}>
            {isPurchasing ? (
              <Text style={styles.purchaseButtonText}>Processing...</Text>
            ) : (
              <Text style={styles.purchaseButtonText}>
                {product.type === 'subscription' ? 'Subscribe' : 'Purchase'}
              </Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const features = premiumService.getPremiumFeaturesList();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="close" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.colors.text }]}>
          Premium
        </Text>
        <TouchableOpacity onPress={handleRestore}>
          <Text style={[styles.restoreText, { color: theme.colors.primary }]}>
            Restore
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Hero Section */}
        <View style={styles.heroSection}>
          <View style={[styles.heroIcon, { backgroundColor: theme.colors.primary }]}>
            <Ionicons name="star" size={40} color="#FFFFFF" />
          </View>
          <Text style={[styles.heroTitle, { color: theme.colors.text }]}>
            Unlock Premium Features
          </Text>
          <Text style={[styles.heroSubtitle, { color: theme.colors.textSecondary }]}>
            Get the most out of your habit tracking journey with advanced features and insights
          </Text>
        </View>

        {/* Features List */}
        <View style={styles.featuresSection}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            What's included:
          </Text>
          {features.map(renderFeature)}
        </View>

        {/* Products */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={[styles.loadingText, { color: theme.colors.text }]}>
              Loading premium options...
            </Text>
          </View>
        ) : products.length > 0 ? (
          <View style={styles.productsSection}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Choose your plan:
            </Text>
            {products.map(renderProduct)}
          </View>
        ) : (
          <View style={styles.noProductsContainer}>
            <Text style={[styles.noProductsText, { color: theme.colors.textSecondary }]}>
              Premium options are not available at the moment
            </Text>
            {__DEV__ && (
              <TouchableOpacity
                style={[styles.testButton, { backgroundColor: theme.colors.secondary }]}
                onPress={handleTestPurchase}
              >
                <Text style={styles.testButtonText}>Test Premium (Dev Only)</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: theme.colors.textSecondary }]}>
            • Cancel anytime in your device settings
          </Text>
          <Text style={[styles.footerText, { color: theme.colors.textSecondary }]}>
            • Subscriptions auto-renew unless cancelled
          </Text>
          <Text style={[styles.footerText, { color: theme.colors.textSecondary }]}>
            • Premium features sync across all your devices
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  restoreText: {
    fontSize: 16,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  heroSection: {
    alignItems: 'center',
    padding: 40,
    paddingTop: 20,
  },
  heroIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
  },
  heroSubtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
  },
  featuresSection: {
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  featureItem: {
    borderBottomWidth: 1,
    paddingVertical: 16,
  },
  featureContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  featureText: {
    fontSize: 16,
    flex: 1,
    marginRight: 12,
  },
  productsSection: {
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  productCard: {
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  popularBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomLeftRadius: 8,
    zIndex: 1,
  },
  popularText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  productContent: {
    padding: 20,
  },
  productTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  productPrice: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  productDescription: {
    fontSize: 14,
    marginBottom: 20,
    lineHeight: 20,
  },
  purchaseButton: {
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  purchaseButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
  },
  noProductsContainer: {
    padding: 40,
    alignItems: 'center',
  },
  noProductsText: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
  },
  testButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  testButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  footer: {
    padding: 20,
    paddingTop: 10,
  },
  footerText: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 4,
  },
});

export default PremiumScreen;