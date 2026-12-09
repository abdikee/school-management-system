import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { cn } from "@/lib/utils";

interface TrendSparklineProps {
  data: ReadonlyArray<{ date: string; value: number }>;
  color?: string;
  className?: string;
  height?: number;
  showTooltip?: boolean;
}

export function TrendSparkline({
  data,
  color = "#10b981",
  className,
  height = 40,
  showTooltip = true,
}: TrendSparklineProps) {
  if (!data || data.length === 0) {
    return (
      <div className={cn("w-full h-10", className)} aria-hidden="true">
        <svg viewBox="0 0 100 40" className="w-full h-full text-slate-200">
          <line x1="0" y1="20" x2="100" y2="20" stroke="currentColor" strokeWidth="1" strokeDasharray="4" />
        </svg>
      </div>
    );
  }

  const minValue = Math.min(...data.map((d) => d.value));
  const maxValue = Math.max(...data.map((d) => d.value));
  const hasVariation = minValue !== maxValue;
  const chartData = [...data]; // Spread to satisfy Recharts mutable array requirement

  return (
    <div className={cn("w-full", className)} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          {showTooltip && (
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const item = payload[0];
                  return (
                    <div className="bg-slate-900 text-white px-2 py-1 rounded text-xs font-mono">
                      {item.payload.date}: {item.payload.value.toLocaleString()}
                    </div>
                  );
                }
                return null;
              }}
            />
          )}
          <XAxis
            dataKey="date"
            type="category"
            axisLine={false}
            tickLine={false}
            tick={false}
            tickMargin={0}
            dy={0}
          />
          <YAxis
            type="number"
            axisLine={false}
            tickLine={false}
            tick={false}
            domain={[hasVariation ? minValue * 0.95 : minValue - 1, hasVariation ? maxValue * 1.05 : maxValue + 1]}
          />
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: color, fill: "#fff" }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

interface TrendMetricProps {
  label: string;
  value: number | string;
  detail: string;
  trendData: ReadonlyArray<{ date: string; value: number }>;
  trendColor?: string;
  icon: React.ReactNode;
  tone: "green" | "amber" | "violet" | "blue" | "indigo" | "emerald" | "red";
  isCurrency?: boolean;
  currency?: string;
  formatValue?: (val: number) => string;
}

export function TrendMetric({
  label,
  value,
  detail,
  trendData,
  trendColor = "#10b981",
  icon,
  tone,
  isCurrency = false,
  currency = "ETB",
  formatValue,
}: TrendMetricProps) {
  const toneClasses = {
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-violet-50 text-violet-700",
    blue: "bg-blue-50 text-blue-700",
    indigo: "bg-indigo-50 text-indigo-700",
    emerald: "bg-emerald-50 text-emerald-700",
    red: "bg-red-50 text-red-700",
  };

  const formattedValue = formatValue
    ? formatValue(Number(value))
    : isCurrency
    ? new Intl.NumberFormat("en-ET", { style: "currency", currency, minimumFractionDigits: 0 }).format(Number(value))
    : Number(value).toLocaleString();

  return (
    <article className="rounded-xl border border-[#e7eee9] bg-white p-5 shadow-[0_4px_18px_rgba(24,59,46,0.05)]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className={`rounded-lg p-2.5 ${toneClasses[tone]}`}>{icon}</span>
          <div className="min-w-0">
            <span className="block truncate text-sm font-medium text-slate-500">{label}</span>
            <TrendSparkline data={trendData} color={trendColor} height={28} className="mt-1 w-full max-w-xs" />
          </div>
        </div>
      </div>
      <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">{formattedValue}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </article>
  );
}