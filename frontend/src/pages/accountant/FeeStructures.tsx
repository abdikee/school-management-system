import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  LoadingState,
  EmptyState,
  ErrorState,
  ConfirmDialog,
} from "@/components/feedback/Feedback";
import { DataTable, Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { financeApi } from "@/services/api";
import type { FeeStructure } from "@/types/api";

interface FeeStructureFormData {
  name: string;
  amount: string;
  frequency: string;
  academicYearId: string;
  isActive: boolean;
}

const EMPTY_FORM: FeeStructureFormData = {
  name: "",
  amount: "",
  frequency: "ANNUAL",
  academicYearId: "",
  isActive: true,
};

export function AccountantFeeStructures() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<FeeStructure | null>(null);
  const [form, setForm] = useState<FeeStructureFormData>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<FeeStructure | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["fee-structures", page, pageSize],
    queryFn: () => financeApi.getFeeStructures({ skip: (page - 1) * pageSize, take: pageSize }),
  });

  const createMutation = useMutation({
    mutationFn: (payload: Partial<FeeStructure>) => financeApi.createFeeStructure(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fee-structures"] });
      toast.success("Fee structure created.");
      setDialogOpen(false);
    },
    onError: () => toast.error("Failed to create fee structure."),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<FeeStructure> }) =>
      financeApi.updateFeeStructure(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fee-structures"] });
      toast.success("Fee structure updated.");
      setDialogOpen(false);
    },
    onError: () => toast.error("Failed to update fee structure."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => financeApi.deleteFeeStructure(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fee-structures"] });
      toast.success("Fee structure deleted.");
      setDeleteTarget(null);
    },
    onError: () => toast.error("Failed to delete fee structure."),
  });

  function openCreate() {
    setEditTarget(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEdit(row: FeeStructure) {
    setEditTarget(row);
    setForm({
      name: row.name,
      amount: String(row.amount),
      frequency: row.frequency,
      academicYearId: row.academicYearId,
      isActive: row.isActive,
    });
    setDialogOpen(true);
  }

  function handleSubmit() {
    const payload = {
      name: form.name,
      amount: parseFloat(form.amount),
      frequency: form.frequency as FeeStructure["frequency"],
      academicYearId: form.academicYearId || undefined,
      isActive: form.isActive,
    };
    if (editTarget) {
      updateMutation.mutate({ id: editTarget.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;

  const columns: Column<FeeStructure>[] = [
    { key: "name", header: "Name", sortable: true },
    {
      key: "gradeLevel",
      header: "Grade Level",
      accessor: (row) => row.gradeLevel?.name ?? "—",
    },
    {
      key: "academicYear",
      header: "Academic Year",
      accessor: (row) => row.academicYear?.name ?? "—",
    },
    {
      key: "amount",
      header: "Amount (ETB)",
      accessor: (row) => `ETB ${row.amount.toLocaleString()}`,
      align: "right",
    },
    {
      key: "frequency",
      header: "Type",
      accessor: (row) => row.frequency.replace("_", " "),
    },
    {
      key: "isActive",
      header: "Status",
      accessor: (row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
            row.isActive
              ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
              : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
          }`}
        >
          {row.isActive ? "Active" : "Inactive"}
        </span>
      ),
    },
  ];

  if (isLoading) return <LoadingState message="Loading fee structures..." />;
  if (isError)
    return (
      <ErrorState
        message="Failed to load fee structures."
        onRetry={() => refetch()}
      />
    );

  const rows = data?.data ?? [];
  const total = data?.meta?.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee Structures"
        description="Manage school fee structures by grade level and academic year"
        action={
          <Button onClick={openCreate} className="gap-2">
            <Plus className="h-4 w-4" />
            Add Fee Structure
          </Button>
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          title="No fee structures found"
          description="Create a fee structure to start generating invoices."
          illustration="document"
          action={{ label: "Add Fee Structure", onClick: openCreate }}
        />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(row) => row.id}
          pagination={{
            page,
            pageSize,
            total,
            onPageChange: setPage,
            onPageSizeChange: (s) => { setPageSize(s); setPage(1); },
          }}
          actions={(row) => (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openEdit(row)}
                aria-label={`Edit ${row.name}`}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteTarget(row)}
                aria-label={`Delete ${row.name}`}
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
        />
      )}

      {/* Add / Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editTarget ? "Edit Fee Structure" : "New Fee Structure"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="fs-name">Name</Label>
              <Input
                id="fs-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Grade 9 Annual Tuition"
              />
            </div>
            <div>
              <Label htmlFor="fs-amount">Amount (ETB)</Label>
              <Input
                id="fs-amount"
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                placeholder="0.00"
              />
            </div>
            <div>
              <Label htmlFor="fs-frequency">Type / Frequency</Label>
              <Select
                value={form.frequency}
                onValueChange={(v) => setForm((f) => ({ ...f, frequency: v }))}
              >
                <SelectTrigger id="fs-frequency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ONE_TIME">One-time (Registration)</SelectItem>
                  <SelectItem value="ANNUAL">Annual (Tuition)</SelectItem>
                  <SelectItem value="SEMI_ANNUAL">Semi-annual</SelectItem>
                  <SelectItem value="QUARTERLY">Quarterly</SelectItem>
                  <SelectItem value="MONTHLY">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="fs-academicYear">Academic Year ID</Label>
              <Input
                id="fs-academicYear"
                value={form.academicYearId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, academicYearId: e.target.value }))
                }
                placeholder="Academic year ID"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                id="fs-active"
                type="checkbox"
                checked={form.isActive}
                onChange={(e) =>
                  setForm((f) => ({ ...f, isActive: e.target.checked }))
                }
                className="h-4 w-4 rounded border-gray-300 text-green-600"
              />
              <Label htmlFor="fs-active">Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={isSaving || !form.name || !form.amount}>
              {isSaving ? "Saving…" : editTarget ? "Save Changes" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Fee Structure"
        description={`Delete "${deleteTarget?.name}"? This cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
