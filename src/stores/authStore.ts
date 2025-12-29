import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "../types";
import { api } from "../api/client";

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  refreshInterval: number | null;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    username: string,
    password: string,
    bio?: string
  ) => Promise<void>;
  logout: () => Promise<void>;
  checkSession: () => Promise<void>;
  startRefreshInterval: () => void;
  stopRefreshInterval: () => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
      refreshInterval: null,

      login: async (email: string, password: string) => {
        set({ isLoading: true, error: null });
        try {
          const response = await api.login({ email, password });
          set({
            user: response.user,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
          get().startRefreshInterval();
        } catch (error) {
          set({
            isLoading: false,
            error: error instanceof Error ? error.message : "Login failed",
          });
          throw error;
        }
      },

      register: async (
        email: string,
        username: string,
        password: string,
        bio?: string
      ) => {
        set({ isLoading: true, error: null });
        try {
          const response = await api.register({
            email,
            username,
            password,
            bio,
          });
          set({
            user: response.user,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
          get().startRefreshInterval();
        } catch (error) {
          set({
            isLoading: false,
            error:
              error instanceof Error ? error.message : "Registration failed",
          });
          throw error;
        }
      },

      logout: async () => {
        get().stopRefreshInterval();
        try {
          await api.logout();
        } catch (error) {
        } finally {
          set({
            user: null,
            isAuthenticated: false,
            error: null,
            refreshInterval: null,
          });
          localStorage.removeItem("auth-storage");
          const { usePresenceStore } = await import("./presenceStore");
          usePresenceStore.setState({
            onlineUsers: new Set(),
            lastSeen: {},
            socketSynced: false,
          });
        }
      },

      checkSession: async () => {
        set({ isLoading: true });
        try {
          const response = await api.getSession();
          set({
            user: response.user,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
          get().startRefreshInterval();
        } catch (error) {
          get().stopRefreshInterval();
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,
            refreshInterval: null,
          });
          localStorage.removeItem("auth-storage");
        }
      },

      startRefreshInterval: () => {
        get().stopRefreshInterval();
        const interval = setInterval(async () => {
          try {
            await api.refresh();
          } catch (error) {
            get().logout();
          }
        }, 14 * 60 * 1000);
        set({ refreshInterval: interval });
      },

      stopRefreshInterval: () => {
        const interval = get().refreshInterval;
        if (interval) {
          clearInterval(interval);
          set({ refreshInterval: null });
        }
      },

      clearError: () => set({ error: null }),
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
