import React, { createContext, useContext, useReducer, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Habit, Progress, User } from '../types';
import * as api from '../services/api';

interface AppState {
  user: User | null;
  habits: Habit[];
  progress: Progress[];
  loading: boolean;
  error: string | null;
}

type AppAction = 
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_USER'; payload: User | null }
  | { type: 'SET_HABITS'; payload: Habit[] }
  | { type: 'ADD_HABIT'; payload: Habit }
  | { type: 'UPDATE_HABIT'; payload: Habit }
  | { type: 'DELETE_HABIT'; payload: string }
  | { type: 'SET_PROGRESS'; payload: Progress[] }
  | { type: 'UPDATE_PROGRESS'; payload: Progress };

const initialState: AppState = {
  user: null,
  habits: [],
  progress: [],
  loading: false,
  error: null,
};

const AppContext = createContext<{
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
  actions: {
    initializeUser: () => Promise<void>;
    createHabit: (habit: Partial<Habit>) => Promise<void>;
    updateHabit: (habitId: string, updates: Partial<Habit>) => Promise<void>;
    deleteHabit: (habitId: string) => Promise<void>;
    updateProgress: (habitId: string, date: string, completed: boolean) => Promise<void>;
    loadProgress: (startDate?: string, endDate?: string) => Promise<void>;
    refreshData: () => Promise<void>;
  };
}>({
  state: initialState,
  dispatch: () => {},
  actions: {
    initializeUser: async () => {},
    createHabit: async () => {},
    updateHabit: async () => {},
    deleteHabit: async () => {},
    updateProgress: async () => {},
    loadProgress: async () => {},
    refreshData: async () => {},
  },
});

const appReducer = (state: AppState, action: AppAction): AppState => {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    case 'SET_USER':
      return { ...state, user: action.payload };
    case 'SET_HABITS':
      return { ...state, habits: action.payload };
    case 'ADD_HABIT':
      return { ...state, habits: [...state.habits, action.payload] };
    case 'UPDATE_HABIT':
      return {
        ...state,
        habits: state.habits.map(h => h.id === action.payload.id ? action.payload : h)
      };
    case 'DELETE_HABIT':
      return {
        ...state,
        habits: state.habits.filter(h => h.id !== action.payload)
      };
    case 'SET_PROGRESS':
      return { ...state, progress: action.payload };
    case 'UPDATE_PROGRESS':
      return {
        ...state,
        progress: state.progress.some(p => p.id === action.payload.id)
          ? state.progress.map(p => p.id === action.payload.id ? action.payload : p)
          : [...state.progress, action.payload]
      };
    default:
      return state;
  }
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(appReducer, initialState);

  const generateDeviceId = async (): Promise<string> => {
    let deviceId = await AsyncStorage.getItem('deviceId');
    if (!deviceId) {
      deviceId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      await AsyncStorage.setItem('deviceId', deviceId);
    }
    return deviceId;
  };

  const initializeUser = async () => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      const deviceId = await generateDeviceId();
      
      let user = await api.getUser(deviceId);
      if (!user) {
        user = await api.createUser({ device_id: deviceId });
      }
      
      dispatch({ type: 'SET_USER', payload: user });
      
      // Load user's habits
      const habits = await api.getUserHabits(user.id);
      dispatch({ type: 'SET_HABITS', payload: habits });
      
    } catch (error) {
      console.error('Error initializing user:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to initialize user' });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  };

  const createHabit = async (habitData: Partial<Habit>) => {
    if (!state.user) return;
    
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      const habit = await api.createHabit({
        ...habitData,
        user_id: state.user.id,
      });
      dispatch({ type: 'ADD_HABIT', payload: habit });
    } catch (error) {
      console.error('Error creating habit:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to create habit' });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  };

  const updateHabit = async (habitId: string, updates: Partial<Habit>) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      const habit = await api.updateHabit(habitId, updates);
      dispatch({ type: 'UPDATE_HABIT', payload: habit });
    } catch (error) {
      console.error('Error updating habit:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to update habit' });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  };

  const deleteHabit = async (habitId: string) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      await api.deleteHabit(habitId);
      dispatch({ type: 'DELETE_HABIT', payload: habitId });
    } catch (error) {
      console.error('Error deleting habit:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to delete habit' });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  };

  const updateProgress = async (habitId: string, date: string, completed: boolean) => {
    if (!state.user) return;
    
    try {
      const progress = await api.createOrUpdateProgress({
        user_id: state.user.id,
        habit_id: habitId,
        date: new Date(date),
        completed,
        completion_count: completed ? 1 : 0,
      });
      dispatch({ type: 'UPDATE_PROGRESS', payload: progress });
    } catch (error) {
      console.error('Error updating progress:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to update progress' });
    }
  };

  const loadProgress = async (startDate?: string, endDate?: string) => {
    if (!state.user) return;
    
    try {
      const progress = await api.getUserProgress(state.user.id, startDate, endDate);
      dispatch({ type: 'SET_PROGRESS', payload: progress });
    } catch (error) {
      console.error('Error loading progress:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to load progress' });
    }
  };

  const refreshData = async () => {
    if (!state.user) return;
    
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      
      // Reload habits
      const habits = await api.getUserHabits(state.user.id);
      dispatch({ type: 'SET_HABITS', payload: habits });
      
      // Reload recent progress
      const endDate = new Date().toISOString().split('T')[0];
      const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const progress = await api.getUserProgress(state.user.id, startDate, endDate);
      dispatch({ type: 'SET_PROGRESS', payload: progress });
      
    } catch (error) {
      console.error('Error refreshing data:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to refresh data' });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  };

  const actions = {
    initializeUser,
    createHabit,
    updateHabit,
    deleteHabit,
    updateProgress,
    loadProgress,
    refreshData,
  };

  useEffect(() => {
    initializeUser();
  }, []);

  return (
    <AppContext.Provider value={{ state, dispatch, actions }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
};