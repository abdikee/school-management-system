import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/services/api";

// Query keys
export const libraryKeys = {
  all: ["library"] as const,
  books: (params?: Record<string, any>) => [...libraryKeys.all, "books", params] as const,
  book: (id: string) => [...libraryKeys.all, "book", id] as const,
  copies: (params?: Record<string, any>) => [...libraryKeys.all, "copies", params] as const,
  copy: (id: string) => [...libraryKeys.all, "copy", id] as const,
  loans: (params?: Record<string, any>) => [...libraryKeys.all, "loans", params] as const,
  loan: (id: string) => [...libraryKeys.all, "loan", id] as const,
  reservations: (params?: Record<string, any>) => [...libraryKeys.all, "reservations", params] as const,
  overdue: (params?: Record<string, any>) => [...libraryKeys.all, "overdue", params] as const,
  fines: (params?: Record<string, any>) => [...libraryKeys.all, "fines", params] as const,
  dashboard: () => [...libraryKeys.all, "dashboard"] as const,
  reports: (params?: Record<string, any>) => [...libraryKeys.all, "reports", params] as const,
};

// Note: These are placeholder hooks - backend endpoints need to be implemented

export const useBooks = (params?: { skip?: number; take?: number; search?: string; author?: string; category?: string }) => {
  return useQuery({
    queryKey: libraryKeys.books(params),
    queryFn: () => api.get("/library/books", { params }).then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};

export const useBook = (id: string) => {
  return useQuery({
    queryKey: libraryKeys.book(id),
    queryFn: () => api.get(`/library/books/${id}`).then(r => r.data),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateBook = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/library/books", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: libraryKeys.books() }),
  });
};

export const useUpdateBook = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.put(`/library/books/${id}`, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: libraryKeys.book(id) });
      queryClient.invalidateQueries({ queryKey: libraryKeys.books() });
    },
  });
};

export const useDeleteBook = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/library/books/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: libraryKeys.books() }),
  });
};

export const useCopies = (params?: { skip?: number; take?: number; bookId?: string; status?: string }) => {
  return useQuery({
    queryKey: libraryKeys.copies(params),
    queryFn: () => api.get("/library/copies", { params }).then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};

export const useLoans = (params?: { skip?: number; take?: number; studentId?: string; copyId?: string; status?: string }) => {
  return useQuery({
    queryKey: libraryKeys.loans(params),
    queryFn: () => api.get("/library/loans", { params }).then(r => r.data),
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreateLoan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { copyId: string; studentId: string; dueDate: string }) => api.post("/library/loans", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: libraryKeys.loans() }),
  });
};

export const useReturnLoan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.put(`/library/loans/${id}/return`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: libraryKeys.loans() }),
  });
};

export const useReservations = (params?: { skip?: number; take?: number; studentId?: string; bookId?: string; status?: string }) => {
  return useQuery({
    queryKey: libraryKeys.reservations(params),
    queryFn: () => api.get("/library/reservations", { params }).then(r => r.data),
    staleTime: 2 * 60 * 1000,
  });
};

export const useOverdue = (params?: { skip?: number; take?: number; classId?: string }) => {
  return useQuery({
    queryKey: libraryKeys.overdue(params),
    queryFn: () => api.get("/library/overdue", { params }).then(r => r.data),
    staleTime: 2 * 60 * 1000,
  });
};

export const useFines = (params?: { skip?: number; take?: number; studentId?: string; status?: string }) => {
  return useQuery({
    queryKey: libraryKeys.fines(params),
    queryFn: () => api.get("/library/fines", { params }).then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};

export const useLibraryDashboard = () => {
  return useQuery({
    queryKey: libraryKeys.dashboard(),
    queryFn: () => api.get("/library/dashboard").then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};

export const useLibraryReports = (params?: { reportType: string; dateFrom?: string; dateTo?: string }) => {
  return useQuery({
    queryKey: libraryKeys.reports(params),
    queryFn: () => api.get("/library/reports", { params }).then(r => r.data),
    staleTime: 5 * 60 * 1000,
  });
};