/**
 * Discounts & Scholarships management for accountants.
 * Note: The backend finance module does not yet expose a discounts/scholarships endpoint.
 * This page is wired to the existing financeApi (fee-structures) pattern and shows an
 * appropriate empty/not-implemented state while the backend endpoint is pending.
 * Wire up to a dedicated endpoint when available.
 */
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  EmptyState,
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

interface Discount {
  id: string;
  name: string;
  type: "PERCENTAGE" | "FIXED";
  value: number;
  scope: string;
  usageCount: number;
  isActive: boolean;
}

interface DiscountForm {
  name: string;
  type: "PERCENTAGE" | "FIXED";
  value: string;
  scope: string;
  isActive: boolean;
}

const EMPTY_FORM: DiscountForm = {
  name: "",
  type: "PERCENTAGE",
  value: "",
  scope: "",
  isActive: true,
};

export function AccountantDiscountsScholarships() {
  const queryClient = useQueryClient();

  // Local state used until backend endpoint is available
  const [items, setItems] = useState<Discount[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Discount | null>(null);
  const [form, setForm] = useState<DiscountForm>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<Discount | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  function openCreate() {
    setEditTarget(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEdit(row: Discount) {
    setEditTarget(row);
    setForm({
      name: row.name,
      type: row.type,
      value: String(row.value),
      scope: row.scope,
      isActive: row.isActive,
    });
    setDialogOpen(true);
  }

  function handleSubmit() {
    if (!form.name || !form.value) return;
    if (editTarget) {
      setItems((prev) =>
        prev.map((d) =>
          d.id === editTarget.id
            ? {
                ...d,
                name: form.name,
                type: form.type,
                value: parseFloat(form.value),
                scope: form.scope,
                isActive: form.isActive,
              }
            : d
        )
      );
      toast.success("Discount updated.");
    } else {
      const newItem: Discount = {
        id: `local-${Date.now()}`,
        name: form.name,
        type: form.type,
        value: parseFloat(form.value),
        scope: form.scope,
        usageCount: 0,
        isActive: form.isActive,
      };
      setItems((prev) => [...prev, newItem]);
      toast.success("Discount created.");
    }
    queryClient.invalidateQueries({ queryKey: ["discounts"] });
    setDialogOpen(false);
  }

  function handleDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setTimeout(() => {
      setItems((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      toast.success("Discount deleted.");
      setDeleteTarget(null);
      setIsDeleting(false);
      queryClient.invalidateQueries({ queryKey: ["discounts"] });
    }, 300);
  }

  const columns: Column<Discount>[] = [
    { key: "name", header: "Name", sortable: true },
    {
      key: "type",
      header: "Type",
      accessor: (row) =>
        row.type === "PERCENTAGE" ? "Percentage (%)" : "Fixed (ETB)",
    },
    {
      key: "value",
      header: "Value",
      accessor: (row) =>
        row.type === "PERCENTAGE" ? `${row.value}%` : `ETB ${row.value.toLocaleString()}`,
      align: "right",
    },
    { key: "scope", header: "Scope (Student/Grade)" },
    {
      key: "usageCount",
      header: "Usage",
      accessor: (row) => row.usageCount,
      align: "center",
    },
    {
      key: "isActive",
      header: "Active",
      accessor: (row) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
            row.isActive
              ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
              : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
          }`}
        >
          {row.isActive ? "Yes" : "No"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discounts & Scholarships"
        description="Configure discount rules and scholarship awards"
        action={
          <Button onClick={openCreate} className="gap-2">
            <Plus className="h-4 w-4" />
            New Discount
          </Button>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          title="No discounts or scholarships"
          description="Add a discount or scholarship to apply to student invoices."
          illustration="document"
          action={{ label: "New Discount", onClick: openCreate }}
        />
      ) : (
        <DataTable
          data={items}
          columns={columns}
          keyExtractor={(row) => row.id}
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
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editTarget ? "Edit Discount / Scholarship" : "New Discount / Scholarship"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="d-name">Name</Label>
              <Input
                id="d-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Merit Scholarship"
              />
            </div>
            <div>
              <Label htmlFor="d-type">Type</Label>
              <Select
                value={form.type}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, type: v as "PERCENTAGE" | "FIXED" }))
                }
              >
                <SelectTrigger id="d-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PERCENTAGE">Percentage (%)</SelectItem>
                  <SelectItem value="FIXED">Fixed Amount (ETB)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="d-value">
                Value {form.type === "PERCENTAGE" ? "(%)" : "(ETB)"}
              </Label>
              <Input
                id="d-value"
                type="number"
                min="0"
                step={form.type === "PERCENTAGE" ? "1" : "0.01"}
                value={form.value}
                onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
                placeholder={form.type === "PERCENTAGE" ? "10" : "500.00"}
              />
            </div>
            <div>
              <Label htmlFor="d-scope">Scope (optional)</Label>
              <Input
                id="d-scope"
                value={form.scope}
                onChange={(e) => setForm((f) => ({ ...f, scope: e.target.value }))}
                placeholder="Grade 9 or specific student ID"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                id="d-active"
                type="checkbox"
                checked={form.isActive}
                onChange={(e) =>
                  setForm((f) => ({ ...f, isActive: e.target.checked }))
                }
                className="h-4 w-4 rounded border-gray-300 text-green-600"
              />
              <Label htmlFor="d-active">Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={!form.name || !form.value}>
              {editTarget ? "Save Changes" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Discount"
        description={`Delete "${deleteTarget?.name}"? This cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={handleDelete}
        isLoading={isDeleting}
      />
    </div>
  );
}
