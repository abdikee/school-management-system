import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";

// Color palette for charts
const CHART_COLORS = [
  "#16a34a", // green-600
  "#0ea5e9", // sky-500
  "#f59e0b", // amber-500
  "#ef4444", // red-500
  "#8b5cf6", // violet-500
  "#ec4899", // pink-500
  "#06b6d4", // cyan-500
  "#84cc16", // lime-500
];

// ============================================
// BarChart Component
// ============================================

export interface BarChartData {
  name: string;
  [key: string]: any;
}

export interface BarChartProps {
  data: BarChartData[];
  xKey: string;
  yKeys: string[];
  labels?: string[];
  colors?: string[];
  height?: number;
  showLegend?: boolean;
  showGrid?: boolean;
  showTooltip?: boolean;
  stack?: boolean;
  className?: string;
}

export function BarChartComponent({
  data,
  xKey,
  yKeys,
  labels,
  colors = CHART_COLORS,
  height = 300,
  showLegend = true,
  showGrid = true,
  showTooltip = true,
  stack = false,
  className,
}: BarChartProps) {
  return (
    <div className={cn("w-full", className)}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout="vertical">
          {showGrid && <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />}
          <XAxis
            type="number"
            tick={{ fill: "#6b7280", fontSize: 12 }}
            axisLine={{ stroke: "#e5e7eb" }}
            tickLine={false}
          />
          <YAxis
            dataKey={xKey}
            type="category"
            width={100}
            tick={{ fill: "#6b7280", fontSize: 12 }}
            axisLine={{ stroke: "#e5e7eb" }}
            tickLine={false}
          />
          {showTooltip && (
            <Tooltip
              contentStyle={{
                backgroundColor: "#fff",
                border: "1px solid #e5e7eb",
                borderRadius: "8px",
                boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
              }}
              labelStyle={{ color: "#374151", fontWeight: 600 }}
              itemStyle={{ color: "#6b7280" }}
            />
          )}
          {showLegend && <Legend />}
          {yKeys.map((key, index) => (
            <Bar
              key={key}
              dataKey={key}
              name={labels?.[index] || key}
              fill={colors[index % colors.length]}
              radius={[0, 4, 4, 0]}
              stackId={stack ? "a" : undefined}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ============================================
// LineChart Component
// ============================================

export interface LineChartData {
  name: string;
  [key: string]: any;
}

export interface LineChartProps {
  data: LineChartData[];
  xKey: string;
  yKeys: string[];
  labels?: string[];
  colors?: string[];
  height?: number;
  showLegend?: boolean;
  showGrid?: boolean;
  showTooltip?: boolean;
  showDots?: boolean;
  curveType?: "linear" | "monotone" | "natural" | "step" | "stepBefore" | "stepAfter";
  className?: string;
}

export function LineChartComponent({
  data,
  xKey,
  yKeys,
  labels,
  colors = CHART_COLORS,
  height = 300,
  showLegend = true,
  showGrid = true,
  showTooltip = true,
  showDots = true,
  curveType = "monotone",
  className,
}: LineChartProps) {
  return (
    <div className={cn("w-full", className)}>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
          {showGrid && <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />}
          <XAxis
            dataKey={xKey}
            tick={{ fill: "#6b7280", fontSize: 12 }}
            axisLine={{ stroke: "#e5e7eb" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "#6b7280", fontSize: 12 }}
            axisLine={{ stroke: "#e5e7eb" }}
            tickLine={false}
          />
          {showTooltip && (
            <Tooltip
              contentStyle={{
                backgroundColor: "#fff",
                border: "1px solid #e5e7eb",
                borderRadius: "8px",
                boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
              }}
              labelStyle={{ color: "#374151", fontWeight: 600 }}
              itemStyle={{ color: "#6b7280" }}
            />
          )}
          {showLegend && <Legend />}
          {yKeys.map((key, index) => (
            <Line
              key={key}
              type={curveType}
              dataKey={key}
              name={labels?.[index] || key}
              stroke={colors[index % colors.length]}
              strokeWidth={2}
              dot={showDots ? { r: 4, strokeWidth: 2 } : false}
              activeDot={{ r: 6, strokeWidth: 2 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ============================================
// AreaChart Component
// ============================================

export interface AreaChartProps extends Omit<LineChartProps, "showDots"> {
  opacity?: number;
}

export function AreaChartComponent({
  data,
  xKey,
  yKeys,
  labels,
  colors = CHART_COLORS,
  height = 300,
  showLegend = true,
  showGrid = true,
  showTooltip = true,
  opacity = 0.3,
  curveType = "monotone",
  className,
}: AreaChartProps) {
  return (
    <div className={cn("w-full", className)}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
          {showGrid && <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />}
          <XAxis
            dataKey={xKey}
            tick={{ fill: "#6b7280", fontSize: 12 }}
            axisLine={{ stroke: "#e5e7eb" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "#6b7280", fontSize: 12 }}
            axisLine={{ stroke: "#e5e7eb" }}
            tickLine={false}
          />
          {showTooltip && (
            <Tooltip
              contentStyle={{
                backgroundColor: "#fff",
                border: "1px solid #e5e7eb",
                borderRadius: "8px",
                boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
              }}
              labelStyle={{ color: "#374151", fontWeight: 600 }}
              itemStyle={{ color: "#6b7280" }}
            />
          )}
          {showLegend && <Legend />}
          {yKeys.map((key, index) => (
            <Area
              key={key}
              type={curveType}
              dataKey={key}
              name={labels?.[index] || key}
              stroke={colors[index % colors.length]}
              fill={colors[index % colors.length]}
              fillOpacity={opacity}
              strokeWidth={2}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ============================================
// PieChart Component
// ============================================

export interface PieChartData {
  name: string;
  value: number;
  [key: string]: any;
}

export interface PieChartProps {
  data: PieChartData[];
  nameKey?: string;
  valueKey?: string;
  colors?: string[];
  height?: number;
  showLegend?: boolean;
  showTooltip?: boolean;
  innerRadius?: number;
  outerRadius?: number;
  className?: string;
}

export function PieChartComponent({
  data,
  nameKey = "name",
  valueKey = "value",
  colors = CHART_COLORS,
  height = 300,
  showLegend = true,
  showTooltip = true,
  innerRadius = 60,
  outerRadius = 100,
  className,
}: PieChartProps) {
  return (
    <div className={cn("w-full", className)}>
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={innerRadius}
            outerRadius={outerRadius}
            fill="#8884d8"
            dataKey={valueKey}
            nameKey={nameKey}
            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
            labelLine={false}
          >
            {data.map((_, index) => (
              <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
            ))}
          </Pie>
          {showTooltip && (
            <Tooltip
              contentStyle={{
                backgroundColor: "#fff",
                border: "1px solid #e5e7eb",
                borderRadius: "8px",
                boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
              }}
              formatter={(value: number) => [value.toLocaleString(), ""]}
            />
          )}
          {showLegend && <Legend />}
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

// ============================================
// StatCard Component
// ============================================

export interface StatCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  trend?: "up" | "down" | "neutral";
  icon?: ReactNode;
  color?: "green" | "blue" | "amber" | "red" | "violet" | "pink" | "cyan" | "lime";
  className?: string;
}

export function StatCard({ title, value, change, changeLabel, trend = "neutral", icon, color = "green", className }: StatCardProps) {
  const colorClasses = {
    green: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
    blue: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    amber: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    red: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
    violet: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300",
    pink: "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300",
    cyan: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300",
    lime: "bg-lime-100 text-lime-700 dark:bg-lime-900/30 dark:text-lime-300",
  };

  const trendColors = {
    up: "text-green-600 dark:text-green-400",
    down: "text-red-600 dark:text-red-400",
    neutral: "text-gray-500 dark:text-gray-400",
  };

  const trendIcons = {
    up: "↑",
    down: "↓",
    neutral: "→",
  };

  return (
    <div className={cn("p-4 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700", className)}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
          <p className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
          {change !== undefined && (
            <p className={cn("mt-1 text-sm flex items-center gap-1", trendColors[trend])}>
              <span>{trendIcons[trend]}</span>
              <span>{Math.abs(change)}%</span>
              {changeLabel && <span className="text-gray-500 dark:text-gray-400">{changeLabel}</span>}
            </p>
          )}
        </div>
        {icon && (
          <div className={cn("p-3 rounded-lg", colorClasses[color])}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================
// TrendChart - Mini sparkline chart
// ============================================

export interface TrendChartProps {
  data: number[];
  color?: string;
  height?: number;
  showArea?: boolean;
  className?: string;
}

export function TrendChart({ data, color = "#16a34a", height = 40, showArea = true, className }: TrendChartProps) {
  const chartData = data.map((value, index) => ({ index, value }));

  return (
    <div className={cn("w-full", className)}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="trend-gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.3} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            fill="url(#trend-gradient)"
            fillOpacity={showArea ? 1 : 0}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}