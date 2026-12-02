import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { FileText, HeartPulse, AlertTriangle, Calendar, Users, TrendingUp, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function CounselorDashboard() {
  const stats: StatCardProps[] = [
    {
      title: "Active Cases",
      value: 0,
      icon: <FileText className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Interventions",
      value: 0,
      icon: <HeartPulse className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Pending Referrals",
      value: 0,
      icon: <AlertTriangle className="h-6 w-6" />,
      color: "amber",
    },
    {
      title: "Follow-ups Due",
      value: 0,
      icon: <Calendar className="h-6 w-6" />,
      color: "violet",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Guidance Counselor Dashboard"
        description="Student counseling cases, interventions, and follow-ups"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/counselor/cases">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <FileText className="h-8 w-8 text-green-600" />
            <span className="font-medium">Cases</span>
            <span className="text-sm text-gray-500">Manage cases</span>
          </Button>
        </Link>
        <Link to="/counselor/interventions">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <HeartPulse className="h-8 w-8 text-blue-600" />
            <span className="font-medium">Interventions</span>
            <span className="text-sm text-gray-500">Track interventions</span>
          </Button>
        </Link>
        <Link to="/counselor/referrals">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <AlertTriangle className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Referrals</span>
            <span className="text-sm text-gray-500">Manage referrals</span>
          </Button>
        </Link>
        <Link to="/counselor/followups">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Calendar className="h-8 w-8 text-violet-600" />
            <span className="font-medium">Follow-ups</span>
            <span className="text-sm text-gray-500">Schedule follow-ups</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Urgent Cases</h3>
          <EmptyState
            title="No urgent cases"
            description="High-priority cases will appear here"
            illustration="inbox"
          />
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Upcoming Follow-ups</h3>
          <EmptyState
            title="No follow-ups scheduled"
            description="Follow-up appointments will appear here"
            illustration="calendar"
          />
        </div>
      </div>
    </div>
  );
}