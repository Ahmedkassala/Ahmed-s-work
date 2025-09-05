import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../src/context/AppContext';
import { useTheme } from '../src/context/ThemeContext';

const SettingsScreen: React.FC = () => {
  const { state } = useApp();
  const { theme, toggleTheme } = useTheme();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  const handleThemeToggle = () => {
    toggleTheme();
  };

  const handleUpgradeToPremium = () => {
    Alert.alert(
      'Upgrade to Premium',
      'Premium features include:\n• Remove all ads\n• Advanced statistics\n• Extended habit history\n• Priority support',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Upgrade', onPress: () => console.log('Upgrade to premium') }
      ]
    );
  };

  const handleExportData = () => {
    Alert.alert(
      'Export Data',
      'Export your habit data as a CSV file for backup or analysis.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Export', onPress: () => console.log('Export data') }
      ]
    );
  };

  const handleResetData = () => {
    Alert.alert(
      'Reset All Data',
      'This will permanently delete all your habits and progress. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Reset', 
          style: 'destructive',
          onPress: () => console.log('Reset data')
        }
      ]
    );
  };

  const renderSettingItem = (
    title: string,
    subtitle: string,
    icon: string,
    onPress: () => void,
    showArrow: boolean = true,
    rightComponent?: React.ReactNode
  ) => (
    <TouchableOpacity
      style={[styles.settingItem, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
      onPress={onPress}
      disabled={!!rightComponent}
    >
      <View style={styles.settingLeft}>
        <View style={[styles.settingIcon, { backgroundColor: theme.colors.primary }]}>
          <Ionicons name={icon as any} size={20} color="#FFFFFF" />
        </View>
        <View style={styles.settingInfo}>
          <Text style={[styles.settingTitle, { color: theme.colors.text }]}>
            {title}
          </Text>
          <Text style={[styles.settingSubtitle, { color: theme.colors.textSecondary }]}>
            {subtitle}
          </Text>
        </View>
      </View>
      <View style={styles.settingRight}>
        {rightComponent || (showArrow && (
          <Ionicons name="chevron-forward" size={20} color={theme.colors.textSecondary} />
        ))}
      </View>
    </TouchableOpacity>
  );

  const renderSection = (title: string, children: React.ReactNode) => (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
        {title}
      </Text>
      <View style={styles.sectionContent}>
        {children}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Settings</Text>
      </View>

      <ScrollView style={styles.scrollView}>
        {/* Profile Section */}
        {renderSection('Profile', (
          <>
            <View style={[styles.profileCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <View style={[styles.profileAvatar, { backgroundColor: theme.colors.primary }]}>
                <Ionicons name="person" size={32} color="#FFFFFF" />
              </View>
              <View style={styles.profileInfo}>
                <Text style={[styles.profileName, { color: theme.colors.text }]}>
                  Daily Progress User
                </Text>
                <Text style={[styles.profileStatus, { color: theme.colors.textSecondary }]}>
                  {state.user?.premium ? 'Premium Member' : 'Free Account'}
                </Text>
                <Text style={[styles.profileMember, { color: theme.colors.textSecondary }]}>
                  Member since {state.user?.created_at ? new Date(state.user.created_at).toLocaleDateString() : 'Unknown'}
                </Text>
              </View>
            </View>
          </>
        ))}

        {/* Preferences */}
        {renderSection('Preferences', (
          <>
            {renderSettingItem(
              'Dark Mode',
              theme.isDark ? 'Switch to light theme' : 'Switch to dark theme',
              theme.isDark ? 'moon' : 'sunny',
              () => {},
              false,
              <Switch
                value={theme.isDark}
                onValueChange={handleThemeToggle}
                trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
              />
            )}
            {renderSettingItem(
              'Notifications',
              'Reminder notifications for habits',
              'notifications',
              () => {},
              false,
              <Switch
                value={notificationsEnabled}
                onValueChange={setNotificationsEnabled}
                trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
              />
            )}
            {renderSettingItem(
              'Language',
              'English (US)',
              'language',
              () => Alert.alert('Language', 'Language settings coming soon!')
            )}
          </>
        ))}

        {/* Premium */}
        {!state.user?.premium && renderSection('Premium', (
          <>
            {renderSettingItem(
              'Upgrade to Premium',
              'Remove ads and unlock advanced features',
              'star',
              handleUpgradeToPremium
            )}
          </>
        ))}

        {/* Data Management */}
        {renderSection('Data Management', (
          <>
            {renderSettingItem(
              'Export Data',
              'Download your habit data as CSV',
              'download',
              handleExportData
            )}
            {renderSettingItem(
              'Sync Status',
              'Last synced: Just now',
              'cloud',
              () => Alert.alert('Sync', 'Data is automatically synced to the cloud')
            )}
          </>
        ))}

        {/* Support */}
        {renderSection('Support', (
          <>
            {renderSettingItem(
              'Help & FAQ',
              'Get help with using the app',
              'help-circle',
              () => Alert.alert('Help', 'Help section coming soon!')
            )}
            {renderSettingItem(
              'Contact Us',
              'Send feedback or report issues',
              'mail',
              () => Alert.alert('Contact', 'Contact form coming soon!')
            )}
            {renderSettingItem(
              'Rate the App',
              'Share your experience',
              'star-outline',
              () => Alert.alert('Rate App', 'App store rating coming soon!')
            )}
          </>
        ))}

        {/* About */}
        {renderSection('About', (
          <>
            {renderSettingItem(
              'Version',
              '1.0.0',
              'information-circle',
              () => {},
              false
            )}
            {renderSettingItem(
              'Privacy Policy',
              'Read our privacy policy',
              'shield-checkmark',
              () => Alert.alert('Privacy', 'Privacy policy coming soon!')
            )}
            {renderSettingItem(
              'Terms of Service',
              'Read our terms of service',
              'document-text',
              () => Alert.alert('Terms', 'Terms of service coming soon!')
            )}
          </>
        ))}

        {/* Danger Zone */}
        {renderSection('Danger Zone', (
          <>
            <TouchableOpacity
              style={[styles.dangerItem, { backgroundColor: theme.colors.surface, borderColor: theme.colors.error }]}
              onPress={handleResetData}
            >
              <View style={styles.settingLeft}>
                <View style={[styles.settingIcon, { backgroundColor: theme.colors.error }]}>
                  <Ionicons name="trash" size={20} color="#FFFFFF" />
                </View>
                <View style={styles.settingInfo}>
                  <Text style={[styles.settingTitle, { color: theme.colors.error }]}>
                    Reset All Data
                  </Text>
                  <Text style={[styles.settingSubtitle, { color: theme.colors.textSecondary }]}>
                    Permanently delete all habits and progress
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.colors.error} />
            </TouchableOpacity>
          </>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 20,
    paddingBottom: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  scrollView: {
    flex: 1,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
    paddingHorizontal: 20,
  },
  sectionContent: {
    paddingHorizontal: 20,
    gap: 1,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
  },
  profileAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  profileStatus: {
    fontSize: 14,
    marginBottom: 2,
  },
  profileMember: {
    fontSize: 12,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  settingInfo: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  settingSubtitle: {
    fontSize: 14,
  },
  settingRight: {
    marginLeft: 12,
  },
  dangerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
});

export default SettingsScreen;