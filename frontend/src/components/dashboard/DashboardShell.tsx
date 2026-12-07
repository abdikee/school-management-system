import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

// ─── Metric Card ────────────────────────────────────────────────────────────

type MetricColor =
  | "emerald" | "sky" | "violet" | "amber" | "rose" | "cyan" | "indigo" | "lime";

const COLOR_MAP: Record<MetricColor, { bg: string; icon: string; ring: string; gradient: string }> = {
  emerald: {
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    icon: "text-emerald-600 dark:text-emerald-400",
    ring: "ring-emerald-200 dark:ring-emerald-800",
    gradient: "from-emerald-500/10 to-transparent",
  },
  sky: {
    bg: "bg-sky-50 dark:bg-sky-950/40",
    icon: "text-sky-600 dark:text-sky-400",
    ring: "ring-sky-200 dark:ring-sky-800",
    gradient: "from-sky-500/10 to-transparent",
  },
  violet: {
    bg: "bg-violet-50 dark:bg-violet-950/40",
    icon: "text-violet-600 dark:text-violet-400",
    ring: "ring-violet-200 dark:ring-violet-800",
    gradient: "from-violet-500/10 to-transparent",
  },
  amber: {
    bg: "bg-amber-50 dark:bg-amber-950/40",
    icon: "text-amber-600 dark:text-amber-400",
    ring: "ring-amber-200 dark:ring-amber-800",
    gradient: "from-amber-500/10 to-transparent",
  },
  rose: {
    bg: "bg-rose-50 dark:bg-rose-950/40",
    icon: "text-rose-600 dark:text-rose-400",
    ring: "ring-rose-200 dark:ring-rose-800",
    gradient: "from-rose-500/10 to-transparent",
  },
  cyan: {
    bg: "bg-cyan-50 dark:bg-cyan-950/40",
    icon: "text-cyan-600 dark:text-cyan-400",
    ring: "ring-cyan-200 dark:ring-cyan-800",
    gradient: "from-cyan-500/10 to-transparent",
  },
  indigo: {
    bg: "bg-indigo-50 dark:bg-indigo-950/40",
    icon: "text-indigo-600 dark:text-indigo-400",
    ring: "ring-indigo-200 dark:ring-indigo-800",
    gradient: "from-indigo-500/10 to-transparent",
  },
  lime: {
    bg: "bg-lime-50 dark:bg-lime-950/40",
    icon: "text-lime-600 dark:text-lime-400",
    ring: "ring-lime-200 dark:ring-lime-800",
    gradient: "from-lime-500/10 to-transparent",
  },
};

export interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  color?: MetricColor;
  trend?: number;      // positive = up, negative = down
  trendLabel?: string;
  className?: string;
}

export function MetricCard({
  title,
  value,
  subtitle,
  icon,
  color = "emerald",
  trend,
  trendLabel,
  className,
}: MetricCardProps) {
  const c = COLOR_MAP[color];
  const TrendIcon = trend === undefined ? null : trend > 0 ? TrendingUp : trend < 0 ? TrendingDown : Minus;
  const trendColor =
    trend === undefined ? "" :
    trend > 0 ? "text-emerald-600 dark:text-emerald-400" :
    trend < 0 ? "text-rose-600 dark:text-rose-400" :
    "text-slate-500";

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-slate-700/60 dark:bg-slate-900",
        className,
      )}
    >
      {/* subtle gradient corner */}
      <div className={cn("pointer-events-none absolute right-0 top-0 h-24 w-24 rounded-bl-full bg-gradient-to-bl opacity-70", c.gradient)} />

      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p>
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1", c.bg, c.icon, c.ring)}>
          {icon}
        </span>
      </div>

      <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
        {value}
      </p>

      {(subtitle || trend !== undefined) && (
        <div className="mt-2 flex items-center gap-2">
          {TrendIcon && trend !== undefined && (
            <span className={cn("flex items-center gap-0.5 text-xs font-semibold", trendColor)}>
              <TrendIcon className="h-3 w-3" />
              {Math.abs(trend)}%
            </span>
          )}
          {subtitle && (
            <span className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</span>
          )}
          {trendLabel && !subtitle && (
            <span className="text-xs text-slate-500 dark:text-slate-400">{trendLabel}</span>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Section Card ────────────────────────────────────────────────────────────

export interface SectionCardProps {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  noPadding?: boolean;
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
  noPadding = false,
}: SectionCardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-700/60 dark:bg-slate-900",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
        <div>
          <h2 className="font-semibold text-slate-800 dark:text-slate-100">{title}</h2>
          {description && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{description}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={cn(noPadding ? "" : "p-5")}>{children}</div>
    </div>
  );
}

// ─── Dashboard Hero Banner ────────────────────────────────────────────────────

export interface DashboardHeroProps {
  greeting: string;
  name: string;
  subtitle?: string;
  meta?: string;
  accentColor?: string;   // Tailwind from-* class
  action?: ReactNode;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  icon?: ReactNode;
}

export function DashboardHero({
  greeting,
  name,
  subtitle,
  meta,
  accentColor = "from-emerald-600",
  action,
  onRefresh,
  isRefreshing,
  icon,
}: DashboardHeroProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl bg-gradient-to-br p-6 text-white shadow-lg",
        accentColor,
        "to-emerald-800",
      )}
    >
      {/* decorative circles */}
      <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/5" />
      <div className="pointer-events-none absolute -bottom-12 -right-4 h-36 w-36 rounded-full bg-white/5" />

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          {icon && (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
              {icon}
            </div>
          )}
          <div>
            <p className="text-sm font-medium text-white/70">{greeting}</p>
            <h1 className="text-2xl font-bold tracking-tight">{name}</h1>
            {subtitle && <p className="mt-0.5 text-sm text-white/80">{subtitle}</p>}
            {meta && <p className="mt-1 text-xs text-white/60">{meta}</p>}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {action}
          {onRefresh && (
            <Button
              size="sm"
              variant="outline"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
            >
              <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", isRefreshing && "animate-spin")} />
              {isRefreshing ? "Refreshing…" : "Refresh"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Stat Row Item ───────────────────────────────────────────────────────────

export function StatRow({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span className="text-sm text-slate-600 dark:text-slate-400">{label}</span>
      <span className={cn("text-sm font-semibold", accent ? "text-emerald-700 dark:text-emerald-400" : "text-slate-800 dark:text-slate-200")}>
        {value}
      </span>
    </div>
  );
}

// ─── Progress Bar ─────────────────────────────────────────────────────────────

export function ProgressBar({
  value,
  max = 100,
  label,
  color = "emerald",
  showPercent = true,
  className,
}: {
  value: number;
  max?: number;
  label?: string;
  color?: MetricColor;
  showPercent?: boolean;
  className?: string;
}) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  const barColor: Record<MetricColor, string> = {
    emerald: "bg-emerald-500",
    sky: "bg-sky-500",
    violet: "bg-violet-500",
    amber: "bg-amber-500",
    rose: "bg-rose-500",
    cyan: "bg-cyan-500",
    indigo: "bg-indigo-500",
    lime: "bg-lime-500",
  };

  return (
    <div>
      {(label || showPercent) && (
        <div className="mb-1.5 flex justify-between text-xs">
          {label && <span className="font-medium text-slate-600 dark:text-slate-400">{label}</span>}
          {showPercent && <span className="text-slate-500 dark:text-slate-500">{pct.toFixed(1)}%</span>}
        </div>
      )}
      <div className={cn("h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800", className)}>
        <div
          className={cn("h-full rounded-full transition-all duration-500", barColor[color])}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ─── Empty List ───────────────────────────────────────────────────────────────

export function EmptyList({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
        <span className="text-2xl">📭</span>
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400">{message}</p>
    </div>
  );
}

// ─── Status Dot ───────────────────────────────────────────────────────────────

export function StatusDot({
  status,
}: {
  status: "online" | "warning" | "offline" | "pending";
}) {
  const colors = {
    online: "bg-emerald-500",
    warning: "bg-amber-500",
    offline: "bg-slate-400",
    pending: "bg-sky-500",
  };
  return (
    <span className={cn("inline-block h-2 w-2 rounded-full", colors[status])} />
  );
}

// ─── Quick Action Grid ────────────────────────────────────────────────────────

export function QuickActionGrid({
  actions,
}: {
  actions: Array<{
    label: string;
    description: string;
    href: string;
    icon: ReactNode;
    color?: MetricColor;
  }>;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {actions.map((action) => {
        const c = COLOR_MAP[action.color ?? "emerald"];
        return (
          <a
            key={action.href}
            href={action.href}
            className={cn(
              "group flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md dark:border-slate-700/60 dark:bg-slate-900",
            )}
          >
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 transition-transform group-hover:scale-110", c.bg, c.icon, c.ring)}>
              {action.icon}
            </span>
            <span>
              <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                {action.label}
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {action.description}
              </span>
            </span>
          </a>
        );
      })}
    </div>
  );
}
