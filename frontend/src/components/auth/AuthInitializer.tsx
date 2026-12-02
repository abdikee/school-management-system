import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/context/AuthContext";
import { useInitializeAuth } from "@/hooks/useAuth";
import { LoadingState } from "@/components/feedback/Feedback";

export function AuthInitializer({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, setAuth, clearAuth } = useAuthStore();
  const queryClient = useQueryClient();
  const { data: initializedUser, isLoading, isError } = useInitializeAuth();

  useEffect(() => {
    if (isLoading) return;

    const accessToken = localStorage.getItem("accessToken");

    if (initializedUser && accessToken) {
      // Valid localStorage session — sync into store
      setAuth(initializedUser, accessToken, "");
    } else {
      // No valid token in localStorage — require login
      if (isAuthenticated) {
        clearAuth();
        queryClient.clear();
      }
    }

    if (isError) {
      clearAuth();
      queryClient.clear();
    }
  }, [initializedUser, isLoading, isError, isAuthenticated, setAuth, clearAuth, queryClient]);

  if (isLoading) {
    return <LoadingState message="Initializing..." fullScreen />;
  }

  return <>{children}</>;
}
