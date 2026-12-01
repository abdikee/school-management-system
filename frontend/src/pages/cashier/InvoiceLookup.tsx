import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingState, EmptyState, StatusBadge } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { financeApi } from "@/services/api";
import type { Invoice, InvoiceStatus } from "@/types/api";

function invoiceStatusVariant(
  status: InvoiceStatus
): "paid" | "partial" | "overdue" | "warning" | "info" {
  switch (status) {
    case "PAID":
      return "paid";
    case "PARTIAL":
      return "partial";
    case "OVERDUE":
      return "overdue";
    case "PENDING":
      return "warning";
    default:
      return "info";
  }
}

export function CashierInvoiceLookup() {
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Invoice[] | null>(null);
  const [searched, setSearched] = useState(false);

  async function handleSearch() {
    const q = query.trim();
    if (!q) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await financeApi.getInvoices({ search: q, take: 20 });
      setResults(res.data ?? []);
    } catch {
      toast.error("Search failed. Please try again.");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  function goToPayment(invoice: Invoice) {
    // Navigate to payments page; pass invoice number as search query
    navigate(`/cashier/payments?invoice=${encodeURIComponent(invoice.invoiceNumber)}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoice Lookup"
        description="Search for invoices by student name, ID, or invoice number"
      />

      {/* Search box */}
      <div className="flex gap-2 max-w-xl">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Student name, student ID, or invoice number"
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          aria-label="Search invoices"
        />
        <Button onClick={handleSearch} disabled={loading || !query.trim()} className="gap-2 shrink-0">
          <Search className="h-4 w-4" />
          {loading ? "Searching…" : "Search"}
        </Button>
      </div>

      {loading && <LoadingState message="Searching invoices…" />}

      {!loading && searched && results !== null && results.length === 0 && (
        <EmptyState
          title="No invoices found"
          description="Try a different name, student ID, or invoice number."
          illustration="search"
        />
      )}

      {!loading && results !== null && results.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {results.map((invoice) => {
            const studentName = invoice.student
              ? `${invoice.student.user?.firstName ?? ""} ${invoice.student.user?.lastName ?? ""}`.trim()
              : invoice.studentId;
            const grade = invoice.student?.gradeLevel?.name ?? "—";
            const balance =
              invoice.balance ?? invoice.totalAmount - (invoice.paidAmount ?? 0);

            return (
              <div
                key={invoice.id}
                className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-5 space-y-3 hover:border-green-400 dark:hover:border-green-600 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {studentName}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">Grade: {grade}</p>
                  </div>
                  <StatusBadge
                    status={invoiceStatusVariant(invoice.status)}
                    label={invoice.status}
                  />
                </div>
                <div className="text-sm space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Invoice #</span>
                    <span className="font-mono">{invoice.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Amount Due</span>
                    <span>ETB {invoice.totalAmount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Balance</span>
                    <span
                      className={
                        balance > 0 ? "text-red-600 font-medium" : "text-green-600"
                      }
                    >
                      ETB {balance.toLocaleString()}
                    </span>
                  </div>
                </div>
                <Button
                  className="w-full"
                  size="sm"
                  disabled={invoice.status === "PAID"}
                  onClick={() => goToPayment(invoice)}
                >
                  {invoice.status === "PAID" ? "Fully Paid" : "Record Payment"}
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {!searched && (
        <EmptyState
          title="Search for an invoice"
          description="Enter a student name, student ID, or invoice number to find records."
          illustration="search"
        />
      )}
    </div>
  );
}
