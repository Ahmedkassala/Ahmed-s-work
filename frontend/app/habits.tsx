import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../src/context/AppContext';
import { useTheme } from '../src/context/ThemeContext';
import { HabitFormData } from '../src/types';

const HABIT_ICONS = [
  'checkmark-circle', 'fitness', 'water', 'book', 'musical-notes', 'restaurant',
  'bed', 'time', 'walk', 'heart', 'flower', 'sunny', 'moon', 'star',
  'trophy', 'medal', 'flame', 'leaf', 'bicycle', 'barbell'
];

const HABIT_COLORS = [
  '#007AFF', '#5856D6', '#AF52DE', '#FF2D92', '#FF3B30', '#FF9500',
  '#FFCC02', '#32D74B', '#30D158', '#00C7BE', '#5AC8FA', '#007AFF'
];

const HabitsScreen: React.FC = () => {
  const { state, actions } = useApp();
  const { theme } = useTheme();
  const [modalVisible, setModalVisible] = useState(false);
  const [editingHabit, setEditingHabit] = useState<string | null>(null);
  const [formData, setFormData] = useState<HabitFormData>({
    title: '',
    description: '',
    icon: 'checkmark-circle',
    color: '#007AFF',
    reminder_time: '',
    reminder_enabled: false,
    target_frequency: 1,
  });

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      icon: 'checkmark-circle',
      color: '#007AFF',
      reminder_time: '',
      reminder_enabled: false,
      target_frequency: 1,
    });
    setEditingHabit(null);
  };

  const openCreateModal = () => {
    resetForm();
    setModalVisible(true);
  };

  const openEditModal = (habitId: string) => {
    const habit = state.habits.find(h => h.id === habitId);
    if (habit) {
      setFormData({
        title: habit.title,
        description: habit.description || '',
        icon: habit.icon,
        color: habit.color,
        reminder_time: habit.reminder_time || '',
        reminder_enabled: habit.reminder_enabled,
        target_frequency: habit.target_frequency,
      });
      setEditingHabit(habitId);
      setModalVisible(true);
    }
  };

  const handleSave = async () => {
    if (!formData.title.trim()) {
      Alert.alert('Error', 'Please enter a habit title');
      return;
    }

    try {
      if (editingHabit) {
        await actions.updateHabit(editingHabit, formData);
      } else {
        await actions.createHabit(formData);
      }
      setModalVisible(false);
      resetForm();
    } catch (error) {
      Alert.alert('Error', 'Failed to save habit');
    }
  };

  const handleDelete = (habitId: string) => {
    const habit = state.habits.find(h => h.id === habitId);
    Alert.alert(
      'Delete Habit',
      `Are you sure you want to delete "${habit?.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => actions.deleteHabit(habitId),
        },
      ]
    );
  };

  const renderHabitItem = (habit: typeof state.habits[0]) => (
    <View key={habit.id} style={[styles.habitItem, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <View style={styles.habitLeft}>
        <View style={[styles.iconContainer, { backgroundColor: habit.color }]}>
          <Ionicons name={habit.icon as any} size={24} color="#FFFFFF" />
        </View>
        <View style={styles.habitInfo}>
          <Text style={[styles.habitTitle, { color: theme.colors.text }]}>
            {habit.title}
          </Text>
          {habit.description && (
            <Text style={[styles.habitDescription, { color: theme.colors.textSecondary }]}>
              {habit.description}
            </Text>
          )}
          {habit.reminder_enabled && habit.reminder_time && (
            <View style={styles.reminderInfo}>
              <Ionicons name="time-outline" size={14} color={theme.colors.textSecondary} />
              <Text style={[styles.reminderText, { color: theme.colors.textSecondary }]}>
                Reminder at {habit.reminder_time}
              </Text>
            </View>
          )}
        </View>
      </View>
      <View style={styles.habitActions}>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: theme.colors.primary }]}
          onPress={() => openEditModal(habit.id)}
        >
          <Ionicons name="pencil" size={16} color="#FFFFFF" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: theme.colors.error }]}
          onPress={() => handleDelete(habit.id)}
        >
          <Ionicons name="trash" size={16} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderIconSelector = () => (
    <View style={styles.selectorContainer}>
      <Text style={[styles.selectorTitle, { color: theme.colors.text }]}>Icon</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.iconSelector}>
        {HABIT_ICONS.map((icon) => (
          <TouchableOpacity
            key={icon}
            style={[
              styles.iconOption,
              { 
                backgroundColor: formData.icon === icon ? theme.colors.primary : theme.colors.border,
                borderColor: theme.colors.border,
              }
            ]}
            onPress={() => setFormData({ ...formData, icon })}
          >
            <Ionicons 
              name={icon as any} 
              size={24} 
              color={formData.icon === icon ? '#FFFFFF' : theme.colors.text} 
            />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const renderColorSelector = () => (
    <View style={styles.selectorContainer}>
      <Text style={[styles.selectorTitle, { color: theme.colors.text }]}>Color</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.colorSelector}>
        {HABIT_COLORS.map((color) => (
          <TouchableOpacity
            key={color}
            style={[
              styles.colorOption,
              { 
                backgroundColor: color,
                borderWidth: formData.color === color ? 3 : 1,
                borderColor: formData.color === color ? theme.colors.text : theme.colors.border,
              }
            ]}
            onPress={() => setFormData({ ...formData, color })}
          />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.colors.text }]}>My Habits</Text>
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: theme.colors.primary }]}
          onPress={openCreateModal}
        >
          <Ionicons name="add" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Habits List */}
      <ScrollView style={styles.scrollView}>
        {state.habits.length === 0 ? (
          <View style={[styles.emptyState, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Ionicons name="add-circle-outline" size={64} color={theme.colors.textSecondary} />
            <Text style={[styles.emptyStateTitle, { color: theme.colors.text }]}>
              No Habits Yet
            </Text>
            <Text style={[styles.emptyStateText, { color: theme.colors.textSecondary }]}>
              Create your first habit to start tracking your daily progress!
            </Text>
            <TouchableOpacity
              style={[styles.createFirstButton, { backgroundColor: theme.colors.primary }]}
              onPress={openCreateModal}
            >
              <Text style={styles.createFirstButtonText}>Create Your First Habit</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.habitsList}>
            {state.habits.map(renderHabitItem)}
          </View>
        )}
      </ScrollView>

      {/* Create/Edit Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalVisible(false)}
      >
        <SafeAreaView style={[styles.modalContainer, { backgroundColor: theme.colors.background }]}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={[styles.modalCancel, { color: theme.colors.textSecondary }]}>Cancel</Text>
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
              {editingHabit ? 'Edit Habit' : 'New Habit'}
            </Text>
            <TouchableOpacity onPress={handleSave}>
              <Text style={[styles.modalSave, { color: theme.colors.primary }]}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            {/* Title Input */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: theme.colors.text }]}>Title</Text>
              <TextInput
                style={[styles.textInput, { backgroundColor: theme.colors.surface, color: theme.colors.text, borderColor: theme.colors.border }]}
                value={formData.title}
                onChangeText={(text) => setFormData({ ...formData, title: text })}
                placeholder="Enter habit title"
                placeholderTextColor={theme.colors.textSecondary}
              />
            </View>

            {/* Description Input */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: theme.colors.text }]}>Description (Optional)</Text>
              <TextInput
                style={[styles.textInput, { backgroundColor: theme.colors.surface, color: theme.colors.text, borderColor: theme.colors.border }]}
                value={formData.description}
                onChangeText={(text) => setFormData({ ...formData, description: text })}
                placeholder="Enter description"
                placeholderTextColor={theme.colors.textSecondary}
                multiline
                numberOfLines={3}
              />
            </View>

            {/* Icon Selector */}
            {renderIconSelector()}

            {/* Color Selector */}
            {renderColorSelector()}

            {/* Reminder Settings */}
            <View style={styles.inputGroup}>
              <View style={styles.switchRow}>
                <Text style={[styles.inputLabel, { color: theme.colors.text }]}>Enable Reminders</Text>
                <Switch
                  value={formData.reminder_enabled}
                  onValueChange={(value) => setFormData({ ...formData, reminder_enabled: value })}
                  trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                />
              </View>
              {formData.reminder_enabled && (
                <TextInput
                  style={[styles.textInput, { backgroundColor: theme.colors.surface, color: theme.colors.text, borderColor: theme.colors.border }]}
                  value={formData.reminder_time}
                  onChangeText={(text) => setFormData({ ...formData, reminder_time: text })}
                  placeholder="HH:MM (e.g., 09:00)"
                  placeholderTextColor={theme.colors.textSecondary}
                />
              )}
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingBottom: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  habitsList: {
    padding: 20,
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
    marginBottom: 4,
  },
  reminderInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reminderText: {
    fontSize: 12,
  },
  habitActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    margin: 20,
    padding: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    borderStyle: 'dashed',
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  createFirstButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  createFirstButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  modalCancel: {
    fontSize: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalSave: {
    fontSize: 16,
    fontWeight: '600',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  inputGroup: {
    marginBottom: 24,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 44,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  selectorContainer: {
    marginBottom: 24,
  },
  selectorTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  iconSelector: {
    flexDirection: 'row',
  },
  iconOption: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderWidth: 1,
  },
  colorSelector: {
    flexDirection: 'row',
  },
  colorOption: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
});

export default HabitsScreen;