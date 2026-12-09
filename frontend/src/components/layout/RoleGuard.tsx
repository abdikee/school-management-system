import { ReactNode, useEffect } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/context/AuthContext";
import { LoadingState } from "@/components/feedback/Feedback";
interface RoleGuardProps {
  children: ReactNode;
  allowedRoles: string[];
  fallbackPath?: string;
}

export function RoleGuard({ children, allowedRoles, fallbackPath = "/unauthorized" }: RoleGuardProps) {
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!isLoading && isAuthenticated && user && !allowedRoles.includes(user.role)) {
      navigate(fallbackPath, { state: { from: location }, replace: true });
    }
  }, [isLoading, isAuthenticated, user, allowedRoles, navigate, fallbackPath, location]);

  if (isLoading) {
    return <LoadingState message="Checking permissions..." fullScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user && !allowedRoles.includes(user.role)) {
    return <Navigate to={fallbackPath} state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

interface ProtectedRouteProps {
  children?: ReactNode;
  allowedRoles?: string[];
  fallbackPath?: string;
}

export function ProtectedRoute({ children, allowedRoles, fallbackPath = "/unauthorized" }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate("/login", { state: { from: location }, replace: true });
    }
  }, [isLoading, isAuthenticated, navigate, location]);

  if (isLoading) {
    return <LoadingState message="Loading..." fullScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If no specific roles required, just check authentication
  if (!allowedRoles || allowedRoles.length === 0) {
    return <>{children}</>;
  }

  return <RoleGuard allowedRoles={allowedRoles} fallbackPath={fallbackPath}>{children}</RoleGuard>;
}

interface PublicRouteProps {
  children?: ReactNode;
}

export function PublicRoute({ children }: PublicRouteProps) {
  const { isAuthenticated, isLoading, user } = useAuthStore();

  if (isLoading) {
    return <LoadingState message="Loading..." fullScreen />;
  }

  if (isAuthenticated && user) {
    const defaultPath = roleDefaultPaths[user.role] || "/";
    return <Navigate to={defaultPath} replace />;
  }

  return <>{children}</>;
}

// ============================================
// Role-based redirect hook
// ============================================

const roleDefaultPaths: Record<string, string> = {
  SUPER_ADMIN: "/super-admin/dashboard",
  ADMIN: "/admin/dashboard",
  PRINCIPAL: "/principal/dashboard",
  VICE_PRINCIPAL: "/vice-principal/dashboard",
  ACADEMIC_DIRECTOR: "/academic-director/dashboard",
  REGISTRAR: "/registrar/dashboard",
  EXAM_COORDINATOR: "/exam-coordinator/dashboard",
  DEPARTMENT_HEAD: "/department-head/dashboard",
  TEACHER: "/teacher/dashboard",
  HOMEROOM_TEACHER: "/homeroom-teacher/dashboard",
  ACCOUNTANT: "/accountant/dashboard",
  CASHIER: "/cashier/dashboard",
  HR_OFFICER: "/hr/dashboard",
  LIBRARIAN: "/librarian/dashboard",
  GUIDANCE_COUNSELOR: "/counselor/dashboard",
  STUDENT: "/student/dashboard",
  PARENT: "/parent/dashboard",
};

export function useRoleRedirect() {
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && isAuthenticated && user) {
      const defaultPath = roleDefaultPaths[user.role] || "/";
      navigate(defaultPath, { replace: true });
    }
  }, [isLoading, isAuthenticated, user, navigate]);
}

export function RoleBasedRedirect() {
  const { user, isAuthenticated, isLoading } = useAuthStore();

  if (isLoading) {
    return <LoadingState message="Redirecting..." fullScreen />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  const defaultPath = roleDefaultPaths[user.role] || "/unauthorized";
  return <Navigate to={defaultPath} replace />;
}