import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { communicationApi } from "@/services/api";
import type { Notification, NotificationChannel } from "@/types/api";

// Query keys
export const notificationKeys = {
  all: ["notifications"] as const,
  list: (params?: Record<string, any>) => [...notificationKeys.all, "list", params] as const,
  unreadCount: () => [...notificationKeys.all, "unread-count"] as const,
  preferences: () => [...notificationKeys.all, "preferences"] as const,
};

// ============================================
// NOTIFICATION QUERIES & MUTATIONS
// ============================================

export const useNotifications = (params?: {
  skip?: number;
  take?: number;
  isRead?: boolean;
  type?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}) => {
  return useQuery({
    queryKey: notificationKeys.list(params),
    queryFn: () => communicationApi.getNotifications(params),
    staleTime: 30 * 1000, // 30 seconds for real-time feel
    refetchInterval: 60 * 1000, // Refetch every minute
  });
};

export const useUnreadNotificationCount = () => {
  return useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: () => communicationApi.getUnreadNotificationCount(),
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });
};

export const useMarkNotificationAsRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => communicationApi.markNotificationAsRead(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.list() });
      queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
    },
  });
};

export const useMarkAllNotificationsAsRead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => communicationApi.markAllNotificationsAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.list() });
      queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
    },
  });
};

export const useDeleteNotification = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => communicationApi.deleteNotification(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.list() });
      queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCount() });
    },
  });
};

// ============================================
// NOTIFICATION PREFERENCES
// ============================================

export const useNotificationPreferences = () => {
  return useQuery({
    queryKey: notificationKeys.preferences(),
    queryFn: () => communicationApi.getNotifications({ take: 1 }).then(() => ({})), // Placeholder
    staleTime: 5 * 60 * 1000,
  });
};

export const useUpdateNotificationPreferences = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (preferences: Record<string, NotificationChannel[]>) =>
      communicationApi.sendNotification({
        userId: "", // Would be current user
        type: "SYSTEM",
        title: "Preferences Updated",
        body: "Notification preferences have been updated",
        channels: ["IN_APP"],
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.preferences() });
    },
  });
};

// ============================================
// REAL-TIME HOOKS (using polling for now)
// ============================================

export const useRealTimeNotifications = (enabled = true) => {
  const { data: notifications, isLoading, error } = useNotifications({ isRead: false, take: 10 });
  const { data: unreadCount } = useUnreadNotificationCount();

  return {
    notifications: notifications?.data || [],
    unreadCount: unreadCount || 0,
    isLoading,
    error,
  };
};