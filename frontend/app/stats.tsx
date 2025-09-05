import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LineChart, BarChart, PieChart } from 'react-native-gifted-charts';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../src/context/AppContext';
import { useTheme } from '../src/context/ThemeContext';
import { getUserStatistics } from '../src/services/api';
import { Statistics } from '../src/types';
import { format, subDays, startOfWeek, endOfWeek } from 'date-fns';

const { width: screenWidth } = Dimensions.get('window');
const chartWidth = screenWidth - 40;

const StatsScreen: React.FC = () => {
  const { state } = useApp();
  const { theme } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [statistics, setStatistics] = useState<Statistics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStatistics();
  }, [state.user]);

  const loadStatistics = async () => {
    if (!state.user) return;
    
    try {
      setLoading(true);
      const stats = await getUserStatistics(state.user.id);
      setStatistics(stats);
    } catch (error) {
      console.error('Error loading statistics:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadStatistics();
    setRefreshing(false);
  };

  const getWeeklyProgressData = () => {
    const weekData = [];
    const today = new Date();
    
    for (let i = 6; i >= 0; i--) {
      const date = subDays(today, i);
      const dateStr = format(date, 'yyyy-MM-dd');
      
      const dayProgress = state.progress.filter(p => p.date === dateStr && p.completed);
      const completionRate = state.habits.length > 0 ? (dayProgress.length / state.habits.length) * 100 : 0;
      
      weekData.push({
        value: completionRate,
        label: format(date, 'EEE'),
        dataPointText: `${Math.round(completionRate)}%`,
      });
    }
    
    return weekData;
  };

  const getHabitsCompletionData = () => {
    return state.habits.map(habit => {
      const recentProgress = state.progress.filter(
        p => p.habit_id === habit.id && p.completed
      ).length;
      
      return {
        value: recentProgress,
        color: habit.color,
        text: habit.title.substring(0, 10) + (habit.title.length > 10 ? '...' : ''),
      };
    });
  };

  const renderStatCard = (title: string, value: string | number, subtitle: string, icon: string, color: string) => (
    <View style={[styles.statCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <View style={[styles.statIcon, { backgroundColor: color }]}>
        <Ionicons name={icon as any} size={24} color="#FFFFFF" />
      </View>
      <View style={styles.statContent}>
        <Text style={[styles.statValue, { color: theme.colors.text }]}>{value}</Text>
        <Text style={[styles.statTitle, { color: theme.colors.text }]}>{title}</Text>
        <Text style={[styles.statSubtitle, { color: theme.colors.textSecondary }]}>{subtitle}</Text>
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={styles.loadingContainer}>
          <Text style={[styles.loadingText, { color: theme.colors.text }]}>Loading statistics...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const weeklyData = getWeeklyProgressData();
  const habitsData = getHabitsCompletionData();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Statistics</Text>
      </View>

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
        {/* Overview Cards */}
        {statistics && (
          <View style={styles.statsGrid}>
            {renderStatCard(
              'Total Habits',
              statistics.total_habits,
              'Active habits',
              'checkmark-circle',
              theme.colors.primary
            )}
            {renderStatCard(
              'Completion Rate',
              `${statistics.completion_rate}%`,
              'Last 30 days',
              'trending-up',
              theme.colors.success
            )}
            {renderStatCard(
              'Current Streak',
              statistics.current_streak,
              'Days in a row',
              'flame',
              theme.colors.warning
            )}
            {renderStatCard(
              'Longest Streak',
              statistics.longest_streak,
              'Best streak',
              'trophy',
              theme.colors.secondary
            )}
          </View>
        )}

        {/* Weekly Progress Chart */}
        {weeklyData.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Weekly Progress
            </Text>
            <View style={[styles.chartContainer, { backgroundColor: theme.colors.surface }]}>
              <BarChart
                data={weeklyData}
                width={chartWidth - 40}
                height={200}
                barWidth={32}
                spacing={24}
                roundedTop
                roundedBottom
                showGradient
                yAxisThickness={0}
                xAxisThickness={1}
                xAxisColor={theme.colors.border}
                showYAxisIndices={false}
                showValuesAsDataPointsText
                dataPointsColor={theme.colors.primary}
                frontColor={theme.colors.primary}
                gradientColor={theme.colors.primary}
                maxValue={100}
                noOfSections={4}
                yAxisLabelTexts={['0%', '25%', '50%', '75%', '100%']}
                labelTextStyle={{ color: theme.colors.textSecondary, fontSize: 12 }}
                rulesColor={theme.colors.border}
                rulesType="solid"
              />
            </View>
          </View>
        )}

        {/* Habits Breakdown */}
        {habitsData.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
              Habits Breakdown
            </Text>
            <View style={[styles.chartContainer, { backgroundColor: theme.colors.surface }]}>
              <View style={styles.pieChartContainer}>
                <PieChart
                  data={habitsData}
                  radius={80}
                  showText
                  textSize={12}
                  textColor={theme.colors.text}
                  showTextBackground
                  textBackgroundColor={theme.colors.surface}
                  strokeColor={theme.colors.surface}
                  strokeWidth={2}
                />
              </View>
              <View style={styles.legend}>
                {habitsData.map((item, index) => (
                  <View key={index} style={styles.legendItem}>
                    <View style={[styles.legendColor, { backgroundColor: item.color }]} />
                    <Text style={[styles.legendText, { color: theme.colors.text }]}>
                      {item.text} ({item.value})
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* Habit Performance */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            Habit Performance
          </Text>
          {state.habits.length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <Ionicons name="stats-chart-outline" size={48} color={theme.colors.textSecondary} />
              <Text style={[styles.emptyStateText, { color: theme.colors.textSecondary }]}>
                No habits to analyze yet. Create some habits to see your performance!
              </Text>
            </View>
          ) : (
            <View style={styles.performanceList}>
              {state.habits.map(habit => {
                const recentProgress = state.progress.filter(
                  p => p.habit_id === habit.id && p.completed
                ).length;
                const totalDays = 30; // Last 30 days
                const completion = (recentProgress / totalDays) * 100;

                return (
                  <View 
                    key={habit.id}
                    style={[styles.performanceItem, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                  >
                    <View style={styles.performanceLeft}>
                      <View style={[styles.iconContainer, { backgroundColor: habit.color }]}>
                        <Ionicons name={habit.icon as any} size={20} color="#FFFFFF" />
                      </View>
                      <View style={styles.performanceInfo}>
                        <Text style={[styles.performanceTitle, { color: theme.colors.text }]}>
                          {habit.title}
                        </Text>
                        <Text style={[styles.performanceSubtitle, { color: theme.colors.textSecondary }]}>
                          {recentProgress} completions in 30 days
                        </Text>
                      </View>
                    </View>
                    <View style={styles.performanceRight}>
                      <Text style={[
                        styles.performancePercentage, 
                        { 
                          color: completion >= 80 ? theme.colors.success : 
                                completion >= 60 ? theme.colors.warning : 
                                theme.colors.error 
                        }
                      ]}>
                        {Math.round(completion)}%
                      </Text>
                      <View style={[styles.progressBar, { backgroundColor: theme.colors.border }]}>
                        <View 
                          style={[
                            styles.progressFill, 
                            { 
                              backgroundColor: habit.color,
                              width: `${Math.min(completion, 100)}%`
                            }
                          ]} 
                        />
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 20,
    gap: 12,
  },
  statCard: {
    width: (screenWidth - 52) / 2,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  statContent: {
    flex: 1,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  statTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  statSubtitle: {
    fontSize: 10,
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
  chartContainer: {
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  pieChartContainer: {
    marginBottom: 20,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  legendColor: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 6,
  },
  legendText: {
    fontSize: 12,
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
  performanceList: {
    gap: 12,
  },
  performanceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  performanceLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  performanceInfo: {
    flex: 1,
  },
  performanceTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  performanceSubtitle: {
    fontSize: 12,
  },
  performanceRight: {
    alignItems: 'flex-end',
    minWidth: 60,
  },
  performancePercentage: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  progressBar: {
    width: 60,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});

export default StatsScreen;