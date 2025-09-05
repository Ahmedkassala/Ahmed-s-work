import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, DateData } from 'react-native-calendars';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../src/context/AppContext';
import { useTheme } from '../src/context/ThemeContext';
import { format, startOfMonth, endOfMonth, addMonths, subMonths } from 'date-fns';

const CalendarScreen: React.FC = () => {
  const { state, actions } = useApp();
  const { theme } = useTheme();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  useEffect(() => {
    loadMonthProgress();
  }, [currentMonth, state.user]);

  const loadMonthProgress = async () => {
    if (!state.user) return;
    
    const startDate = format(startOfMonth(currentMonth), 'yyyy-MM-dd');
    const endDate = format(endOfMonth(currentMonth), 'yyyy-MM-dd');
    
    await actions.loadProgress(startDate, endDate);
  };

  const getMarkedDates = () => {
    const marked: any = {};
    
    // Mark dates with progress
    state.progress.forEach(progress => {
      const dateStr = progress.date;
      if (!marked[dateStr]) {
        marked[dateStr] = { dots: [] };
      }
      
      // Find the habit for this progress
      const habit = state.habits.find(h => h.id === progress.habit_id);
      if (habit && progress.completed) {
        marked[dateStr].dots.push({
          color: habit.color,
          selectedDotColor: habit.color,
        });
      }
    });

    // Mark selected date
    if (marked[selectedDate]) {
      marked[selectedDate].selected = true;
      marked[selectedDate].selectedColor = theme.colors.primary;
    } else {
      marked[selectedDate] = {
        selected: true,
        selectedColor: theme.colors.primary,
        dots: [],
      };
    }

    return marked;
  };

  const getSelectedDateProgress = () => {
    const dateProgress = state.progress.filter(p => p.date === selectedDate);
    return state.habits.map(habit => {
      const progress = dateProgress.find(p => p.habit_id === habit.id);
      return {
        habit,
        completed: progress?.completed || false,
        progress,
      };
    });
  };

  const calculateStreaks = () => {
    // Simple streak calculation for display
    const streaks: { [key: string]: number } = {};
    
    state.habits.forEach(habit => {
      const habitProgress = state.progress
        .filter(p => p.habit_id === habit.id && p.completed)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      
      // Calculate current streak
      let streak = 0;
      const today = new Date();
      
      for (let i = 0; i < 30; i++) {
        const checkDate = new Date(today);
        checkDate.setDate(today.getDate() - i);
        const dateStr = checkDate.toISOString().split('T')[0];
        
        const hasProgress = habitProgress.some(p => p.date === dateStr);
        if (hasProgress) {
          streak++;
        } else if (i > 0) {
          break; // Break streak if we find a missing day (but not today)
        }
      }
      
      streaks[habit.id] = streak;
    });
    
    return streaks;
  };

  const selectedDateProgress = getSelectedDateProgress();
  const streaks = calculateStreaks();

  const calendarTheme = {
    backgroundColor: theme.colors.background,
    calendarBackground: theme.colors.surface,
    textSectionTitleColor: theme.colors.textSecondary,
    selectedDayBackgroundColor: theme.colors.primary,
    selectedDayTextColor: '#ffffff',
    todayTextColor: theme.colors.primary,
    dayTextColor: theme.colors.text,
    textDisabledColor: theme.colors.textSecondary,
    dotColor: theme.colors.primary,
    selectedDotColor: '#ffffff',
    arrowColor: theme.colors.primary,
    monthTextColor: theme.colors.text,
    indicatorColor: theme.colors.primary,
    textDayFontWeight: '300',
    textMonthFontWeight: 'bold',
    textDayHeaderFontWeight: '600',
    textDayFontSize: 16,
    textMonthFontSize: 16,
    textDayHeaderFontSize: 13,
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Calendar</Text>
      </View>

      <ScrollView style={styles.scrollView}>
        {/* Calendar */}
        <View style={[styles.calendarContainer, { backgroundColor: theme.colors.surface }]}>
          <Calendar
            current={format(currentMonth, 'yyyy-MM-dd')}
            onDayPress={(day: DateData) => setSelectedDate(day.dateString)}
            onMonthChange={(month) => setCurrentMonth(new Date(month.dateString))}
            markingType="multi-dot"
            markedDates={getMarkedDates()}
            theme={calendarTheme}
            hideExtraDays={true}
          />
        </View>

        {/* Selected Date Details */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            {format(new Date(selectedDate), 'EEEE, MMMM d, yyyy')}
          </Text>
          
          {selectedDateProgress.length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <Ionicons name="calendar-outline" size={48} color={theme.colors.textSecondary} />
              <Text style={[styles.emptyStateText, { color: theme.colors.textSecondary }]}>
                No habits to track on this date
              </Text>
            </View>
          ) : (
            <View style={styles.progressList}>
              {selectedDateProgress.map(({ habit, completed }) => (
                <View 
                  key={habit.id} 
                  style={[
                    styles.progressItem, 
                    { 
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                      opacity: completed ? 1 : 0.6,
                    }
                  ]}
                >
                  <View style={styles.progressLeft}>
                    <View style={[styles.iconContainer, { backgroundColor: habit.color }]}>
                      <Ionicons name={habit.icon as any} size={20} color="#FFFFFF" />
                    </View>
                    <View style={styles.progressInfo}>
                      <Text style={[styles.progressTitle, { color: theme.colors.text }]}>
                        {habit.title}
                      </Text>
                      <View style={styles.streakInfo}>
                        <Ionicons 
                          name="flame" 
                          size={14} 
                          color={streaks[habit.id] > 0 ? theme.colors.warning : theme.colors.textSecondary} 
                        />
                        <Text style={[styles.streakText, { color: theme.colors.textSecondary }]}>
                          {streaks[habit.id]} day streak
                        </Text>
                      </View>
                    </View>
                  </View>
                  <Ionicons
                    name={completed ? 'checkmark-circle' : 'ellipse-outline'}
                    size={28}
                    color={completed ? theme.colors.success : theme.colors.border}
                  />
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Monthly Overview */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>
            {format(currentMonth, 'MMMM yyyy')} Overview
          </Text>
          
          <View style={styles.overviewContainer}>
            {state.habits.map(habit => {
              const monthProgress = state.progress.filter(
                p => p.habit_id === habit.id && 
                p.date.startsWith(format(currentMonth, 'yyyy-MM')) &&
                p.completed
              );
              const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
              const completionRate = (monthProgress.length / daysInMonth) * 100;

              return (
                <View 
                  key={habit.id}
                  style={[styles.overviewItem, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                >
                  <View style={styles.overviewLeft}>
                    <View style={[styles.smallIconContainer, { backgroundColor: habit.color }]}>
                      <Ionicons name={habit.icon as any} size={16} color="#FFFFFF" />
                    </View>
                    <Text style={[styles.overviewTitle, { color: theme.colors.text }]}>
                      {habit.title}
                    </Text>
                  </View>
                  <View style={styles.overviewRight}>
                    <Text style={[styles.overviewPercentage, { color: theme.colors.primary }]}>
                      {Math.round(completionRate)}%
                    </Text>
                    <Text style={[styles.overviewDays, { color: theme.colors.textSecondary }]}>
                      {monthProgress.length}/{daysInMonth}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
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
  calendarContainer: {
    margin: 20,
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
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
  progressList: {
    gap: 12,
  },
  progressItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  progressLeft: {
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
  progressInfo: {
    flex: 1,
  },
  progressTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  streakInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  streakText: {
    fontSize: 12,
  },
  overviewContainer: {
    gap: 8,
  },
  overviewItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'space-between',
  },
  overviewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  smallIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  overviewTitle: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  overviewRight: {
    alignItems: 'flex-end',
  },
  overviewPercentage: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  overviewDays: {
    fontSize: 12,
  },
});

export default CalendarScreen;