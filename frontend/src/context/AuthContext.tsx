import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { User, UserRole } from "@/types/api";

const authStateStorage: StateStorage = {
  getItem: (name) => {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(name) ?? window.sessionStorage.getItem(name);
  },
  setItem: (name, value) => {
    if (typeof window === "undefined") return;
    const persistedState = JSON.parse(value) as { state?: { remember?: boolean } };
    const remember = persistedState.state?.remember !== false;
    const storage = remember ? window.localStorage : window.sessionStorage;
    const otherStorage = remember ? window.sessionStorage : window.localStorage;
    otherStorage.removeItem(name);
    storage.setItem(name, value);
  },
  removeItem: (name) => {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(name);
    window.sessionStorage.removeItem(name);
  },
};

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  remember: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  setAuth: (user: User, accessToken: string, refreshToken: string, remember?: boolean) => void;
  clearAuth: () => void;
  setLoading: (loading: boolean) => void;
  updateUser: (user: Partial<User>) => void;
  hasRole: (roles: UserRole | UserRole[]) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      remember: true,
      isAuthenticated: false,
      isLoading: false, // Changed from true to false

      setAuth: (user, accessToken, refreshToken, remember = true) =>
        set({
          user,
          accessToken,
          refreshToken,
          remember,
          isAuthenticated: true,
          isLoading: false,
        }),

      clearAuth: () =>
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          isLoading: false,
        }),

      setLoading: (isLoading) => set({ isLoading }),

      updateUser: (userData) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...userData } : null,
        })),

      hasRole: (roles) => {
        const user = get().user;
        if (!user) return false;
        const roleArray = Array.isArray(roles) ? roles : [roles];
        return roleArray.includes(user.role);
      },
    }),
    {
      name: "auth-storage",
      storage: createJSONStorage(() => authStateStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        remember: state.remember,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        // Set isLoading to false after rehydration
        if (state) {
          state.isLoading = false;
        }
      },
    }
  )
);

// Hook for easy access
export const useAuth = () => {
  const {
    user,
    accessToken,
    refreshToken,
    isAuthenticated,
    isLoading,
    hasRole,
    setAuth,
    clearAuth,
    setLoading,
    updateUser,
  } = useAuthStore();

  return {
    user,
    accessToken,
    refreshToken,
    isAuthenticated,
    isLoading,
    hasRole,
    setAuth,
    clearAuth,
    setLoading,
    updateUser,
  };
};

// Role-specific hooks
export const useIsAdmin = () => useAuthStore((state) => state.hasRole("ADMIN"));
export const useIsTeacher = () => useAuthStore((state) => state.hasRole("TEACHER"));
export const useIsStudent = () => useAuthStore((state) => state.hasRole("STUDENT"));
export const useIsParent = () => useAuthStore((state) => state.hasRole("PARENT"));
export const useIsCashier = () => useAuthStore((state) => state.hasRole("CASHIER"));
export const useIsStaff = () => useAuthStore((state) => state.hasRole(["ADMIN", "TEACHER", "CASHIER"]));