import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { RefreshCw, CheckCircle, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ServiceStatus {
  name: string;
  status: "healthy" | "unhealthy" | "unknown";
  lastChecked: string;
  details?: string;
}

export function SuperAdminHealthCheck() {
  const [lastRefresh, setLastRefresh] = useState(new Date());

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["super-admin-health", lastRefresh.toISOString()],
    queryFn: async (): Promise<ServiceStatus[]> => {
      // Ping our own API to gauge connectivity
      try {
        const res = await fetch("/api/health", { credentials: "include" });
        const apiOk = res.ok;
        return [
          { name: "API", status: apiOk ? "healthy" : "unhealthy", lastChecked: new Date().toLocaleTimeString() },
          { name: "Database", status: apiOk ? "healthy" : "unhealthy", lastChecked: new Date().toLocaleTimeString() },
          { name: "Storage", status: "unknown", lastChecked: new Date().toLocaleTimeString(), details: "Not configured" },
          { name: "Email", status: "unknown", lastChecked: new Date().toLocaleTimeString(), details: "SMTP not configured" },
        ];
      } catch {
        return [
          { name: "API", status: "unhealthy", lastChecked: new Date().toLocaleTimeString(), details: "Cannot reach server" },
          { name: "Database", status: "unknown", lastChecked: new Date().toLocaleTimeString() },
          { name: "Storage", status: "unknown", lastChecked: new Date().toLocaleTimeString() },
          { name: "Email", status: "unknown", lastChecked: new Date().toLocaleTimeString() },
        ];
      }
    },
    staleTime: 30_000,
  });

  const services: ServiceStatus[] = data ?? [
    { name: "API", status: "unknown", lastChecked: "—" },
    { name: "Database", status: "unknown", lastChecked: "—" },
    { name: "Storage", status: "unknown", lastChecked: "—" },
    { name: "Email", status: "unknown", lastChecked: "—" },
  ];

  const handleRefresh = () => {
    setLastRefresh(new Date());
    refetch();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Health Check"
        description="System service status and connectivity"
        action={
          <Button variant="outline" onClick={handleRefresh} disabled={isLoading}>
            <RefreshCw className={cn("h-4 w-4 mr-2", isLoading && "animate-spin")} />
            Refresh
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {services.map((svc) => (
          <div
            key={svc.name}
            className={cn(
              "rounded-lg border p-5 space-y-3",
              svc.status === "healthy"
                ? "border-green-200 bg-green-50 dark:bg-green-900/20 dark:border-green-800"
                : svc.status === "unhealthy"
                ? "border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800"
                : "border-gray-200 bg-gray-50 dark:bg-gray-800 dark:border-gray-700"
            )}
          >
            <div className="flex items-center justify-between">
              <p className="font-semibold text-gray-900 dark:text-white">{svc.name}</p>
              {svc.status === "healthy" ? (
                <CheckCircle className="h-5 w-5 text-green-600" />
              ) : svc.status === "unhealthy" ? (
                <XCircle className="h-5 w-5 text-red-600" />
              ) : (
                <div className="h-5 w-5 rounded-full bg-gray-300 dark:bg-gray-600" />
              )}
            </div>
            <p
              className={cn(
                "text-sm font-medium capitalize",
                svc.status === "healthy"
                  ? "text-green-700 dark:text-green-300"
                  : svc.status === "unhealthy"
                  ? "text-red-700 dark:text-red-300"
                  : "text-gray-500 dark:text-gray-400"
              )}
            >
              {svc.status}
            </p>
            {svc.details && (
              <p className="text-xs text-gray-500 dark:text-gray-400">{svc.details}</p>
            )}
            <p className="text-xs text-gray-400 dark:text-gray-500">
              Checked: {svc.lastChecked}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
