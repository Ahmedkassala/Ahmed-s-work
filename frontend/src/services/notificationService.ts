import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as api from './api';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export interface NotificationSettings {
  enabled: boolean;
  habitReminders: boolean;
  motivationalMessages: boolean;
  weeklyReports: boolean;
}

class NotificationService {
  private expoPushToken: string | null = null;
  private settings: NotificationSettings = {
    enabled: true,
    habitReminders: true,
    motivationalMessages: true,
    weeklyReports: true,
  };

  async initialize(userId: string): Promise<boolean> {
    try {
      // Load saved settings
      await this.loadSettings();

      if (!this.settings.enabled) {
        console.log('Notifications disabled by user');
        return false;
      }

      // Request permissions
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        Alert.alert(
          'Push Notifications',
          'Enable notifications to receive habit reminders and updates!',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Settings', onPress: () => this.openAppSettings() }
          ]
        );
        return false;
      }

      // Get push token for physical devices
      if (Device.isDevice) {
        const token = await this.registerForPushNotificationsAsync();
        if (token) {
          this.expoPushToken = token;
          // Send token to backend
          await api.updatePushToken(userId, token);
          console.log('Push token registered:', token);
          return true;
        }
      } else {
        console.log('Push notifications require a physical device');
        return false;
      }

      return false;
    } catch (error) {
      console.error('Error initializing notifications:', error);
      return false;
    }
  }

  private async registerForPushNotificationsAsync(): Promise<string | null> {
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('habit-reminders', {
          name: 'Habit Reminders',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#007AFF',
        });

        await Notifications.setNotificationChannelAsync('motivational', {
          name: 'Motivational Messages',
          importance: Notifications.AndroidImportance.DEFAULT,
          sound: 'default',
        });
      }

      const { data: token } = await Notifications.getExpoPushTokenAsync({
        projectId: Constants.expoConfig?.extra?.eas?.projectId,
      });

      return token;
    } catch (error) {
      console.error('Error registering for push notifications:', error);
      return null;
    }
  }

  async scheduleHabitReminder(habitId: string, habitTitle: string, time: string): Promise<void> {
    try {
      if (!this.settings.habitReminders) return;

      // Cancel existing notification for this habit
      await this.cancelHabitReminder(habitId);

      // Parse time (HH:MM format)
      const [hours, minutes] = time.split(':').map(Number);
      
      const identifier = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Habit Reminder 📅',
          body: `Time for your habit: ${habitTitle}`,
          data: { 
            type: 'habit_reminder', 
            habitId,
            habitTitle 
          },
          categoryIdentifier: 'habit-reminder',
          sound: 'default',
        },
        trigger: {
          hour: hours,
          minute: minutes,
          repeats: true,
        },
      });

      // Store notification identifier
      await AsyncStorage.setItem(`notification_${habitId}`, identifier);
      console.log('Scheduled habit reminder:', habitTitle, 'at', time);
    } catch (error) {
      console.error('Error scheduling habit reminder:', error);
    }
  }

  async cancelHabitReminder(habitId: string): Promise<void> {
    try {
      const identifier = await AsyncStorage.getItem(`notification_${habitId}`);
      if (identifier) {
        await Notifications.cancelScheduledNotificationAsync(identifier);
        await AsyncStorage.removeItem(`notification_${habitId}`);
        console.log('Cancelled habit reminder for habit:', habitId);
      }
    } catch (error) {
      console.error('Error cancelling habit reminder:', error);
    }
  }

  async scheduleMotivationalMessage(userId: string): Promise<void> {
    try {
      if (!this.settings.motivationalMessages) return;

      // Schedule daily motivational message at 8 AM
      const identifier = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Daily Motivation 🌟',
          body: 'Start your day with positive energy! Check your progress.',
          data: { 
            type: 'motivational',
            userId 
          },
          sound: 'default',
        },
        trigger: {
          hour: 8,
          minute: 0,
          repeats: true,
        },
      });

      await AsyncStorage.setItem('motivational_notification', identifier);
      console.log('Scheduled daily motivational message');
    } catch (error) {
      console.error('Error scheduling motivational message:', error);
    }
  }

  async scheduleWeeklyReport(userId: string): Promise<void> {
    try {
      if (!this.settings.weeklyReports) return;

      // Schedule weekly report on Sunday at 6 PM
      const identifier = await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Weekly Progress Report 📊',
          body: 'See how you did this week and set goals for next week!',
          data: { 
            type: 'weekly_report',
            userId 
          },
          sound: 'default',
        },
        trigger: {
          weekday: 1, // Sunday
          hour: 18,
          minute: 0,
          repeats: true,
        },
      });

      await AsyncStorage.setItem('weekly_report_notification', identifier);
      console.log('Scheduled weekly report');
    } catch (error) {
      console.error('Error scheduling weekly report:', error);
    }
  }

  async updateSettings(newSettings: Partial<NotificationSettings>): Promise<void> {
    try {
      this.settings = { ...this.settings, ...newSettings };
      await AsyncStorage.setItem('notification_settings', JSON.stringify(this.settings));
      console.log('Updated notification settings:', this.settings);
    } catch (error) {
      console.error('Error updating notification settings:', error);
    }
  }

  private async loadSettings(): Promise<void> {
    try {
      const settingsStr = await AsyncStorage.getItem('notification_settings');
      if (settingsStr) {
        this.settings = JSON.parse(settingsStr);
      }
    } catch (error) {
      console.error('Error loading notification settings:', error);
    }
  }

  getSettings(): NotificationSettings {
    return { ...this.settings };
  }

  getPushToken(): string | null {
    return this.expoPushToken;
  }

  private openAppSettings(): void {
    if (Platform.OS === 'ios') {
      Notifications.openSettingsAsync();
    } else {
      // For Android, we could use expo-intent-launcher or expo-linking
      Alert.alert('Settings', 'Please enable notifications in your device settings');
    }
  }

  // Listen for notification responses
  addNotificationResponseListener(callback: (response: Notifications.NotificationResponse) => void): void {
    Notifications.addNotificationResponseReceivedListener(callback);
  }

  // Listen for notifications received while app is foregrounded
  addNotificationReceivedListener(callback: (notification: Notifications.Notification) => void): void {
    Notifications.addNotificationReceivedListener(callback);
  }

  async clearAllNotifications(): Promise<void> {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      console.log('Cleared all scheduled notifications');
    } catch (error) {
      console.error('Error clearing notifications:', error);
    }
  }
}

export const notificationService = new NotificationService();
export default notificationService;