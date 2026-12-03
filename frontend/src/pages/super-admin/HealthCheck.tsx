import { useQuery } from "@tanstack/react-query";
import { CheckCircle, RefreshCw, XCircle, CircleHelp } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorState, LoadingState } from "@/components/feedback/Feedback";
import { Button } from "@/components/ui/button";
import { healthApi } from "@/services/api";
import { cn } from "@/lib/utils";

export function SuperAdminHealthCheck() {
  const health = useQuery({
    queryKey: ["super-admin-health"],
    queryFn: healthApi.check,
    refetchInterval: 60_000,
    retry: 1,
  });

  if (health.isLoading) return <LoadingState message="Checking API and database health..." />;
  if (health.error || !health.data) return <ErrorState message="Could not reach the health endpoint" onRetry={() => void health.refetch()} />;

  const services = [
    { name: "API", status: health.data.status === "ok" ? "healthy" : "unhealthy", details: "Application health endpoint" },
    { name: "Database", status: health.data.database === "ok" ? "healthy" : "unhealthy", details: "Live database connectivity check" },
    { name: "Backup storage", status: "unknown", details: "Backup provider and monitoring are not configured" },
    { name: "Email and SMS", status: "unknown", details: "Delivery provider health checks are not configured" },
  ] as const;

  return (
    <div className="space-y-6">
      <PageHeader title="System Health" description="Live API and database checks, plus visibility into services without configured monitoring" action={<Button variant="outline" onClick={() => void health.refetch()} disabled={health.isFetching}><RefreshCw className={cn("mr-2 h-4 w-4", health.isFetching && "animate-spin")} />Refresh</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {services.map((service) => {
          const healthy = service.status === "healthy";
          const unknown = service.status === "unknown";
          const Icon = healthy ? CheckCircle : unknown ? CircleHelp : XCircle;
          return (
            <section key={service.name} className={cn("space-y-3 rounded-lg border p-5", healthy ? "border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950/30" : unknown ? "bg-muted/40" : "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30")}>
              <div className="flex items-center justify-between"><h2 className="font-semibold">{service.name}</h2><Icon aria-hidden="true" className={cn("h-5 w-5", healthy ? "text-green-600" : unknown ? "text-muted-foreground" : "text-red-600")} /></div>
              <p className="text-sm font-medium capitalize">{service.status}</p>
              <p className="text-xs text-muted-foreground">{service.details}</p>
            </section>
          );
        })}
      </div>
      <p className="text-sm text-muted-foreground">API and database checked {new Date(health.data.checkedAt).toLocaleString()}.</p>
    </div>
  );
}
