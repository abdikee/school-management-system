import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";

// Query keys
export const inventoryKeys = {
  all: ["inventory"] as const,
  items: (params?: Record<string, any>) => [...inventoryKeys.all, "items", params] as const,
  item: (id: string) => [...inventoryKeys.all, "item", id] as const,
  categories: (params?: Record<string, any>) => [...inventoryKeys.all, "categories", params] as const,
  transactions: (params?: Record<string, any>) => [...inventoryKeys.all, "transactions", params] as const,
  dashboard: () => [...inventoryKeys.all, "dashboard"] as const,
};

// Note: These are placeholder hooks - backend endpoints need to be implemented

export const useInventoryItems = (params?: { skip?: number; take?: number; search?: string; categoryId?: string; status?: string }) => {
  return useQuery({
    queryKey: inventoryKeys.items(params),
    queryFn: () => api.get("/inventory/items", { params }).then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};

export const useInventoryItem = (id: string) => {
  return useQuery({
    queryKey: inventoryKeys.item(id),
    queryFn: () => api.get(`/inventory/items/${id}`).then(r => r.data),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateInventoryItem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/inventory/items", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: inventoryKeys.items() }),
  });
};

export const useUpdateInventoryItem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.put(`/inventory/items/${id}`, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.item(id) });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.items() });
    },
  });
};

export const useCategories = (params?: { skip?: number; take?: number }) => {
  return useQuery({
    queryKey: inventoryKeys.categories(params),
    queryFn: () => api.get("/inventory/categories", { params }).then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};

export const useTransactions = (params?: { skip?: number; take?: number; itemId?: string; type?: string; dateFrom?: string; dateTo?: string }) => {
  return useQuery({
    queryKey: inventoryKeys.transactions(params),
    queryFn: () => api.get("/inventory/transactions", { params }).then(r => r.data),
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/inventory/transactions", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.transactions() });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.items() });
    },
  });
};

export const useInventoryDashboard = () => {
  return useQuery({
    queryKey: inventoryKeys.dashboard(),
    queryFn: () => api.get("/inventory/dashboard").then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};