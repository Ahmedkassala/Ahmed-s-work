export interface User {
  id: string;
  device_id: string;
  timezone: string;
  language: string;
  theme: string;
  premium: boolean;
  created_at: string;
  last_active: string;
}

export interface Habit {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  icon: string;
  color: string;
  reminder_time?: string;
  reminder_enabled: boolean;
  target_frequency: number;
  created_at: string;
  is_active: boolean;
}

export interface Progress {
  id: string;
  user_id: string;
  habit_id: string;
  date: string;
  completed: boolean;
  completion_count: number;
  created_at: string;
  updated_at: string;
}

export interface Statistics {
  total_habits: number;
  completion_rate: number;
  longest_streak: number;
  current_streak: number;
  weekly_completion: number;
}

export interface MotivationalMessage {
  message: string;
  generated_at: string;
}

export interface HabitFormData {
  title: string;
  description: string;
  icon: string;
  color: string;
  reminder_time?: string;
  reminder_enabled: boolean;
  target_frequency: number;
}