import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const SERVER_URL_KEY = 'tienlen_server_url';
const TOKEN_KEY = 'tienlen_token';

function getDefaultServerUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const { protocol, hostname, port } = window.location;
    if (port === '8081' || port === '19006') {
      return `${protocol}//${hostname}:3000`;
    }
    return window.location.origin;
  }
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    return `http://${host}:3000`;
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3000';
  }
  return 'http://localhost:3000';
}

let currentBaseUrl = getDefaultServerUrl();

export const api = axios.create({
  baseURL: currentBaseUrl,
  timeout: 10000,
});

export function getServerUrl(): string {
  return currentBaseUrl;
}

export async function loadSavedServerUrl(): Promise<string> {
  const saved = await AsyncStorage.getItem(SERVER_URL_KEY);
  if (saved) {
    currentBaseUrl = saved;
    api.defaults.baseURL = saved;
  }
  return currentBaseUrl;
}

export async function setServerUrl(url: string): Promise<string> {
  const normalized = url.trim().replace(/\/+$/, '');
  currentBaseUrl = normalized || getDefaultServerUrl();
  api.defaults.baseURL = currentBaseUrl;
  if (normalized) {
    await AsyncStorage.setItem(SERVER_URL_KEY, currentBaseUrl);
  } else {
    await AsyncStorage.removeItem(SERVER_URL_KEY);
  }
  return currentBaseUrl;
}

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authAPI = {
  login: (email: string, password: string) =>
    api.post('/api/auth/login', { email, password }).then((r) => r.data),
  register: (username: string, email: string, password: string) =>
    api.post('/api/auth/register', { username, email, password }).then((r) => r.data),
  getMe: () => api.get('/api/auth/me').then((r) => r.data),
};

export const coinsAPI = {
  getBalance: () => api.get('/api/coins/balance').then((r) => r.data),
  claimDaily: () => api.post('/api/coins/daily').then((r) => r.data),
  claimBailout: () => api.post('/api/coins/bailout').then((r) => r.data),
  getHistory: (limit = 20, offset = 0) =>
    api.get('/api/coins/history', { params: { limit, offset } }).then((r) => r.data),
};

export const gameAPI = {
  getLeaderboard: () => api.get('/api/game/leaderboard').then((r) => r.data),
};
