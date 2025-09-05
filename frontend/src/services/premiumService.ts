import * as InAppPurchases from 'expo-in-app-purchases';
import { Platform, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as api from './api';

// Product IDs for testing (these would be real product IDs in production)
const PRODUCT_IDS = {
  premium_monthly: Platform.OS === 'ios' ? 'com.dailytracker.premium.monthly' : 'premium_monthly',
  premium_yearly: Platform.OS === 'ios' ? 'com.dailytracker.premium.yearly' : 'premium_yearly',
  premium_lifetime: Platform.OS === 'ios' ? 'com.dailytracker.premium.lifetime' : 'premium_lifetime',
};

export interface PremiumProduct {
  productId: string;
  title: string;
  description: string;
  price: string;
  priceAmountMicros: number;
  priceCurrencyCode: string;
  type: 'subscription' | 'one_time';
}

export interface PremiumFeatures {
  removeAds: boolean;
  advancedStatistics: boolean;
  extendedHistory: boolean;
  prioritySupport: boolean;
  customThemes: boolean;
  exportData: boolean;
  cloudBackup: boolean;
}

interface PremiumStatus {
  isPremium: boolean;
  productId?: string;
  purchaseDate?: Date;
  expirationDate?: Date;
  features: PremiumFeatures;
}

class PremiumService {
  private isInitialized = false;
  private products: PremiumProduct[] = [];
  private premiumStatus: PremiumStatus = {
    isPremium: false,
    features: {
      removeAds: false,
      advancedStatistics: false,
      extendedHistory: false,
      prioritySupport: false,
      customThemes: false,
      exportData: false,
      cloudBackup: false,
    },
  };

  async initialize(): Promise<boolean> {
    try {
      if (this.isInitialized) return true;

      // Connect to the store
      await InAppPurchases.connectAsync();

      // Load premium status from storage
      await this.loadPremiumStatus();

      // Get available products
      await this.loadProducts();

      // Check for existing purchases
      await this.restorePurchases();

      this.isInitialized = true;
      console.log('Premium service initialized');
      return true;

    } catch (error) {
      console.error('Error initializing premium service:', error);
      return false;
    }
  }

  private async loadProducts(): Promise<void> {
    try {
      const { results, responseCode } = await InAppPurchases.getProductsAsync(
        Object.values(PRODUCT_IDS)
      );

      if (responseCode === InAppPurchases.IAPResponseCode.OK) {
        this.products = results.map(product => ({
          productId: product.productId,
          title: product.title,
          description: product.description,
          price: product.price,
          priceAmountMicros: product.priceAmountMicros,
          priceCurrencyCode: product.priceCurrencyCode,
          type: product.productId.includes('lifetime') ? 'one_time' : 'subscription',
        }));

        console.log('Loaded products:', this.products.length);
      } else {
        console.error('Failed to load products:', responseCode);
      }
    } catch (error) {
      console.error('Error loading products:', error);
    }
  }

  async restorePurchases(): Promise<boolean> {
    try {
      const { results, responseCode } = await InAppPurchases.getPurchaseHistoryAsync();

      if (responseCode === InAppPurchases.IAPResponseCode.OK) {
        for (const purchase of results) {
          if (Object.values(PRODUCT_IDS).includes(purchase.productId)) {
            await this.processPurchase(purchase);
          }
        }
        return true;
      }

      return false;
    } catch (error) {
      console.error('Error restoring purchases:', error);
      return false;
    }
  }

  async purchasePremium(productId: string, userId: string): Promise<boolean> {
    try {
      if (!this.isInitialized) {
        await this.initialize();
      }

      const product = this.products.find(p => p.productId === productId);
      if (!product) {
        Alert.alert('Error', 'Product not found');
        return false;
      }

      Alert.alert(
        'Confirm Purchase',
        `Purchase ${product.title} for ${product.price}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Purchase',
            onPress: async () => {
              try {
                const { results, responseCode } = await InAppPurchases.purchaseItemAsync(productId);

                if (responseCode === InAppPurchases.IAPResponseCode.OK) {
                  const purchase = results[0];
                  if (purchase) {
                    await this.processPurchase(purchase);
                    
                    // Verify purchase with backend
                    await api.upgradeUserToPremium(userId, purchase.transactionReceipt || '');
                    
                    Alert.alert(
                      'Success!',
                      'Welcome to Premium! Your purchase has been activated.',
                      [{ text: 'OK' }]
                    );
                    
                    return true;
                  }
                } else if (responseCode === InAppPurchases.IAPResponseCode.USER_CANCELED) {
                  console.log('Purchase cancelled by user');
                } else {
                  Alert.alert('Purchase Failed', 'Unable to complete purchase. Please try again.');
                }
              } catch (error) {
                console.error('Purchase error:', error);
                Alert.alert('Error', 'Purchase failed. Please try again.');
              }
            },
          },
        ]
      );

      return false;
    } catch (error) {
      console.error('Error purchasing premium:', error);
      Alert.alert('Error', 'Unable to process purchase');
      return false;
    }
  }

  private async processPurchase(purchase: any): Promise<void> {
    try {
      const features: PremiumFeatures = {
        removeAds: true,
        advancedStatistics: true,
        extendedHistory: true,
        prioritySupport: true,
        customThemes: true,
        exportData: true,
        cloudBackup: true,
      };

      this.premiumStatus = {
        isPremium: true,
        productId: purchase.productId,
        purchaseDate: new Date(purchase.purchaseTime),
        features,
      };

      // Calculate expiration for subscriptions
      if (purchase.productId.includes('monthly')) {
        const expirationDate = new Date(purchase.purchaseTime);
        expirationDate.setMonth(expirationDate.getMonth() + 1);
        this.premiumStatus.expirationDate = expirationDate;
      } else if (purchase.productId.includes('yearly')) {
        const expirationDate = new Date(purchase.purchaseTime);
        expirationDate.setFullYear(expirationDate.getFullYear() + 1);
        this.premiumStatus.expirationDate = expirationDate;
      }

      await this.savePremiumStatus();
      console.log('Premium status updated:', this.premiumStatus);

    } catch (error) {
      console.error('Error processing purchase:', error);
    }
  }

  getProducts(): PremiumProduct[] {
    return [...this.products];
  }

  getPremiumStatus(): PremiumStatus {
    return { ...this.premiumStatus };
  }

  isPremium(): boolean {
    // Check if premium is active and not expired
    if (!this.premiumStatus.isPremium) return false;

    if (this.premiumStatus.expirationDate) {
      return new Date() < this.premiumStatus.expirationDate;
    }

    return true; // Lifetime purchase
  }

  hasFeature(feature: keyof PremiumFeatures): boolean {
    return this.isPremium() && this.premiumStatus.features[feature];
  }

  getPremiumFeaturesList(): string[] {
    return [
      '🚫 Remove all advertisements',
      '📊 Advanced statistics and insights',
      '📈 Extended habit history (unlimited)',
      '🎨 Additional premium themes',
      '📤 Export data to CSV/PDF',
      '☁️ Cloud backup and sync',
      '⚡ Priority customer support',
      '🔄 Advanced progress analytics',
      '🎯 Habit templates and suggestions',
      '🏆 Achievement badges and rewards',
    ];
  }

  private async loadPremiumStatus(): Promise<void> {
    try {
      const statusStr = await AsyncStorage.getItem('premium_status');
      if (statusStr) {
        const status = JSON.parse(statusStr);
        // Convert date strings back to Date objects
        if (status.purchaseDate) {
          status.purchaseDate = new Date(status.purchaseDate);
        }
        if (status.expirationDate) {
          status.expirationDate = new Date(status.expirationDate);
        }
        this.premiumStatus = status;
      }
    } catch (error) {
      console.error('Error loading premium status:', error);
    }
  }

  private async savePremiumStatus(): Promise<void> {
    try {
      await AsyncStorage.setItem('premium_status', JSON.stringify(this.premiumStatus));
    } catch (error) {
      console.error('Error saving premium status:', error);
    }
  }

  // For testing purposes - simulate premium purchase
  async simulatePremiumPurchase(productId: string = 'premium_lifetime'): Promise<void> {
    if (__DEV__) {
      const mockPurchase = {
        productId,
        purchaseTime: Date.now(),
        transactionReceipt: 'mock_receipt_' + Date.now(),
      };
      
      await this.processPurchase(mockPurchase);
      Alert.alert('Test Purchase', 'Premium features activated for testing!');
    }
  }

  cleanup(): void {
    InAppPurchases.disconnectAsync();
    this.isInitialized = false;
    console.log('Premium service cleaned up');
  }
}

export const premiumService = new PremiumService();
export default premiumService;