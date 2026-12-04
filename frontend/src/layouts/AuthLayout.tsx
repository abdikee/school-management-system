import { ReactNode } from "react";
import { Outlet } from "react-router-dom";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

interface AuthLayoutProps {
  children?: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen w-full bg-background text-foreground">
      {children || <Outlet />}
      <div className="fixed right-3 top-3 z-50 sm:right-5 sm:top-5">
        <ThemeToggle />
      </div>
    </div>
  );
}
