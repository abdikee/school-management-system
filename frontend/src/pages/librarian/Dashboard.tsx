import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { Book, FileText, UserCheck, Calendar, AlertTriangle, DollarSign, TrendingUp, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function LibrarianDashboard() {
  const stats: StatCardProps[] = [
    {
      title: "Total Books",
      value: 0,
      icon: <Book className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Active Loans",
      value: 0,
      icon: <UserCheck className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Overdue Items",
      value: 0,
      icon: <AlertTriangle className="h-6 w-6" />,
      color: "red",
    },
    {
      title: "Pending Fines",
      value: "ETB 0",
      icon: <DollarSign className="h-6 w-6" />,
      color: "amber",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Librarian Dashboard"
        description="Book management, loans, reservations, and fines"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/librarian/books">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Book className="h-8 w-8 text-green-600" />
            <span className="font-medium">Books</span>
            <span className="text-sm text-gray-500">Catalog management</span>
          </Button>
        </Link>
        <Link to="/librarian/loans">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <UserCheck className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Loans</span>
            <span className="text-sm text-gray-500">Issue & return</span>
          </Button>
        </Link>
        <Link to="/librarian/overdue">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <AlertTriangle className="h-8 w-8 text-red-600" />
            <span className="font-medium">Overdue</span>
            <span className="text-sm text-gray-500">Track overdue items</span>
          </Button>
        </Link>
        <Link to="/librarian/fines">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <DollarSign className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Fines</span>
            <span className="text-sm text-gray-500">Manage fines</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Overdue Items</h3>
          <EmptyState
            title="No overdue items"
            description="Overdue books will appear here"
            illustration="inbox"
          />
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Due Today</h3>
          <EmptyState
            title="No items due today"
            description="Books due for return today will appear here"
            illustration="calendar"
          />
        </div>
      </div>
    </div>
  );
}