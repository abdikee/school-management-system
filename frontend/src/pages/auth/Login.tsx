import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, LockKeyhole, Mail, BookOpen, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useLogin } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { UserRole } from "@/types/api";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  remember: z.boolean(),
});

type LoginFormData = {
  email: string;
  password: string;
  remember: boolean;
};

const schoolFeatures = [
  { number: "01", title: "Academic records", detail: "Attendance, assessments and results" },
  { number: "02", title: "School operations", detail: "Students, staff and administration" },
  { number: "03", title: "Connected community", detail: "Students, teachers and guardians" },
];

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
    defaultValues: { email: "", password: "", remember: false },
  });

  const onSubmit = async ({ remember, ...credentials }: LoginFormData) => {
    try {
      const auth = await login({ ...credentials, remember });
      toast.success("Welcome back");
      const roleRoutes: Partial<Record<UserRole, string>> = {
        ADMIN: "/unauthorized",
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
    <main className="login-screen grid min-h-screen w-full bg-[#f6f8f6] md:grid-cols-[minmax(320px,45.14%)_minmax(0,1fr)]">
      <aside className="relative flex min-h-[310px] flex-col overflow-hidden bg-[#0f5b3d] px-6 py-7 text-white sm:px-10 md:min-h-screen md:px-8 lg:px-[62px] lg:py-12">
        <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-28 h-[420px] w-[420px] rounded-full bg-white/[0.035]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-48 -left-44 h-[500px] w-[500px] rounded-full bg-white/[0.035]" />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-28 right-10 h-64 w-64 rounded-full bg-white/[0.025]" />

        <div className="relative z-10 flex items-center gap-4">
          <div className="flex h-[52px] w-[52px] items-center justify-center rounded-[15px] bg-white text-[#176b49]">
            <BookOpen className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-[23px] font-bold tracking-tight">HSMIS</h1>
            <p className="mt-0.5 text-[10px] font-semibold tracking-[0.12em] text-[#c8e5d5]">
              SCHOOL MANAGEMENT SYSTEM
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-12 max-w-lg md:my-auto md:mt-0">
          <h2 className="text-[36px] font-bold leading-[1.2] tracking-tight sm:text-[43px]">
            A better way to
            <br />
            manage learning.
          </h2>
          <p className="mt-5 max-w-md text-[15px] leading-7 text-[#d6eee1] sm:text-base">
            One secure workspace for school operations, teaching, learning and administration.
          </p>

          <div className="mt-8 hidden space-y-[18px] md:block">
            {schoolFeatures.map((feature) => (
              <div key={feature.number} className="flex min-h-[60px] items-center gap-4 rounded-xl bg-white px-4 py-3">
                <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg bg-[#dff2e7] text-[11px] font-bold text-[#176b49]">
                  {feature.number}
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold text-[#173d2b]">{feature.title}</span>
                  <span className="mt-0.5 block text-xs text-[#63776c]">{feature.detail}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <footer className="relative z-10 mt-8 hidden items-center justify-between border-t border-[#4d896c] pt-6 text-xs text-[#d1e9dc] md:flex">
          <span>A trusted digital foundation for your school.</span>
          <span className="font-medium">v1.0</span>
        </footer>
      </aside>

      <section className="flex items-center justify-center px-4 py-10 sm:px-6 lg:px-10">
        <div className="w-full max-w-[560px]">
          <div className="rounded-[22px] border border-[#e6ece8] bg-white px-6 py-8 shadow-[0_20px_60px_-34px_rgba(24,43,35,0.22)] sm:px-10 sm:py-10 lg:px-[50px] lg:py-[46px]">
            <div className="mb-8 flex h-[46px] w-[46px] items-center justify-center rounded-[13px] bg-[#e5f4eb] text-[#176b49]">
              <BookOpen className="h-6 w-6" aria-hidden="true" />
            </div>

            <div className="mb-10">
              <h2 className="text-[30px] font-bold tracking-tight text-[#173d2b]">Welcome back</h2>
              <p className="mt-2 text-sm text-[#708077]">
                Sign in to continue to your school workspace.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div className="space-y-2">
                <label htmlFor="email" className="block text-[13px] font-semibold text-[#263d31]">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#84958b]" aria-hidden="true" />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="Enter your email address"
                    className="h-[54px] rounded-[10px] border-[#d9e2dc] bg-white pl-[50px] text-sm text-[#263d31] placeholder:text-[#9aa79f] focus-visible:ring-[#176b49]/30"
                    {...register("email")}
                    disabled={isPending}
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? "email-error" : undefined}
                  />
                </div>
                {errors.email && (
                  <p id="email-error" role="alert" className="text-xs text-rose-600">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <div>
                  <label htmlFor="password" className="text-[13px] font-semibold text-[#263d31]">
                    Password
                  </label>
                </div>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#84958b]" aria-hidden="true" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="h-[54px] rounded-[10px] border-[#d9e2dc] bg-white pl-[50px] pr-12 text-sm text-[#263d31] placeholder:text-[#9aa79f] focus-visible:ring-[#176b49]/30"
                    {...register("password")}
                    disabled={isPending}
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? "password-error" : undefined}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 rounded p-1 text-[#84958b] transition hover:text-[#176b49] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176b49]"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                  </button>
                </div>
                {errors.password && (
                  <p id="password-error" role="alert" className="text-xs text-rose-600">{errors.password.message}</p>
                )}
              </div>

              <div className="flex items-center justify-between gap-4">
                <label htmlFor="remember" className="inline-flex cursor-pointer items-center gap-2.5 text-xs text-[#66776d]">
                  <input
                    id="remember"
                    type="checkbox"
                    className="h-4 w-4 rounded border-[#b9c8bf] accent-[#176b49] focus-visible:ring-2 focus-visible:ring-[#176b49] focus-visible:ring-offset-2"
                    {...register("remember")}
                    disabled={isPending}
                  />
                  Remember me
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#176b49] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176b49] focus-visible:ring-offset-2"
                >
                  Forgot password?
                </Link>
              </div>

              <Button
                type="submit"
                className="h-[54px] w-full rounded-[10px] bg-[#176b49] text-[15px] font-bold text-white shadow-sm transition hover:bg-[#105b3d] focus-visible:ring-[#176b49]/40"
                disabled={isPending}
              >
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    Signing in...
                  </>
                ) : (
                  "Sign in"
                )}
              </Button>
            </form>

            <div className="my-8 flex items-center gap-4">
              <span className="h-px flex-1 bg-[#e7ede9]" />
              <span className="text-[9px] font-bold tracking-[0.12em] text-[#9aa79f]">SECURE ACCESS</span>
              <span className="h-px flex-1 bg-[#e7ede9]" />
            </div>

            <div className="flex items-start gap-3 rounded-[10px] bg-[#f2f8f4] px-4 py-4">
              <ShieldCheck className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#27744f]" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-[#285b40]">Your account is protected</p>
                <p className="mt-1 text-[10px] leading-5 text-[#718379]">
                  Access is limited by your assigned role and permissions.
                </p>
              </div>
            </div>
          </div>

          <footer className="mt-8 space-y-3 text-center">
            <p className="text-xs text-[#718078]">
              Need help signing in? Contact your school administrator.
            </p>
            <p className="text-xs text-[#718078]">
              New student?{" "}
              <Link to="/register" className="font-semibold text-[#176b49] hover:underline">
                Create an account
              </Link>
            </p>
            <p className="text-[10px] text-[#a1ada6]">© {new Date().getFullYear()} HSMIS · School information system</p>
          </footer>
        </div>
      </section>
    </main>
  );
}
