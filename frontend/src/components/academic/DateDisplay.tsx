import { useMemo } from "react";
import { Calendar, Globe } from "lucide-react";
import { useSettings } from "@/hooks/useSettings";
import { useAuth } from "@/context/AuthContext";

interface DateDisplayProps {
  date: string | Date;
  format?: "gregorian" | "ethiopian" | "both" | "short" | "long" | "relative";
  showTime?: boolean;
  timeFormat?: "12h" | "24h";
  className?: string;
  fallback?: string;
}

/**
 * Ethiopian Calendar conversion utilities
 * Based on the Ethiopian calendar which is 7-8 years behind Gregorian
 * and has 13 months (12 months of 30 days + 1 month of 5/6 days)
 */
const ETHIOPIAN_MONTHS = [
  "Mäskäräm", "Ṭǝqǝmt", "Ḫǝdar", "Tahəsas", "Tǝrr", "Yäkkatit",
  "Mägabit", "Miyazya", "Ginbot", "Säne", "Ḥamle", "Nähasä", "Paguemain"
];

const ETHIOPIAN_MONTHS_AMHARIC = [
  "መስከረም", "ጥቅምት", "ህዳር", "ታህሳስ", "ጥር", "የካቲት",
  "መጋቢት", "ሚያዚያ", "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጳጉሜን"
];

function gregorianToEthiopian(gregorianDate: Date): { year: number; month: number; day: number } {
  // Simplified conversion - in production use a proper library
  const gYear = gregorianDate.getFullYear();
  const gMonth = gregorianDate.getMonth() + 1; // 1-12
  const gDay = gregorianDate.getDate();

  // Ethiopian New Year (Enkutatash) is typically September 11 or 12
  // This is a simplified conversion
  let eYear = gYear - 8;
  let eMonth = gMonth - 3;
  let eDay = gDay;

  if (eMonth <= 0) {
    eMonth += 12;
    eYear -= 1;
  }

  // Adjust for Ethiopian month lengths (all 30 days except last month)
  // This is very simplified - real conversion is more complex
  if (eMonth === 13 && eDay > 5) {
    eDay = 5;
  }

  return { year: eYear, month: eMonth, day: eDay };
}

function formatEthiopianDate(date: Date, locale: "en" | "am" = "en", includeTime = false, timeFormat: "12h" | "24h" = "12h"): string {
  const { year, month, day } = gregorianToEthiopian(date);
  const months = locale === "am" ? ETHIOPIAN_MONTHS_AMHARIC : ETHIOPIAN_MONTHS;
  const monthName = months[month - 1] || `Month ${month}`;

  let result = `${monthName} ${day}, ${year}`;

  if (includeTime) {
    const timeStr = timeFormat === "24h"
      ? date.toLocaleTimeString(locale === "am" ? "am-ET" : "en-GB", { hour: "2-digit", minute: "2-digit", hour12: false })
      : date.toLocaleTimeString(locale === "am" ? "am-ET" : "en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
    result += ` ${timeStr}`;
  }

  return result;
}

function formatGregorianDate(date: Date, locale: "en" | "am" = "en", format: "short" | "long" = "short", includeTime = false, timeFormat: "12h" | "24h" = "12h"): string {
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: format === "long" ? "long" : "short",
    day: "numeric",
  };

  if (includeTime) {
    options.hour = "2-digit";
    options.minute = "2-digit";
    options.hour12 = timeFormat === "12h";
  }

  return date.toLocaleDateString(locale === "am" ? "am-ET" : "en-US", options);
}

function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMinutes = Math.floor(diffMs / (1000 * 60));

  if (diffDays > 30) {
    const diffMonths = Math.floor(diffDays / 30);
    return `${diffMonths} month${diffMonths > 1 ? "s" : ""} ago`;
  }
  if (diffDays > 0) {
    return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
  }
  if (diffHours > 0) {
    return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
  }
  if (diffMinutes > 0) {
    return `${diffMinutes} minute${diffMinutes > 1 ? "s" : ""} ago`;
  }
  return "Just now";
}

export function DateDisplay({
  date,
  format = "both",
  showTime = false,
  timeFormat = "12h",
  className = "",
  fallback = "Invalid date",
}: DateDisplayProps) {
  const { user } = useAuth();
  const schoolId = user?.schoolId;
  const { data: settingsResponse } = useSettings(schoolId || "");

  const settings = settingsResponse?.data || {
    dateFormat: "both",
    timeFormat: "12h",
    defaultLanguage: "en",
  };

  const parsedDate = useMemo(() => {
    const d = new Date(date);
    return isNaN(d.getTime()) ? null : d;
  }, [date]);

  const locale = settings.defaultLanguage === "am" ? "am" : "en";

  if (!parsedDate) {
    return <span className={`text-gray-400 ${className}`}>{fallback}</span>;
  }

  // Use settings if format not explicitly provided
  const effectiveFormat = format === "both" ? settings.dateFormat : format;
  const effectiveTimeFormat = timeFormat === "12h" ? settings.timeFormat : timeFormat;

  const showTimeEffective = showTime || effectiveFormat !== "relative";

  if (effectiveFormat === "relative") {
    return (
      <span className={className} title={formatGregorianDate(parsedDate, locale, "long", true, effectiveTimeFormat)}>
        {formatRelativeTime(parsedDate)}
      </span>
    );
  }

  const gregorianStr = formatGregorianDate(parsedDate, locale, format === "long" ? "long" : "short", showTimeEffective, effectiveTimeFormat);
  const ethiopianStr = formatEthiopianDate(parsedDate, locale, showTimeEffective, effectiveTimeFormat);

  if (effectiveFormat === "ethiopian") {
    return (
      <span className={className} title={gregorianStr}>
        <Calendar className="inline h-3.5 w-3.5 mr-1" />
        {ethiopianStr}
      </span>
    );
  }

  if (effectiveFormat === "gregorian") {
    return (
      <span className={className} title={ethiopianStr}>
        <Calendar className="inline h-3.5 w-3.5 mr-1" />
        {gregorianStr}
      </span>
    );
  }

  // Both format
  return (
    <span className={`flex flex-col gap-0.5 ${className}`}>
      <span className="flex items-center gap-1">
        <Calendar className="h-3.5 w-3.5 text-blue-500" />
        <span className="font-medium">{gregorianStr}</span>
      </span>
      <span className="flex items-center gap-1 ml-5">
        <Globe className="h-3.5 w-3.5 text-green-500" />
        <span className="text-sm text-gray-600 dark:text-gray-400">{ethiopianStr}</span>
      </span>
    </span>
  );
}

/**
 * Hook for getting formatted date strings programmatically
 */
export function useDateFormatter() {
  const { user } = useAuth();
  const schoolId = user?.schoolId;
  const { data: settingsResponse } = useSettings(schoolId || "");

  const settings = settingsResponse?.data || {
    dateFormat: "both",
    timeFormat: "12h",
    defaultLanguage: "en",
  };

  const locale = settings.defaultLanguage === "am" ? "am" : "en";

  const format = (date: string | Date, options?: {
    format?: "gregorian" | "ethiopian" | "both" | "short" | "long" | "relative";
    showTime?: boolean;
    timeFormat?: "12h" | "24h";
  }) => {
    const parsedDate = new Date(date);
    if (isNaN(parsedDate.getTime())) return "Invalid date";

    const formatType = options?.format || settings.dateFormat;
    const showTime = options?.showTime ?? false;
    const timeFormat = options?.timeFormat || settings.timeFormat;

    if (formatType === "relative") {
      return formatRelativeTime(parsedDate);
    }

    const gregorianStr = formatGregorianDate(parsedDate, locale, formatType === "long" ? "long" : "short", showTime, timeFormat);
    const ethiopianStr = formatEthiopianDate(parsedDate, locale, showTime, timeFormat);

    if (formatType === "ethiopian") return ethiopianStr;
    if (formatType === "gregorian") return gregorianStr;
    return { gregorian: gregorianStr, ethiopian: ethiopianStr };
  };

  return { format, locale, settings };
}

/**
 * Standalone Ethiopian date converter for use in other components
 */
export function toEthiopianDate(date: Date | string): { year: number; month: number; day: number; monthName: string; monthNameAmharic: string } {
  const d = typeof date === "string" ? new Date(date) : date;
  const { year, month, day } = gregorianToEthiopian(d);
  return {
    year,
    month,
    day,
    monthName: ETHIOPIAN_MONTHS[month - 1] || `Month ${month}`,
    monthNameAmharic: ETHIOPIAN_MONTHS_AMHARIC[month - 1] || `ወር ${month}`,
  };
}

/**
 * Format a date range (e.g., for academic periods, semesters)
 */
export function formatDateRange(startDate: string | Date, endDate: string | Date, options?: {
  format?: "gregorian" | "ethiopian" | "both";
  locale?: "en" | "am";
}): string {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const locale = options?.locale || "en";
  const format = options?.format || "both";

  if (isNaN(start.getTime()) || isNaN(end.getTime())) return "Invalid date range";

  if (format === "ethiopian") {
    const startEth = formatEthiopianDate(start, locale);
    const endEth = formatEthiopianDate(end, locale);
    return `${startEth} – ${endEth}`;
  }

  if (format === "gregorian") {
    const startGreg = formatGregorianDate(start, locale, "short");
    const endGreg = formatGregorianDate(end, locale, "short");
    return `${startGreg} – ${endGreg}`;
  }

  const startGreg = formatGregorianDate(start, locale, "short");
  const endGreg = formatGregorianDate(end, locale, "short");
  const startEth = formatEthiopianDate(start, locale);
  const endEth = formatEthiopianDate(end, locale);

  return `${startGreg} – ${endGreg} / ${startEth} – ${endEth}`;
}