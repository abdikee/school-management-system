import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { financeApi, reportsApi } from "@/services/api";
import type { FeeStructure, Invoice, Payment, PaginatedResponse, FinanceDashboard, FeeCollectionReport } from "@/types/api";

// Query keys
export const financeKeys = {
  all: ["finance"] as const,
  feeStructures: (params?: Record<string, any>) => [...financeKeys.all, "fee-structures", params] as const,
  feeStructure: (id: string) => [...financeKeys.all, "fee-structure", id] as const,
  invoices: (params?: Record<string, any>) => [...financeKeys.all, "invoices", params] as const,
  invoice: (id: string) => [...financeKeys.all, "invoice", id] as const,
  payments: (params?: Record<string, any>) => [...financeKeys.all, "payments", params] as const,
  payment: (id: string) => [...financeKeys.all, "payment", id] as const,
  dashboard: (params?: Record<string, any>) => [...financeKeys.all, "dashboard", params] as const,
  feeCollectionReport: (params?: Record<string, any>) => [...financeKeys.all, "fee-collection-report", params] as const,
};

// ============================================
// FEE STRUCTURE QUERIES & MUTATIONS
// ============================================

export const useFeeStructures = (params?: {
  skip?: number;
  take?: number;
  academicYearId?: string;
  gradeLevelId?: string;
  isActive?: boolean;
  search?: string;
}) => {
  return useQuery({
    queryKey: financeKeys.feeStructures(params),
    queryFn: () => financeApi.getFeeStructures(params),
    staleTime: 5 * 60 * 1000,
  });
};

export const useFeeStructure = (id: string) => {
  return useQuery({
    queryKey: financeKeys.feeStructure(id),
    queryFn: () => financeApi.getFeeStructureById(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateFeeStructure = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: any) => financeApi.createFeeStructure(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.all });
    },
  });
};

export const useUpdateFeeStructure = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<FeeStructure> }) =>
      financeApi.updateFeeStructure(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: financeKeys.feeStructure(id) });
      queryClient.invalidateQueries({ queryKey: financeKeys.feeStructures() });
    },
  });
};

export const useDeleteFeeStructure = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => financeApi.deleteFeeStructure(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.feeStructures() });
    },
  });
};

// ============================================
// INVOICE QUERIES & MUTATIONS
// ============================================

export const useInvoices = (params?: {
  skip?: number;
  take?: number;
  studentId?: string;
  feeStructureId?: string;
  academicYearId?: string;
  status?: string;
  search?: string;
}) => {
  return useQuery({
    queryKey: financeKeys.invoices(params),
    queryFn: () => financeApi.getInvoices(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const useInvoice = (id: string) => {
  return useQuery({
    queryKey: financeKeys.invoice(id),
    queryFn: () => financeApi.getInvoiceById(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useGenerateInvoices = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { academicYearId: string; feeStructureId?: string; classId?: string; studentIds?: string[] }) =>
      financeApi.generateInvoices(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.invoices() });
    },
  });
};

export const useUpdateInvoice = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Invoice> }) =>
      financeApi.updateInvoice(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: financeKeys.invoice(id) });
      queryClient.invalidateQueries({ queryKey: financeKeys.invoices() });
    },
  });
};

export const useDeleteInvoice = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => financeApi.deleteInvoice(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.invoices() });
    },
  });
};

export const useSendInvoiceReminder = () => {
  return useMutation({
    mutationFn: (id: string) => financeApi.sendInvoiceReminder(id),
  });
};

// ============================================
// PAYMENT QUERIES & MUTATIONS
// ============================================

export const usePayments = (params?: {
  skip?: number;
  take?: number;
  invoiceId?: string;
  studentId?: string;
  paidAtFrom?: string;
  paidAtTo?: string;
  method?: string;
  search?: string;
}) => {
  return useQuery({
    queryKey: financeKeys.payments(params),
    queryFn: () => financeApi.getPayments(params),
    staleTime: 2 * 60 * 1000,
  });
};

export const usePayment = (id: string) => {
  return useQuery({
    queryKey: financeKeys.payment(id),
    queryFn: () => financeApi.getPaymentById(id),
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
};

export const useCreatePayment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { invoiceId: string; amount: number; method: string; reference?: string; notes?: string }) =>
      financeApi.createPayment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.payments() });
      queryClient.invalidateQueries({ queryKey: financeKeys.invoices() });
    },
  });
};

export const useUpdatePayment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Payment> }) =>
      financeApi.updatePayment(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: financeKeys.payment(id) });
      queryClient.invalidateQueries({ queryKey: financeKeys.payments() });
    },
  });
};

export const useDeletePayment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => financeApi.deletePayment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.payments() });
      queryClient.invalidateQueries({ queryKey: financeKeys.invoices() });
    },
  });
};

export const useGenerateReceipt = () => {
  return useMutation({
    mutationFn: (id: string) => financeApi.generateReceipt(id),
  });
};

// ============================================
// DASHBOARD & REPORTS
// ============================================

export const useFinanceDashboard = (params?: {
  schoolId?: string;
  academicYearId?: string;
  dateFrom?: string;
  dateTo?: string;
}) => {
  return useQuery<FinanceDashboard>({
    queryKey: financeKeys.dashboard(params),
    queryFn: () => reportsApi.getFinanceDashboard(params),
    staleTime: 5 * 60 * 1000,
  });
};

export const useFeeCollectionReport = (params?: {
  schoolId?: string;
  academicYearId?: string;
  feeStructureId?: string;
  dateFrom?: string;
  dateTo?: string;
}) => {
  return useQuery<FeeCollectionReport>({
    queryKey: financeKeys.feeCollectionReport(params),
    queryFn: () => reportsApi.getFeeCollectionReport(params),
    staleTime: 5 * 60 * 1000,
  });
};

// ============================================
// EXPORTS
// ============================================

export const useExportFinance = () => {
  return useMutation({
    mutationFn: (params?: { schoolId?: string; academicYearId?: string; feeStructureId?: string; dateFrom?: string; dateTo?: string }) =>
      reportsApi.exportFinance(params),
  });
};