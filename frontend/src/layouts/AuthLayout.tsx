import { ReactNode } from "react";
import { Outlet } from "react-router-dom";

interface AuthLayoutProps {
  children?: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="relative isolate flex min-h-screen items-center justify-center overflow-x-hidden bg-[#061d16] px-4 py-6 sm:px-6">
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            "linear-gradient(135deg, #09251b 0%, #103b2b 52%, #0b2b20 100%)",
        }}
      />

      <div className="relative z-10 w-full max-w-6xl">
        {children || <Outlet />}
      </div>
    </div>
  );
}
