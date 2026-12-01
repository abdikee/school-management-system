import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/context/AuthContext";
import { useInitializeAuth } from "@/hooks/useAuth";
import { LoadingState } from "@/components/feedback/Feedback";

export function AuthInitializer({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, setAuth, clearAuth } = useAuthStore();
  const queryClient = useQueryClient();
  const { data: initializedUser, isLoading, isError } = useInitializeAuth();

  useEffect(() => {
    if (!isLoading) {
      if (initializedUser && !isAuthenticated) {
        // Restore auth from localStorage
        const accessToken = localStorage.getItem("accessToken");
        if (accessToken) {
          setAuth(initializedUser, accessToken, "");
        } else {
          clearAuth();
        }
      } else if (isError || (!initializedUser && isAuthenticated)) {
        // Clear invalid auth
        clearAuth();
        queryClient.clear();
      }
    }
  }, [initializedUser, isLoading, isError, isAuthenticated, setAuth, clearAuth, queryClient]);

  // Show loading while initializing
  if (isLoading) {
    return <LoadingState message="Initializing..." fullScreen />;
  }

  return <>{children}</>;
}