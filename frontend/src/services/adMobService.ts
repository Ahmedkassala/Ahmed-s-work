import { 
  AdMobBanner, 
  AdMobInterstitial, 
  AdMobRewarded,
  setTestDeviceIDAsync,
  requestPermissionsAsync,
  getPermissionsAsync
} from 'expo-ads-admob';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Test AdMob Unit IDs (Safe for development and testing)
const AD_UNIT_IDS = {
  ios: {
    banner: 'ca-app-pub-3940256099942544/2934735716', // Test banner
    interstitial: 'ca-app-pub-3940256099942544/4411468910', // Test interstitial
    rewarded: 'ca-app-pub-3940256099942544/1712485313', // Test rewarded
  },
  android: {
    banner: 'ca-app-pub-3940256099942544/6300978111', // Test banner
    interstitial: 'ca-app-pub-3940256099942544/1033173712', // Test interstitial
    rewarded: 'ca-app-pub-3940256099942544/5224354917', // Test rewarded
  },
};

interface AdMobSettings {
  enabled: boolean;
  showBannerAds: boolean;
  showInterstitialAds: boolean;
  lastInterstitialShown: number;
  interstitialCooldown: number; // minutes
}

class AdMobService {
  private settings: AdMobSettings = {
    enabled: true,
    showBannerAds: true,
    showInterstitialAds: true,
    lastInterstitialShown: 0,
    interstitialCooldown: 3, // 3 minutes between interstitials
  };

  private isInitialized = false;
  private isInterstitialLoaded = false;
  private isRewardedLoaded = false;

  async initialize(isPremium: boolean = false): Promise<boolean> {
    try {
      if (this.isInitialized) return true;

      // Load settings
      await this.loadSettings();

      // If user is premium, disable ads
      if (isPremium) {
        this.settings.enabled = false;
        console.log('AdMob disabled for premium user');
        return false;
      }

      if (!this.settings.enabled) {
        console.log('AdMob disabled by user settings');
        return false;
      }

      // Set test device (for development)
      if (__DEV__) {
        await setTestDeviceIDAsync('EMULATOR');
      }

      // Request permissions
      const { status } = await getPermissionsAsync();
      if (status !== 'granted') {
        const { status: newStatus } = await requestPermissionsAsync();
        if (newStatus !== 'granted') {
          console.log('AdMob permissions not granted');
          return false;
        }
      }

      // Preload interstitial ad
      await this.preloadInterstitial();

      // Preload rewarded ad
      await this.preloadRewarded();

      this.isInitialized = true;
      console.log('AdMob initialized successfully');
      return true;

    } catch (error) {
      console.error('Error initializing AdMob:', error);
      return false;
    }
  }

  private async preloadInterstitial(): Promise<void> {
    try {
      const adUnitId = Platform.OS === 'ios' 
        ? AD_UNIT_IDS.ios.interstitial 
        : AD_UNIT_IDS.android.interstitial;

      await AdMobInterstitial.setAdUnitID(adUnitId);
      await AdMobInterstitial.requestAdAsync({ servePersonalizedAds: true });
      
      AdMobInterstitial.addEventListener('interstitialDidLoad', () => {
        this.isInterstitialLoaded = true;
        console.log('Interstitial ad loaded');
      });

      AdMobInterstitial.addEventListener('interstitialDidFailToLoad', (error) => {
        this.isInterstitialLoaded = false;
        console.log('Interstitial ad failed to load:', error);
      });

      AdMobInterstitial.addEventListener('interstitialDidOpen', () => {
        console.log('Interstitial ad opened');
      });

      AdMobInterstitial.addEventListener('interstitialDidClose', () => {
        console.log('Interstitial ad closed');
        // Preload next ad
        setTimeout(() => this.preloadInterstitial(), 1000);
      });

    } catch (error) {
      console.error('Error preloading interstitial ad:', error);
    }
  }

  private async preloadRewarded(): Promise<void> {
    try {
      const adUnitId = Platform.OS === 'ios' 
        ? AD_UNIT_IDS.ios.rewarded 
        : AD_UNIT_IDS.android.rewarded;

      await AdMobRewarded.setAdUnitID(adUnitId);
      await AdMobRewarded.requestAdAsync();
      
      AdMobRewarded.addEventListener('rewardedVideoDidLoad', () => {
        this.isRewardedLoaded = true;
        console.log('Rewarded ad loaded');
      });

      AdMobRewarded.addEventListener('rewardedVideoDidFailToLoad', (error) => {
        this.isRewardedLoaded = false;
        console.log('Rewarded ad failed to load:', error);
      });

      AdMobRewarded.addEventListener('rewardedVideoDidOpen', () => {
        console.log('Rewarded ad opened');
      });

      AdMobRewarded.addEventListener('rewardedVideoDidClose', () => {
        console.log('Rewarded ad closed');
        // Preload next ad
        setTimeout(() => this.preloadRewarded(), 1000);
      });

      AdMobRewarded.addEventListener('rewardedVideoUserDidEarnReward', (reward) => {
        console.log('User earned reward:', reward);
        // Handle reward logic here
      });

    } catch (error) {
      console.error('Error preloading rewarded ad:', error);
    }
  }

  getBannerAdUnitId(): string {
    return Platform.OS === 'ios' 
      ? AD_UNIT_IDS.ios.banner 
      : AD_UNIT_IDS.android.banner;
  }

  canShowBannerAd(): boolean {
    return this.isInitialized && this.settings.enabled && this.settings.showBannerAds;
  }

  canShowInterstitialAd(): boolean {
    if (!this.isInitialized || !this.settings.enabled || !this.settings.showInterstitialAds) {
      return false;
    }

    // Check cooldown
    const now = Date.now();
    const timeSinceLastAd = now - this.settings.lastInterstitialShown;
    const cooldownMs = this.settings.interstitialCooldown * 60 * 1000;

    return timeSinceLastAd >= cooldownMs;
  }

  async showInterstitialAd(trigger: string = 'unknown'): Promise<boolean> {
    try {
      if (!this.canShowInterstitialAd()) {
        console.log('Cannot show interstitial ad:', trigger);
        return false;
      }

      if (!this.isInterstitialLoaded) {
        console.log('Interstitial ad not loaded yet');
        return false;
      }

      await AdMobInterstitial.showAdAsync();
      this.settings.lastInterstitialShown = Date.now();
      this.isInterstitialLoaded = false;

      // Save updated settings
      await this.saveSettings();

      console.log('Interstitial ad shown:', trigger);
      return true;

    } catch (error) {
      console.error('Error showing interstitial ad:', error);
      return false;
    }
  }

  async showRewardedAd(): Promise<boolean> {
    try {
      if (!this.isInitialized || !this.settings.enabled) {
        return false;
      }

      if (!this.isRewardedLoaded) {
        console.log('Rewarded ad not loaded yet');
        return false;
      }

      await AdMobRewarded.showAdAsync();
      this.isRewardedLoaded = false;

      console.log('Rewarded ad shown');
      return true;

    } catch (error) {
      console.error('Error showing rewarded ad:', error);
      return false;
    }
  }

  // Trigger points for interstitial ads
  async onHabitCompleted(): Promise<void> {
    // Show ad after completing habits (with some probability)
    const shouldShow = Math.random() < 0.3; // 30% chance
    if (shouldShow) {
      await this.showInterstitialAd('habit_completed');
    }
  }

  async onScreenTransition(screenName: string): Promise<void> {
    // Show ad on certain screen transitions
    const adScreens = ['stats', 'calendar'];
    const shouldShow = adScreens.includes(screenName.toLowerCase()) && Math.random() < 0.2; // 20% chance
    
    if (shouldShow) {
      await this.showInterstitialAd(`screen_${screenName}`);
    }
  }

  async onAppBackgrounded(): Promise<void> {
    // Show ad when app comes back from background
    const shouldShow = Math.random() < 0.25; // 25% chance
    if (shouldShow) {
      await this.showInterstitialAd('app_backgrounded');
    }
  }

  async updateSettings(newSettings: Partial<AdMobSettings>): Promise<void> {
    try {
      this.settings = { ...this.settings, ...newSettings };
      await this.saveSettings();
      console.log('AdMob settings updated:', this.settings);
    } catch (error) {
      console.error('Error updating AdMob settings:', error);
    }
  }

  private async loadSettings(): Promise<void> {
    try {
      const settingsStr = await AsyncStorage.getItem('admob_settings');
      if (settingsStr) {
        this.settings = { ...this.settings, ...JSON.parse(settingsStr) };
      }
    } catch (error) {
      console.error('Error loading AdMob settings:', error);
    }
  }

  private async saveSettings(): Promise<void> {
    try {
      await AsyncStorage.setItem('admob_settings', JSON.stringify(this.settings));
    } catch (error) {
      console.error('Error saving AdMob settings:', error);
    }
  }

  getSettings(): AdMobSettings {
    return { ...this.settings };
  }

  cleanup(): void {
    // Remove event listeners
    AdMobInterstitial.removeAllListeners();
    AdMobRewarded.removeAllListeners();
    this.isInitialized = false;
    console.log('AdMob cleaned up');
  }
}

export const adMobService = new AdMobService();
export default adMobService;