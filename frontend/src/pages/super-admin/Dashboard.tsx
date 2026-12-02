import { PageHeader } from "@/components/layout/PageHeader";
import { StatCard, type StatCardProps } from "@/components/charts/Charts";
import { LoadingState, EmptyState } from "@/components/feedback/Feedback";
import { Database, Server, Shield, Archive, PlugZap, HeartPulse, Users, Settings, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export function SuperAdminDashboard() {
  const stats: StatCardProps[] = [
    {
      title: "System Health",
      value: "99.9%",
      icon: <HeartPulse className="h-6 w-6" />,
      color: "green",
    },
    {
      title: "Active Users",
      value: "1,234",
      icon: <Users className="h-6 w-6" />,
      color: "blue",
    },
    {
      title: "Storage Used",
      value: "45%",
      icon: <Database className="h-6 w-6" />,
      color: "amber",
    },
    {
      title: "API Requests/day",
      value: "125K",
      icon: <TrendingUp className="h-6 w-6" />,
      color: "violet",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Super Admin Dashboard"
        description="System-wide monitoring, backups, and configuration"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <StatCard key={index} {...stat} />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link to="/super-admin/settings">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Settings className="h-8 w-8 text-blue-600" />
            <span className="font-medium">System Settings</span>
            <span className="text-sm text-gray-500">Configure system</span>
          </Button>
        </Link>
        <Link to="/super-admin/backups">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Archive className="h-8 w-8 text-green-600" />
            <span className="font-medium">Backups</span>
            <span className="text-sm text-gray-500">Manage backups</span>
          </Button>
        </Link>
        <Link to="/super-admin/audit">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <Shield className="h-8 w-8 text-purple-600" />
            <span className="font-medium">Audit Logs</span>
            <span className="text-sm text-gray-500">System audit trail</span>
          </Button>
        </Link>
        <Link to="/super-admin/integrations">
          <Button variant="outline" className="h-24 flex flex-col items-center justify-center gap-2 text-left">
            <PlugZap className="h-8 w-8 text-amber-600" />
            <span className="font-medium">Integrations</span>
            <span className="text-sm text-gray-500">External services</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">System Status</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500" />
                <span className="font-medium">Database</span>
              </div>
              <span className="text-sm text-green-600 dark:text-green-400">Healthy</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500" />
                <span className="font-medium">API Server</span>
              </div>
              <span className="text-sm text-green-600 dark:text-green-400">Healthy</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-green-500" />
                <span className="font-medium">Cache</span>
              </div>
              <span className="text-sm text-green-600 dark:text-green-400">Healthy</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-amber-500" />
                <span className="font-medium">Storage</span>
              </div>
              <span className="text-sm text-amber-600 dark:text-amber-400">45% Used</span>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recent Activity</h3>
          <EmptyState
            title="No recent activity"
            description="System events will appear here"
            illustration="settings"
          />
        </div>
      </div>
    </div>
  );
}