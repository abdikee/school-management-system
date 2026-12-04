import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/context/AuthContext";
import { useInitializeAuth } from "@/hooks/useAuth";
import { LoadingState } from "@/components/feedback/Feedback";
import { clearStoredAuth, readStoredAuth } from "@/lib/auth-storage";

export function AuthInitializer({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, setAuth, clearAuth } = useAuthStore();
  const queryClient = useQueryClient();
  const { data: initializedUser, isLoading, isError } = useInitializeAuth();

  useEffect(() => {
    if (isLoading) return;

    const { accessToken, remember } = readStoredAuth();

    if (initializedUser && accessToken) {
      setAuth(initializedUser, accessToken, "", remember);
    } else if (isError || (!accessToken && isAuthenticated)) {
      clearStoredAuth();
      clearAuth();
      queryClient.clear();
    }
  }, [initializedUser, isLoading, isError, isAuthenticated, setAuth, clearAuth, queryClient]);

  if (isLoading) {
    return <LoadingState message="Initializing..." fullScreen />;
  }

  return <>{children}</>;
}
