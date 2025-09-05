import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../src/context/AppContext';
import { useTheme } from '../src/context/ThemeContext';
import { getMotivationalMessage } from '../src/services/api';
import { MotivationalMessage } from '../src/types';

const HomeScreen: React.FC = () => {
  const { state, actions } = useApp();
  const { theme } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [motivationalMessage, setMotivationalMessage] = useState<MotivationalMessage | null>(null);

  const today = new Date().toISOString().split('T')[0];
  
  // Get today's progress for each habit
  const todayProgress = state.habits.map(habit => {
    const progress = state.progress.find(p => p.habit_id === habit.id && p.date === today);
    return {
      habit,
      completed: progress?.completed || false,
      progress: progress,
    };
  });

  const completedCount = todayProgress.filter(item => item.completed).length;
  const totalCount = todayProgress.length;
  const completionPercentage = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  useEffect(() => {
    loadMotivationalMessage();
  }, [state.user]);

  const loadMotivationalMessage = async () => {
    if (!state.user) return;
    
    try {
      const message = await getMotivationalMessage(state.user.id);
      setMotivationalMessage(message);
    } catch (error) {
      console.error('Error loading motivational message:', error);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await actions.refreshData();
      await loadMotivationalMessage();
    } catch (error) {
      console.error('Error refreshing data:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const toggleHabitCompletion = async (habitId: string, currentCompleted: boolean) => {
    try {
      await actions.updateProgress(habitId, today, !currentCompleted);
    } catch (error) {
      Alert.alert('Error', 'Failed to update habit progress');
    }
  };

  const renderHabitItem = (item: typeof todayProgress[0]) => (
    <TouchableOpacity
      key={item.habit.id}
      style={[styles.habitItem, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
      onPress={() => toggleHabitCompletion(item.habit.id, item.completed)}
    >
      <View style={styles.habitLeft}>
        <View style={[styles.iconContainer, { backgroundColor: item.habit.color }]}>
          <Ionicons 
            name={item.habit.icon as any} 
            size={24} 
            color="#FFFFFF" 
          />
        </View>
        <View style={styles.habitInfo}>
          <Text style={[styles.habitTitle, { color: theme.colors.text }]}>
            {item.habit.title}
          </Text>
          {item.habit.description && (
            <Text style={[styles.habitDescription, { color: theme.colors.textSecondary }]}>
              {item.habit.description}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.habitRight}>
        <Ionicons
          name={item.completed ? 'checkmark-circle' : 'ellipse-outline'}
          size={32}
          color={item.completed ? theme.colors.success : theme.colors.border}
        />
      </View>
    </TouchableOpacity>
  );

  const renderProgressCircle = () => (
    <View style={styles.progressContainer}>
      <View style={[styles.progressCircle, { borderColor: theme.colors.border }]}>
        <View style={[
          styles.progressFill,
          { 
            backgroundColor: theme.colors.primary,
            transform: [{ rotate: `${(completionPercentage / 100) * 360}deg` }]
          }
        ]} />
        <View style={[styles.progressInner, { backgroundColor: theme.colors.surface }]}>
          <Text style={[styles.progressText, { color: theme.colors.text }]}>
            {Math.round(completionPercentage)}%
          </Text>
        </View>
      </View>
      <Text style={[styles.progressLabel, { color: theme.colors.textSecondary }]}>
        {completedCount} of {totalCount} completed
      </Text>
    </View>
  );

  if (state.loading && !refreshing) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.loadingContainer}>
          <Text style={[styles.loadingText, { color: theme.colors.text }]}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.greeting, { color: theme.colors.text }]}>
            Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 18 ? 'Afternoon' : 'Evening'}!
          </Text>
          <Text style={[styles.date, { color: theme.colors.textSecondary }]}>
            {new Date().toLocaleDateString('en-US', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}
          </Text>
        </View>

        {/* Progress Overview */}
        {totalCount > 0 && renderProgressCircle()}

        {/* Motivational Message */}
        {motivationalMessage && (
          <View style={[styles.motivationCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Ionicons name="heart" size={24} color={theme.colors.primary} />
            <Text style={[styles.motivationText, { color: theme.colors.text }]}>
              {motivationalMessage.message}
            </Text>
          </View>
        )}

        {/* Today's Habits */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Today's Habits
          </Text>
          {totalCount === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <Ionicons name="add-circle-outline" size={48} color={theme.colors.textSecondary} />
              <Text style={[styles.emptyStateText, { color: theme.colors.textSecondary }]}>
                No habits yet. Add your first habit in the Habits tab!
              </Text>
            </View>
          ) : (
            <View style={styles.habitsList}>
              {todayProgress.map(renderHabitItem)}
            </View>
          )}
        </View>

        {/* Quick Stats */}
        {totalCount > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Quick Stats
            </Text>
            <View style={styles.statsContainer}>
              <View style={[styles.statCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <Text style={[styles.statNumber, { color: theme.colors.primary }]}>
                  {completedCount}
                </Text>
                <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
                  Completed Today
                </Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <Text style={[styles.statNumber, { color: theme.colors.success }]}>
                  {totalCount}
                </Text>
                <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
                  Active Habits
                </Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
  },
  header: {
    padding: 20,
    paddingBottom: 10,
  },
  greeting: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  date: {
    fontSize: 16,
  },
  progressContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  progressCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 8,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  progressFill: {
    position: 'absolute',
    width: '50%',
    height: '100%',
    right: '50%',
    transformOrigin: 'right center',
  },
  progressInner: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  progressText: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  progressLabel: {
    marginTop: 8,
    fontSize: 14,
  },
  motivationCard: {
    margin: 20,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  motivationText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    lineHeight: 22,
  },
  section: {
    padding: 20,
    paddingTop: 10,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  habitsList: {
    gap: 12,
  },
  habitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  habitLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  habitInfo: {
    flex: 1,
  },
  habitTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  habitDescription: {
    fontSize: 14,
  },
  habitRight: {
    marginLeft: 12,
  },
  emptyState: {
    padding: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    borderStyle: 'dashed',
  },
  emptyStateText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 22,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    textAlign: 'center',
  },
});

export default HomeScreen;