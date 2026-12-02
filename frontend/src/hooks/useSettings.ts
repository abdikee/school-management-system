import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { PaginatedResponse } from "@/types/api";

// Settings types
export interface SchoolSettings {
  // Language settings
  defaultLanguage: string;
  supportedLanguages: string[];

  // Date/Time formats
  dateFormat: "gregorian" | "ethiopian" | "both";
  timeFormat: "12h" | "24h";
  numberFormat: "western" | "ethiopic";

  // Calendar settings
  currency: string;
  ethiopianCalendarEnabled: boolean;
  gregorianCalendarEnabled: boolean;
  weekStartDay: 0 | 1 | 6;
  firstDayOfYear: string; // MM-DD format

  // Metadata
  createdAt?: string;
  updatedAt?: string;
}

const DEFAULT_SETTINGS: SchoolSettings = {
  defaultLanguage: "en",
  supportedLanguages: ["en", "am", "om"],
  dateFormat: "both",
  timeFormat: "12h",
  numberFormat: "western",
  currency: "ETB",
  ethiopianCalendarEnabled: true,
  gregorianCalendarEnabled: true,
  weekStartDay: 0,
  firstDayOfYear: "09-11",
};

const SETTINGS_KEY = "school-settings";

function getStorageKey(schoolId: string): string {
  return `${SETTINGS_KEY}-${schoolId}`;
}

// LocalStorage-based implementation (will be replaced with API calls when backend is ready)
export function useSettings(schoolId: string) {
  return useQuery({
    queryKey: ["settings", schoolId],
    queryFn: async () => {
      if (!schoolId) return DEFAULT_SETTINGS;

      // Try to get from localStorage first
      const stored = localStorage.getItem(getStorageKey(schoolId));
      if (stored) {
        try {
          return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
        } catch {
          return DEFAULT_SETTINGS;
        }
      }

      // TODO: Replace with actual API call when backend is ready
      // const response = await fetch(`/api/schools/${schoolId}/settings`);
      // return response.json();

      return DEFAULT_SETTINGS;
    },
    enabled: !!schoolId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ schoolId, data }: { schoolId: string; data: Partial<SchoolSettings> }) => {
      if (!schoolId) throw new Error("School ID is required");

      // Get current settings
      const stored = localStorage.getItem(getStorageKey(schoolId));
      let currentSettings: SchoolSettings = DEFAULT_SETTINGS;

      if (stored) {
        try {
          currentSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
        } catch {
          currentSettings = DEFAULT_SETTINGS;
        }
      }

      // Merge with new data
      const updatedSettings = { ...currentSettings, ...data };

      // Save to localStorage
      localStorage.setItem(getStorageKey(schoolId), JSON.stringify(updatedSettings));

      // TODO: Replace with actual API call when backend is ready
      // await fetch(`/api/schools/${schoolId}/settings`, {
      //   method: "PUT",
      //   headers: { "Content-Type": "application/json" },
      //   body: JSON.stringify(data),
      // });

      return updatedSettings;
    },
    onSuccess: (data, { schoolId }) => {
      queryClient.setQueryData(["settings", schoolId], data);
    },
  });
}

export function useSettingsByCategory(schoolId: string, category: string) {
  // For future use when settings are categorized in the backend
  return useSettings(schoolId);
}