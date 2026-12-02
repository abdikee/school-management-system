import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { BookOpen, Users, Award, TrendingUp, FileText, ClipboardList, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function DepartmentHeadDashboard() {
  const stats: StatCardProps[] = [
    {
      title: "Subjects Managed",
      value: 0,
      icon: <BookOpen className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Teachers in Dept",
      value: 0,
      icon: <Users className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Avg Dept Grade",
      value: "0%",
      icon: <Award className="h-6 w-6" />,
      color: "amber",
    },
    {
      title: "Performance Trend",
      value: "Stable",
      icon: <TrendingUp className="h-6 w-6" />,
      color: "violet",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Department Head Dashboard"
        description="Subject management, teacher assignments, and department performance"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/department-head/subjects">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <BookOpen className="h-8 w-8 text-green-600" />
            <span className="font-medium">Subjects</span>
            <span className="text-sm text-gray-500">Manage subjects</span>
          </Button>
        </Link>
        <Link to="/department-head/assignments">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Users className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Assignments</span>
            <span className="text-sm text-gray-500">Teacher assignments</span>
          </Button>
        </Link>
        <Link to="/department-head/performance">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <TrendingUp className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Performance</span>
            <span className="text-sm text-gray-500">Teacher monitoring</span>
          </Button>
        </Link>
        <Link to="/department-head/results">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Award className="h-8 w-8 text-violet-600" />
            <span className="font-medium">Results</span>
            <span className="text-sm text-gray-500">Subject analytics</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Teacher Performance</h3>
          <EmptyState
            title="No performance data"
            description="Teacher performance metrics will appear here"
            illustration="users"
          />
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Subject Results</h3>
          <EmptyState
            title="No results available"
            description="Subject results will appear after assessments"
            illustration="document"
          />
        </div>
      </div>
    </div>
  );
}