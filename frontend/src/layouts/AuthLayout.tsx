import { ReactNode } from "react";
import { Outlet } from "react-router-dom";

interface AuthLayoutProps {
  children?: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center px-4 py-10">
      {/* Layered gradient background */}
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            "linear-gradient(135deg, #0f4c35 0%, #1a7a56 35%, #0d3d4f 70%, #0a2540 100%)",
        }}
      />

      {/* Decorative blurred orbs */}
      <div
        className="absolute -top-32 -left-32 h-[500px] w-[500px] rounded-full opacity-30 blur-3xl -z-10"
        style={{ background: "radial-gradient(circle, #34d399, transparent 70%)" }}
      />
      <div
        className="absolute -bottom-40 -right-20 h-[600px] w-[600px] rounded-full opacity-20 blur-3xl -z-10"
        style={{ background: "radial-gradient(circle, #6ee7b7, transparent 70%)" }}
      />
      <div
        className="absolute top-1/2 left-1/2 h-[400px] w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-10 blur-3xl -z-10"
        style={{ background: "radial-gradient(circle, #a7f3d0, transparent 70%)" }}
      />

      {/* Subtle grid overlay */}
      <div
        className="absolute inset-0 -z-10 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.8) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />

      {/* Content */}
      <div className="w-full max-w-md">
        {children || <Outlet />}
      </div>
    </div>
  );
}
