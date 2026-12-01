import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";

// Query keys
export const disciplineKeys = {
  all: ["discipline"] as const,
  incidents: (params?: Record<string, any>) => [...disciplineKeys.all, "incidents", params] as const,
  incident: (id: string) => [...disciplineKeys.all, "incident", id] as const,
  actions: (params?: Record<string, any>) => [...disciplineKeys.all, "actions", params] as const,
  dashboard: () => [...disciplineKeys.all, "dashboard"] as const,
};

// Note: These are placeholder hooks - backend endpoints need to be implemented

export const useIncidents = (params?: { skip?: number; take?: number; studentId?: string; type?: string; status?: string; dateFrom?: string; dateTo?: string }) => {
  return useQuery({
    queryKey: disciplineKeys.incidents(params),
    queryFn: () => api.get("/discipline/incidents", { params }).then(r => r.data),
    staleTime: 2 * 60 * 1000,
  });
};

export const useIncident = (id: string) => {
  return useQuery({
    queryKey: disciplineKeys.incident(id),
    queryFn: () => api.get(`/discipline/incidents/${id}`).then(r => r.data),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateIncident = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/discipline/incidents", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: disciplineKeys.incidents() }),
  });
};

export const useUpdateIncident = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.put(`/discipline/incidents/${id}`, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: disciplineKeys.incident(id) });
      queryClient.invalidateQueries({ queryKey: disciplineKeys.incidents() });
    },
  });
};

export const useDisciplineActions = (params?: { skip?: number; take?: number; incidentId?: string; studentId?: string; type?: string }) => {
  return useQuery({
    queryKey: disciplineKeys.actions(params),
    queryFn: () => api.get("/discipline/actions", { params }).then(r => r.data),
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateAction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/discipline/actions", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: disciplineKeys.actions() }),
  });
};

export const useDisciplineDashboard = () => {
  return useQuery({
    queryKey: disciplineKeys.dashboard(),
    queryFn: () => api.get("/discipline/dashboard").then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};