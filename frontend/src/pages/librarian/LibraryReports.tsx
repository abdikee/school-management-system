import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/feedback/Feedback";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { BookOpen, ArrowRightLeft, AlertCircle, DollarSign } from "lucide-react";

interface MonthlyRow {
  id: string;
  month: string;
  newLoans: number;
  returns: number;
  overdue: number;
  finesCollected: number;
}

const columns: Column<MonthlyRow>[] = [
  { key: "month", header: "Month", sortable: true },
  { key: "newLoans", header: "New Loans", align: "center" },
  { key: "returns", header: "Returns", align: "center" },
  { key: "overdue", header: "Overdue", align: "center" },
  {
    key: "finesCollected",
    header: "Fines Collected (ETB)",
    align: "right",
    render: (value) => Number(value).toFixed(2),
  },
];

const statCards = [
  {
    title: "Total Books",
    value: 0,
    icon: <BookOpen className="h-6 w-6 text-green-600" />,
    bg: "bg-green-50 dark:bg-green-900/20",
  },
  {
    title: "Active Loans",
    value: 0,
    icon: <ArrowRightLeft className="h-6 w-6 text-blue-600" />,
    bg: "bg-blue-50 dark:bg-blue-900/20",
  },
  {
    title: "Overdue",
    value: 0,
    icon: <AlertCircle className="h-6 w-6 text-red-600" />,
    bg: "bg-red-50 dark:bg-red-900/20",
  },
  {
    title: "Fines Collected",
    value: "ETB 0.00",
    icon: <DollarSign className="h-6 w-6 text-amber-600" />,
    bg: "bg-amber-50 dark:bg-amber-900/20",
  },
];

export function LibrarianLibraryReports() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Library Reports"
        description="Library usage statistics and monthly loan summary"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <div
            key={card.title}
            className={`${card.bg} rounded-lg border border-gray-200 dark:border-gray-700 p-4 flex items-center gap-4`}
          >
            <div className="p-2 bg-white dark:bg-gray-800 rounded-lg shadow-sm">{card.icon}</div>
            <div>
              <p className="text-sm text-gray-500 dark:text-gray-400">{card.title}</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{card.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Monthly Loan Summary</h2>
        <DataTable
          data={[]}
          columns={columns}
          keyExtractor={(r) => r.id}
          emptyMessage="No monthly data available"
          searchable={false}
        />
      </div>
    </div>
  );
}
