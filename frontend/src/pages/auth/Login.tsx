import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, LockKeyhole, Mail, GraduationCap, ShieldCheck } from "lucide-react";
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
    <div className="relative grid w-full overflow-hidden rounded-3xl border border-white/15 bg-white/[0.07] shadow-[0_24px_70px_-35px_rgba(0,0,0,0.65)] backdrop-blur-2xl md:grid-cols-[1.05fr_0.95fr]">
      <aside className="relative hidden min-h-[560px] flex-col justify-between overflow-hidden border-r border-white/10 bg-emerald-950/20 p-9 text-white md:flex lg:p-12">
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-200/30 bg-emerald-300/15 shadow-lg shadow-emerald-950/20">
            <GraduationCap className="h-6 w-6 text-emerald-200" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">SchoolMS</h1>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-100/65">
              School management system
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-md py-12">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight lg:text-4xl">
            School operations in one place.
          </h2>
          <p className="mt-5 max-w-sm text-sm leading-7 text-emerald-50/70">
            Manage academics, attendance, and communication through one school account.
          </p>
          <div className="mt-8 space-y-3 text-sm text-white/80">
            {["Academic records", "Student and staff attendance", "School communication"].map((item) => (
              <div key={item} className="flex items-center gap-3">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,0.8)]" />
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-3 border-t border-white/10 pt-5 text-xs text-emerald-50/65">
          <ShieldCheck className="h-4 w-4 text-emerald-200" />
          Secure access for your school community
        </div>
      </aside>

      <section className="relative px-6 py-9 sm:px-10 sm:py-12 lg:px-12">
        <div
          aria-hidden="true"
          className="absolute left-8 right-8 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent"
        />
        <div className="mb-8 flex items-center justify-center gap-3 md:hidden">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-200/30 bg-emerald-300/15">
            <GraduationCap className="h-5 w-5 text-emerald-200" />
          </div>
          <div>
            <h1 className="font-bold tracking-tight text-white">SchoolMS</h1>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-200/75">
              School management
            </p>
          </div>
        </div>

        <div className="mb-8">
          <h2 className="text-3xl font-semibold tracking-tight text-white">
            Sign in
          </h2>
          <p className="mt-2 text-sm leading-6 text-emerald-50/60">
            Enter your school email and password to continue.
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

      <p className="mt-8 text-center text-sm text-white/55">
        New student?{" "}
        <Link
          to="/register"
          className="font-semibold text-emerald-300 hover:text-emerald-200 transition-colors"
        >
          Create an account
        </Link>
      </p>
      </section>
    </div>
  );
}
