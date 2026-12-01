import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";

// Query keys
export const calendarKeys = {
  all: ["calendar"] as const,
  events: (params?: Record<string, any>) => [...calendarKeys.all, "events", params] as const,
  event: (id: string) => [...calendarKeys.all, "event", id] as const,
  holidays: (params?: Record<string, any>) => [...calendarKeys.all, "holidays", params] as const,
  academicEvents: (params?: Record<string, any>) => [...calendarKeys.all, "academic-events", params] as const,
};

// Note: These are placeholder hooks - backend endpoints need to be implemented

export const useEvents = (params?: { skip?: number; take?: number; dateFrom?: string; dateTo?: string; type?: string; targetRoles?: string[] }) => {
  return useQuery({
    queryKey: calendarKeys.events(params),
    queryFn: () => api.get("/calendar/events", { params }).then(r => r.data),
    staleTime: 2 * 60 * 1000,
  });
};

export const useEvent = (id: string) => {
  return useQuery({
    queryKey: calendarKeys.event(id),
    queryFn: () => api.get(`/calendar/events/${id}`).then(r => r.data),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateEvent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/calendar/events", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: calendarKeys.events() }),
  });
};

export const useUpdateEvent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.put(`/calendar/events/${id}`, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: calendarKeys.event(id) });
      queryClient.invalidateQueries({ queryKey: calendarKeys.events() });
    },
  });
};

export const useDeleteEvent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/calendar/events/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: calendarKeys.events() }),
  });
};

export const useHolidays = (params?: { skip?: number; take?: number; academicYearId?: string }) => {
  return useQuery({
    queryKey: calendarKeys.holidays(params),
    queryFn: () => api.get("/calendar/holidays", { params }).then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};

export const useAcademicEvents = (params?: { skip?: number; take?: number; academicYearId?: string; type?: string }) => {
  return useQuery({
    queryKey: calendarKeys.academicEvents(params),
    queryFn: () => api.get("/calendar/academic-events", { params }).then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};