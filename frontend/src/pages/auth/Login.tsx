import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, LockKeyhole, Mail, GraduationCap } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useLogin } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { LoginDto, UserRole } from "@/types/api";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export function Login() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const { mutateAsync: login, isPending } = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (data: LoginFormData) => {
    try {
      const auth = await login(data as LoginDto);
      toast.success("Welcome back");
      const roleRoutes: Partial<Record<UserRole, string>> = {
        ADMIN: "/admin/dashboard",
        SUPER_ADMIN: "/super-admin/dashboard",
        TEACHER: "/teacher/dashboard",
        STUDENT: "/student/dashboard",
        PARENT: "/parent/dashboard",
        CASHIER: "/cashier/dashboard",
      };
      navigate(roleRoutes[auth.user.role] ?? "/dashboard", { replace: true });
    } catch (error: any) {
      toast.error(
        error.response?.data?.message || "Unable to sign in. Check your credentials."
      );
    }
  };

  return (
    /* Glass card */
    <div
      className="relative w-full rounded-3xl px-8 py-10 sm:px-10 sm:py-12"
      style={{
        background: "rgba(255, 255, 255, 0.08)",
        backdropFilter: "blur(24px)",
        WebkitBackdropFilter: "blur(24px)",
        border: "1px solid rgba(255, 255, 255, 0.18)",
        boxShadow:
          "0 8px 32px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.15)",
      }}
    >
      {/* Top shimmer line */}
      <div
        className="absolute left-0 top-0 h-px w-full rounded-t-3xl"
        style={{
          background:
            "linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)",
        }}
      />

      {/* Logo / brand mark */}
      <div className="mb-8 flex flex-col items-center gap-3">
        <div
          className="flex h-14 w-14 items-center justify-center rounded-2xl"
          style={{
            background: "rgba(52, 211, 153, 0.2)",
            border: "1px solid rgba(52, 211, 153, 0.35)",
            boxShadow: "0 0 20px rgba(52, 211, 153, 0.15)",
          }}
        >
          <GraduationCap className="h-7 w-7 text-emerald-300" />
        </div>
        <div className="text-center">
          <h1 className="text-xl font-bold tracking-tight text-white">
            Greenfield School
          </h1>
          <p className="mt-0.5 text-xs font-medium uppercase tracking-widest text-emerald-300/80">
            Management System
          </p>
        </div>
      </div>

      {/* Heading */}
      <div className="mb-8 text-center">
        <h2 className="text-2xl font-semibold text-white">Welcome back</h2>
        <p className="mt-1.5 text-sm text-white/50">
          Sign in with your school account to continue
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Email */}
        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-sm font-medium text-white/80"
          >
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <Input
              id="email"
              type="email"
              placeholder="you@school.edu"
              className="h-12 rounded-xl border-white/10 bg-white/10 pl-10 text-white placeholder:text-white/30 focus:border-emerald-400/60 focus:ring-emerald-400/20"
              style={{ backdropFilter: "blur(8px)" }}
              {...register("email")}
              disabled={isPending}
            />
          </div>
          {errors.email && (
            <p className="text-xs text-rose-400">{errors.email.message}</p>
          )}
        </div>

        {/* Password */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="password"
              className="text-sm font-medium text-white/80"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              className="h-12 rounded-xl border-white/10 bg-white/10 pl-10 pr-11 text-white placeholder:text-white/30 focus:border-emerald-400/60 focus:ring-emerald-400/20"
              style={{ backdropFilter: "blur(8px)" }}
              {...register("password")}
              disabled={isPending}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-colors"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs text-rose-400">{errors.password.message}</p>
          )}
        </div>

        {/* Submit */}
        <Button
          type="submit"
          className="mt-2 h-12 w-full rounded-xl font-semibold text-white transition-all duration-200 hover:scale-[1.01] active:scale-[0.99]"
          style={{
            background:
              "linear-gradient(135deg, #10b981 0%, #059669 100%)",
            boxShadow: "0 4px 20px rgba(16, 185, 129, 0.35)",
            border: "none",
          }}
          disabled={isPending}
        >
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Signing in…
            </>
          ) : (
            "Continue to workspace"
          )}
        </Button>
      </form>

      {/* Footer */}
      <p className="mt-8 text-center text-sm text-white/40">
        Need access?{" "}
        <Link
          to="/register"
          className="font-semibold text-emerald-300 hover:text-emerald-200 transition-colors"
        >
          Contact your administrator
        </Link>
      </p>

      {/* Demo credentials hint */}
      <div
        className="mt-6 rounded-xl px-4 py-3 text-xs leading-5"
        style={{
          background: "rgba(16, 185, 129, 0.1)",
          border: "1px solid rgba(16, 185, 129, 0.2)",
        }}
      >
        <span className="font-semibold text-emerald-300">Demo — </span>
        <span className="text-white/60">
          admin@school.com&nbsp;/&nbsp;password123
        </span>
      </div>
    </div>
  );
}
