import axios from 'axios';
import Constants from 'expo-constants';
import { Habit, Progress, User, Statistics, MotivationalMessage } from '../types';

const API_BASE_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for logging
api.interceptors.request.use(
  (config) => {
    console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => {
    console.log(`API Response: ${response.status} ${response.config.url}`);
    return response;
  },
  (error) => {
    console.error('API Response Error:', error.response?.status, error.response?.data || error.message);
    return Promise.reject(error);
  }
);

// User API calls
export const createUser = async (userData: { device_id: string }): Promise<User> => {
  try {
    const response = await api.post('/users', userData);
    return response.data;
  } catch (error) {
    console.error('Error creating user:', error);
    throw error;
  }
};

export const getUser = async (deviceId: string): Promise<User | null> => {
  try {
    const response = await api.get(`/users/${deviceId}`);
    return response.data;
  } catch (error: any) {
    if (error.response?.status === 404) {
      return null;
    }
    console.error('Error fetching user:', error);
    throw error;
  }
};

export const updateUser = async (deviceId: string, updates: Partial<User>): Promise<User> => {
  try {
    const response = await api.put(`/users/${deviceId}`, updates);
    return response.data;
  } catch (error) {
    console.error('Error updating user:', error);
    throw error;
  }
};

// Push token management
export const updatePushToken = async (userId: string, pushToken: string): Promise<void> => {
  try {
    await api.post('/notifications/register-token', {
      user_id: userId,
      push_token: pushToken,
    });
  } catch (error) {
    console.error('Error updating push token:', error);
    throw error;
  }
};

// Habit API calls
export const createHabit = async (habitData: Partial<Habit>): Promise<Habit> => {
  try {
    const response = await api.post('/habits', habitData);
    return response.data;
  } catch (error) {
    console.error('Error creating habit:', error);
    throw error;
  }
};

export const getUserHabits = async (userId: string, activeOnly: boolean = true): Promise<Habit[]> => {
  try {
    const response = await api.get(`/habits/${userId}?active_only=${activeOnly}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching habits:', error);
    throw error;
  }
};

export const getHabit = async (habitId: string): Promise<Habit> => {
  try {
    const response = await api.get(`/habits/single/${habitId}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching habit:', error);
    throw error;
  }
};

export const updateHabit = async (habitId: string, updates: Partial<Habit>): Promise<Habit> => {
  try {
    const response = await api.put(`/habits/${habitId}`, updates);
    return response.data;
  } catch (error) {
    console.error('Error updating habit:', error);
    throw error;
  }
};

export const deleteHabit = async (habitId: string): Promise<void> => {
  try {
    await api.delete(`/habits/${habitId}`);
  } catch (error) {
    console.error('Error deleting habit:', error);
    throw error;
  }
};

// Progress API calls
export const createOrUpdateProgress = async (progressData: {
  user_id: string;
  habit_id: string;
  date: Date;
  completed: boolean;
  completion_count: number;
}): Promise<Progress> => {
  try {
    const formattedData = {
      ...progressData,
      date: progressData.date.toISOString().split('T')[0],
    };
    const response = await api.post('/progress', formattedData);
    return response.data;
  } catch (error) {
    console.error('Error creating/updating progress:', error);
    throw error;
  }
};

export const getUserProgress = async (
  userId: string,
  startDate?: string,
  endDate?: string
): Promise<Progress[]> => {
  try {
    let url = `/progress/${userId}`;
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    if (params.toString()) url += `?${params.toString()}`;
    
    const response = await api.get(url);
    return response.data;
  } catch (error) {
    console.error('Error fetching user progress:', error);
    throw error;
  }
};

export const getHabitProgress = async (
  userId: string,
  habitId: string,
  startDate?: string,
  endDate?: string
): Promise<Progress[]> => {
  try {
    let url = `/progress/${userId}/${habitId}`;
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    if (params.toString()) url += `?${params.toString()}`;
    
    const response = await api.get(url);
    return response.data;
  } catch (error) {
    console.error('Error fetching habit progress:', error);
    throw error;
  }
};

// Statistics API calls
export const getUserStatistics = async (userId: string): Promise<Statistics> => {
  try {
    const response = await api.get(`/stats/${userId}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching statistics:', error);
    throw error;
  }
};

// Motivational messages
export const getMotivationalMessage = async (userId: string): Promise<MotivationalMessage> => {
  try {
    const response = await api.get(`/motivation/${userId}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching motivational message:', error);
    throw error;
  }
};

// Premium features
export const getPremiumFeatures = async (userId: string): Promise<any> => {
  try {
    const response = await api.get(`/premium/${userId}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching premium features:', error);
    throw error;
  }
};

export const upgradeUserToPremium = async (userId: string, receiptData: string): Promise<void> => {
  try {
    await api.post('/premium/upgrade', {
      user_id: userId,
      receipt_data: receiptData,
    });
  } catch (error) {
    console.error('Error upgrading to premium:', error);
    throw error;
  }
};

export default api;