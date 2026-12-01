import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";

// Query keys
export const hrKeys = {
  all: ["hr"] as const,
  employees: (params?: Record<string, any>) => [...hrKeys.all, "employees", params] as const,
  employee: (id: string) => [...hrKeys.all, "employee", id] as const,
  attendance: (params?: Record<string, any>) => [...hrKeys.all, "attendance", params] as const,
  leave: (params?: Record<string, any>) => [...hrKeys.all, "leave", params] as const,
  leaveRequest: (id: string) => [...hrKeys.all, "leave-request", id] as const,
  payroll: (params?: Record<string, any>) => [...hrKeys.all, "payroll", params] as const,
  dashboard: () => [...hrKeys.all, "dashboard"] as const,
};

// Note: These are placeholder hooks - backend endpoints need to be implemented

export const useEmployees = (params?: { skip?: number; take?: number; search?: string; departmentId?: string; status?: string }) => {
  return useQuery({
    queryKey: hrKeys.employees(params),
    queryFn: () => api.get("/hr/employees", { params }).then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};

export const useEmployee = (id: string) => {
  return useQuery({
    queryKey: hrKeys.employee(id),
    queryFn: () => api.get(`/hr/employees/${id}`).then(r => r.data),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateEmployee = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/hr/employees", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: hrKeys.employees() }),
  });
};

export const useUpdateEmployee = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.put(`/hr/employees/${id}`, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: hrKeys.employee(id) });
      queryClient.invalidateQueries({ queryKey: hrKeys.employees() });
    },
  });
};

export const useHRAttendance = (params?: { skip?: number; take?: number; employeeId?: string; dateFrom?: string; dateTo?: string }) => {
  return useQuery({
    queryKey: hrKeys.attendance(params),
    queryFn: () => api.get("/hr/attendance", { params }).then(r => r.data),
    staleTime: 2 * 60 * 1000,
  });
};

export const useLeaveRequests = (params?: { skip?: number; take?: number; employeeId?: string; status?: string; type?: string }) => {
  return useQuery({
    queryKey: hrKeys.leave(params),
    queryFn: () => api.get("/hr/leave", { params }).then(r => r.data),
    staleTime: 2 * 60 * 1000,
  });
};

export const useLeaveRequest = (id: string) => {
  return useQuery({
    queryKey: hrKeys.leaveRequest(id),
    queryFn: () => api.get(`/hr/leave/${id}`).then(r => r.data),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateLeaveRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/hr/leave", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: hrKeys.leave() }),
  });
};

export const useApproveLeaveRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { status: "APPROVED" | "REJECTED"; notes?: string } }) =>
      api.put(`/hr/leave/${id}/approve`, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: hrKeys.leave() }),
  });
};

export const usePayroll = (params?: { skip?: number; take?: number; employeeId?: string; month?: string; year?: number }) => {
  return useQuery({
    queryKey: hrKeys.payroll(params),
    queryFn: () => api.get("/hr/payroll", { params }).then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};

export const useHRDashboard = () => {
  return useQuery({
    queryKey: hrKeys.dashboard(),
    queryFn: () => api.get("/hr/dashboard").then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};