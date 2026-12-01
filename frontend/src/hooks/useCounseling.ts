import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";

// Query keys
export const counselingKeys = {
  all: ["counseling"] as const,
  cases: (params?: Record<string, any>) => [...counselingKeys.all, "cases", params] as const,
  case: (id: string) => [...counselingKeys.all, "case", id] as const,
  interventions: (params?: Record<string, any>) => [...counselingKeys.all, "interventions", params] as const,
  referrals: (params?: Record<string, any>) => [...counselingKeys.all, "referrals", params] as const,
  followups: (params?: Record<string, any>) => [...counselingKeys.all, "followups", params] as const,
  dashboard: () => [...counselingKeys.all, "dashboard"] as const,
};

// Note: These are placeholder hooks - backend endpoints need to be implemented

export const useCases = (params?: { skip?: number; take?: number; studentId?: string; status?: string; counselorId?: string }) => {
  return useQuery({
    queryKey: counselingKeys.cases(params),
    queryFn: () => api.get("/counseling/cases", { params }).then(r => r.data),
    staleTime: 2 * 60 * 1000,
  });
};

export const useCase = (id: string) => {
  return useQuery({
    queryKey: counselingKeys.case(id),
    queryFn: () => api.get(`/counseling/cases/${id}`).then(r => r.data),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateCase = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/counseling/cases", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: counselingKeys.cases() }),
  });
};

export const useUpdateCase = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.put(`/counseling/cases/${id}`, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: counselingKeys.case(id) });
      queryClient.invalidateQueries({ queryKey: counselingKeys.cases() });
    },
  });
};

export const useInterventions = (params?: { skip?: number; take?: number; caseId?: string; studentId?: string; type?: string }) => {
  return useQuery({
    queryKey: counselingKeys.interventions(params),
    queryFn: () => api.get("/counseling/interventions", { params }).then(r => r.data),
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateIntervention = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/counseling/interventions", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: counselingKeys.interventions() }),
  });
};

export const useReferrals = (params?: { skip?: number; take?: number; studentId?: string; referredBy?: string; status?: string }) => {
  return useQuery({
    queryKey: counselingKeys.referrals(params),
    queryFn: () => api.get("/counseling/referrals", { params }).then(r => r.data),
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateReferral = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/counseling/referrals", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: counselingKeys.referrals() }),
  });
};

export const useFollowups = (params?: { skip?: number; take?: number; caseId?: string; studentId?: string; dueFrom?: string; dueTo?: string }) => {
  return useQuery({
    queryKey: counselingKeys.followups(params),
    queryFn: () => api.get("/counseling/followups", { params }).then(r => r.data),
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateFollowup = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/counseling/followups", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: counselingKeys.followups() }),
  });
};

export const useCounselingDashboard = () => {
  return useQuery({
    queryKey: counselingKeys.dashboard(),
    queryFn: () => api.get("/counseling/dashboard").then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};