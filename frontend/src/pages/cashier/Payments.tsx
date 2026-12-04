import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, Receipt, CheckCircle } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, ErrorState, StatusBadge } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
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
import type { Invoice, Payment } from "@/types/api";

const paymentSchema = z.object({
  amount: z
    .string()
    .min(1, "Amount is required")
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) > 0, "Must be a positive number"),
  method: z.enum(["CASH", "BANK_TRANSFER", "MOBILE_MONEY", "CARD", "CHECK", "OTHER"]),
  reference: z.string().optional(),
  notes: z.string().optional(),
});

type PaymentFormValues = z.infer<typeof paymentSchema>;

export function CashierPayments() {
  const queryClient = useQueryClient();

  const [lookupQuery, setLookupQuery] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [receipt, setReceipt] = useState<Payment | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { method: "CASH" },
  });

  const method = watch("method");

  async function handleLookup() {
    if (!lookupQuery.trim()) return;
    setLookupLoading(true);
    setLookupError(null);
    setInvoice(null);
    setReceipt(null);
    try {
      const result = await financeApi.getInvoices({ search: lookupQuery.trim(), take: 1 });
      const found = result.data?.[0] ?? null;
      if (!found) {
        setLookupError("No invoice found for that query.");
      } else {
        setInvoice(found);
        reset({ method: "CASH" });
      }
    } catch {
      setLookupError("Failed to look up invoice.");
    } finally {
      setLookupLoading(false);
    }
  }

  const paymentMutation = useMutation({
    mutationFn: (values: PaymentFormValues) => {
      if (!invoice) throw new Error("No invoice selected");
      return financeApi.createPayment({
        invoiceId: invoice.id,
        amount: parseFloat(values.amount),
        method: values.method,
        reference: values.reference,
        notes: values.notes,
      });
    },
    onSuccess: (payment) => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      toast.success("Payment recorded successfully.");
      setReceipt(payment);
    },
    onError: () => toast.error("Failed to record payment."),
  });

  function onSubmit(values: PaymentFormValues) {
    paymentMutation.mutate(values);
  }

  const balance =
    invoice
      ? (invoice.balance ?? invoice.totalAmount - (invoice.paidAmount ?? 0))
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Record Payment"
        description="Look up an invoice and process a payment"
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: lookup */}
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">
            Invoice Lookup
          </h2>
          <div className="flex gap-2">
            <Input
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              placeholder="Invoice number or student ID"
              onKeyDown={(e) => e.key === "Enter" && handleLookup()}
              aria-label="Search for invoice"
            />
            <Button onClick={handleLookup} disabled={lookupLoading} className="gap-2 shrink-0">
              <Search className="h-4 w-4" />
              {lookupLoading ? "Searching…" : "Search"}
            </Button>
          </div>

          {lookupLoading && <LoadingState size="sm" message="Looking up invoice…" />}
          {lookupError && (
            <ErrorState message={lookupError} onRetry={handleLookup} />
          )}

          {invoice && (
            <div className="space-y-3 mt-4">
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Invoice Details
              </h3>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-gray-500">Invoice #</dt>
                <dd className="font-medium">{invoice.invoiceNumber}</dd>
                <dt className="text-gray-500">Student</dt>
                <dd>
                  {invoice.student
                    ? `${invoice.student.user?.firstName ?? ""} ${invoice.student.user?.lastName ?? ""}`.trim()
                    : invoice.studentId}
                </dd>
                <dt className="text-gray-500">Fee Structure</dt>
                <dd>{invoice.feeStructure?.name ?? "—"}</dd>
                <dt className="text-gray-500">Total Amount</dt>
                <dd>ETB {invoice.totalAmount.toLocaleString()}</dd>
                <dt className="text-gray-500">Paid</dt>
                <dd>ETB {(invoice.paidAmount ?? 0).toLocaleString()}</dd>
                <dt className="text-gray-500">Balance Due</dt>
                <dd className="font-semibold text-red-600">
                  ETB {balance.toLocaleString()}
                </dd>
                <dt className="text-gray-500">Status</dt>
                <dd>
                  <StatusBadge
                    status={
                      invoice.status === "PAID"
                        ? "paid"
                        : invoice.status === "OVERDUE"
                        ? "overdue"
                        : invoice.status === "PARTIAL"
                        ? "partial"
                        : "warning"
                    }
                    label={invoice.status}
                  />
                </dd>
              </dl>
            </div>
          )}
        </div>

        {/* Right: payment form */}
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6 space-y-4">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">
            Payment Form
          </h2>

          {!invoice && (
            <p className="text-sm text-gray-400">
              Look up an invoice on the left to proceed.
            </p>
          )}

          {receipt ? (
            <div className="flex flex-col items-center gap-4 py-8 text-center">
              <CheckCircle className="h-12 w-12 text-green-600" />
              <div>
                <p className="text-lg font-semibold text-gray-900 dark:text-white">
                  Payment Recorded
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  ETB {receipt.amount.toLocaleString()} via {receipt.method.replace("_", " ")}
                </p>
                {receipt.reference && (
                  <p className="text-sm text-gray-500">Ref: {receipt.reference}</p>
                )}
              </div>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="gap-2"
                  onClick={() => {
                    const printWindow = window.open("about:blank", "_blank");
                    if (!printWindow) {
                      toast.error("Allow pop-ups to print the receipt.");
                      return;
                    }
                    financeApi.generateReceipt(receipt.id).then((blob) => {
                      const url = URL.createObjectURL(blob);
                      printWindow.location.href = url;
                      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
                    }).catch(() => {
                      printWindow.close();
                      toast.error("Receipt download failed.");
                    });
                  }}
                  disabled={!receipt.receipt || receipt.receipt.status !== "ISSUED"}
                >
                  <Receipt className="h-4 w-4" />
                  Print Receipt
                </Button>
                <Button
                  onClick={() => {
                    setInvoice(null);
                    setReceipt(null);
                    setLookupQuery("");
                    reset({ method: "CASH" });
                  }}
                >
                  New Payment
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <Label htmlFor="pay-amount">Amount (ETB)</Label>
                <Input
                  id="pay-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder={balance > 0 ? String(balance) : "0.00"}
                  disabled={!invoice}
                  {...register("amount")}
                />
                {errors.amount && (
                  <p className="text-xs text-red-500 mt-1">{errors.amount.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="pay-method">Payment Method</Label>
                <Select
                  value={method}
                  onValueChange={(v) =>
                    setValue("method", v as PaymentFormValues["method"], {
                      shouldValidate: true,
                    })
                  }
                  disabled={!invoice}
                >
                  <SelectTrigger id="pay-method">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CASH">Cash</SelectItem>
                    <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                    <SelectItem value="MOBILE_MONEY">Mobile Money</SelectItem>
                    <SelectItem value="CARD">Card</SelectItem>
                    <SelectItem value="CHECK">Check</SelectItem>
                    <SelectItem value="OTHER">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="pay-reference">Reference Number (optional)</Label>
                <Input
                  id="pay-reference"
                  disabled={!invoice}
                  placeholder="Transaction or receipt reference"
                  {...register("reference")}
                />
              </div>

              <div>
                <Label htmlFor="pay-notes">Notes (optional)</Label>
                <Input
                  id="pay-notes"
                  disabled={!invoice}
                  placeholder="Additional notes"
                  {...register("notes")}
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={!invoice || paymentMutation.isPending}
              >
                {paymentMutation.isPending ? "Recording…" : "Record Payment"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
