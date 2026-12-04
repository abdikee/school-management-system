import { ReactNode, useState } from "react";
import { Outlet } from "react-router-dom";
import { useAuthStore } from "@/context/AuthContext";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import { Breadcrumb } from "@/components/layout/Breadcrumb";

interface MainLayoutProps {
  children?: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const { user } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Determine role-based layout
  const role = user?.role || "STUDENT";

  return (
    <div className="flex min-h-screen min-w-0 bg-background text-foreground">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        role={role}
      />

      {/* Main content */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {/* Header */}
        <Header
          onMenuClick={() => setSidebarOpen(true)}
          user={user}
        />

        {/* Page content */}
        <main className="w-full min-w-0 flex-1 overflow-x-hidden px-3 py-4 sm:px-5 lg:px-7">
          <div className="mx-auto w-full max-w-7xl">
            {/* Breadcrumb */}
            <Breadcrumb />

            {/* Page content */}
            {children || <Outlet />}
          </div>
        </main>
      </div>
    </div>
  );
}