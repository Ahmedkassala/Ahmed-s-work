import React from 'react';
import { View, StyleSheet } from 'react-native';
import { AdMobBanner } from 'expo-ads-admob';
import { useTheme } from '../context/ThemeContext';
import { adMobService } from '../services/adMobService';

interface AdBannerProps {
  size?: 'banner' | 'largeBanner' | 'mediumRectangle' | 'fullBanner' | 'leaderboard' | 'smartBannerPortrait' | 'smartBannerLandscape';
  style?: any;
}

const AdBanner: React.FC<AdBannerProps> = ({ 
  size = 'smartBannerPortrait',
  style 
}) => {
  const { theme } = useTheme();

  if (!adMobService.canShowBannerAd()) {
    return null;
  }

  const handleAdFailedToLoad = (error: any) => {
    console.log('Banner ad failed to load:', error);
  };

  const handleAdLoaded = () => {
    console.log('Banner ad loaded successfully');
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }, style]}>
      <AdMobBanner
        bannerSize={size}
        adUnitID={adMobService.getBannerAdUnitId()}
        servePersonalizedAds={true}
        onDidFailToReceiveAdWithError={handleAdFailedToLoad}
        onAdViewDidReceiveAd={handleAdLoaded}
        style={styles.banner}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  banner: {
    backgroundColor: 'transparent',
  },
});

export default AdBanner;