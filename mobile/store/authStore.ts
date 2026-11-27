import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { authAPI, coinsAPI, loadSavedServerUrl } from '../services/api';
import { disconnectSocket, initSocket } from '../services/socket';

const TOKEN_KEY = 'tienlen_token';

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  coins: number;
  totalGames: number;
  totalWins: number;
  lastDailyBonus: string | null;
}

interface AuthState {
  user: UserProfile | null;
  token: string | null;
  isLoading: boolean;
  isInitialized: boolean;
  canClaimDaily: boolean;
  canClaimBailout: boolean;
  bailoutUsedToday: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  loadToken: () => Promise<void>;
  refreshUser: () => Promise<void>;
  claimDailyBonus: () => Promise<string>;
  claimBailout: () => Promise<string>;
  updateCoins: (coins: number) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: false,
  isInitialized: false,
  canClaimDaily: false,
  canClaimBailout: false,
  bailoutUsedToday: false,

  loadToken: async () => {
    set({ isLoading: true });
    try {
      await loadSavedServerUrl();
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      if (!token) {
        set({ user: null, token: null, isLoading: false, isInitialized: true });
        return;
      }
      const [{ user }, balanceInfo] = await Promise.all([
        authAPI.getMe(),
        coinsAPI.getBalance().catch(() => ({
          canClaimDaily: false,
          canClaimBailout: false,
          bailoutUsedToday: false,
        })),
      ]);
      initSocket(token);
      set({
        user,
        token,
        canClaimDaily: Boolean(balanceInfo?.canClaimDaily),
        canClaimBailout: Boolean(balanceInfo?.canClaimBailout),
        bailoutUsedToday: Boolean(balanceInfo?.bailoutUsedToday),
        isLoading: false,
        isInitialized: true,
      });
    } catch {
      await AsyncStorage.removeItem(TOKEN_KEY);
      disconnectSocket();
      set({
        user: null,
        token: null,
        canClaimDaily: false,
        canClaimBailout: false,
        bailoutUsedToday: false,
        isLoading: false,
        isInitialized: true,
      });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const data = await authAPI.login(email, password);
      await AsyncStorage.setItem(TOKEN_KEY, data.token);
      initSocket(data.token);
      const balanceInfo = await coinsAPI.getBalance().catch(() => ({
        canClaimDaily: false,
        canClaimBailout: false,
        bailoutUsedToday: false,
      }));
      set({
        user: data.user,
        token: data.token,
        canClaimDaily: Boolean(balanceInfo?.canClaimDaily),
        canClaimBailout: Boolean(balanceInfo?.canClaimBailout),
        bailoutUsedToday: Boolean(balanceInfo?.bailoutUsedToday),
        isLoading: false,
      });
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  register: async (username, email, password) => {
    set({ isLoading: true });
    try {
      const data = await authAPI.register(username, email, password);
      await AsyncStorage.setItem(TOKEN_KEY, data.token);
      initSocket(data.token);
      const balanceInfo = await coinsAPI.getBalance().catch(() => ({
        canClaimDaily: true,
        canClaimBailout: false,
        bailoutUsedToday: false,
      }));
      set({
        user: data.user,
        token: data.token,
        canClaimDaily: Boolean(balanceInfo?.canClaimDaily),
        canClaimBailout: Boolean(balanceInfo?.canClaimBailout),
        bailoutUsedToday: Boolean(balanceInfo?.bailoutUsedToday),
        isLoading: false,
      });
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  logout: async () => {
    await AsyncStorage.removeItem(TOKEN_KEY);
    disconnectSocket();
    set({
      user: null,
      token: null,
      canClaimDaily: false,
      canClaimBailout: false,
      bailoutUsedToday: false,
    });
  },

  refreshUser: async () => {
    try {
      const [{ user }, balanceInfo] = await Promise.all([
        authAPI.getMe(),
        coinsAPI.getBalance().catch(() => ({
          canClaimDaily: get().canClaimDaily,
          canClaimBailout: get().canClaimBailout,
          bailoutUsedToday: get().bailoutUsedToday,
        })),
      ]);
      set({
        user,
        canClaimDaily: Boolean(balanceInfo?.canClaimDaily),
        canClaimBailout: Boolean(balanceInfo?.canClaimBailout),
        bailoutUsedToday: Boolean(balanceInfo?.bailoutUsedToday),
      });
    } catch {
      // ignore transient refresh failure
    }
  },

  claimDailyBonus: async () => {
    const res = await coinsAPI.claimDaily();
    const current = get().user;
    if (current) {
      set({
        user: { ...current, coins: res.coins },
        canClaimDaily: false,
        canClaimBailout: false,
      });
    }
    return res.message as string;
  },

  claimBailout: async () => {
    const res = await coinsAPI.claimBailout();
    const current = get().user;
    if (current) {
      set({
        user: { ...current, coins: res.coins },
        canClaimBailout: false,
        bailoutUsedToday: true,
      });
    }
    return res.message as string;
  },

  updateCoins: (coins) => {
    const current = get().user;
    if (current) {
      set({ user: { ...current, coins } });
    }
  },
}));
