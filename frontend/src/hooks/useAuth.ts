import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authApi } from "@/services/api";
import type { LoginDto, RegisterDto, ChangePasswordDto, ForgotPasswordDto, ResetPasswordDto, AcceptInvitationDto, User, AuthTokens } from "@/types/api";
import { useAuthStore } from "@/context/AuthContext";
import { clearStoredAuth, readStoredAuth, storeAuthSession } from "@/lib/auth-storage";

// Re-export useAuth so pages can import it from either location
export { useAuth, useIsAdmin, useIsTeacher, useIsStudent, useIsParent, useIsCashier, useIsStaff } from "@/context/AuthContext";

// Query keys
export const authKeys = {
  all: ["auth"] as const,
  initialize: () => [...authKeys.all, "initialize"] as const,
  profile: () => [...authKeys.all, "profile"] as const,
};

type LoginInput = LoginDto & { remember?: boolean };

// Login mutation
export const useLogin = () => {
  const queryClient = useQueryClient();
  const { setAuth } = useAuthStore();

  return useMutation({
    mutationFn: ({ remember: _remember, ...credentials }: LoginInput) => authApi.login(credentials),
    onSuccess: (data: AuthTokens, variables) => {
      const remember = variables.remember ?? true;
      storeAuthSession(data.user, data.accessToken, remember);
      setAuth(data.user, data.accessToken, "", remember);
      queryClient.setQueryData(authKeys.initialize(), data.user);
      queryClient.invalidateQueries({ queryKey: authKeys.profile() });
    },
  });
};

// Register mutation
export const useRegister = () => {
  const queryClient = useQueryClient();
  const { setAuth } = useAuthStore();

  return useMutation({
    mutationFn: (data: RegisterDto) => authApi.register(data),
    onSuccess: (data: AuthTokens) => {
      storeAuthSession(data.user, data.accessToken, true);
      setAuth(data.user, data.accessToken, "", true);
      queryClient.setQueryData(authKeys.initialize(), data.user);
      queryClient.invalidateQueries({ queryKey: authKeys.profile() });
    },
  });
};

// Logout mutation
export const useLogout = () => {
  const queryClient = useQueryClient();
  const { clearAuth } = useAuthStore();

  return useMutation({
    mutationFn: () => authApi.logout(),
    onSuccess: () => {
      clearStoredAuth();
      clearAuth();
      queryClient.clear();
    },
    onError: () => {
      // Even if logout fails, clear local state
      clearStoredAuth();
      clearAuth();
      queryClient.clear();
    },
  });
};

// Get profile query
export const useProfile = () => {
  const { user, isAuthenticated } = useAuthStore();

  return useQuery({
    queryKey: authKeys.profile(),
    queryFn: () => authApi.getProfile(),
    enabled: isAuthenticated && !!user,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};

// Change password mutation
export const useChangePassword = () => {
  return useMutation({
    mutationFn: (data: ChangePasswordDto) => authApi.changePassword(data),
  });
};

// Forgot password mutation
export const useForgotPassword = () => {
  return useMutation({
    mutationFn: (data: ForgotPasswordDto) => authApi.forgotPassword(data),
  });
};

// Reset password mutation
export const useResetPassword = () => {
  return useMutation({
    mutationFn: (data: ResetPasswordDto) => authApi.resetPassword(data),
  });
};

// Verify email mutation
export const useVerifyEmail = () => {
  return useMutation({
    mutationFn: (token: string) => authApi.verifyEmail(token),
  });
};

// Accept invitation mutation
export const useAcceptInvitation = () => {
  return useMutation({
    mutationFn: (data: AcceptInvitationDto) => authApi.acceptInvitation(data),
  });
};

// Initialize auth from localStorage - returns user data without mutating store
export const useInitializeAuth = () => {
  return useQuery({
    queryKey: authKeys.initialize(),
    queryFn: (): User | null => {
      const { accessToken, user: userStr } = readStoredAuth();

      if (userStr && accessToken) {
        try {
          const user = JSON.parse(userStr) as User;
          return user;
        } catch {
          clearStoredAuth();
          return null;
        }
      }
      if (userStr || accessToken) clearStoredAuth();
      // No stored auth data
      return null;
    },
    staleTime: Infinity,
    retry: false,
  });
};